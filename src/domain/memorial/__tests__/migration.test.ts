/**
 * The server's table of the pages of each hizb (supabase/migrations/20261128180000_memorial_khatma.sql)
 * says what the app's structure says: a page counts in the same hizb on both sides.
 */
import { STRUCTURE } from '../../quran/test-support/quran-test-kit';

// The project compiles without Node's type definitions: the two functions needed are typed here.
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

const MIGRATION = readFileSync(
  resolve(
    expect.getState().testPath ?? '',
    '../../../../../supabase/migrations/20261128180000_memorial_khatma.sql',
  ),
  'utf8',
);

it('has the 60 hizb with the pages of the app', () => {
  const block = /insert into private\.hizb_pages[^;]*;/s.exec(MIGRATION)?.[0] ?? '';
  const rows = [...block.matchAll(/\((\d+), (\d+), (\d+)\)/g)].map((m) => ({
    hizb: Number(m[1]),
    firstPage: Number(m[2]),
    lastPage: Number(m[3]),
  }));
  expect(rows).toEqual(STRUCTURE.hizbPageRanges().map((range) => ({ ...range })));
});
