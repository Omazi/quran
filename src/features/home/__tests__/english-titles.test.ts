/**
 * The English titles of the home take one rule of capitals (D119): sentence case, as a sentence
 * is written. Apple's writing guide asks for one style per kind of element, used throughout
 * (writing.md › Best practices: « sentence case for all headlines »); most of these titles are
 * whole sentences (« Your garden is thirsty »), and the garden module's phrases already were
 * (« The water is spreading », « An orange tree is growing »). Buttons keep title case
 * (buttons.md › Content). French and Arabic are not touched.
 */
import en from '@/i18n/locales/en/home.json';

/** Every title the top of the home, or its cards over the garden, can show. */
const HOME_TITLES: readonly (readonly [string, string])[] = [
  ['title', en.title],
  ['firstDayTitle', en.firstDayTitle],
  ['waiting.title', en.waiting.title],
  ['growing.waterAdvances', en.growing.waterAdvances],
  ['thirst.title.thirsty', en.thirst.title.thirsty],
  ['thirst.title.wilting', en.thirst.title.wilting],
  ['thirst.title.dying', en.thirst.title.dying],
  ['dead.title', en.dead.title],
  ['complete.title', en.complete.title],
  ['notice.recovering.title', en.notice.recovering.title],
];

describe('the English titles of the home are in sentence case', () => {
  it.each(HOME_TITLES)('%s: « %s »', (_key, title) => {
    const words = title.split(/\s+/);
    expect(words[0]?.charAt(0)).toBe(words[0]?.charAt(0).toLocaleUpperCase('en'));
    const capitalised = words
      .slice(1)
      .filter((word) => word.charAt(0) !== word.charAt(0).toLocaleLowerCase('en'));
    expect(capitalised).toEqual([]);
  });
});
