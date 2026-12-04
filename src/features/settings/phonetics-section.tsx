import { useTranslation } from 'react-i18next';

import { ChoiceRow, SwitchRow } from '@/ui';
// Deep import: the reader's phonetics settings, without the reader's screens.
import { useReaderPhonetics } from '@/features/reader/use-reader-phonetics';

import { PHONETIC_CHOICES, phoneticChoiceOf, settingsOfPhoneticChoice } from './phonetic-choice';

/** Whether the reader shows phonetics in some way: the colours and the owner's line then apply. */
export function usePhoneticsShown(): boolean {
  const { display, wordTap } = useReaderPhonetics();
  return phoneticChoiceOf(display, wordTap) !== 'none';
}

/**
 * « Phonétique » (D58): the answer to « Tu lis l'arabe ? », changeable at any time. One pop-up
 * button with the four choices of the reader's « Affichage » (D91) and their words — none, on a
 * tap, under each verse, the phonetics alone — so that one setting is named the same in both
 * places (pop-up-buttons.md › Best practices: a flat list of mutually exclusive options; D110,
 * audit A to Z mockup « Phonétique · Au toucher »). The colour of the hard sounds follows as a
 * switch in its row while phonetics are shown, as in the reader (toggles.md › Mobile). Rows of the
 * « Lecture » group: place them in a `ListSection`.
 */
export function PhoneticsRows() {
  const { t } = useTranslation('settings');
  const { t: tReader } = useTranslation('reader');
  const phonetics = useReaderPhonetics();
  const chosen = phoneticChoiceOf(phonetics.display, phonetics.wordTap);
  const choose = (choice: (typeof PHONETIC_CHOICES)[number]) => {
    const { display, wordTap } = settingsOfPhoneticChoice(choice);
    phonetics.setDisplay(display);
    if (wordTap !== undefined) phonetics.setWordTap(wordTap);
  };
  return (
    <>
      <ChoiceRow
        label={t('phonetics.title')}
        options={PHONETIC_CHOICES.map((choice) => ({
          value: choice,
          label: tReader(`display.${choice}`),
        }))}
        value={chosen}
        onChange={choose}
        testID="settings-phonetics"
      />
      {chosen === 'none' ? null : (
        <SwitchRow
          label={t('phonetics.colours')}
          value={phonetics.colours}
          onChange={phonetics.setColours}
          testID="settings-phonetic-colours"
        />
      )}
    </>
  );
}
