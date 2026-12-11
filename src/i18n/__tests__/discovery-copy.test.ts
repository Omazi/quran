/**
 * The words of « le reste se découvre dans l'appli » (D114). No validated sentence is rewritten:
 * each message that left the presentation says what the presentation said, word for word, where
 * it now lives. The three new sentences are the only new words. In Arabic, a sentence that speaks
 * to the person has its feminine form (`_female`), as the other locale files do.
 */
import { genderContext, getTranslator, initI18n, type AppLanguage } from '../index';

beforeAll(() => initI18n('fr'));

const LANGUAGES = ['fr', 'en', 'ar'] as const satisfies readonly AppLanguage[];
const onboarding = (language: AppLanguage) => getTranslator(language, 'onboarding');
const reader = (language: AppLanguage) => getTranslator(language, 'reader');
const friends = (language: AppLanguage) => getTranslator(language, 'friends');
const listening = (language: AppLanguage) => getTranslator(language, 'listening');

/** The first sentence of a text: up to the first full stop followed by a space. */
function firstSentence(text: string): string {
  const end = text.indexOf('. ');
  return end === -1 ? text : text.slice(0, end + 1);
}

describe.each(LANGUAGES)('the bubble on « Réciter », %s', (language) => {
  it('says the title and the first sentence of the page of the voice', () => {
    expect(reader(language)('discover.voice.title')).toBe(
      onboarding(language)('pages.voice.title'),
    );
    expect(reader(language)('discover.voice.text')).toBe(
      firstSentence(onboarding(language)('pages.voice.text')),
    );
  });

  it('has a hint for a screen reader that is not the key', () => {
    expect(reader(language)('discover.voice.hint')).not.toBe('discover.voice.hint');
  });
});

describe('the bubble on « Réciter », in Arabic, to a woman', () => {
  const t = reader('ar');
  it('uses the feminine imperative and verb', () => {
    expect(t('discover.voice.title', { context: genderContext('female') })).toBe(
      'اقرئي بصوت مسموع، والتطبيق\u00A0يتابعك.',
    );
    expect(t('discover.voice.text', { context: genderContext('female') })).toBe(
      'كل كلمة تُضيء حين تتلينها، والكلمة الخاطئة تصبح حمراء.',
    );
  });
  it('keeps the masculine for a man and when nothing was said', () => {
    for (const context of [genderContext('male'), genderContext(null)]) {
      expect(t('discover.voice.title', { context })).toBe('اقرأ بصوت مسموع، والتطبيق\u00A0يتابعك.');
    }
  });
});

describe.each(LANGUAGES)('Proches, as long as there is no one, %s', (language) => {
  it('is the invitation of the page of the friends, word for word', () => {
    expect(friends(language)('invitation.title')).toBe(onboarding(language)('pages.friends.title'));
    expect(friends(language)('invitation.text')).toBe(onboarding(language)('pages.friends.text'));
  });
  it('names the week of an example group, with its name', () => {
    const line = friends(language)('invitation.exampleWeek', { name: 'Famille' });
    expect(line).toContain('Famille');
  });
});

describe.each([
  ['fr', 'Famille', 'Toi'],
  ['en', 'Family', 'You'],
  ['ar', 'العائلة', 'أنت'],
] as const)('Proches, the example week, %s', (language, group, me) => {
  it('names its group and the person in it', () => {
    expect(friends(language)('invitation.exampleGroup')).toBe(group);
    expect(friends(language)('invitation.me')).toBe(me);
  });
});

describe('Proches, in Arabic, to a woman', () => {
  it('invites with the feminine imperative', () => {
    expect(friends('ar')('invitation.title', { context: genderContext('female') })).toBe(
      'اقرئي مع أهلك.',
    );
    expect(friends('ar')('invitation.title', { context: genderContext('male') })).toBe(
      'اقرأ مع أهلك.',
    );
  });
});

describe.each(LANGUAGES)('Reconnaître, at its first opening, %s', (language) => {
  it('asks the question of the page of the recognition, word for word', () => {
    expect(listening(language)('ready.firstTitle')).toBe(
      onboarding(language)('pages.recognition.title'),
    );
    expect(listening(language)('ready.firstDescription')).toBe(
      onboarding(language)('pages.recognition.text'),
    );
  });
});

describe('Reconnaître: the new sentence under the button', () => {
  it.each([
    ['fr', 'Le micro reste éteint jusque-là.'],
    ['en', 'The microphone stays off until then.'],
    ['ar', 'يبقى الميكروفون مغلقًا حتى ذلك الحين.'],
  ] as const)('%s', (language, expected) => {
    expect(listening(language)('ready.micOff')).toBe(expected);
  });

  it('in Arabic, the question speaks to a woman in the feminine', () => {
    expect(listening('ar')('ready.firstDescription', { context: genderContext('female') })).toBe(
      'تسمعين تلاوة؟ دعي التطبيق يستمع إليها: يخبرك بالسورة والآية.',
    );
  });
});
