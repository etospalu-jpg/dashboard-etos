-- ORB semester review. No weekly reporting, and no rewrite of migrated plans.
create table public.idp_orb_sessions (
 semester_start date primary key check(extract(day from semester_start)=1 and extract(month from semester_start) in (1,7)),
 is_open boolean not null default false,
 generation integer not null default 1 check(generation>0),
 opened_at timestamptz not null default now(),
 closed_at timestamptz
);
create unique index idp_orb_one_open on public.idp_orb_sessions(is_open) where is_open;
create table public.idp_orb_reviews (
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null,
 revision integer not null,
 semester_start date not null references public.idp_orb_sessions(semester_start),
 status text not null default 'in_review' check(status in ('in_review','revision_requested','approved')),
 started_at timestamptz not null default now(),
 decided_at timestamptz,
 decided_by text,
 decided_role text check(decided_role in ('admin','central')),
 unique(plan_id,revision),
 foreign key(plan_id,revision) references public.idp_versions(plan_id,revision) on delete restrict
);
create table public.idp_orb_notes (
 id uuid primary key default gen_random_uuid(),
 review_id uuid not null references public.idp_orb_reviews(id) on delete restrict,
 section_key text not null check(section_key in ('identity','self','goals','gaps','actions','social','monitoring','strategy','semester','milestones','support','reflection','overall')),
 item_index integer not null check(item_index between 0 and 10000),
 decision text not null check(decision in ('comment','accepted','revise','discuss','approved','revision_requested')),
 note text not null check(length(trim(note)) between 1 and 4000),
 reviewer_name text not null check(length(trim(reviewer_name)) between 1 and 100),
 reviewer_role text not null check(reviewer_role in ('admin','central')),
 created_at timestamptz not null default now()
);
create index idp_orb_reviews_plan_idx on public.idp_orb_reviews(plan_id,revision desc);
create index idp_orb_notes_review_idx on public.idp_orb_notes(review_id,created_at,id);
alter table public.idp_orb_sessions enable row level security;
alter table public.idp_orb_reviews enable row level security;
alter table public.idp_orb_notes enable row level security;
revoke all on public.idp_orb_sessions,public.idp_orb_reviews,public.idp_orb_notes from public,anon,authenticated;
grant select on public.idp_orb_reviews,public.idp_orb_notes to authenticated;
grant all on public.idp_orb_sessions,public.idp_orb_reviews,public.idp_orb_notes to service_role;
create policy orb_review_owner on public.idp_orb_reviews for select to authenticated using (
 exists(select 1 from public.idp_plans p join public.readmap_memberships m on m.awardee_id=p.awardee_id where p.id=idp_orb_reviews.plan_id and m.user_id=(select auth.uid()))
);
create policy orb_notes_owner on public.idp_orb_notes for select to authenticated using (
 exists(select 1 from public.idp_orb_reviews r where r.id=idp_orb_notes.review_id)
);
-- A submitted review version is immutable. Edits are allowed before review starts or after a revision request.
create function private.idp_orb_plan_guard() returns trigger language plpgsql set search_path='' as $$
declare state text;
begin
 select r.status into state from public.idp_orb_reviews r where r.plan_id=old.id and r.revision=(select max(v.revision) from public.idp_versions v where v.plan_id=old.id);
 if state in ('in_review','approved') then raise exception 'IDP sedang ditinjau atau sudah disetujui. Tunggu permintaan revisi.'; end if;
 return new;
end;$$;
revoke all on function private.idp_orb_plan_guard() from public,anon,authenticated;
create trigger zz_idp_orb_plan_guard before update on public.idp_plans for each row execute function private.idp_orb_plan_guard();

create function public.idp_orb_set_session(p_semester date,p_open boolean) returns jsonb language plpgsql security invoker set search_path='' as $$
declare row public.idp_orb_sessions%rowtype;
begin
 if p_semester is null or extract(day from p_semester)<>1 or extract(month from p_semester) not in (1,7) or p_open is null then raise exception 'Semester tidak valid';end if;
 perform pg_catalog.pg_advisory_xact_lock(2026112801);
 if p_open then
  if exists(select 1 from public.idp_orb_sessions where is_open and semester_start<>p_semester) then raise exception 'Tutup sesi ORB semester lain dahulu';end if;
  insert into public.idp_orb_sessions(semester_start,is_open) values(p_semester,true)
  on conflict(semester_start) do update set is_open=true,generation=case when public.idp_orb_sessions.is_open then public.idp_orb_sessions.generation else public.idp_orb_sessions.generation+1 end,opened_at=case when public.idp_orb_sessions.is_open then public.idp_orb_sessions.opened_at else now() end,closed_at=null
  returning * into row;
 else
  update public.idp_orb_sessions set is_open=false,closed_at=now() where semester_start=p_semester and is_open returning * into row;
  if not found then select * into row from public.idp_orb_sessions where semester_start=p_semester;end if;
 end if;
 return to_jsonb(row);
end;$$;
revoke all on function public.idp_orb_set_session(date,boolean) from public,anon,authenticated;
grant execute on function public.idp_orb_set_session(date,boolean) to service_role;

create function public.idp_orb_write(p_semester date,p_action text,p_plan uuid,p_revision integer,p_section text,p_index integer,p_note text,p_decision text,p_reviewer text,p_role text,p_generation integer) returns jsonb language plpgsql security invoker set search_path='' as $$
declare sess public.idp_orb_sessions%rowtype; plan public.idp_plans%rowtype; ver public.idp_versions%rowtype; rev public.idp_orb_reviews%rowtype; section_data jsonb;
begin
 if p_role not in ('admin','central') or p_role is null or length(trim(coalesce(p_reviewer,''))) not between 1 and 100 then raise exception 'Nama reviewer diperlukan';end if;
 select * into sess from public.idp_orb_sessions where semester_start=p_semester for update;
 if not found or not sess.is_open or (p_role='central' and sess.generation is distinct from p_generation) then raise exception 'Sesi ORB tidak aktif';end if;
 select * into plan from public.idp_plans where id=p_plan and semester_start=p_semester for update;
 if not found or not exists(select 1 from public.awardees a where a.id=plan.awardee_id and a.status='Aktif') then raise exception 'IDP tidak tersedia';end if;
 select * into ver from public.idp_versions where plan_id=p_plan order by revision desc limit 1;
 if not found or ver.revision is distinct from p_revision then raise exception 'Versi berubah. Muat ulang IDP terlebih dahulu';end if;
 select * into rev from public.idp_orb_reviews where plan_id=p_plan and revision=p_revision for update;
 if found and rev.status<>'in_review' then raise exception 'Review versi ini sudah selesai';end if;
 if p_action not in ('start','note','finish') or p_action is null then raise exception 'Aksi tidak valid';end if;
 if p_action='note' then
  if p_section not in ('identity','self','goals','gaps','actions','social','monitoring','strategy','semester','milestones','support','reflection') or p_section is null or p_index is null or p_index<0 or p_decision not in ('comment','accepted','revise','discuss') or p_decision is null then raise exception 'Poin atau keputusan tidak valid';end if;
  section_data=ver.payload->p_section;
  if p_section in ('identity','self','strategy') then
   if p_index<>0 or jsonb_typeof(section_data) is distinct from 'object' then raise exception 'Poin tidak ditemukan pada versi ini';end if;
  else
   if jsonb_typeof(section_data) is distinct from 'array' or p_index>=jsonb_array_length(case when jsonb_typeof(section_data)='array' then section_data else '[]'::jsonb end) then raise exception 'Poin tidak ditemukan pada versi ini';end if;
  end if;
 elsif p_action='finish' and (p_decision not in ('approved','revision_requested') or p_decision is null) then raise exception 'Keputusan akhir tidak valid';end if;
 if p_action in ('note','finish') and length(trim(coalesce(p_note,''))) not between 1 and 4000 then raise exception 'Catatan wajib diisi';end if;
 if rev.id is null then insert into public.idp_orb_reviews(plan_id,revision,semester_start) values(p_plan,p_revision,p_semester) returning * into rev;end if;
 if p_action='note' then
  insert into public.idp_orb_notes(review_id,section_key,item_index,decision,note,reviewer_name,reviewer_role) values(rev.id,p_section,p_index,p_decision,trim(p_note),trim(p_reviewer),p_role);
 elsif p_action='finish' then
  insert into public.idp_orb_notes(review_id,section_key,item_index,decision,note,reviewer_name,reviewer_role) values(rev.id,'overall',0,p_decision,trim(p_note),trim(p_reviewer),p_role);
  update public.idp_orb_reviews set status=p_decision,decided_at=now(),decided_by=trim(p_reviewer),decided_role=p_role where id=rev.id returning * into rev;
 end if;
 return to_jsonb(rev);
end;$$;
revoke all on function public.idp_orb_write(date,text,uuid,integer,text,integer,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.idp_orb_write(date,text,uuid,integer,text,integer,text,text,text,text,integer) to service_role;
