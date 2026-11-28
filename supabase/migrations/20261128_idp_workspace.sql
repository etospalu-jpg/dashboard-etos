-- Additive IDP workspace, no modification to legacy workbook or Awardee credentials.
create table public.idp_access_grants (
 user_id uuid not null references auth.users(id) on delete cascade,
 awardee_id uuid not null references public.awardees(id) on delete cascade,
 access_kind text not null check(access_kind in ('central','facilitator')),
 awardee_label text not null,
 cohort text,
 created_at timestamptz not null default now(),
 primary key(user_id,awardee_id)
);
create table public.idp_plans (
 id uuid primary key default gen_random_uuid(),
 awardee_id uuid not null references public.awardees(id) on delete restrict,
 semester_start date not null check(extract(day from semester_start)=1 and extract(month from semester_start) in (1,7)),
 payload jsonb not null default '{}' check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=200000),
 status text not null default 'draft' check(status in ('draft','submitted')),
 revision integer not null default 1 check(revision>=1),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 submitted_at timestamptz,
 unique(awardee_id,semester_start),
 check((status='submitted')=(submitted_at is not null))
);
create table public.idp_versions (
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null references public.idp_plans(id) on delete restrict,
 awardee_id uuid not null references public.awardees(id) on delete restrict,
 semester_start date not null,
 revision integer not null,
 payload jsonb not null,
 captured_at timestamptz not null default now(),
 unique(plan_id,revision)
);
create table public.idp_mentor_notes (
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null references public.idp_plans(id) on delete restrict,
 author_id uuid not null references auth.users(id) on delete restrict,
 note text not null check(length(trim(note)) between 1 and 4000),
 created_at timestamptz not null default now()
);
alter table public.idp_access_grants enable row level security;
alter table public.idp_plans enable row level security;
alter table public.idp_versions enable row level security;
alter table public.idp_mentor_notes enable row level security;
revoke all on public.idp_access_grants,public.idp_plans,public.idp_versions,public.idp_mentor_notes from public,anon,authenticated;
grant select on public.idp_access_grants,public.idp_versions to authenticated;
grant select,insert,update on public.idp_plans to authenticated;
grant select,insert on public.idp_mentor_notes to authenticated;
grant all on public.idp_access_grants,public.idp_plans,public.idp_versions,public.idp_mentor_notes to service_role;
create policy idp_grants_self on public.idp_access_grants for select to authenticated using(user_id=(select auth.uid()));
create policy idp_plan_read on public.idp_plans for select to authenticated using(
 awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid()))
 or (status='submitted' and awardee_id in(select awardee_id from public.idp_access_grants where user_id=(select auth.uid())))
);
create policy idp_plan_insert on public.idp_plans for insert to authenticated with check(
 awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid())) and status='draft' and revision=1
);
create policy idp_plan_update on public.idp_plans for update to authenticated using(
 awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid()))
) with check(awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid())));
create policy idp_version_read on public.idp_versions for select to authenticated using(
 awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid()))
 or awardee_id in(select awardee_id from public.idp_access_grants where user_id=(select auth.uid()))
);
create policy idp_note_read on public.idp_mentor_notes for select to authenticated using(
 exists(select 1 from public.idp_plans p where p.id=idp_mentor_notes.plan_id) or exists(select 1 from public.idp_versions v where v.plan_id=idp_mentor_notes.plan_id)
);
create policy idp_note_insert on public.idp_mentor_notes for insert to authenticated with check(
 author_id=(select auth.uid()) and exists(select 1 from public.idp_versions v join public.idp_access_grants g on g.awardee_id=v.awardee_id where v.plan_id=idp_mentor_notes.plan_id and g.user_id=(select auth.uid()) and g.access_kind='facilitator')
);
create function private.idp_plan_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if (new.id,new.awardee_id,new.semester_start,new.created_at) is distinct from (old.id,old.awardee_id,old.semester_start,old.created_at) then raise exception 'Identitas IDP tidak dapat diubah';end if;
  if new.revision<>old.revision then raise exception 'Versi IDP tidak cocok';end if;
  new.revision=old.revision+1;
 end if;
 if new.status='submitted' then
  if jsonb_typeof(new.payload->'goals') is distinct from 'array' or jsonb_array_length(case when jsonb_typeof(new.payload->'goals')='array' then new.payload->'goals' else '[]'::jsonb end)=0 then raise exception 'Isi tujuan strategis terlebih dahulu';end if;
  if not exists(select 1 from jsonb_array_elements(new.payload->'goals') g where length(trim(coalesce(g->>'goal','')))>0 and length(trim(coalesce(g->>'indicator','')))>0) then raise exception 'Tujuan dan indikator wajib diisi';end if;
  new.submitted_at=now();
 else new.submitted_at=null;
 end if;
 new.updated_at=now();return new;
end;$$;
create trigger idp_plan_guard before insert or update on public.idp_plans for each row execute function private.idp_plan_guard();
-- Snapshot only submitted versions. The trigger, not the browser, owns history writes.
create function private.idp_capture_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='submitted' then
  if (select auth.uid()) is not null and not exists(select 1 from public.readmap_memberships m where m.user_id=(select auth.uid()) and m.awardee_id=new.awardee_id) then raise exception 'Tidak berhak membuat versi';end if;
  insert into public.idp_versions(plan_id,awardee_id,semester_start,revision,payload) values(new.id,new.awardee_id,new.semester_start,new.revision,new.payload);
 end if;return new;
end;$$;
revoke all on function private.idp_capture_version() from public,anon,authenticated;
create trigger idp_capture_version after insert or update on public.idp_plans for each row execute function private.idp_capture_version();
comment on table public.idp_access_grants is 'Explicit per-account, per-Awardee read scope. Provision only after verified staff identity and approval.';

create index idp_versions_monitor_idx on public.idp_versions(awardee_id,semester_start,revision desc);
create index idp_mentor_notes_plan_idx on public.idp_mentor_notes(plan_id,created_at desc);
