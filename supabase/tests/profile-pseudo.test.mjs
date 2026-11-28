// The pseudo of a profile (supabase/migrations/20261128120000_profile_pseudo.sql), run for real on
// PostgreSQL 17 (embedded-postgres) after every migration before it, in the order Supabase
// applies them. Actors (harness.mjs): omar, sarah, mustapha, taghread (permanent accounts with a
// profile), anon (signed-out visitor), NEW (a new permanent account without a profile yet), and
// `asAnonymous` for the anonymous account of a phone.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  startDb,
  U,
  MIGRATION,
  SYNC_MIGRATION,
  SYNC_DEVICE_MIGRATION,
  GENDER_MIGRATION,
  ANONYMOUS_MIGRATION,
  PSEUDO_MIGRATION,
} from './harness.mjs';

let db;
before(async () => {
  db = await startDb({
    migrations: [
      MIGRATION,
      SYNC_MIGRATION,
      SYNC_DEVICE_MIGRATION,
      GENDER_MIGRATION,
      ANONYMOUS_MIGRATION,
      PSEUDO_MIGRATION,
    ],
  });
  process.stdout.write(`# PostgreSQL ${db.version}; migrations ${db.migration}\n`);
});
after(async () => {
  await db?.stop();
});

const t = (name, fn) => it(name, () => db.tx(fn));
const NEW = '00000000-0000-4000-8000-0000000000e1';
const PATTERN = /^[a-z][a-z0-9._]{2,19}$/;

/** Gives omar the pseudo `omar` (through the function, as the app does). */
const omarTakes = (w, pseudo = 'omar') =>
  w.omar.q(`select public.save_my_profile('Omar', $1)`, [pseudo]);

describe('the column', () => {
  t('is empty for existing accounts', async (w) => {
    assert.equal((await w.omar.one(`select pseudo from public.profiles`)).pseudo, null);
  });

  t('accepts a to z, 0 to 9, "." and "_", a letter first, 3 to 20 (the check)', async (w) => {
    for (const good of ['omar', 'omar.b', 'omar_27', 'abc', 'a'.repeat(20)]) {
      await w.su(`update public.profiles set pseudo = $2 where id = $1`, [U.omar, good]);
    }
    for (const bad of [
      'om',
      'a'.repeat(21),
      'Omar',
      '1omar',
      '.omar',
      'omar-b',
      'om ar',
      'omär',
      'عمر',
      '',
    ]) {
      // Each statement has its own savepoint (harness.mjs): a refused one ends nothing.
      await assert.rejects(
        () => w.su(`update public.profiles set pseudo = $2 where id = $1`, [U.omar, bad]),
        (e) => e.code === '23514',
        bad,
      );
    }
  });

  t('is unique whatever the case (the index on lower(pseudo))', async (w) => {
    await w.su(`update public.profiles set pseudo = 'omar' where id = $1`, [U.omar]);
    await assert.rejects(
      () => w.su(`update public.profiles set pseudo = 'omar' where id = $1`, [U.sarah]),
      (e) => e.code === '23505',
    );
  });

  t('nobody changes it directly: only save_my_profile() does', async (w) => {
    await w.omar.denied(`update public.profiles set pseudo = 'omar' where id = $1`, [U.omar]);
    await w.su(`insert into auth.users (id) values ($1)`, [NEW]);
    await w
      .as(NEW)
      .denied(
        `insert into public.profiles (id, display_name, pseudo) values ($1, 'Nour', 'nour')`,
        [NEW],
      );
  });

  t('the owner still reads it on their own row', async (w) => {
    await omarTakes(w);
    assert.equal((await w.omar.one(`select pseudo from public.profiles`)).pseudo, 'omar');
    assert.deepEqual(
      await w.sarah.rows(`select pseudo from public.profiles where id = $1`, [U.omar]),
      [],
    );
  });
});

describe('check_pseudo(p)', () => {
  const check = (who, p) => who.one(`select public.check_pseudo($1) as s`, [p]).then((r) => r.s);

  t('available, taken, invalid or reserved', async (w) => {
    await omarTakes(w);
    assert.equal(await check(w.sarah, 'sarah.b'), 'available');
    assert.equal(await check(w.sarah, 'omar'), 'taken');
    assert.equal(await check(w.sarah, 'om'), 'invalid');
    assert.equal(await check(w.sarah, 'omar-b'), 'invalid');
    assert.equal(await check(w.sarah, 'admin'), 'reserved');
    assert.equal(await check(w.sarah, 'jannatuk'), 'reserved');
  });

  t('the case does not matter; one’s own pseudo is available to oneself', async (w) => {
    await omarTakes(w);
    assert.equal(await check(w.sarah, 'OMAR'), 'taken');
    assert.equal(await check(w.omar, 'omar'), 'available');
  });

  t('a null or empty pseudo is invalid, not an error', async (w) => {
    assert.equal(await check(w.sarah, null), 'invalid');
    assert.equal(await check(w.sarah, ''), 'invalid');
  });

  t('is refused to anonymous accounts and to signed-out visitors', async (w) => {
    await w
      .asAnonymous('omar')
      .raises(`select public.check_pseudo('omar')`, [], 'permanent_account_required');
    await w.anon.denied(`select public.check_pseudo('omar')`);
  });

  t(
    '30 checks a minute per account, then too_many_pseudo_checks; others are not slowed',
    async (w) => {
      for (let i = 0; i < 30; i += 1) await check(w.sarah, `sarah${i}`);
      await w.sarah.raises(`select public.check_pseudo('sarah99')`, [], 'too_many_pseudo_checks');
      assert.equal(await check(w.mustapha, 'mustapha'), 'available');
    },
  );

  t('the count is kept where nobody can read or change it', async (w) => {
    await check(w.sarah, 'sarah.b');
    await w.sarah.denied(`select * from private.pseudo_checks`);
    await w.sarah.denied(`delete from private.pseudo_checks`);
    await w.sarah.denied(`select * from private.reserved_pseudos`);
  });
});

describe('suggest_pseudos(base, word)', () => {
  const suggest = (who, base, word) =>
    who
      .one(`select public.suggest_pseudos($1, $2) as s`, [base, word ?? 'jardin'])
      .then((r) => r.s);

  t('three free pseudos, valid, none taken nor reserved, all different', async (w) => {
    await omarTakes(w);
    const found = await suggest(w.sarah, 'omar');
    assert.equal(found.length, 3);
    assert.equal(new Set(found).size, 3);
    for (const p of found) {
      assert.match(p, PATTERN);
      assert.ok(p.startsWith('omar'), p);
      assert.equal(
        await w.sarah.one(`select public.check_pseudo($1) as s`, [p]).then((r) => r.s),
        'available',
      );
    }
  });

  t(
    'the word comes in the person’s language; a word that is not a to z falls back to jardin',
    async (w) => {
      assert.ok((await suggest(w.sarah, 'omar', 'jannah')).includes('omar.jannah'));
      assert.ok((await suggest(w.sarah, 'omar', 'جنة')).includes('omar.jardin'));
    },
  );

  t('a long base is shortened so that every suggestion fits in 20 characters', async (w) => {
    const found = await suggest(w.sarah, 'maximilianoalessandro');
    assert.equal(found.length, 3);
    for (const p of found) assert.match(p, PATTERN);
  });

  t('nothing to build on: no suggestion', async (w) => {
    assert.deepEqual(await suggest(w.sarah, '123'), []);
    assert.deepEqual(await suggest(w.sarah, 'عمر'), []);
  });

  t('is refused to anonymous accounts', async (w) => {
    await w
      .asAnonymous('omar')
      .raises(`select public.suggest_pseudos('omar')`, [], 'permanent_account_required');
  });
});

describe('save_my_profile(name, pseudo)', () => {
  t('creates the profile of a new account with its first name and pseudo', async (w) => {
    await w.su(`insert into auth.users (id) values ($1)`, [NEW]);
    await w.as(NEW).q(`select public.save_my_profile('نور', 'nour')`);
    const row = await w.as(NEW).one(`select display_name, pseudo from public.profiles`);
    assert.deepEqual(row, { display_name: 'نور', pseudo: 'nour' });
  });

  t('changes them later (the pseudo can be changed at any time), in small letters', async (w) => {
    await omarTakes(w);
    await w.omar.q(`select public.save_my_profile('Omar B', 'Omar.B')`);
    const row = await w.omar.one(`select display_name, pseudo from public.profiles`);
    assert.deepEqual(row, { display_name: 'Omar B', pseudo: 'omar.b' });
    assert.equal(
      await w.sarah.one(`select public.check_pseudo('omar') as s`).then((r) => r.s),
      'available',
    );
  });

  t('refuses a taken, reserved or invalid pseudo with its own code', async (w) => {
    await omarTakes(w);
    await w.sarah.raises(`select public.save_my_profile('Sarah', 'OMAR')`, [], 'pseudo_taken');
    await w.sarah.raises(
      `select public.save_my_profile('Sarah', 'support')`,
      [],
      'pseudo_reserved',
    );
    await w.sarah.raises(`select public.save_my_profile('Sarah', 'sa')`, [], 'pseudo_invalid');
    await w.sarah.raises(`select public.save_my_profile('Sarah', null)`, [], 'pseudo_invalid');
  });

  t('refuses a first name with the codes of the profile rules', async (w) => {
    await w.sarah.raises(
      `select public.save_my_profile($1, 'sarah')`,
      ['x'.repeat(31)],
      'name_too_long',
    );
    await w.sarah.raises(`select public.save_my_profile('  ', 'sarah')`, [], 'name_empty');
  });

  t(
    'a pseudo taken between the check and the saving is pseudo_taken (the unique index)',
    async (w) => {
      await omarTakes(w);
      // Imitates the race: the check sees the pseudo as free, the index does not.
      await w.su(`
      create or replace function private.pseudo_status(p_pseudo text, p_me uuid)
      returns text language sql stable security definer set search_path = '' as $$ select 'available' $$`);
      await w.sarah.raises(`select public.save_my_profile('Sarah', 'omar')`, [], 'pseudo_taken');
    },
  );

  t('is refused to anonymous accounts and to signed-out visitors', async (w) => {
    await w
      .asAnonymous('omar')
      .raises(`select public.save_my_profile('Omar', 'omar')`, [], 'permanent_account_required');
    await w.anon.denied(`select public.save_my_profile('Omar', 'omar')`);
  });
});

describe('what the migration leaves as it was', () => {
  t(
    'the other functions answer as before (list_friends, the display name by the table)',
    async (w) => {
      await omarTakes(w);
      const [friend] = await w.sarah.rows(`select * from public.list_friends()`);
      assert.equal(friend.display_name, 'Omar');
      await w.omar.q(`update public.profiles set display_name = 'Omar B' where id = $1`, [U.omar]);
    },
  );

  t('the reserved names are the same as the app’s (src/domain/account/pseudo.ts)', async (w) => {
    const rows = await w.suRows(`select pseudo from private.reserved_pseudos order by pseudo`);
    const fs = await import('node:fs');
    const source = fs.readFileSync(
      new URL('../../src/domain/account/pseudo.ts', import.meta.url),
      'utf8',
    );
    const block = source.slice(source.indexOf('RESERVED_PSEUDOS'), source.indexOf(']);'));
    const app = [...block.matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort();
    assert.deepEqual(
      rows.map((r) => r.pseudo),
      app,
    );
  });
});
