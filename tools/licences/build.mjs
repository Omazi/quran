#!/usr/bin/env node
/**
 * Builds the notices shown in the app (Réglages › Mentions et licences) from the notice files of
 * the repository, so that the page never says something the files do not (audit of
 * 27 November 2026, L4). The licences of MIT, BSD, Apache-2.0 and OFL ask that their notices go
 * with the app; the terms of Tanzil ask for its name and a link (shown by the page itself).
 *
 *   node tools/licences/build.mjs           writes src/features/settings/licence-notices.generated.ts
 *   node tools/licences/build.mjs --verify  fails if that file is not what this script writes
 *
 * Sources, in this order: the notice files below, then the packages the app ships (package.json
 * `dependencies`), each with the licence its package.json declares and the copyright line of its
 * licence file, read in node_modules. Nothing is written by hand in the output.
 *
 * Of a notice file, only its public blocks are shown: the lines between "--- Shown in the app ---"
 * and "--- End of what the app shows ---" (D121). They hold what a licence asks to show: the work,
 * its author, its licence and its text when asked, its source, and the changes made to a work
 * under CC BY. The rest of the file is the project's own record (where a file came from, what is
 * left to check, the decisions): never in the app. A notice file without a public block, or with
 * a block left open, stops the build. A licence text (`whole`) is shown entire.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUTPUT = 'src/features/settings/licence-notices.generated.ts';

/**
 * The notice files, each under its own heading (`id` names the heading's words): their public
 * blocks, or the whole file for a licence text (`whole`).
 */
const NOTICE_FILES = [
  { id: 'app', source: 'NOTICE.txt', title: 'Packages and the voice model' },
  { id: 'quranData', source: 'assets/data/NOTICE.txt', title: 'Quran text and layout' },
  { id: 'fonts', source: 'assets/fonts/NOTICE.txt', title: 'Fonts' },
  { id: 'garden3d', source: 'assets/models/garden/NOTICE.txt', title: 'The 3D garden' },
  { id: 'gardenPictures', source: 'assets/images/garden/NOTICE.txt', title: 'Garden pictures' },
  { id: 'sounds', source: 'assets/sounds/NOTICE.txt', title: 'Sounds' },
  {
    id: 'recitationTimings',
    source: 'assets/recitation-timings/NOTICE.txt',
    title: 'Word timings of the reciters (quran-align, CC BY 4.0)',
  },
  {
    id: 'recitationTimingsQuranLab',
    source: 'assets/recitation-timings/NOTICE-quranlab.txt',
    title: 'Word timings of three reciters (QuranLab, CC BY 4.0)',
  },
  {
    id: 'understanding',
    source: 'assets/understanding/NOTICE.txt',
    title: 'Meaning and tafsir of the sheet of a verse (QuranEnc, Tafsir Center, CC BY 4.0)',
  },
  {
    id: 'voiceModelLicence',
    source: 'modules/voice-capture/MODEL-LICENSE.txt',
    title: 'Apache License 2.0',
    whole: true,
  },
  {
    id: 'fontLicence',
    source: 'assets/fonts/AmiriQuran-OFL.txt',
    title: 'SIL Open Font License 1.1',
    whole: true,
  },
  {
    id: 'bsdLicence',
    source: 'node_modules/ieee754/LICENSE',
    title: 'BSD 3-Clause License (ieee754)',
    whole: true,
  },
];

const PUBLIC_START = '--- Shown in the app ---';
const PUBLIC_END = '--- End of what the app shows ---';

/** The public blocks of a notice file, joined by a blank line (see the top of this file). */
function publicPart(source, text) {
  const blocks = [];
  let open = null;
  for (const line of text.split('\n')) {
    if (line.trim() === PUBLIC_START) {
      if (open !== null) throw new Error(`${source}: a public block opens inside another`);
      open = [];
    } else if (line.trim() === PUBLIC_END) {
      if (open === null) throw new Error(`${source}: a public block ends without opening`);
      blocks.push(open.join('\n').trim());
      open = null;
    } else if (open !== null) {
      open.push(line);
    }
  }
  if (open !== null) throw new Error(`${source}: a public block is left open`);
  if (blocks.length === 0) throw new Error(`${source}: no public block ("${PUBLIC_START}")`);
  return blocks.map(reflow).join('\n\n');
}

/**
 * The lines cut at 100 characters joined again, so that the page's narrow column wraps them itself
 * (each line was broken in two on a phone). A line goes on the one before when that one ends
 * mid-sentence. A line ending with « . » or « : », a line that starts with a label (« Licence: »,
 * « Changes: »), a line indented by four spaces (a notice quoted as written) or a heading keeps its
 * own line; the dashes under a heading are dropped.
 */
function reflow(block) {
  const lines = [];
  for (const line of block.split('\n')) {
    const words = line.trim();
    if (/^-{3,}$/.test(words)) {
      if (lines.length > 0) lines[lines.length - 1].isEnded = true;
      continue;
    }
    const last = lines[lines.length - 1];
    const startsAlone =
      words === '' ||
      /^ {4,}\S/.test(line) ||
      /^[A-Z][A-Za-z' -]{0,30}:\s/.test(words) ||
      last === undefined ||
      last.isEnded ||
      last.words === '' ||
      /[.:]$/.test(last.words);
    if (startsAlone) lines.push({ words, isEnded: /^ {4,}\S/.test(line) });
    else last.words = `${last.words} ${words}`;
  }
  return lines.map((line) => line.words).join('\n');
}

const LICENCE_FILE = /^(licen[cs]e|copying)(\.(md|txt))?$/i;

function read(relative) {
  return readFileSync(path.join(ROOT, relative), 'utf8').replace(/\r\n/g, '\n').trimEnd();
}

/** The first copyright line of a package's licence file, or null. */
function copyrightOf(directory) {
  if (!existsSync(directory)) return null;
  const file = readdirSync(directory).find((name) => LICENCE_FILE.test(name));
  if (file === undefined) return null;
  const line = readFileSync(path.join(directory, file), 'utf8')
    .split('\n')
    .map((text) => text.trim())
    .find((text) => /copyright/i.test(text) && /\d{4}|\(c\)|©/i.test(text));
  return line ?? null;
}

function packagesNotice() {
  const manifest = JSON.parse(read('package.json'));
  const names = Object.keys(manifest.dependencies ?? {}).sort();
  const lines = [
    'The packages of the app, each with its licence and the copyright line of its licence file.',
    'The permission notice of the MIT licence is given above, under "Packages and the voice model".',
    '',
  ];
  for (const name of names) {
    const directory = path.join(ROOT, 'node_modules', name);
    const packageFile = path.join(directory, 'package.json');
    if (!existsSync(packageFile)) throw new Error(`${name} is not installed: run npm install`);
    const declared = JSON.parse(readFileSync(packageFile, 'utf8')).license ?? 'not declared';
    const copyright = copyrightOf(directory);
    lines.push(`${name}: ${declared}${copyright === null ? '' : `. ${copyright}`}`);
  }
  return lines.join('\n');
}

function build() {
  const notices = NOTICE_FILES.map(({ id, source, title, whole = false }) => ({
    id,
    source,
    title,
    text: whole ? read(source) : publicPart(source, read(source)),
  }));
  notices.push({
    id: 'packages',
    source: 'package.json',
    title: 'Packages of the app',
    text: packagesNotice(),
  });
  return [
    '// Generated by tools/licences/build.mjs from the notice files of the repository: do not edit.',
    '// Run `npm run licences:build` after changing a notice or a dependency.',
    '',
    'export interface LicenceNotice {',
    '  /** Names the heading of the notice (settings.json, `licences.notices`). */',
    '  readonly id: string;',
    '  /** The file of the repository it is copied from. */',
    '  readonly source: string;',
    '  /** The heading in English, when no translation names it. */',
    '  readonly title: string;',
    '  readonly text: string;',
    '}',
    '',
    `export const LICENCE_NOTICES: readonly LicenceNotice[] = ${JSON.stringify(notices, null, 2)};`,
    '',
  ].join('\n');
}

const output = build();
const target = path.join(ROOT, OUTPUT);
if (process.argv.includes('--verify')) {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (current !== output) {
    console.error(`${OUTPUT} is out of date: run npm run licences:build`);
    process.exit(1);
  }
  console.log(`${OUTPUT} is up to date.`);
} else {
  writeFileSync(target, output);
  console.log(`Wrote ${OUTPUT}.`);
}
