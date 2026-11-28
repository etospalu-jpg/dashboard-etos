create function public.idp_central_configure(p_pin text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare hashed text;
begin
 if p_pin is null or p_pin !~ '^[0-9]{6}$' then raise exception 'PIN harus enam digit'; end if;
 perform pg_catalog.pg_advisory_xact_lock(2026112802);
 hashed:=extensions.crypt(p_pin,extensions.gen_salt('bf',10));
 update private.idp_central_config set pin_hash=hashed,changed_at=now() where id=true;
 if not found then insert into private.idp_central_config(id,pin_hash) values(true,hashed); end if;
 delete from private.idp_central_sessions;
 return jsonb_build_object('configured',true);
end;$$;
revoke all on function public.idp_central_configure(text) from public,anon,authenticated;
grant execute on function public.idp_central_configure(text) to service_role;
