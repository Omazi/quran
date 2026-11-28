/**
 * The Quran font shipped with the app must be the verified file, unmodified, and must have a
 * glyph for every character the app gives it: the Uthmani text as the Quran font draws it
 * (`quranDisplayText`, D52), the verse marks and the space before them. The font's character map
 * (cmap) is read here directly from the file: no font library is needed.
 */
/* global __dirname -- Jest runs this file as CommonJS */
import { describe, expect, it } from '@jest/globals';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  AMIRI_QURAN_SUBSTITUTIONS,
  END_OF_AYAH,
  quranDisplayText,
  SAJDA_LINE,
} from '../../../src/ui/quran-display';

const ROOT = resolve(__dirname, '../../..');
const FONT_PATH = resolve(ROOT, 'assets/fonts/AmiriQuran-Regular.ttf');
const LICENCE_PATH = resolve(ROOT, 'assets/fonts/AmiriQuran-OFL.txt');
const UTHMANI_PATH = resolve(ROOT, 'assets/data/verses/uthmani.json');

/**
 * SHA-256 of 400Regular/AmiriQuran_400Regular.ttf in the npm package
 * @expo-google-fonts/amiri-quran 0.4.1 (Amiri Quran 1.003; see assets/fonts/NOTICE.txt).
 */
const VERIFIED_FONT_SHA256 = '6814dda5c41a412ce873da0551b11fa924d01f79592e6294b702911e49b9d3a6';

const WINDOWS_PLATFORM = 3;
const UNICODE_BMP_ENCODING = 1;
const SEGMENT_MAPPING_FORMAT = 4;
const LAST_SEGMENT_END = 0xffff;

function tableOffset(font, tag) {
  const tableCount = font.readUInt16BE(4);
  for (let index = 0; index < tableCount; index += 1) {
    const record = 12 + index * 16;
    if (font.toString('latin1', record, record + 4) === tag) return font.readUInt32BE(record + 8);
  }
  throw new Error(`The font has no ${tag} table`);
}

/** Code points (U+0000..U+FFFF) that the font maps to a real glyph: cmap, format 4. */
function mappedCodePoints(font) {
  const cmap = tableOffset(font, 'cmap');
  const subtableCount = font.readUInt16BE(cmap + 2);
  let subtable = null;
  for (let index = 0; index < subtableCount; index += 1) {
    const record = cmap + 4 + index * 8;
    const isUnicodeBmp =
      font.readUInt16BE(record) === WINDOWS_PLATFORM &&
      font.readUInt16BE(record + 2) === UNICODE_BMP_ENCODING;
    if (isUnicodeBmp) subtable = cmap + font.readUInt32BE(record + 4);
  }
  if (subtable === null || font.readUInt16BE(subtable) !== SEGMENT_MAPPING_FORMAT) {
    throw new Error('The font has no Unicode character map in format 4');
  }

  const segmentCount = font.readUInt16BE(subtable + 6) / 2;
  const endCodes = subtable + 14;
  const startCodes = endCodes + segmentCount * 2 + 2;
  const idDeltas = startCodes + segmentCount * 2;
  const idRangeOffsets = idDeltas + segmentCount * 2;

  const mapped = new Set();
  for (let segment = 0; segment < segmentCount; segment += 1) {
    const end = font.readUInt16BE(endCodes + segment * 2);
    const start = font.readUInt16BE(startCodes + segment * 2);
    const delta = font.readUInt16BE(idDeltas + segment * 2);
    const rangeOffsetAt = idRangeOffsets + segment * 2;
    const rangeOffset = font.readUInt16BE(rangeOffsetAt);
    for (let code = start; code <= end && code < LAST_SEGMENT_END; code += 1) {
      const glyph =
        rangeOffset === 0
          ? (code + delta) & 0xffff
          : font.readUInt16BE(rangeOffsetAt + rangeOffset + (code - start) * 2);
      if (glyph !== 0) mapped.add(code);
    }
  }
  return mapped;
}

const hex = (codePoint) => `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;

describe('Quran font — the shipped file is the verified one, unmodified (D52)', () => {
  const font = readFileSync(FONT_PATH);

  it('has the checksum of Amiri Quran 1.003 as the npm package ships it', () => {
    expect(createHash('sha256').update(font).digest('hex')).toBe(VERIFIED_FONT_SHA256);
  });

  it('allows embedding without restriction (OS/2 fsType is 0), as the notice says', () => {
    expect(font.readUInt16BE(tableOffset(font, 'OS/2') + 8)).toBe(0);
  });

  it('travels with the full text of its licence, the SIL Open Font License 1.1', () => {
    const licence = readFileSync(LICENCE_PATH, 'utf8');
    expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(licence).toContain('The Amiri Quran Project Authors');
  });

  it('is the only Quran font: the King Fahd font, whose licence was unclear, is gone', () => {
    expect(existsSync(resolve(ROOT, 'assets/fonts/KFGQPC-HAFS-Uthmanic-Script-v0.18.ttf'))).toBe(
      false,
    );
  });
});

describe('Quran font — every character the app gives it has a glyph', () => {
  const mapped = mappedCodePoints(readFileSync(FONT_PATH));
  const verses = Object.values(JSON.parse(readFileSync(UTHMANI_PATH, 'utf8'))).flat();
  const codePointsOf = (texts) =>
    new Set(texts.flatMap((text) => [...text].map((c) => c.codePointAt(0))));
  const stored = codePointsOf(verses);
  const shown = codePointsOf(verses.map(quranDisplayText));

  it('the character map is really read: a letter is there, a Chinese character is not', () => {
    expect(mapped.size).toBe(266);
    expect(mapped.has(0x0627)).toBe(true); // alif
    expect(mapped.has(0x4e00)).toBe(false); // 一: no Chinese in an Arabic font
  });

  it('the stored text lacks exactly one glyph in this font: the open tanwin with damma', () => {
    expect(verses).toHaveLength(6236);
    expect(stored.size).toBe(72);
    const missing = [...stored].filter((codePoint) => !mapped.has(codePoint)).map(hex);
    expect(missing).toEqual(['U+065E']);
  });

  it('no character of the 6236 verses, as shown, is missing from the font', () => {
    const missing = [...shown].filter((codePoint) => !mapped.has(codePoint)).map(hex);
    expect(missing).toEqual([]);
  });

  it('the substituted signs are gone from the text shown, and their replacements are there', () => {
    for (const [from, to] of Object.entries(AMIRI_QURAN_SUBSTITUTIONS)) {
      expect(shown.has(from.codePointAt(0))).toBe(false);
      expect(shown.has(to.codePointAt(0))).toBe(true);
    }
    // The line over a word of prostration is left out (it would fall on the line above).
    expect(stored.has(SAJDA_LINE.codePointAt(0))).toBe(true);
    expect(shown.has(SAJDA_LINE.codePointAt(0))).toBe(false);
  });

  it('the verse mark and the space before it have their glyphs', () => {
    // END OF AYAH, the ten Arabic-Indic digits, the no-break space the reader puts before a mark.
    const marks = [END_OF_AYAH, ...'٠١٢٣٤٥٦٧٨٩', '\u00A0'].map((c) => c.codePointAt(0));
    expect(marks.filter((codePoint) => !mapped.has(codePoint)).map(hex)).toEqual([]);
  });
});
