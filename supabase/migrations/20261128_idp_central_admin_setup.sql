create function public.idp_central_set_pin(p_pin text) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if p_pin is null or p_pin !~ '^[0-9]{6}$' then raise exception 'PIN harus enam digit';end if;
 insert into private.idp_central_config(id,pin_hash) values(true,extensions.crypt(p_pin,extensions.gen_salt('bf',10)))
 on conflict(id) do update set pin_hash=excluded.pin_hash,changed_at=now();
 delete from private.idp_central_sessions;
 return true;
end;$$;
create function public.idp_central_pin_status() returns boolean language sql security invoker set search_path='' as $$select exists(select 1 from private.idp_central_config where id)$$;
revoke all on function public.idp_central_set_pin(text),public.idp_central_pin_status() from public,anon,authenticated;
grant execute on function public.idp_central_set_pin(text),public.idp_central_pin_status() to service_role;
