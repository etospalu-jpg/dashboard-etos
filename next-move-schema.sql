create table if not exists public.next_move_event (
 id text primary key check(id='dec2026'), rev integer not null default 0, state jsonb not null default '{"phase":"draft","round":0,"present":[],"played":[],"used":[],"current":null,"question":null,"twist":null,"presented":[],"speaker":null,"deadline":null,"history":[]}'::jsonb
);
insert into public.next_move_event(id) values('dec2026') on conflict do nothing;
create table if not exists public.next_move_entries (
 awardee_id uuid primary key references public.awardees(id), token_hash text unique not null, joined_at timestamptz, roadmap jsonb not null default '{}'::jsonb, letter text, sealed_at timestamptz, note text not null default '', updated_at timestamptz default now()
);
alter table public.next_move_event enable row level security;
alter table public.next_move_entries enable row level security;
revoke all on public.next_move_event, public.next_move_entries from public, anon, authenticated;
grant select,insert,update on public.next_move_event, public.next_move_entries to service_role;