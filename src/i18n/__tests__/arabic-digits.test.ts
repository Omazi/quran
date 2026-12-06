/**
 * One kind of digit in the Arabic of the app: Western (0 to 9), as everywhere else in Arabic
 * (D95: « chiffres latins dans les repères arabes »; the figures are interpolated as such). A
 * sentence that mixed them read « الخطوة 3 من ٥ » on the Mémoriser screens (finitions of the A-to-Z
 * audit, D110). The percent sign stays the Arabic one, « ٪ », as the rest of the app writes it.
 */
import { resources } from '../resources';

const ARABIC_INDIC_DIGIT = /[٠-٩]/;

/**
 * Strings that show a verse mark on purpose, as the mushaf prints it: the sample verse of the
 * onboarding's phonetics page (« الفاتحة · ١ »), a Quran preview, not a sentence of the interface.
 */
const VERSE_MARKS = new Set(['onboarding:readsArabic.previewVerse']);

function walk(value: unknown, path: string, found: Map<string, string>) {
  if (typeof value === 'string') {
    found.set(path, value);
    return;
  }
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      walk(child, path === '' ? key : `${path}.${key}`, found);
    }
  }
}

function arabicStrings(): Map<string, string> {
  const found = new Map<string, string>();
  for (const [namespace, tree] of Object.entries(resources.ar)) {
    const inside = new Map<string, string>();
    walk(tree, '', inside);
    for (const [path, text] of inside) found.set(`${namespace}:${path}`, text);
  }
  return found;
}

describe('the digits of the Arabic texts', () => {
  it('writes no Arabic-Indic digit in a sentence of the interface', () => {
    const offenders = [...arabicStrings()]
      .filter(([key, text]) => ARABIC_INDIC_DIGIT.test(text) && !VERSE_MARKS.has(key))
      .map(([key, text]) => `${key}: ${text}`);
    expect(offenders).toEqual([]);
  });

  it('says « الخطوة 3 من 5 » with one kind of digit', () => {
    const memorize = resources.ar.memorize as {
      section: { detail: string };
      pick: { step: string };
    };
    expect(memorize.section.detail.replace('{{n}}', '3')).toMatch(/الخطوة\u00a03\u00a0من\u00a05$/u);
    expect(memorize.pick.step).toContain('من\u00a05');
  });
});
