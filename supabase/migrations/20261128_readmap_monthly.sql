-- Monthly reports, additive; existing weekly records stay intact.
create table public.readmap_monthly_reports (
 awardee_id uuid not null references public.awardees(id) on delete restrict,
 month_start date not null check(extract(day from month_start)=1),
 created_at timestamptz not null default now(),
 submitted_at timestamptz,
 no_reading boolean not null default false,
 primary key(awardee_id,month_start),
 check(submitted_at is not null or not no_reading)
);
create table public.readmap_monthly_items (
 id uuid primary key default gen_random_uuid(),
 awardee_id uuid not null,
 month_start date not null,
 book_id uuid not null references public.readmap_books(id) on delete restrict,
 input_mode text not null check(input_mode in ('rentang','jumlah')),
 from_page integer check(from_page between 1 and 20000),
 to_page integer check(to_page between 1 and 20000),
 pages_read integer not null check(pages_read between 1 and 20000),
 insight text not null check(length(trim(insight)) between 8 and 2000),
 application text not null default '' check(length(application)<=2000),
 evidence_paths text[] not null default '{}' check(cardinality(evidence_paths)<=3),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(awardee_id,month_start) references public.readmap_monthly_reports(awardee_id,month_start) on delete restrict,
 unique(awardee_id,month_start,book_id),
 check((input_mode='rentang' and from_page is not null and to_page is not null and to_page>=from_page and pages_read=to_page-from_page+1) or (input_mode='jumlah' and from_page is null and to_page is null))
);
alter table public.readmap_monthly_reports enable row level security;
alter table public.readmap_monthly_items enable row level security;
revoke all on public.readmap_monthly_reports,public.readmap_monthly_items from public,anon,authenticated;
grant select,insert,update on public.readmap_monthly_reports,public.readmap_monthly_items to authenticated;
grant all on public.readmap_monthly_reports,public.readmap_monthly_items to service_role;
create policy readmap_month_owner_read on public.readmap_monthly_reports for select to authenticated using(awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid())));
create policy readmap_month_owner_insert on public.readmap_monthly_reports for insert to authenticated with check(awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid())) and month_start=date_trunc('month',now() at time zone 'Asia/Makassar')::date and submitted_at is null);
create policy readmap_month_owner_submit on public.readmap_monthly_reports for update to authenticated using(awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid())) and submitted_at is null and month_start=date_trunc('month',now() at time zone 'Asia/Makassar')::date) with check(awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid())) and month_start=date_trunc('month',now() at time zone 'Asia/Makassar')::date and submitted_at is not null);
create policy readmap_month_items_read on public.readmap_monthly_items for select to authenticated using(awardee_id in(select awardee_id from public.readmap_memberships where user_id=(select auth.uid())));
create policy readmap_month_items_insert on public.readmap_monthly_items for insert to authenticated with check(exists(select 1 from public.readmap_monthly_reports h where h.awardee_id=readmap_monthly_items.awardee_id and h.month_start=readmap_monthly_items.month_start and h.submitted_at is null and h.month_start=date_trunc('month',now() at time zone 'Asia/Makassar')::date));
create policy readmap_month_items_update on public.readmap_monthly_items for update to authenticated using(exists(select 1 from public.readmap_monthly_reports h where h.awardee_id=readmap_monthly_items.awardee_id and h.month_start=readmap_monthly_items.month_start and h.submitted_at is null and h.month_start=date_trunc('month',now() at time zone 'Asia/Makassar')::date)) with check(exists(select 1 from public.readmap_monthly_reports h where h.awardee_id=readmap_monthly_items.awardee_id and h.month_start=readmap_monthly_items.month_start and h.submitted_at is null and h.month_start=date_trunc('month',now() at time zone 'Asia/Makassar')::date));
create function private.readmap_month_item_guard() returns trigger language plpgsql set search_path='' as $$
declare sent timestamptz;
begin
 if tg_op='UPDATE' and (new.awardee_id,new.month_start,new.book_id,new.id) is distinct from (old.awardee_id,old.month_start,old.book_id,old.id) then raise exception 'Identitas laporan tidak dapat diubah';end if;
 if not exists(select 1 from public.readmap_books where id=new.book_id and awardee_id=new.awardee_id) then raise exception 'Buku bukan milik Awardee';end if;
 select submitted_at into sent from public.readmap_monthly_reports where awardee_id=new.awardee_id and month_start=new.month_start for update;
 if not found or sent is not null then raise exception 'Laporan tidak tersedia atau sudah dikirim';end if;
 if (select auth.uid()) is not null and exists(select 1 from unnest(new.evidence_paths) p where split_part(p,'/',1)<>(select auth.uid())::text) then raise exception 'Bukti tidak sesuai pemilik';end if;
 new.updated_at=now();return new;
end;$$;
create trigger readmap_month_item_guard before insert or update on public.readmap_monthly_items for each row execute function private.readmap_month_item_guard();
create function private.readmap_month_submit_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.awardee_id,new.month_start,new.created_at) is distinct from (old.awardee_id,old.month_start,old.created_at) or old.submitted_at is not null or new.submitted_at is null then raise exception 'Laporan tidak dapat diubah';end if;
 if new.no_reading = exists(select 1 from public.readmap_monthly_items where awardee_id=new.awardee_id and month_start=new.month_start) then raise exception 'Isi bacaan atau kirim laporan nihil';end if;
 new.submitted_at=now();return new;
end;$$;
create trigger readmap_month_submit_guard before update on public.readmap_monthly_reports for each row execute function private.readmap_month_submit_guard();
