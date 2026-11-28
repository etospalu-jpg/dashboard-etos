-- Dedicated central PIN rate limiter; no PIN values in SQL or source code.
create table if not exists private.idp_monitor_attempts (bucket timestamptz primary key, attempts integer not null default 0);
revoke all on private.idp_monitor_attempts from public,anon,authenticated;
create or replace function public.idp_monitor_take_attempt() returns boolean language plpgsql security invoker set search_path='' as $$
declare b timestamptz:=date_bin(interval '15 minutes',now(),'2020-01-01 00:00:00+00'::timestamptz); n int;
begin
 delete from private.idp_monitor_attempts where bucket<b-interval '1 day';
 insert into private.idp_monitor_attempts(bucket,attempts) values(b,1) on conflict(bucket) do update set attempts=private.idp_monitor_attempts.attempts+1 returning attempts into n;
 return n<=5;
end;$$;
grant usage on schema private to service_role;
grant select,insert,update,delete on private.idp_monitor_attempts to service_role;
revoke all on function public.idp_monitor_take_attempt() from public,anon,authenticated;
grant execute on function public.idp_monitor_take_attempt() to service_role;
