/**
 * A number never goes to the next line apart from its word (D120, bug of TestFlight
 * 20261206.291: « Al-Baqarah, verset 75 · Page » then « 11 » alone, in the juz list). In the texts
 * of the reader and of Mémoriser, the space between a word and a number, on either side of the
 * number, is a no-break space: « Page 11 », « verset 75 », « 3 pages sur 5 », « الصفحة 245 »
 * (typography.md › Supporting Dynamic Type: the line breaks elsewhere; the precedent of
 * `lone-words.test.ts`).
 *
 * Two kinds of text are left as they are: what VoiceOver says (`…spoken…`, the size's value: speech
 * has no line),
 * and « Reprendre page N » / « Commencer page N », whose words the home's card says too, the same
 * (`one-name-to-read.test.ts`; the home's texts are not this change's to touch).
 */
import { resources, type AppLanguage } from '../resources';

const LANGUAGES: readonly AppLanguage[] = ['fr', 'en', 'ar'];
const NAMESPACES = ['reader', 'memorize'] as const;

/** The placeholders that always hold a number. (`step` is a number in one text, a name in others.) */
const NUMBERS = [
  'page',
  'verse',
  'juz',
  'hizb',
  'n',
  'total',
  'goal',
  'count',
  'percent',
  'right',
  'number',
  'minutes',
];
const NUMBER = `(?:\\{\\{(?:${NUMBERS.join('|')})\\}\\}|\\p{Nd}+)`;
const WORD_THEN_NUMBER = new RegExp(`\\p{L} ${NUMBER}`, 'u');
const NUMBER_THEN_WORD = new RegExp(`${NUMBER} \\p{L}`, 'u');

function textsOf(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) =>
    textsOf(child, path === '' ? key : `${path}.${key}`),
  );
}

function isLeftAsItIs(key: string): boolean {
  return (
    key.toLowerCase().includes('spoken') ||
    key === 'textSize.value' ||
    key.startsWith('contents.resume.')
  );
}

const TEXTS = LANGUAGES.flatMap((language) =>
  NAMESPACES.flatMap((namespace) =>
    textsOf((resources[language] as Record<string, unknown>)[namespace], '')
      .filter(([key]) => !isLeftAsItIs(key))
      .map(([key, text]): [string, string] => [`${language}:${namespace}:${key}`, text]),
  ),
);

describe('a number stays with its word', () => {
  it('reads texts of the three languages', () => {
    expect(TEXTS.length).toBeGreaterThan(250);
  });

  it('ties « Page 11 » in the juz list, in the three languages', () => {
    for (const language of LANGUAGES) {
      const text = textsOf((resources[language] as Record<string, unknown>).reader, '').find(
        ([key]) => key === 'contents.juz.start',
      )?.[1];
      expect(text).toMatch(/ \{\{page\}\}$/u);
    }
  });

  it.each(TEXTS)('%s ties its numbers to their words', (_key, text) => {
    expect(text).not.toMatch(WORD_THEN_NUMBER);
    expect(text).not.toMatch(NUMBER_THEN_WORD);
  });
});
