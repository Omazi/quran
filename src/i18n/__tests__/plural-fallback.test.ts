/**
 * Audit defect 14 (D105): in Arabic the app showed "26 يوم متتالٍ" and "3 صفحة من 5" instead of
 * "26 يومًا متتاليًا" and "3 صفحات من 5". i18next picks the plural suffix with
 * `new Intl.PluralRules(language)`; when that is missing it silently falls back to a two-form rule
 * (`one` / `other`), so `_few` and `_many` are never chosen. Hermes on iPhone has no
 * `Intl.PluralRules` (see docs/DECISIONS.md D105), while Node, where the tests run, has it. These
 * tests therefore remove it before loading the i18n module, as the phone does.
 */
import { createPluralRules } from '../plural-rules';
import type { AppLanguage } from '../resources';

type I18nModule = typeof import('../index');

const COUNTS = [0, 1, 2, 3, 11, 26, 100] as const;

let original: typeof Intl.PluralRules | undefined;
let loaded: I18nModule;

function loadWithoutPluralRules(language: AppLanguage): I18nModule {
  let module!: I18nModule;
  jest.isolateModules(() => {
    // A fresh copy of the module, so the i18next instance and its plural cache start empty.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('../index') as I18nModule;
    module.initI18n(language);
  });
  return module;
}

beforeAll(() => {
  original = Intl.PluralRules;
  Reflect.deleteProperty(Intl, 'PluralRules');
  loaded = loadWithoutPluralRules('ar');
});

afterAll(() => {
  if (original !== undefined) Reflect.set(Intl, 'PluralRules', original);
});

describe('plurals without Intl.PluralRules (Hermes on iPhone)', () => {
  it('fills in the missing Intl.PluralRules when the translations start', () => {
    expect(typeof (Intl as { PluralRules?: unknown }).PluralRules).toBe('function');
  });

  it('chooses the Arabic form of the streak pill for 0, 1, 2, 3, 11, 26 and 100', () => {
    const t = loaded.getTranslator('ar', 'home');
    expect(COUNTS.map((count) => t('streakPill', { count }))).toEqual([
      '0 يوم متتالٍ',
      'يوم واحد متتالٍ',
      'يومان متتاليان',
      '3 أيام متتالية',
      '11 يومًا متتاليًا',
      '26 يومًا متتاليًا',
      '100 يوم متتالٍ',
    ]);
  });

  it('chooses the Arabic form of the pages of the day for 0, 1, 2, 3, 11, 26 and 100', () => {
    const t = loaded.getTranslator('ar', 'home');
    expect(COUNTS.map((count) => t('today.pages', { count, goal: 5 }))).toEqual([
      '0 صفحة من 5',
      'صفحة واحدة من 5',
      'صفحتان من 5',
      '3 صفحات من 5',
      '11 صفحة من 5',
      '26 صفحة من 5',
      '100 صفحة من 5',
    ]);
  });

  it('chooses the Arabic form of the days of the celebration for 0, 1, 2, 3, 11, 26 and 100', () => {
    const t = loaded.getTranslator('ar', 'gardens');
    expect(COUNTS.map((count) => t('celebration.daysSpoken', { count }))).toEqual([
      '0 يوم',
      'يوم واحد',
      'يومان',
      '3 أيام',
      '11 يومًا',
      '26 يومًا',
      '100 يوم',
    ]);
    expect(COUNTS.map((count) => t('celebration.days', { count }))).toEqual([
      'يوم',
      'يوم',
      'يومان',
      'أيام',
      'يومًا',
      'يومًا',
      'يوم',
    ]);
  });

  it('chooses the Arabic form of the garden counts (hizb, badges) for the same numbers', () => {
    const t = loaded.getTranslator('ar', 'gardens');
    expect(COUNTS.map((count) => t('card.hizb', { count }))).toEqual([
      '0 حزب من 60',
      'حزب واحد من 60',
      'حزبان من 60',
      '3 أحزاب من 60',
      '11 حزبًا من 60',
      '26 حزبًا من 60',
      '100 حزب من 60',
    ]);
    expect(COUNTS.map((count) => t('badges.count', { count }))).toEqual([
      'لا ختمات',
      'ختمة واحدة',
      'ختمتان',
      '3 ختمات',
      '11 ختمة',
      '26 ختمة',
      '100 ختمة',
    ]);
  });
});

describe('the fallback rule matches the engine rule where the engine has one', () => {
  it('gives the same category as Intl.PluralRules for fr, en and ar, for 0 to 1100 and round numbers', () => {
    const numbers = [...Array.from({ length: 1101 }, (_, n) => n), 100000, 1000000, 2000000];
    for (const language of ['fr', 'en', 'ar'] as const) {
      const real = new (original as typeof Intl.PluralRules)(language);
      const ours = createPluralRules(language);
      const different = numbers.filter((n) => ours.select(n) !== real.select(n));
      expect([language, different]).toEqual([language, []]);
      expect([...ours.resolvedOptions().pluralCategories].sort()).toEqual(
        [...real.resolvedOptions().pluralCategories].sort(),
      );
    }
  });
});
