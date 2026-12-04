/**
 * The phonetics as one choice in the settings (D110), the four of the reader's « Affichage »
 * (D91): none, on a tap, under each verse, the phonetics alone.
 */
import { PHONETIC_CHOICES, phoneticChoiceOf, settingsOfPhoneticChoice } from '../phonetic-choice';

describe('the phonetics as one choice', () => {
  it('names the stored display and tap on a word', () => {
    expect(phoneticChoiceOf('arabic', false)).toBe('none');
    expect(phoneticChoiceOf('arabic', true)).toBe('onTap');
    expect(phoneticChoiceOf('arabic-phonetic', false)).toBe('underVerse');
    expect(phoneticChoiceOf('arabic-phonetic', true)).toBe('underVerse');
    expect(phoneticChoiceOf('phonetic', true)).toBe('only');
  });

  it('gives back the settings each choice stores, and each round-trips', () => {
    expect(settingsOfPhoneticChoice('none')).toEqual({ display: 'arabic', wordTap: false });
    expect(settingsOfPhoneticChoice('onTap')).toEqual({ display: 'arabic', wordTap: true });
    expect(settingsOfPhoneticChoice('underVerse')).toEqual({ display: 'arabic-phonetic' });
    expect(settingsOfPhoneticChoice('only')).toEqual({ display: 'phonetic' });
    for (const choice of PHONETIC_CHOICES) {
      const { display, wordTap = false } = settingsOfPhoneticChoice(choice);
      expect(phoneticChoiceOf(display, wordTap)).toBe(choice);
    }
  });
});
