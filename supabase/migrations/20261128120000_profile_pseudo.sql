-- The pseudo friends find a person by (docs/design/compte, states 17 to 21; decisions of the owner,
-- 28 November 2026): Latin letters only, in every language (a to z, 0 to 9, "." and "_", a letter
-- first, 3 to 20 characters), unique whatever the case, changeable at any time. Stored in small
-- letters. The rule is the same as src/domain/account/pseudo.ts (pseudoProblem, RESERVED_PSEUDOS):
-- changing one means changing the other.
--
-- What it adds, nothing else:
-- 1. profiles.pseudo, its check constraint and a unique index on lower(pseudo). Empty at first
--    (existing accounts, anonymous accounts); the app asks for it after a sign-up. No column grant:
--    it changes through save_my_profile() only, which turns the refusal of the index into
--    pseudo_taken.
-- 2. private.reserved_pseudos: names nobody may take, answered as "reserved" (shown as taken).
-- 3. check_pseudo(p): available, taken, invalid or reserved. Refused to signed-out visitors and
--    to anonymous accounts (anyone can make one without an address: the limit per account would
--    bound nothing), and limited to 30 calls per minute and per account, like search_profiles(),
--    so that nobody can list the pseudos that exist. Saying "taken" reveals that a pseudo exists:
--    that is what a public pseudo is.
-- 4. suggest_pseudos(base, word): three free pseudos made from a base (state 19), in one call,
--    counted like a check.
-- 5. save_my_profile(name, pseudo): creates or updates the caller's profile with the first name
--    and the pseudo, in one statement.
--
-- Later (not here): the pseudo in get_public_profiles() and the search of friends by exact pseudo.
-- NOT APPLIED to the project: to be read, then applied after 20261127120000_anonymous_accounts.sql
-- (it uses private.caller_is_anonymous()).

-- 1. The column.
alter table public.profiles
  add column pseudo text
    constraint profiles_pseudo_valid check (pseudo ~ '^[a-z][a-z0-9._]{2,19}$');
comment on column public.profiles.pseudo is
  'Unique (case ignored), a-z 0-9 . _, a letter first, 3 to 20; null until chosen. '
  'Changed through save_my_profile() only.';

-- The values are already small letters (the constraint), lower() keeps the uniqueness true even if
-- the constraint ever changes.
create unique index profiles_pseudo_lower_key on public.profiles (lower(pseudo))
  where pseudo is not null;

-- 2. Reserved names: the app's name, the roles people could mistake for the app, the name of God.
create table private.reserved_pseudos (
  pseudo text primary key constraint reserved_pseudos_small_letters check (pseudo = lower(pseudo))
);
insert into private.reserved_pseudos (pseudo) values
  ('jannatuk'), ('jannatouk'), ('jannah'), ('admin'), ('administrator'), ('administrateur'),
  ('root'), ('system'), ('support'), ('help'), ('aide'), ('contact'), ('info'), ('moderation'),
  ('moderator'), ('moderateur'), ('staff'), ('team'), ('equipe'), ('official'), ('officiel'),
  ('security'), ('securite'), ('quran'), ('coran'), ('allah'), ('null'), ('undefined'),
  ('anonymous'), ('anonyme');

-- 3. The checks of each account, to limit them (one row per check, kept one hour).
create table private.pseudo_checks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  checked_at timestamptz not null default now()
);
create index pseudo_checks_user_idx on private.pseudo_checks (user_id, checked_at);

revoke all on private.reserved_pseudos, private.pseudo_checks from public, anon, authenticated;

-- What a pseudo is for the caller: invalid, reserved, taken (by someone else) or available. The
-- caller's own pseudo is available to them.
create function private.pseudo_status(p_pseudo text, p_me uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_pseudo is null or p_pseudo !~ '^[a-z][a-z0-9._]{2,19}$' then 'invalid'
    when exists (select 1 from private.reserved_pseudos r where r.pseudo = p_pseudo) then 'reserved'
    when exists (
      select 1 from public.profiles p
      where lower(p.pseudo) = p_pseudo and p.id is distinct from p_me
    ) then 'taken'
    else 'available'
  end
$$;

-- The caller, once it is known to be a permanent account under its limit; counts one check.
create function private.count_pseudo_check()
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'not_authenticated';
  end if;
  if private.caller_is_anonymous() then
    raise exception 'permanent_account_required';
  end if;
  -- One check at a time per account, so that two at once cannot both slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended('pseudo_checks:' || v_me::text, 0));
  delete from private.pseudo_checks
  where user_id = v_me and checked_at < now() - interval '1 hour';
  if (select count(*) from private.pseudo_checks
      where user_id = v_me and checked_at > now() - interval '1 minute') >= 30 then
    raise exception 'too_many_pseudo_checks';
  end if;
  insert into private.pseudo_checks (user_id) values (v_me);
  return v_me;
end
$$;

create function public.check_pseudo(p_pseudo text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := private.count_pseudo_check();
begin
  return private.pseudo_status(lower(p_pseudo), v_me);
end
$$;

-- 4. Three free pseudos from a base ("omar" → omar_27, omar.jardin, omar.41). `p_word` is a short
-- word in Latin letters the app gives in the person's language (jardin, garden, jannah).
create function public.suggest_pseudos(p_base text, p_word text default 'jardin')
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := private.count_pseudo_check();
  v_base text := regexp_replace(lower(coalesce(p_base, '')), '[^a-z0-9._]', '', 'g');
  v_word text := lower(coalesce(p_word, ''));
  v_found text[] := '{}';
  v_suffix text;
  v_candidate text;
  v_try integer := 0;
begin
  v_base := regexp_replace(v_base, '^[^a-z]+', '');
  if v_base = '' then
    return v_found;
  end if;
  if v_word !~ '^[a-z]{1,8}$' then
    v_word := 'jardin';
  end if;
  while coalesce(array_length(v_found, 1), 0) < 3 and v_try < 30 loop
    v_try := v_try + 1;
    v_suffix := case
      when v_try = 1 then '_' || (10 + floor(random() * 90))::integer::text
      when v_try = 2 then '.' || v_word
      when v_try % 2 = 1 then '.' || (10 + floor(random() * 90))::integer::text
      else (100 + floor(random() * 900))::integer::text
    end;
    -- The base is shortened so that base and suffix fit in 20 characters, without a dot or an
    -- underscore left at its end.
    v_candidate := regexp_replace(left(v_base, 20 - char_length(v_suffix)), '[._]+$', '')
      || v_suffix;
    if v_candidate <> all (v_found)
       and private.pseudo_status(v_candidate, v_me) = 'available' then
      v_found := v_found || v_candidate;
    end if;
  end loop;
  return v_found;
end
$$;

-- 5. The first name and the pseudo, saved together (the profile step, and a change in the
-- settings). Machine codes: not_authenticated, permanent_account_required, the codes of
-- private.name_problem() (name_empty, name_too_long, ...), pseudo_invalid, pseudo_reserved,
-- pseudo_taken. A pseudo taken between the check and this call is refused by the unique index:
-- that refusal is said as pseudo_taken too.
create function public.save_my_profile(p_display_name text, p_pseudo text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_pseudo text := lower(p_pseudo);
  v_name_problem text := private.name_problem(p_display_name);
begin
  if v_me is null then
    raise exception 'not_authenticated';
  end if;
  if private.caller_is_anonymous() then
    raise exception 'permanent_account_required';
  end if;
  if v_name_problem is not null then
    raise exception '%', v_name_problem;
  end if;
  case private.pseudo_status(v_pseudo, v_me)
    when 'invalid' then raise exception 'pseudo_invalid';
    when 'reserved' then raise exception 'pseudo_reserved';
    when 'taken' then raise exception 'pseudo_taken';
    else null;
  end case;
  begin
    insert into public.profiles (id, display_name, pseudo)
    values (v_me, p_display_name, v_pseudo)
    on conflict (id) do update
      set display_name = excluded.display_name, pseudo = excluded.pseudo;
  exception when unique_violation then
    raise exception 'pseudo_taken';
  end;
end
$$;

-- Postgres gives EXECUTE to everyone on a new function: the three public ones to signed-in users
-- only (each refuses anonymous accounts itself), the private ones to nobody.
revoke all on function
  public.check_pseudo(text), public.suggest_pseudos(text, text),
  public.save_my_profile(text, text),
  private.pseudo_status(text, uuid), private.count_pseudo_check()
from public, anon, authenticated;
grant execute on function
  public.check_pseudo(text), public.suggest_pseudos(text, text),
  public.save_my_profile(text, text)
to authenticated;
