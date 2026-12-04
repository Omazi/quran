/**
 * Audit of 3 December 2026 (D105): a word alone on its line ("t'attend", "nue", "eau",
 * "aujourd'hui", the end of a title of the presentation). The words stay the same; a no-break
 * space ties the last words of a text (or the phrase a title is meant to break before) together,
 * so the line breaks before the phrase, not inside it (typography.md › Supporting Dynamic Type
 * and the wrap of the validated mockups).
 */
import { resources, type AppLanguage } from '../resources';

const NBSP = ' ';

function textOf(language: AppLanguage, namespace: string, key: string): string {
  let value: unknown = (resources[language] as Record<string, unknown>)[namespace];
  for (const part of key.split('.')) value = (value as Record<string, unknown>)?.[part];
  if (typeof value !== 'string') throw new TypeError(`${language}:${namespace}:${key} is missing`);
  return value;
}

/** [language, namespace, keys, the phrase the text ends with (words joined by no-break spaces)] */
const ENDINGS: readonly (readonly [AppLanguage, string, readonly string[], string])[] = [
  ['fr', 'gardens', ['celebration.next'], 'jardin t’attend'],
  ['fr', 'gardens', ['celebration.nextDetail', 'celebration.nextSame'], 'sur une terre nue'],
  ['en', 'gardens', ['celebration.next'], 'is waiting'],
  ['en', 'gardens', ['celebration.nextDetail', 'celebration.nextSame'], 'on bare earth'],
  ['ar', 'gardens', ['celebration.next'], 'الجديدة تنتظرك'],
  ['ar', 'gardens', ['celebration.nextDetail', 'celebration.nextSame'], 'على أرض جرداء'],
  ['fr', 'friends', ['card.wateredToday', 'row.today'], 'arrosé aujourd’hui'],
  ['fr', 'friends', ['list.noneToday'], 'arrosé aujourd’hui.'],
  ['fr', 'friends', ['friend.withoutWater_one', 'friend.withoutWater_other'], 'sans eau'],
  ['fr', 'friends', ['row.dry_one', 'row.dry_other', 'row.dryShort_one'], 'sans eau'],
  ['en', 'friends', ['card.wateredToday', 'row.today'], 'watered today'],
  ['en', 'friends', ['friend.withoutWater_one', 'row.dry_one', 'row.dry_other'], 'without water'],
  ['ar', 'friends', ['card.wateredToday', 'row.today'], 'سُقيت اليوم'],
  ['ar', 'friends', ['friend.withoutWater_many', 'row.dry_few', 'row.dry_other'], 'بلا ماء'],
  // The titles of the presentation break before the phrase that finishes the sentence.
  ['fr', 'onboarding', ['pages.thirsty.title'], 'il a soif.'],
  ['fr', 'onboarding', ['pages.drought.title'], 'il se dessèche.'],
  ['fr', 'onboarding', ['pages.revival.title'], 'pour le faire revivre.'],
  ['fr', 'onboarding', ['pages.voice.title'], 'l’appli te suit.'],
  ['fr', 'onboarding', ['pages.gardens.title'], 'un nouveau jardin.'],
  ['en', 'onboarding', ['pages.thirsty.title'], 'it gets thirsty.'],
  ['en', 'onboarding', ['pages.drought.title'], 'it dries up.'],
  ['en', 'onboarding', ['pages.revival.title'], 'to bring it back.'],
  ['en', 'onboarding', ['pages.voice.title'], 'the app follows you.'],
  ['en', 'onboarding', ['pages.gardens.title'], 'a new garden.'],
  ['ar', 'onboarding', ['pages.thirsty.title'], 'القراءة عطشت.'],
  ['ar', 'onboarding', ['pages.drought.title'], 'القراءة جفّت.'],
  ['ar', 'onboarding', ['pages.revival.title'], 'من جديد.'],
  ['ar', 'onboarding', ['pages.voice.title'], 'والتطبيق يتابعك.'],
  ['ar', 'onboarding', ['pages.gardens.title'], 'حديقة جديدة.'],
];

describe('no word alone on a line', () => {
  it.each(
    ENDINGS.flatMap(([language, namespace, keys, phrase]) =>
      keys.map((key): [AppLanguage, string, string, string] => [language, namespace, key, phrase]),
    ),
  )('%s %s:%s ends with its phrase tied by no-break spaces', (language, namespace, key, phrase) => {
    const tied = phrase.replaceAll(' ', NBSP);
    expect(textOf(language, namespace, key).endsWith(tied)).toBe(true);
  });

  it('changes no word: removing the no-break spaces gives the plain phrase', () => {
    for (const [language, namespace, keys, phrase] of ENDINGS) {
      for (const key of keys) {
        const plain = textOf(language, namespace, key).replaceAll(NBSP, ' ');
        expect([key, plain.endsWith(phrase)]).toEqual([key, true]);
      }
    }
  });
});
