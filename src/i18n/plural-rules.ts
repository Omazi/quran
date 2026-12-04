/**
 * The plural rules of the three languages of the app (CLDR cardinal rules), for engines that have
 * no `Intl.PluralRules`. Hermes on iPhone has none: i18next then falls back to a two-form rule
 * (`one` / `other`) and Arabic never gets its `_few` and `_many` texts (D105).
 */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export type PluralRule = {
  select: (count: number) => PluralCategory;
  resolvedOptions: () => { pluralCategories: PluralCategory[] };
};

const ARABIC_FEW_FROM = 3;
const ARABIC_FEW_TO = 10;
const ARABIC_MANY_FROM = 11;
const ARABIC_MANY_TO = 99;
const ARABIC_CYCLE = 100;
const MILLION = 1_000_000;

function arabic(count: number): PluralCategory {
  if (count === 0) return 'zero';
  if (count === 1) return 'one';
  if (count === 2) return 'two';
  const rest = count % ARABIC_CYCLE;
  if (rest >= ARABIC_FEW_FROM && rest <= ARABIC_FEW_TO) return 'few';
  if (rest >= ARABIC_MANY_FROM && rest <= ARABIC_MANY_TO) return 'many';
  return 'other';
}

/** French: 0 and 1 (and 1.5) are singular; whole millions take `many` (CLDR 42). */
function french(count: number): PluralCategory {
  if (count >= 0 && count < 2) return 'one';
  if (Number.isInteger(count) && count !== 0 && count % MILLION === 0) return 'many';
  return 'other';
}

function english(count: number): PluralCategory {
  return count === 1 ? 'one' : 'other';
}

interface LanguageRule {
  select: (count: number) => PluralCategory;
  categories: PluralCategory[];
}

const ARABIC: LanguageRule = {
  select: arabic,
  categories: ['zero', 'one', 'two', 'few', 'many', 'other'],
};
const FRENCH: LanguageRule = { select: french, categories: ['one', 'many', 'other'] };
const ENGLISH: LanguageRule = { select: english, categories: ['one', 'other'] };

function ruleOf(language: string): LanguageRule {
  const base = language.split(/[-_]/)[0]?.toLowerCase();
  if (base === 'ar') return ARABIC;
  if (base === 'fr') return FRENCH;
  return ENGLISH;
}

/** The cardinal plural rule of a language ("ar", "fr-FR"...); other languages get `en`'s. */
export function createPluralRules(language: string): PluralRule {
  const rule = ruleOf(language);
  return {
    select: (count) => rule.select(Math.abs(count)),
    resolvedOptions: () => ({ pluralCategories: [...rule.categories] }),
  };
}

/**
 * Makes `Intl.PluralRules` exist when the engine lacks it (or lacks Arabic), before i18next asks
 * for it. Ordinals are not used by the app: they all read `other`.
 */
export function ensurePluralRules(): void {
  const intl = Intl as unknown as { PluralRules?: new (locale: string) => PluralRule };
  try {
    if (
      intl.PluralRules &&
      new intl.PluralRules('ar').resolvedOptions().pluralCategories.length > 2
    )
      return;
  } catch {
    // The engine has the constructor but not the language: fill in below.
  }
  class FallbackPluralRules {
    private readonly rule: PluralRule;
    constructor(locale: string, options?: { type?: 'cardinal' | 'ordinal' }) {
      this.rule =
        options?.type === 'ordinal'
          ? { select: () => 'other', resolvedOptions: () => ({ pluralCategories: ['other'] }) }
          : createPluralRules(locale);
    }
    select(count: number): PluralCategory {
      return this.rule.select(count);
    }
    resolvedOptions() {
      return this.rule.resolvedOptions();
    }
  }
  Reflect.set(Intl, 'PluralRules', FallbackPluralRules);
}
