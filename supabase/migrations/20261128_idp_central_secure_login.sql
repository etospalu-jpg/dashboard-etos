-- Central ORB login: hashed PIN, opaque short-lived session, restricted service-only RPC.
create table private.idp_central_config (id boolean primary key default true check(id), pin_hash text not null, changed_at timestamptz not null default now());
create table private.idp_central_sessions (token_hash bytea primary key, semester_start date not null references public.idp_orb_sessions(semester_start), generation int not null, expires_at timestamptz not null);
alter table private.idp_central_config enable row level security;
alter table private.idp_central_sessions enable row level security;
revoke all on private.idp_central_config,private.idp_central_sessions from public,anon,authenticated;
grant select,insert,update,delete on private.idp_central_config,private.idp_central_sessions to service_role;
create function public.idp_central_login(p_pin text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare c text; sess public.idp_orb_sessions%rowtype; raw_token text;
begin
 if not public.idp_monitor_take_attempt() then return jsonb_build_object('error','rate_limit');end if;
 select pin_hash into c from private.idp_central_config where id;
 if c is null then return jsonb_build_object('error','not_configured');end if;
 if p_pin is null or p_pin !~ '^[0-9]{6}$' or extensions.crypt(p_pin,c) is distinct from c then return jsonb_build_object('error','invalid_pin');end if;
 select * into sess from public.idp_orb_sessions where is_open for share;
 if not found then return jsonb_build_object('error','closed');end if;
 delete from private.idp_central_sessions where expires_at<=now();
 raw_token=encode(extensions.gen_random_bytes(32),'hex');
 insert into private.idp_central_sessions values(extensions.digest(raw_token,'sha256'),sess.semester_start,sess.generation,now()+interval '4 hours');
 return jsonb_build_object('token',raw_token,'orb',to_jsonb(sess));
end;$$;
create function public.idp_central_call(p_token text,p_action text,p_params jsonb default '{}'::jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare sess private.idp_central_sessions%rowtype; orb public.idp_orb_sessions%rowtype; a public.awardees%rowtype; v public.idp_versions%rowtype; r public.idp_orb_reviews%rowtype; history jsonb; notes jsonb; result jsonb; p_id uuid;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('error','unauthorized');end if;
 if p_action='logout' then delete from private.idp_central_sessions where token_hash=extensions.digest(p_token,'sha256');return jsonb_build_object('data',true);end if;
 select * into sess from private.idp_central_sessions where token_hash=extensions.digest(p_token,'sha256') and expires_at>now();
 if not found then return jsonb_build_object('error','unauthorized');end if;
 select * into orb from public.idp_orb_sessions where semester_start=sess.semester_start and generation=sess.generation and is_open;
 if not found then return jsonb_build_object('error','unauthorized');end if;
 if p_action='session' then return jsonb_build_object('data',jsonb_build_object('role','central','orb',to_jsonb(orb)));end if;
 if p_params->>'semester' is distinct from orb.semester_start::text then return jsonb_build_object('error','wrong_semester');end if;
 if p_action='state' then return jsonb_build_object('data',to_jsonb(orb));end if;
 if p_action='overview' then
  select coalesce(jsonb_agg(jsonb_build_object('id',a0.id,'name',a0.name,'cohort',a0.angkatan,'idpStatus',case when v0.plan_id is null then 'Belum mengirim' when r0.status='approved' then 'Disetujui' when r0.status='revision_requested' then 'Perlu revisi' when r0.status='in_review' then 'Dalam review' else 'Menunggu review' end,'submitted',v0.plan_id is not null,'hasDraft',false,'lastUpdated',v0.captured_at,'readingStatus',null) order by a0.name),'[]'::jsonb) into result
  from public.awardees a0 left join lateral(select vv.plan_id,vv.revision,vv.captured_at from public.idp_versions vv where vv.awardee_id=a0.id and vv.semester_start=orb.semester_start order by vv.revision desc limit 1)v0 on true left join public.idp_orb_reviews r0 on r0.plan_id=v0.plan_id and r0.revision=v0.revision where a0.status='Aktif';
  return jsonb_build_object('data',result);
 end if;
 if p_action='detail' then
  p_id=(p_params->>'awardeeId')::uuid;
  select * into a from public.awardees where id=p_id and status='Aktif';
  if not found then return jsonb_build_object('error','not_found');end if;
  select * into v from public.idp_versions where awardee_id=a.id and semester_start=orb.semester_start order by revision desc limit 1;
  if not found then return jsonb_build_object('error','not_found');end if;
  select * into r from public.idp_orb_reviews where plan_id=v.plan_id and revision=v.revision;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.revision desc),'[]'::jsonb) into history from public.idp_orb_reviews x where x.plan_id=v.plan_id;
  select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at,n.id),'[]'::jsonb) into notes from public.idp_orb_notes n join public.idp_orb_reviews x on x.id=n.review_id where x.plan_id=v.plan_id;
  return jsonb_build_object('data',jsonb_build_object('awardee',jsonb_build_object('id',a.id,'name',a.name,'cohort',a.angkatan),'plan',to_jsonb(v)||jsonb_build_object('id',v.plan_id,'status','submitted'),'review',case when r.id is null then null else to_jsonb(r) end,'notes',notes,'history',history,'draft',null));
 end if;
 if p_action='review' then
  result=public.idp_orb_write(orb.semester_start,p_params->>'action',(p_params->>'planId')::uuid,(p_params->>'revision')::int,coalesce(p_params->>'section','overall'),coalesce((p_params->>'index')::int,0),coalesce(p_params->>'note',''),coalesce(p_params->>'decision','comment'),p_params->>'reviewer','central',orb.generation);
  return jsonb_build_object('data',result);
 end if;
 return jsonb_build_object('error','invalid_action');
end;$$;
revoke all on function public.idp_central_login(text),public.idp_central_call(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.idp_central_login(text),public.idp_central_call(text,text,jsonb) to service_role;
