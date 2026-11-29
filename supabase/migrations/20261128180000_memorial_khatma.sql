-- « Lire pour un défunt » (docs/design/lire-pour-un-defunt, approved by the owner on 28 November
-- 2026; docs/DECISIONS.md D59): a khatma that relatives share for a person who has died. The rules
-- are those of src/domain/memorial (memorial.ts, progress.ts): changing one means changing the other.
--
-- What it adds, nothing else:
-- 1. private.hizb_pages: the first and last page of each of the 60 hizb (the app's structure,
--    assets/data/structure.json; checked against it by src/domain/memorial/__tests__/migration.test.ts).
-- 2. memorial_khatmas, memorial_readers, memorial_shares: a khatma, who reads in it (with the name
--    the khatma shows), and its 60 hizb with who holds each and the pages read.
-- 3. Row level security: a khatma and its rows are seen by its readers only. No client writes a
--    row directly: everything goes through the functions below, which check the rules.
-- 4. create_memorial_khatma(name, gender, reader_name): the khatma, its 60 free hizb, its creator
--    as first reader, an invitation code; join_memorial_khatma(code, reader_name): joins by the
--    code (anyone with the code may join: the rule the mockup says clearly);
--    take_memorial_hizbs(khatma, hizbs): takes the free ones among them; record_memorial_page(khatma,
--    page, day): a page counted in the caller's hizb, once, and the khatma complete on the day its
--    last page is read.
--
-- Open questions of the mockup (README, question 7), not decided here: an account required to
-- join, removing a reader, closing the khatma, freeing a part left unread. A limit on the attempts
-- at codes, as invite_attempts does for friends, is to add before the codes go public.
-- NOT APPLIED to the project: to be read, then applied after 20261124230000_social.sql (it uses
-- the roles and auth.uid() of Supabase only).

-- 1. The pages of each hizb.
create table private.hizb_pages (
  hizb smallint primary key check (hizb between 1 and 60),
  first_page smallint not null check (first_page between 1 and 604),
  last_page smallint not null check (last_page between first_page and 604)
);
insert into private.hizb_pages (hizb, first_page, last_page) values
  (1, 1, 11),
  (2, 11, 21),
  (3, 22, 31),
  (4, 32, 41),
  (5, 42, 51),
  (6, 51, 62),
  (7, 62, 72),
  (8, 72, 81),
  (9, 82, 92),
  (10, 92, 101),
  (11, 102, 112),
  (12, 112, 121),
  (13, 121, 131),
  (14, 132, 141),
  (15, 142, 150),
  (16, 151, 161),
  (17, 162, 172),
  (18, 173, 181),
  (19, 182, 192),
  (20, 192, 201),
  (21, 201, 211),
  (22, 212, 221),
  (23, 222, 231),
  (24, 231, 241),
  (25, 242, 251),
  (26, 252, 261),
  (27, 262, 272),
  (28, 272, 281),
  (29, 282, 292),
  (30, 292, 301),
  (31, 302, 312),
  (32, 312, 321),
  (33, 322, 331),
  (34, 332, 341),
  (35, 342, 351),
  (36, 352, 361),
  (37, 362, 371),
  (38, 371, 381),
  (39, 382, 391),
  (40, 392, 401),
  (41, 402, 413),
  (42, 413, 421),
  (43, 422, 431),
  (44, 431, 441),
  (45, 442, 451),
  (46, 451, 461),
  (47, 462, 471),
  (48, 472, 481),
  (49, 482, 491),
  (50, 491, 502),
  (51, 502, 513),
  (52, 513, 521),
  (53, 522, 531),
  (54, 531, 541),
  (55, 542, 552),
  (56, 553, 561),
  (57, 562, 571),
  (58, 572, 581),
  (59, 582, 591),
  (60, 591, 604);

-- 2. The tables.
create table public.memorial_khatmas (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  deceased_name text not null check (char_length(deceased_name) between 1 and 40
    and deceased_name = btrim(deceased_name)),
  deceased_gender text not null check (deceased_gender in ('male', 'female')),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_on date not null default current_date,
  completed_on date,
  created_at timestamptz not null default now()
);
comment on table public.memorial_khatmas is
  'A khatma read by relatives for a person who has died (D59). Written through functions only.';

create table public.memorial_readers (
  khatma_id uuid not null references public.memorial_khatmas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (khatma_id, user_id)
);

create table public.memorial_shares (
  khatma_id uuid not null references public.memorial_khatmas (id) on delete cascade,
  hizb smallint not null check (hizb between 1 and 60),
  reader_id uuid,
  pages_read smallint[] not null default '{}',
  last_read_on date,
  primary key (khatma_id, hizb),
  foreign key (khatma_id, reader_id) references public.memorial_readers (khatma_id, user_id)
    on delete set null (reader_id)
);
create index memorial_readers_user_idx on public.memorial_readers (user_id);

-- 3. Who sees what: the readers of a khatma, and nobody else.
create function private.is_memorial_reader(p_khatma uuid) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memorial_readers r
    where r.khatma_id = p_khatma and r.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_memorial_reader(uuid) from public;
grant execute on function private.is_memorial_reader(uuid) to authenticated;

alter table public.memorial_khatmas enable row level security;
alter table public.memorial_readers enable row level security;
alter table public.memorial_shares enable row level security;

create policy memorial_khatmas_read on public.memorial_khatmas for select to authenticated
  using (private.is_memorial_reader(id));
create policy memorial_readers_read on public.memorial_readers for select to authenticated
  using (private.is_memorial_reader(khatma_id));
create policy memorial_shares_read on public.memorial_shares for select to authenticated
  using (private.is_memorial_reader(khatma_id));

revoke all on public.memorial_khatmas, public.memorial_readers, public.memorial_shares
  from anon, authenticated;
grant select on public.memorial_khatmas, public.memorial_readers, public.memorial_shares
  to authenticated;

-- 4. The functions.
create function private.new_memorial_code() returns text
  language plpgsql volatile set search_path = ''
as $$
declare
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(letters, 1 + floor(random() * length(letters))::int, 1);
    end loop;
    exit when not exists (select 1 from public.memorial_khatmas k where k.invite_code = code);
  end loop;
  return code;
end;
$$;

create function public.create_memorial_khatma(
  p_name text, p_gender text, p_reader_name text
) returns public.memorial_khatmas
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  made public.memorial_khatmas;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.memorial_khatmas (invite_code, deceased_name, deceased_gender, created_by)
  values (private.new_memorial_code(), regexp_replace(btrim(p_name), '\s+', ' ', 'g'), p_gender, me)
  returning * into made;
  insert into public.memorial_readers (khatma_id, user_id, display_name)
  values (made.id, me, btrim(p_reader_name));
  insert into public.memorial_shares (khatma_id, hizb)
  select made.id, h from generate_series(1, 60) as h;
  return made;
end;
$$;

create function public.join_memorial_khatma(p_code text, p_reader_name text) returns uuid
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  found uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select k.id into found from public.memorial_khatmas k where k.invite_code = upper(btrim(p_code));
  if found is null then
    raise exception 'memorial_not_found' using errcode = 'P0002';
  end if;
  insert into public.memorial_readers (khatma_id, user_id, display_name)
  values (found, me, btrim(p_reader_name))
  on conflict (khatma_id, user_id) do nothing;
  return found;
end;
$$;

create function public.take_memorial_hizbs(p_khatma uuid, p_hizbs smallint[]) returns smallint[]
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  taken smallint[];
begin
  if not private.is_memorial_reader(p_khatma) then
    raise exception 'not_a_reader' using errcode = '42501';
  end if;
  if exists (select 1 from public.memorial_khatmas k where k.id = p_khatma and k.completed_on is not null) then
    raise exception 'khatma_complete' using errcode = 'P0001';
  end if;
  with changed as (
    update public.memorial_shares s set reader_id = me
    where s.khatma_id = p_khatma and s.hizb = any (p_hizbs) and s.reader_id is null
    returning s.hizb
  )
  select coalesce(array_agg(hizb order by hizb), '{}') into taken from changed;
  if cardinality(taken) = 0 and not exists (
    select 1 from public.memorial_shares s
    where s.khatma_id = p_khatma and s.hizb = any (p_hizbs) and s.reader_id = me
  ) then
    raise exception 'part_taken' using errcode = 'P0001';
  end if;
  return taken;
end;
$$;

create function public.record_memorial_page(p_khatma uuid, p_page smallint, p_day date)
  returns boolean
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  changed int;
begin
  if not private.is_memorial_reader(p_khatma) then
    raise exception 'not_a_reader' using errcode = '42501';
  end if;
  if p_page < 1 or p_page > 604 then
    raise exception 'page out of range' using errcode = '22003';
  end if;
  update public.memorial_shares s
  set pages_read = array(select unnest(s.pages_read || p_page) order by 1),
      last_read_on = p_day
  from private.hizb_pages h
  where s.khatma_id = p_khatma and s.reader_id = me and h.hizb = s.hizb
    and p_page between h.first_page and h.last_page
    and not (p_page = any (s.pages_read));
  get diagnostics changed = row_count;
  if changed > 0 and not exists (
    select 1 from public.memorial_shares s join private.hizb_pages h on h.hizb = s.hizb
    where s.khatma_id = p_khatma
      and cardinality(s.pages_read) < h.last_page - h.first_page + 1
  ) then
    update public.memorial_khatmas k set completed_on = p_day
    where k.id = p_khatma and k.completed_on is null;
  end if;
  return changed > 0;
end;
$$;

revoke all on function public.create_memorial_khatma(text, text, text) from public, anon;
revoke all on function public.join_memorial_khatma(text, text) from public, anon;
revoke all on function public.take_memorial_hizbs(uuid, smallint[]) from public, anon;
revoke all on function public.record_memorial_page(uuid, smallint, date) from public, anon;
revoke all on function private.new_memorial_code() from public;
grant execute on function public.create_memorial_khatma(text, text, text) to authenticated;
grant execute on function public.join_memorial_khatma(text, text) to authenticated;
grant execute on function public.take_memorial_hizbs(uuid, smallint[]) to authenticated;
grant execute on function public.record_memorial_page(uuid, smallint, date) to authenticated;
