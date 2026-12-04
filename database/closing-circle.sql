create table public.closing_circle_state (
 id boolean primary key default true check (id),
 round_id uuid not null default gen_random_uuid(),
 is_open boolean not null default false,
 card_order integer[] not null default array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24],
 retired integer[] not null default '{}',
 claims jsonb not null default '{}'::jsonb
);
alter table public.closing_circle_state enable row level security;
revoke all on public.closing_circle_state from public, anon, authenticated;
grant select,insert,update on public.closing_circle_state to service_role;
insert into public.closing_circle_state (card_order) select array_agg(n order by random()) from generate_series(1,24) n;
create function public.closing_circle_action(p_action text,p_person uuid,p_token text,p_card integer,p_admin boolean,p_round uuid)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare s public.closing_circle_state%rowtype; own jsonb; k text; roster jsonb; occupied integer[]; q integer;
begin
 select * into s from public.closing_circle_state where id=true for update;
 k:=p_person::text;
 if p_action in ('open','close','reset') then
  if not p_admin then raise exception 'Akses fasilitator diperlukan'; end if;
  if p_action='reset' then
   s.round_id:=gen_random_uuid();s.is_open:=false;s.retired:='{}';s.claims:='{}'::jsonb;
   select array_agg(n order by random()) into s.card_order from generate_series(1,24) n;
  else s.is_open:=(p_action='open'); end if;
 elsif p_action in ('draw','skip','done') then
  if not s.is_open or p_round is distinct from s.round_id then raise exception 'Sesi tidak aktif atau sudah diperbarui'; end if;
  if p_person is null or not exists(select 1 from public.awardees where id=p_person and status='Aktif') or p_token is null or length(p_token)<>64 then raise exception 'Pilih nama peserta aktif'; end if;
  own:=s.claims->k;
  if own is not null and own->>'token'<>p_token then raise exception 'Nama ini sudah digunakan pada perangkat lain'; end if;
  if p_action='draw' then
   if coalesce((own->>'card')::integer,0)>0 or coalesce((own->>'done')::boolean,false) then raise exception 'Kamu sudah membuka kartu'; end if;
   if p_card is null or p_card not between 1 and 24 or p_card=any(s.retired) or exists(select 1 from jsonb_each(s.claims) c where (c.value->>'card')::integer=p_card) then raise exception 'Kartu sudah dibuka. Pilih kartu lain'; end if;
   own:=jsonb_build_object('token',p_token,'card',p_card,'skipped',coalesce((own->>'skipped')::boolean,false),'done',false);
  elsif p_action='skip' then
   if own is null or coalesce((own->>'card')::integer,0)=0 or (own->>'skipped')::boolean or (own->>'done')::boolean then raise exception 'Kesempatan ganti tidak tersedia'; end if;
   if 24-cardinality(s.retired)-(select count(*) from jsonb_each(s.claims)c where (c.value->>'card')::integer>0) <= (select count(*) from public.awardees a where a.status='Aktif' and coalesce((s.claims->a.id::text->>'card')::integer,0)=0) then raise exception 'Kesempatan ganti tidak tersedia: kartu cadangan harus cukup untuk semua peserta'; end if;
   s.retired:=array_append(s.retired,(own->>'card')::integer);own:=own||'{"card":0,"skipped":true}'::jsonb;
  elsif p_action='done' then
   if own is null or coalesce((own->>'card')::integer,0)=0 then raise exception 'Buka kartu terlebih dahulu'; end if;
   own:=own||'{"done":true}'::jsonb;
  end if;
  s.claims:=jsonb_set(s.claims,array[k],own,true);
 elsif p_action<>'status' then raise exception 'Aksi tidak valid'; end if;
 if p_action<>'status' then update public.closing_circle_state set round_id=s.round_id,is_open=s.is_open,card_order=s.card_order,retired=s.retired,claims=s.claims where id=true; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'claimed',s.claims ? a.id::text,'done',coalesce((s.claims->a.id::text->>'done')::boolean,false)) order by a.name),'[]'::jsonb) into roster from public.awardees a where a.status='Aktif';
 if not s.is_open and not p_admin then roster:='[]'::jsonb;end if;
 select coalesce(array_agg((c.value->>'card')::integer) filter(where (c.value->>'card')::integer>0),'{}') into occupied from jsonb_each(s.claims)c;
 own:=s.claims->k;
 if own is not null and own->>'token'=p_token and s.is_open then
  q:=s.card_order[(own->>'card')::integer];
  own:=(own-'token')||jsonb_build_object('question',q);
 else own:=null; end if;
 return jsonb_build_object('round',s.round_id,'open',s.is_open,'admin',p_admin,'roster',roster,'used',to_jsonb(occupied||s.retired),'own',own);
end $$;
revoke all on function public.closing_circle_action(text,uuid,text,integer,boolean,uuid) from public,anon,authenticated;
grant execute on function public.closing_circle_action(text,uuid,text,integer,boolean,uuid) to service_role;