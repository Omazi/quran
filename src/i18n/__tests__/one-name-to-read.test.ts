/**
 * One name to read (owner's decision of 4 December 2026, audit A à Z, question 5 and défaut 23):
 * the home button said « Lire et arroser », the Coran tab's « Reprendre page 245 », for the same
 * action. Now « Reprendre page N » everywhere, in the three languages: the home's words are the
 * Coran tab's, letter for letter. And in the reader's bar the short « pages » under « 3 sur 5 »
 * is said whole to VoiceOver, its unit included, with the Arabic plural forms (défaut 24).
 */
import { createPluralRules } from '../plural-rules';
import { resources, type AppLanguage } from '../resources';

const LANGUAGES: readonly AppLanguage[] = ['fr', 'en', 'ar'];

function interpolate(text: string, values: Record<string, number | string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => String(values[key]));
}

describe('one name to read, « Reprendre page N »', () => {
  it.each(LANGUAGES)('the home says what the Coran tab says (%s)', (language) => {
    const home = resources[language].home as { actions: { resume: string } };
    const reader = resources[language].reader as {
      contents: { resume: { action: string } };
    };
    expect(home.actions.resume).toBe(reader.contents.resume.action);
    expect(interpolate(home.actions.resume, { page: 245 })).toContain('245');
  });

  it('says it in French as the owner wrote it', () => {
    const home = resources.fr.home as { actions: { resume: string } };
    expect(interpolate(home.actions.resume, { page: 245 })).toBe('Reprendre page 245');
  });
});

describe('the reader’s count of the day, short on screen, whole for VoiceOver (défaut 24)', () => {
  const WORD_OF_PAGES: Readonly<Record<AppLanguage, RegExp>> = {
    fr: /pages?/,
    en: /pages?/,
    // صفحة، صفحتان، صفحات
    ar: /صفح/,
  };

  it.each(LANGUAGES)('fits one short word under the figures (%s)', (language) => {
    const reader = resources[language].reader as { today: { caption: string } };
    expect(reader.today.caption).toMatch(WORD_OF_PAGES[language]);
    expect(reader.today.caption.split(' ')).toHaveLength(1);
  });

  it.each(LANGUAGES)(
    'says the count, its unit and the goal, at 0, 1, 2, 3, 11, 100 (%s)',
    (language) => {
      const reader = resources[language].reader as { today: Record<string, string> };
      const rules = createPluralRules(language);
      for (const count of [0, 1, 2, 3, 11, 100]) {
        const form = reader.today[`spoken_${rules.select(count)}`] ?? reader.today.spoken_other;
        expect(form).toBeDefined();
        const said = interpolate(form!, { count, goal: 5 });
        expect(said).toMatch(WORD_OF_PAGES[language]);
        expect(said).toContain('5');
      }
    },
  );
});
