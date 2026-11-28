-- Continuous IDP review; links are scoped, revocable credentials, not public access.
create table private.idp_live_links(
 id uuid primary key default gen_random_uuid(),
 token_hash bytea not null unique,
 created_at timestamptz not null default now(),
 revoked_at timestamptz
);
alter table private.idp_live_links enable row level security;
revoke all on private.idp_live_links from public,anon,authenticated;
grant select,insert,update on private.idp_live_links to service_role;
create table public.idp_live_notes(
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null references public.idp_plans(id) on delete restrict,
 section_key text not null check(section_key in ('identity','self','goals','gaps','actions','social','monitoring','strategy','semester','milestones','support','reflection','overall')),
 item_index integer not null check(item_index between 0 and 10000),
 item_snapshot jsonb,
 plan_updated_at timestamptz not null,
 decision text not null check(decision in ('comment','accepted','revise','discuss','approved','revision_requested')),
 note text not null check(length(trim(note)) between 1 and 4000),
 reviewer_name text not null check(length(trim(reviewer_name)) between 1 and 100),
 reviewer_role text not null check(reviewer_role in ('admin','central')),
 created_at timestamptz not null default now()
);
create index idp_live_notes_plan_idx on public.idp_live_notes(plan_id,created_at desc,id);
alter table public.idp_live_notes enable row level security;
revoke all on public.idp_live_notes from public,anon,authenticated;
grant select on public.idp_live_notes to authenticated;
grant select,insert on public.idp_live_notes to service_role;
create policy live_notes_owner on public.idp_live_notes for select to authenticated using(exists(select 1 from public.idp_plans p join public.readmap_memberships m on m.awardee_id=p.awardee_id where p.id=idp_live_notes.plan_id and m.user_id=(select auth.uid())));
-- Submitted snapshots stay immutable; review comments no longer freeze the working plan.
drop trigger if exists zz_idp_orb_plan_guard on public.idp_plans;
create function public.idp_live_admin(p_action text,p_params jsonb default '{}'::jsonb,p_role text default 'admin') returns jsonb language plpgsql security invoker set search_path='' as $$
declare raw_token text; link_id uuid; s date; a public.awardees%rowtype; p public.idp_plans%rowtype; n public.idp_live_notes%rowtype; data jsonb; section_data jsonb; section_name text; idx int; d text; note_text text; reviewer text;
begin
 if p_role not in ('admin','central') or p_role is null then raise exception 'Akses tidak valid';end if;
 if p_action='create_link' and p_role='admin' then
  raw_token=encode(extensions.gen_random_bytes(32),'hex');
  insert into private.idp_live_links(token_hash) values(extensions.digest(raw_token,'sha256')) returning id into link_id;
  return jsonb_build_object('token',raw_token,'id',link_id);
 elsif p_action='revoke_links' and p_role='admin' then
  update private.idp_live_links set revoked_at=now() where revoked_at is null;
  return jsonb_build_object('revoked',true);
 elsif p_action='links' and p_role='admin' then
  return jsonb_build_object('active_count',(select count(*) from private.idp_live_links where revoked_at is null));
 end if;
 if p_action='session' then return jsonb_build_object('role',p_role);end if;
 if coalesce(p_params->>'semester','') !~ '^20[0-9]{2}-(01|07)-01$' then raise exception 'Periode tidak valid';end if;
 s=(p_params->>'semester')::date;
 if p_action='overview' then
  select coalesce(jsonb_agg(jsonb_build_object('id',aa.id,'name',aa.name,'cohort',aa.angkatan,'idpStatus',case when pp.id is null then 'Belum mengisi' when nn.decision in ('revise','revision_requested') then 'Perlu revisi' when nn.decision in ('accepted','approved') then 'Ditinjau' when nn.id is not null then 'Ada masukan' else 'Sedang disusun' end,'submitted',pp.id is not null,'hasDraft',pp.status='draft','lastUpdated',pp.updated_at,'noteCount',coalesce(cc.c,0),'readingStatus',null) order by aa.name),'[]'::jsonb) into data
  from public.awardees aa left join public.idp_plans pp on pp.awardee_id=aa.id and pp.semester_start=s
  left join lateral(select id,decision from public.idp_live_notes where plan_id=pp.id order by created_at desc,id desc limit 1) nn on true
  left join lateral(select count(*) c from public.idp_live_notes where plan_id=pp.id) cc on true where aa.status='Aktif';
  return data;
 end if;
 if p_action='detail' then
  select * into a from public.awardees where id=(p_params->>'awardeeId')::uuid and status='Aktif';
  if not found then raise exception 'Awardee tidak ditemukan';end if;
  select * into p from public.idp_plans where awardee_id=a.id and semester_start=s;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at,x.id),'[]'::jsonb) into data from public.idp_live_notes x where x.plan_id=p.id;
  return jsonb_build_object('awardee',jsonb_build_object('id',a.id,'name',a.name,'cohort',a.angkatan),'plan',case when p.id is null then null else to_jsonb(p) end,'liveNotes',data);
 end if;
 if p_action='note' then
  select * into p from public.idp_plans where id=(p_params->>'planId')::uuid and semester_start=s for update;
  if not found or not exists(select 1 from public.awardees aa where aa.id=p.awardee_id and aa.status='Aktif') then raise exception 'IDP tidak tersedia';end if;
  if p.updated_at is distinct from (p_params->>'updatedAt')::timestamptz then raise exception 'IDP berubah. Muat ulang sebelum menyimpan masukan';end if;
  section_name=p_params->>'section';idx=coalesce((p_params->>'index')::int,0);d=p_params->>'decision';note_text=trim(coalesce(p_params->>'note',''));reviewer=trim(coalesce(p_params->>'reviewer',''));
  if length(note_text) not between 1 and 4000 or length(reviewer) not between 1 and 100 then raise exception 'Nama reviewer dan catatan wajib diisi';end if;
  if section_name is null or section_name not in ('identity','self','goals','gaps','actions','social','monitoring','strategy','semester','milestones','support','reflection','overall') or idx<0 or d is null or d not in ('comment','accepted','revise','discuss','approved','revision_requested') then raise exception 'Poin tidak valid';end if;
  if section_name='overall' then section_data=null;idx=0;
  else
   section_data=p.payload->section_name;
   if section_name in ('identity','self','strategy') then
    if idx<>0 or jsonb_typeof(section_data) is distinct from 'object' then raise exception 'Poin tidak ditemukan';end if;
   else
    if jsonb_typeof(section_data) is distinct from 'array' or idx>=jsonb_array_length(case when jsonb_typeof(section_data)='array' then section_data else '[]'::jsonb end) then raise exception 'Poin tidak ditemukan';end if;
    section_data=section_data->idx;
   end if;
  end if;
  insert into public.idp_live_notes(plan_id,section_key,item_index,item_snapshot,plan_updated_at,decision,note,reviewer_name,reviewer_role) values(p.id,section_name,idx,section_data,p.updated_at,d,note_text,reviewer,p_role) returning * into n;
  return to_jsonb(n);
 end if;
 raise exception 'Aksi tidak valid';
end;$$;
create function public.idp_live_central(p_token text,p_action text,p_params jsonb default '{}'::jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' or not exists(select 1 from private.idp_live_links where token_hash=extensions.digest(p_token,'sha256') and revoked_at is null) then return jsonb_build_object('error','unauthorized');end if;
 if p_action not in ('session','overview','detail','note') then return jsonb_build_object('error','forbidden');end if;
 return jsonb_build_object('data',public.idp_live_admin(p_action,p_params,'central'));
end;$$;
revoke all on function public.idp_live_admin(text,jsonb,text),public.idp_live_central(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.idp_live_admin(text,jsonb,text),public.idp_live_central(text,text,jsonb) to service_role;
