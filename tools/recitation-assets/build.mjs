#!/usr/bin/env node
/**
 * The two pictures and sounds of « Écouter » that ship in the app (D103, finishings of
 * 3 December 2026), made from nothing:
 *
 *  - assets/recitations/seals/<reciter>.png: the lock screen's artwork of each voice, rendered from
 *    the SVG the app's code draws (src/ui/reciter-seal-artwork.ts; the SVG files are written by
 *    `UPDATE_SEAL_ARTWORK=1 npx jest seal-artwork`), with rsvg-convert (librsvg, LGPL, run as a
 *    separate program: nothing of it is copied into the picture). manifest.json keeps the
 *    fingerprint of each SVG and PNG; the test of the artwork checks them.
 *  - assets/recitations/silence.m4a: ten seconds of digital silence (AAC, mono), played while the
 *    person says the verse back, so that iOS keeps the app awake when the phone is locked.
 *    Made by ffmpeg's lavfi `anullsrc` (no recording).
 *
 *   node tools/recitation-assets/build.mjs           writes the PNG files, the manifest, the silence
 *   node tools/recitation-assets/build.mjs --verify  fails if a PNG or the manifest is out of date
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SEALS = path.join(ROOT, 'assets/recitations/seals');
const SILENCE = path.join(ROOT, 'assets/recitations/silence.m4a');
const PIXELS = 600;
const SILENCE_SECONDS = 10;

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const verify = process.argv.includes('--verify');

const ids = readdirSync(SEALS)
  .filter((name) => name.endsWith('.svg'))
  .map((name) => name.slice(0, -'.svg'.length))
  .sort();

const manifest = {};
const problems = [];
for (const id of ids) {
  const svg = readFileSync(path.join(SEALS, `${id}.svg`));
  const png = path.join(SEALS, `${id}.png`);
  if (!verify) {
    execFileSync('rsvg-convert', [
      '--width',
      String(PIXELS),
      '--height',
      String(PIXELS),
      '--format',
      'png',
      '--output',
      png,
      path.join(SEALS, `${id}.svg`),
    ]);
  }
  if (!existsSync(png)) {
    problems.push(`${id}.png is missing`);
    continue;
  }
  manifest[id] = { svgSha256: sha256(svg), pngSha256: sha256(readFileSync(png)) };
}

const manifestFile = path.join(SEALS, 'manifest.json');
const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
if (verify) {
  if (readFileSync(manifestFile, 'utf8') !== manifestText)
    problems.push('manifest.json is out of date');
  if (!existsSync(SILENCE)) problems.push('silence.m4a is missing');
  if (problems.length > 0) {
    console.error(`${problems.join('\n')}\nRun: node tools/recitation-assets/build.mjs`);
    process.exit(1);
  }
  console.log(`${ids.length} seals and the silence are up to date.`);
} else {
  writeFileSync(manifestFile, manifestText);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=r=22050:cl=mono',
    '-t',
    String(SILENCE_SECONDS),
    '-c:a',
    'aac',
    '-b:a',
    '24k',
    '-map_metadata',
    '-1',
    '-fflags',
    '+bitexact',
    '-flags:a',
    '+bitexact',
    SILENCE,
  ]);
  console.log(`Wrote ${ids.length} seals, manifest.json and silence.m4a.`);
}
