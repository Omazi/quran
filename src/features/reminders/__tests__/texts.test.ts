/**
 * The example words of each kind (`kinds.<kind>`), shown by the previews of the first launch: in
 * the three languages, short, in the spiritual voice of the reminders, and without data (the
 * notifications themselves are `variants.<kind>`, see reminder-copy.test.ts and
 * docs/specs/reminders-copy.md).
 */
import { REMINDER_PRIORITY } from '@/domain/reminders';
import ar from '@/i18n/locales/ar/notifications.json';
import en from '@/i18n/locales/en/notifications.json';
import fr from '@/i18n/locales/fr/notifications.json';

const KINDS = [...REMINDER_PRIORITY, 'friday-kahf'] as const;
const LANGUAGES = { fr, en, ar } as const;

/** Letters only: the vowel marks of the Arabic take no width on a lock screen. */
function visibleLength(text: string): number {
  return [...text.normalize('NFC').replace(/\p{M}/gu, '')].length;
}

describe.each(Object.entries(LANGUAGES))('%s', (_language, texts) => {
  it.each(KINDS)('has a title and a body for %s', (kind) => {
    const entry = texts.kinds[kind];
    expect(entry.title.trim().length).toBeGreaterThan(0);
    expect(entry.body.trim().length).toBeGreaterThan(0);
  });

  it('has no text for a kind that does not exist', () => {
    expect(Object.keys(texts.kinds).sort()).toEqual([...KINDS].sort());
  });

  it('keeps every text short enough for a lock screen', () => {
    for (const { title, body } of Object.values(texts.kinds)) {
      expect(visibleLength(title)).toBeLessThanOrEqual(35);
      expect(visibleLength(body)).toBeLessThanOrEqual(90);
    }
  });

  it('says no number in the examples: they show no one’s reading', () => {
    const all = Object.values(texts.kinds).flatMap(({ title, body }) => [title, body]);
    expect(all.filter((text) => /[0-9٠-٩]/.test(text))).toEqual([]);
  });

  it('never shouts or scolds', () => {
    const all = Object.values(texts.kinds).flatMap(({ title, body }) => [title, body]);
    expect(all.filter((text) => /!/.test(text))).toEqual([]);
  });

  it('has a channel name and a hidden-preview text', () => {
    expect(texts.channel.length).toBeGreaterThan(0);
    expect(texts.hiddenPreview.length).toBeGreaterThan(0);
  });
});

it('Arabic is written in Arabic letters', () => {
  const all = Object.values(ar.kinds).flatMap(({ title, body }) => [title, body]);
  expect(all.every((text) => /[؀-ۿ]/.test(text))).toBe(true);
});

it('among the examples, only the Friday reminder names a sourate', () => {
  for (const [kind, { title, body }] of Object.entries(fr.kinds)) {
    const mentionsSurah = /Al-Kahf|sourate/i.test(`${title} ${body}`);
    expect(mentionsSurah).toBe(kind === 'friday-kahf');
  }
});

/**
 * The rewrites of the audit of 2 December 2026 (gen/notifications/audit.md, section 3; D100): no
 * fear, no reproach, no promise wider than the hadith. The texts the audit keeps are untouched.
 */
describe('the notifications themselves, after the audit of 2 December 2026', () => {
  const allTexts = (texts: typeof fr) =>
    Object.values(texts.variants).flatMap((variants) =>
      Object.values(variants).flatMap((variant) => Object.values(variant) as string[]),
    );

  it.each(Object.entries(LANGUAGES))(
    '%s: no fear nor reproach, no promise wider than the hadith',
    (_l, texts) => {
      const forbidden =
        /Dajj|الدجال|t’attend|is waiting|تنتظرك|تحتاج إليك|se souvient de tout|remembers everything|تتذكّر|intercédera pour toi|intercessor for you|intercede for you|à retenir|easy to remember|revivre aujourd|revive today|تحيا اليوم/;
      expect(
        [...allTexts(texts), ...Object.values(texts.kinds).flatMap(Object.values)].filter((text) =>
          forbidden.test(text),
        ),
      ).toEqual([]);
    },
  );

  it('takes the rewritten words of the audit, word for word', () => {
    expect(fr.variants['daily-goal']['2'].title).toBe('Le Coran intercède pour les siens');
    expect(fr.variants['daily-goal']['3'].title).toBe('Allah a rendu le Coran facile');
    // The audit's « Pensez à Moi, Je penserai à vous » has 36 letters, one over the limit of
    // the lock screen: the verse is said in the app's own voice, like 13:28 and 57:17 (D100).
    expect(fr.variants['daily-goal']['7'].title).toBe('Pense à Allah, Il pensera à toi');
    expect(fr.variants.thirsty['1']).toEqual({
      title: 'Qui lit le Coran : parfum et saveur',
      body: 'Ton jardin a soif. {{where}}',
    });
    expect(fr.variants['last-chance']['1']).toEqual({
      title: 'Le Coran intercède pour les siens',
      body: 'Une page aujourd’hui suffit à ton jardin. {{where}}',
    });
    expect(fr.variants.dead['2']).toEqual({
      title: 'Pense à Allah, Il pensera à toi',
      body: 'Tes hizb lus restent acquis. Une page, et l’eau revient.',
    });
    expect(fr.variants['come-back']['2'].body).toBe(
      'Revenir, même par une page, compte. Ton jardin est toujours là.',
    );
    expect(fr.variants['come-back']['3'].title).toBe('Allah a rendu le Coran facile');
    expect(fr.variants['friday-kahf']['3']).toEqual({
      title: 'Vendredi, la sourate Al-Kahf',
      body: 'Elle commence page {{page}}.',
    });
    expect(en.variants['daily-goal']['2'].title).toBe('The Quran intercedes for its own');
    expect(en.variants['daily-goal']['7'].title).toBe('“Remember Me; I will remember you”');
    expect(en.variants['friday-kahf']['3']).toEqual({
      title: 'Friday, Surah Al-Kahf',
      body: 'It begins on page {{page}}.',
    });
    expect(ar.variants.dying['2'].body).toBe('بدأت حديقتك تتلاشى. {{where}}');
    expect(ar.variants['come-back']['1'].body_male).toBe('حديقتك ما زالت هنا، متى شئتَ.');
    expect(ar.variants['friday-kahf']['3']).toEqual({
      title: 'يوم الجمعة مع سورة الكهف',
      body: 'تبدأ في الصفحة {{page}}.',
    });
  });

  it('keeps word for word what the audit keeps', () => {
    expect(fr.variants['daily-goal']['1'].title).toBe('Chaque lettre lue, dix hasanat');
    expect(fr.variants['daily-goal']['8'].title).toBe('Un Livre béni, pour méditer');
    expect(fr.variants['friday-kahf']['1'].title).toBe('Une lumière d’un vendredi à l’autre');
    expect(ar.variants['daily-goal']['2'].title).toBe('القرآن يأتي شفيعًا لأصحابه');
  });

  it.each(Object.entries(LANGUAGES))(
    '%s: the rewritten titles are short (at most 35 visible letters)',
    (_l, texts) => {
      const rewritten = [
        texts.variants['daily-goal']['2'].title,
        texts.variants['daily-goal']['3'].title,
        texts.variants.thirsty['1'].title,
        texts.variants['last-chance']['1'].title,
        texts.variants['friday-kahf']['3'].title,
      ];
      for (const title of rewritten) expect(visibleLength(title)).toBeLessThanOrEqual(35);
    },
  );

  it.each(Object.entries(LANGUAGES))(
    '%s: the action buttons are named, with the words of the app',
    (_l, texts) => {
      for (const key of ['readNow', 'readPage', 'readKahf', 'viewGarden'] as const) {
        expect(texts.actions[key].trim().length).toBeGreaterThan(0);
      }
    },
  );

  it('names no one: the only values a notification text takes are the goal, the place and the page', () => {
    // The name of the departed of a shared khatma, or of anyone, can never reach a lock screen
    // (owner's decision, recommandation.md section 1): no text has a value that could carry it.
    for (const texts of Object.values(LANGUAGES)) {
      for (const text of [...allTexts(texts), texts.where.at, texts.where.start]) {
        const values = [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]);
        for (const value of values)
          expect(['goal', 'where', 'page', 'surah', 'count']).toContain(value);
      }
    }
  });
});
