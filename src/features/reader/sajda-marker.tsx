import { useTranslation } from 'react-i18next';

import type { VerseRef } from '@/domain/quran';

import { MarginNotch } from './margin-marker';

/**
 * The marker of a verse of prostration in the margin (D104): the same notch as a quarter of hizb
 * (a gold diamond in the outer margin at the line where the verse ends, where the sign ۩ is printed),
 * with the word « سجدة » under it in every interface language, as the owner asked. VoiceOver hears
 * « Verset de prosternation » (fr), « Verse of prostration » (en), « آية سجدة » (ar).
 */
export function SajdaMarker({ verse, y }: { verse: VerseRef; y: number }) {
  const { t } = useTranslation('reader');
  return (
    <MarginNotch
      testId={`sajda-marker-${verse.surah}-${verse.verse}`}
      label={t('sajda.spoken')}
      glyph={t('sajda.glyph')}
      isBoundary={false}
      y={y}
    />
  );
}
