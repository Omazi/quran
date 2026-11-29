// « Lire pour un défunt » (supabase/migrations/20261128180000_memorial_khatma.sql, D59), run for
// real on PostgreSQL 17 (embedded-postgres) after the social migration. Actors (harness.mjs):
// omar makes the khatma, sarah joins it with the code, mustapha never does, anon is signed out.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startDb, MIGRATION, MEMORIAL_MIGRATION } from './harness.mjs';

let db;
before(async () => {
  db = await startDb({ migrations: [MIGRATION, MEMORIAL_MIGRATION] });
  process.stdout.write(`# PostgreSQL ${db.version}\n`);
});
after(async () => {
  await db?.stop();
});

const t = (name, fn) => it(name, () => db.tx(fn));

async function make(w) {
  const k = await w.omar.one(
    `select * from public.create_memorial_khatma('  Abdallah  ', 'male', 'Omar')`,
  );
  return k;
}

describe('a khatma for a person who has died', () => {
  t('is made with its 60 free hizb, its creator as reader and a code', async (w) => {
    const k = await make(w);
    assert.equal(k.deceased_name, 'Abdallah');
    assert.match(k.invite_code, /^[A-HJ-NP-Z2-9]{6}$/);
    const shares = await w.omar.rows(`select * from public.memorial_shares where khatma_id = $1`, [
      k.id,
    ]);
    assert.equal(shares.length, 60);
    assert.ok(shares.every((s) => s.reader_id === null));
  });

  t('is seen by its readers only', async (w) => {
    const k = await make(w);
    assert.equal((await w.mustapha.rows(`select * from public.memorial_khatmas`)).length, 0);
    assert.equal((await w.mustapha.rows(`select * from public.memorial_shares`)).length, 0);
    await w.anon.fails(`select * from public.memorial_khatmas`, [], '42501');
    await w.sarah.q(`select public.join_memorial_khatma($1, 'Sarah')`, [
      k.invite_code.toLowerCase(),
    ]);
    assert.equal((await w.sarah.rows(`select * from public.memorial_khatmas`)).length, 1);
    assert.equal((await w.sarah.rows(`select * from public.memorial_readers`)).length, 2);
  });

  t('is never written directly by a client', async (w) => {
    const k = await make(w);
    await w.omar.fails(
      `update public.memorial_khatmas set completed_on = current_date`,
      [],
      '42501',
    );
    await w.omar.fails(
      `update public.memorial_shares set reader_id = $1 where khatma_id = $2`,
      ['00000000-0000-4000-8000-000000000001', k.id],
      '42501',
    );
    await w.omar.fails(`delete from public.memorial_readers`, [], '42501');
  });

  t('refuses a code that does not exist, and signed-out visitors', async (w) => {
    await w.sarah.fails(`select public.join_memorial_khatma('ZZZZZZ', 'Sarah')`, [], 'P0002');
    await w.anon.fails(`select public.create_memorial_khatma('A', 'male', 'X')`, [], '42501');
  });
});

describe('the parts and the pages', () => {
  t(
    'a hizb taken by one reader cannot be taken by another; a stranger takes nothing',
    async (w) => {
      const k = await make(w);
      await w.sarah.q(`select public.join_memorial_khatma($1, 'Sarah')`, [k.invite_code]);
      const taken = await w.omar.one(`select public.take_memorial_hizbs($1, '{33,34}') as h`, [
        k.id,
      ]);
      assert.deepEqual(taken.h, [33, 34]);
      await w.sarah.fails(`select public.take_memorial_hizbs($1, '{33,34}')`, [k.id], 'P0001');
      await w.mustapha.fails(`select public.take_memorial_hizbs($1, '{1}')`, [k.id], '42501');
    },
  );

  t('a page counts once, in the reader’s own hizb only', async (w) => {
    const k = await make(w);
    await w.omar.q(`select public.take_memorial_hizbs($1, '{33}')`, [k.id]);
    const first = await w.omar.one(
      `select public.record_memorial_page($1, 322::smallint, '2026-11-20') as c`,
      [k.id],
    );
    assert.equal(first.c, true);
    const again = await w.omar.one(
      `select public.record_memorial_page($1, 322::smallint, '2026-11-21') as c`,
      [k.id],
    );
    assert.equal(again.c, false);
    const outside = await w.omar.one(
      `select public.record_memorial_page($1, 1::smallint, '2026-11-21') as c`,
      [k.id],
    );
    assert.equal(outside.c, false);
    const share = await w.omar.one(
      `select * from public.memorial_shares where khatma_id = $1 and hizb = 33`,
      [k.id],
    );
    assert.deepEqual(share.pages_read, [322]);
    await w.omar.fails(
      `select public.record_memorial_page($1, 605::smallint, '2026-11-21')`,
      [k.id],
      '22003',
    );
  });

  t(
    'the last page of the khatma completes it on that day, and nothing more can be taken',
    async (w) => {
      const k = await make(w);
      const all = Array.from({ length: 60 }, (_, i) => i + 1).join(',');
      await w.omar.q(`select public.take_memorial_hizbs($1, '{${all}}')`, [k.id]);
      await w.su(
        `update public.memorial_shares s set pages_read = array(select generate_series(h.first_page::int, h.last_page::int)::smallint)
       from private.hizb_pages h where s.khatma_id = $1 and h.hizb = s.hizb and s.hizb < 60`,
        [k.id],
      );
      await w.su(
        `update public.memorial_shares s set pages_read = array(select generate_series(h.first_page::int, h.last_page::int - 1)::smallint)
       from private.hizb_pages h where s.khatma_id = $1 and h.hizb = s.hizb and s.hizb = 60`,
        [k.id],
      );
      assert.equal(
        (await w.omar.one(`select completed_on from public.memorial_khatmas`)).completed_on,
        null,
      );
      await w.omar.q(`select public.record_memorial_page($1, 604::smallint, '2026-11-28')`, [k.id]);
      const done = await w.omar.one(`select completed_on::text as d from public.memorial_khatmas`);
      assert.equal(done.d, '2026-11-28');
      await w.omar.fails(`select public.take_memorial_hizbs($1, '{1}')`, [k.id], 'P0001');
    },
  );
});
