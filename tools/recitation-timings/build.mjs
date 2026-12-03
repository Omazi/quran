/**
 * Builds the word timings of the reciters (D102, docs/specs/recitations.md, rule 7).
 *
 *   node tools/recitation-timings/build.mjs --from <folder of the quran-align release>
 *   node tools/recitation-timings/build.mjs --index-only
 *
 * `--index-only` rewrites only the index below from the folders already in assets (no release
 * needed). The QuranLab reciters (Maher Al-Muaiqly, Saad Al-Ghamdi, Yasser Al-Dosari, D102
 * « Données du 3 décembre ») are in the index but their files are not written here: they were
 * converted from QuranLab's dataset (CC BY 4.0) by the workflow fetch-data on GitHub's servers,
 * in the same compact format, and are never edited by hand (assets/recitation-timings/
 * NOTICE-quranlab.txt).
 *
 * Input: the JSON files of the quran-align release of 24 November 2016 by Collin Fair
 * (https://github.com/cpfair/quran-align, Releases; data under CC BY 4.0). Each file is checked
 * against the SHA-1 the release's README gives before it is read.
 *
 * Output:
 *   assets/recitation-timings/<reciter>/<SSS>.json   one compact file per reciter and surah
 *   src/data/audio/timing-files.generated.ts         one lazy `require` per file
 *
 * A compact verse is a flat list of groups of four whole numbers: first word, last word (from 1,
 * included), gap since the end of the group before (or since the start of the recording), length.
 * quran-align counts words from 0 and gives the word after the last one; the build turns that
 * into first and last word from 1.
 *
 * What is left out, and counted in the report: a run whose end comes before its start, a run that
 * starts before the end of the one before, or whose words go back. A verse without segments
 * keeps an empty list. Nothing else is changed.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import * as prettier from 'prettier';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT_DIR = join(ROOT, 'assets/recitation-timings');
const INDEX_FILE = join(ROOT, 'src/data/audio/timing-files.generated.ts');
const STRUCTURE_FILE = join(ROOT, 'assets/data/structure.json');
const UTHMANI_FILE = join(ROOT, 'assets/data/verses/uthmani.json');
const FORMAT = 1;

/** The release files kept, their SHA-1 from the release's README, and the reciter of the app. */
const SOURCES = [
  {
    file: 'Abdurrahmaan_As-Sudais_192kbps.json',
    sha1: '4315194bc88db14192201426fb4f6617bffac4ac',
    reciter: 'abdurrahman-as-sudais',
  },
  {
    file: 'Saood_ash-Shuraym_128kbps.json',
    sha1: '59fd80d144caa6fe79a917a8d1dddf18087b3bcc',
    reciter: 'saud-ash-shuraim',
  },
  {
    file: 'Alafasy_128kbps.json',
    sha1: '167bfc53255152aaf8c9a2e5e79c1160134c77a4',
    reciter: 'mishary-alafasy',
  },
  {
    file: 'Husary_64kbps.json',
    sha1: '8e7a24f66f98f176dfddf65b434643a6655c694d',
    reciter: 'mahmoud-khalil-al-husary',
  },
  {
    file: 'Minshawy_Murattal_128kbps.json',
    sha1: '2a24d42e7f3a018c56600fc4ddd580f214b20a39',
    reciter: 'muhammad-siddiq-al-minshawi',
  },
  {
    file: 'Abdul_Basit_Murattal_64kbps.json',
    sha1: '029e32d2cdc869e2f33ae86fd21214952d18f33d',
    reciter: 'abdul-basit-abdus-samad',
  },
];

/** Reciters whose files come from QuranLab, already in assets (see the header). */
const QURANLAB_RECITERS = ['maher-al-muaiqly', 'saad-al-ghamdi', 'yasser-ad-dosari'];

/**
 * The Sudais file of the release starts with the log of a crashed run of the aligner
 * ("Crashed Command ... returned non-zero exit status 1") before its JSON. The JSON after it is
 * complete (6,236 verses). Only that exact prefix is accepted; anything else stops the build.
 */
const KNOWN_LOG_PREFIX = '\nCrashed Command ';

function fail(message) {
  console.error(`recitation-timings: ${message}`);
  process.exit(1);
}

function readRelease(folder, { file, sha1 }) {
  const bytes = readFileSync(join(folder, file));
  const digest = createHash('sha1').update(bytes).digest('hex');
  if (digest !== sha1) fail(`${file}: SHA-1 ${digest}, expected ${sha1} (not the release file)`);
  let text = bytes.toString('utf8');
  if (text.startsWith(KNOWN_LOG_PREFIX)) {
    const start = text.indexOf('\n[{');
    if (start === -1) fail(`${file}: a crash log and no JSON after it`);
    text = text.slice(start + 1);
  }
  const verses = JSON.parse(text);
  if (!Array.isArray(verses)) fail(`${file}: not a list of verses`);
  return verses;
}

const isWhole = (value) => Number.isSafeInteger(value) && value >= 0;

/** Compact groups of one verse, and how many runs were left out. */
function compactVerse(segments) {
  const groups = [];
  let left = 0;
  let previousEnd = 0;
  let previousLastWord = 0;
  for (const segment of Array.isArray(segments) ? segments : []) {
    const [wordStart, wordAfter, startMs, endMs] = Array.isArray(segment) ? segment : [];
    const firstWord = wordStart + 1;
    const lastWord = wordAfter;
    const valid =
      [wordStart, wordAfter, startMs, endMs].every(isWhole) &&
      firstWord > previousLastWord &&
      lastWord >= firstWord &&
      startMs >= previousEnd &&
      endMs >= startMs;
    if (!valid) {
      left += 1;
      continue;
    }
    groups.push(firstWord, lastWord, startMs - previousEnd, endMs - startMs);
    previousEnd = endMs;
    previousLastWord = lastWord;
  }
  return { groups, left };
}

async function formatted(text, parser, filepath) {
  const options = (await prettier.resolveConfig(filepath)) ?? {};
  return prettier.format(text, { ...options, parser, filepath });
}

async function writeIndex(verseCounts) {
  const reciters = [...SOURCES.map(({ reciter }) => reciter), ...QURANLAB_RECITERS];
  for (const reciter of reciters) {
    for (let surah = 1; surah <= verseCounts.length; surah += 1) {
      const file = join(OUT_DIR, reciter, `${String(surah).padStart(3, '0')}.json`);
      if (!existsSync(file)) fail(`${file} is missing`);
    }
  }
  const loaders = reciters.map((reciter) => {
    const lines = verseCounts.map((_, index) => {
      const name = String(index + 1).padStart(3, '0');
      return `    () => require('../../../assets/recitation-timings/${reciter}/${name}.json'),`;
    });
    return `  '${reciter}': [\n${lines.join('\n')}\n  ],`;
  });
  const index = [
    '// Generated by tools/recitation-timings/build.mjs: do not edit.',
    '// Word timings: quran-align by Collin Fair, CC BY 4.0 (assets/recitation-timings/NOTICE.txt);',
    '// QuranLab, CC BY 4.0 (assets/recitation-timings/NOTICE-quranlab.txt).',
    "import type { ReciterId } from '@/domain/audio';",
    '',
    '/**',
    ' * One loader per surah (index 0 is surah 1) for each reciter with word timings. A `require`',
    ' * inside a function runs on the first call: a file is parsed when its surah is played.',
    ' */',
    'export const TIMING_FILES: Readonly<Partial<Record<ReciterId, readonly (() => unknown)[]>>> = {',
    ...loaders,
    '};',
    '',
  ].join('\n');
  writeFileSync(INDEX_FILE, await formatted(index, 'typescript', INDEX_FILE));
}

async function main() {
  const { values } = parseArgs({
    options: { from: { type: 'string' }, 'index-only': { type: 'boolean' } },
  });
  const structure = JSON.parse(readFileSync(STRUCTURE_FILE, 'utf8'));
  if (values['index-only']) {
    await writeIndex(structure.surahs.map(({ verseCount }) => verseCount));
    console.log(`index: ${SOURCES.length + QURANLAB_RECITERS.length} reciters`);
    return;
  }
  if (!values.from) fail('give the folder of the quran-align release with --from <folder>');

  const uthmani = JSON.parse(readFileSync(UTHMANI_FILE, 'utf8'));
  const verseCounts = structure.surahs.map(({ verseCount }) => verseCount);

  let totalBytes = 0;
  const report = [];

  for (const source of SOURCES) {
    const verses = readRelease(values.from, source);
    const bySurah = verseCounts.map((count) => Array.from({ length: count }, () => null));
    for (const entry of verses) {
      const surahVerses = bySurah[entry.surah - 1];
      if (surahVerses === undefined || !(entry.ayah >= 1 && entry.ayah <= surahVerses.length)) {
        fail(`${source.file}: verse ${entry.surah}:${entry.ayah} is not in the mushaf`);
      }
      surahVerses[entry.ayah - 1] = entry.segments;
    }

    let left = 0;
    let untimed = 0;
    let tooManyWords = 0;
    let bytes = 0;
    // Only the reciter's own folder is replaced: NOTICE.txt beside it is written by hand.
    const folder = join(OUT_DIR, source.reciter);
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    for (const [index, surahVerses] of bySurah.entries()) {
      const surah = index + 1;
      const compact = surahVerses.map((segments, verseIndex) => {
        const verse = compactVerse(segments);
        left += verse.left;
        if (verse.groups.length === 0) untimed += 1;
        const lastWord = verse.groups[verse.groups.length - 3] ?? 0;
        const shown = uthmani[String(surah)][verseIndex].split(' ').length;
        if (lastWord > shown) tooManyWords += 1;
        return verse.groups;
      });
      const name = `${String(surah).padStart(3, '0')}.json`;
      const path = join(folder, name);
      const json = JSON.stringify({
        format: FORMAT,
        reciter: source.reciter,
        surah,
        verses: compact,
      });
      const text = await formatted(json, 'json', path);
      writeFileSync(path, text);
      bytes += Buffer.byteLength(text);
    }
    totalBytes += bytes;
    report.push(
      `${source.reciter}: ${bytes} bytes; runs left out ${left}; verses without timings ` +
        `${untimed}; verses naming more words than the app's Uthmani text ${tooManyWords}`,
    );
  }

  await writeIndex(verseCounts);

  console.log(report.join('\n'));
  console.log(`total: ${totalBytes} bytes in ${SOURCES.length * verseCounts.length} files`);
}

await main();
