import { useTranslation } from 'react-i18next';

import type { PhoneticDisplay } from '@/store';
import { ChoiceRow, ListSection, SwitchRow } from '@/ui';
// Deep import: the reader's phonetics settings, without the reader's screens.
import { useReaderPhonetics } from '@/features/reader/use-reader-phonetics';

/** The three displays and the words that name them in the reader's panel. */
const DISPLAYS: readonly { value: PhoneticDisplay; key: string }[] = [
  { value: 'arabic', key: 'arabic' },
  { value: 'arabic-phonetic', key: 'arabicPhonetic' },
  { value: 'phonetic', key: 'phonetic' },
];

/**
 * "Phonétique" (D58): the same three choices as the reader's "Tт" panel, where the first-launch
 * answer « Tu lis l'arabe ? » can be changed at any time — what the reader shows (a pop-up list:
 * pop-up-buttons.md › Best practices, a few mutually exclusive options), the tap on a word and
 * the colour of the hard sounds (two switches in list rows, toggles.md › Mobile). Under them, the
 * owner's line: the Quran is the Arabic.
 */
export function PhoneticsSection() {
  const { t } = useTranslation('settings');
  const { t: tReader } = useTranslation('reader');
  const phonetics = useReaderPhonetics();
  return (
    <ListSection title={t('phonetics.title')} footer={t('phonetics.note')}>
      <ChoiceRow
        label={t('phonetics.display')}
        options={DISPLAYS.map(({ value, key }) => ({
          value,
          label: tReader(`phonetics.display.${key}.title`),
        }))}
        value={phonetics.display}
        onChange={phonetics.setDisplay}
        testID="settings-phonetic-display"
      />
      <SwitchRow
        label={t('phonetics.wordTap')}
        value={phonetics.wordTap}
        onChange={phonetics.setWordTap}
        testID="settings-phonetic-word-tap"
      />
      <SwitchRow
        label={t('phonetics.colours')}
        value={phonetics.colours}
        onChange={phonetics.setColours}
        testID="settings-phonetic-colours"
      />
    </ListSection>
  );
}
