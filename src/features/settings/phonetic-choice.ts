import type { PhoneticDisplay } from '@/store';

/**
 * The phonetics as one choice, the four rows of the reader's « Affichage » (ui-award `reader-aa`,
 * D91): none, on a tap on a word, under each verse, the phonetics alone. The settings show the
 * same four (D110; audit A to Z mockup: « Phonétique · Au toucher »), so that one setting has one
 * set of words in both places. The reader's « Affichage » (`reader/display-panel.tsx`) uses this
 * file too, since « Finitions » of D110: it keeps no copy of the mapping.
 */
export const PHONETIC_CHOICES = ['none', 'onTap', 'underVerse', 'only'] as const;

export type PhoneticChoice = (typeof PHONETIC_CHOICES)[number];

/** The choice that names the stored display and tap on a word. */
export function phoneticChoiceOf(display: PhoneticDisplay, wordTap: boolean): PhoneticChoice {
  if (display === 'phonetic') return 'only';
  if (display === 'arabic-phonetic') return 'underVerse';
  return wordTap ? 'onTap' : 'none';
}

/** What a choice stores: the display, and the tap on a word where the choice decides it. */
export function settingsOfPhoneticChoice(choice: PhoneticChoice): {
  display: PhoneticDisplay;
  wordTap?: boolean;
} {
  switch (choice) {
    case 'none':
      return { display: 'arabic', wordTap: false };
    case 'onTap':
      return { display: 'arabic', wordTap: true };
    case 'underVerse':
      return { display: 'arabic-phonetic' };
    case 'only':
      return { display: 'phonetic' };
  }
}
