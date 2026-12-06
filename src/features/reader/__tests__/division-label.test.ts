import { quranStructure } from '@/data/quran';
import { getTranslator, initI18n, type AppLanguage } from '@/i18n';

import {
  divisionLabel,
  divisionMarginGlyph,
  hizbQuartersRead,
  resumeMarker,
} from '../division-label';

initI18n('fr');
const t = (language: AppLanguage) => getTranslator(language, 'reader');

describe('divisionLabel: the words of the margin of the Hafs mushaf (D93, owner, 2 December 2026)', () => {
  it('names a quarter, a half and three quarters of the hizb as the Arabic margin does', () => {
    const ar = t('ar');
    expect(divisionLabel(ar, { mark: 'quarter', juz: 13, hizb: 25 })).toBe('ربع الحزب\u00a025');
    expect(divisionLabel(ar, { mark: 'half', juz: 13, hizb: 25 })).toBe('نصف الحزب\u00a025');
    expect(divisionLabel(ar, { mark: 'threeQuarters', juz: 13, hizb: 25 })).toBe(
      'ثلاثة أرباع الحزب\u00a025',
    );
    expect(divisionLabel(ar, { mark: 'hizb', juz: 13, hizb: 26 })).toBe('الحزب\u00a026');
    expect(divisionLabel(ar, { mark: 'juz', juz: 14, hizb: 27 })).toBe('الجزء\u00a014');
  });

  it('writes « ¼ » for a quarter passed in French and English, no composition « Juz · Hizb · ¼ »', () => {
    expect(divisionLabel(t('fr'), { mark: 'quarter', juz: 13, hizb: 25 })).toBe(
      '¼ du hizb\u00a025',
    );
    expect(divisionLabel(t('fr'), { mark: 'half', juz: 13, hizb: 25 })).toBe('½ du hizb\u00a025');
    expect(divisionLabel(t('fr'), { mark: 'threeQuarters', juz: 13, hizb: 25 })).toBe(
      '¾ du hizb\u00a025',
    );
    expect(divisionLabel(t('fr'), { mark: 'hizb', juz: 13, hizb: 26 })).toBe('Hizb\u00a026');
    expect(divisionLabel(t('fr'), { mark: 'juz', juz: 14, hizb: 27 })).toBe('Juz\u00a014');
    expect(divisionLabel(t('en'), { mark: 'quarter', juz: 13, hizb: 25 })).toBe(
      '¼ of hizb\u00a025',
    );
    expect(divisionLabel(t('en'), { mark: 'juz', juz: 14, hizb: 27 })).toBe('Juz\u00a014');
  });

  it('says the fraction in words for VoiceOver', () => {
    expect(divisionLabel(t('fr'), { mark: 'quarter', juz: 13, hizb: 25 }, 'spoken')).toBe(
      'Un quart du hizb 25',
    );
    expect(divisionLabel(t('en'), { mark: 'threeQuarters', juz: 13, hizb: 25 }, 'spoken')).toBe(
      'Three quarters of hizb 25',
    );
    expect(divisionLabel(t('ar'), { mark: 'half', juz: 13, hizb: 25 }, 'spoken')).toBe(
      'نصف الحزب 25',
    );
  });

  it('has no eighth: every one of the 240 margin marks has a label in the three languages', () => {
    for (let quarter = 1; quarter <= 240; quarter += 1) {
      const start = quranStructure.quarterStart(quarter);
      for (const language of ['fr', 'en', 'ar'] as const) {
        const label = divisionLabel(t(language), start);
        expect(label).not.toMatch(/⅛|⅜|⅝|⅞|ثمن|أثمان|eighth|huitième/i);
        expect(label).toContain(String(start.mark === 'juz' ? start.juz : start.hizb));
      }
    }
  });
});

describe('divisionMarginGlyph: the short sign beside a notch of the margin', () => {
  it('is the fraction passed for a quarter, a half and three quarters; nothing at a hizb or juz start', () => {
    expect(divisionMarginGlyph('quarter')).toBe('¼');
    expect(divisionMarginGlyph('half')).toBe('½');
    expect(divisionMarginGlyph('threeQuarters')).toBe('¾');
    expect(divisionMarginGlyph('hizb')).toBeNull();
    expect(divisionMarginGlyph('juz')).toBeNull();
  });
});

describe('resumeMarker: the last margin mark passed where the reading resumes', () => {
  it('is the quarter of hizb 25 on page 245 (12:77 opens the second quarter, on page 244)', () => {
    const marker = resumeMarker(quranStructure, 245);
    expect(marker).toMatchObject({ mark: 'quarter', hizb: 25, juz: 13 });
  });

  it('is the juz at the very first page', () => {
    expect(resumeMarker(quranStructure, 1)).toMatchObject({ mark: 'juz', juz: 1, hizb: 1 });
  });
});

describe('hizbQuartersRead: how much of a hizb the khatma holds, quarter by quarter', () => {
  const range = quranStructure.hizbPageRange(25);
  const pages = (from: number, to: number) =>
    new Set(Array.from({ length: to - from + 1 }, (_, index) => from + index));

  it('is 0 with nothing read', () => {
    expect(hizbQuartersRead(quranStructure, new Set(), 25)).toBe(0);
  });

  it('counts a quarter once every page it covers is read, in order from the start', () => {
    // Quarter 1 of hizb 25 runs from 12:53 (page 242) to 12:76 (page 244).
    expect(hizbQuartersRead(quranStructure, pages(242, 243), 25)).toBe(0);
    expect(hizbQuartersRead(quranStructure, pages(242, 244), 25)).toBe(1);
  });

  it('does not count a later quarter while an earlier one is missing', () => {
    const read = pages(245, range.lastPage);
    expect(hizbQuartersRead(quranStructure, read, 25)).toBe(0);
  });

  it('is 4 once the whole hizb is read', () => {
    expect(hizbQuartersRead(quranStructure, pages(range.firstPage, range.lastPage), 25)).toBe(4);
  });

  it('refuses a hizb that does not exist', () => {
    expect(() => hizbQuartersRead(quranStructure, new Set(), 61)).toThrow(RangeError);
  });
});
