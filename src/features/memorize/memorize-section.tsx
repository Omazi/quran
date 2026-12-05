import { useTranslation } from 'react-i18next';

import { quranStructure } from '@/data/quran';
import { openSteps, stepScoresOf } from '@/domain/memorize';
import { useGenderedTranslation } from '@/features/gender';
import { ShortcutTile, type IconSymbol } from '@/ui';

import { useMemorizeProgress } from './progress-store';

/** The surah practised furthest along the path, or null before any practice. */
export function surahInProgress(
  surahs: Readonly<Record<number, Partial<Record<string, number>>>>,
): number | null {
  let best: { surah: number; reached: number } | null = null;
  for (const key of Object.keys(surahs)) {
    const surah = Number(key);
    const reached = Object.keys(surahs[surah] ?? {}).length;
    if (best === null || reached > best.reached) best = { surah, reached };
  }
  return best?.surah ?? null;
}

/**
 * Under « Mémoriser »: « Al-Mulk, étape 3 sur 5 », where the surah in progress is, and before any
 * practice what it does, « Apprends une sourate par cœur, pas à pas, jusqu'à la réciter de
 * mémoire. » (D114: the row says what it is before the first surah, then where the person is).
 */
export function useMemorizeShortcutDetail(): string {
  const { t } = useGenderedTranslation('memorize');
  const { i18n } = useTranslation();
  const { progress } = useMemorizeProgress();
  const surah = surahInProgress(progress.surahs);
  if (surah === null) return t('section.text');
  const info = quranStructure.surah(surah);
  return t('section.detail', {
    name: i18n.language === 'ar' ? info.nameArabic : info.nameTransliterated,
    n: openSteps(stepScoresOf(progress, surah)).length,
  });
}

const PATH_SYMBOL: IconSymbol = {
  ios: 'point.topleft.down.to.point.bottomright.curvepath',
  android: 'route',
};

/**
 * « Mémoriser », the second of the Quran tab's shortcuts (refonte 6.1, approved by the owner on 29
 * November 2026; it replaces the card with its sentence and two buttons): the path symbol on pale
 * water, the verb under it. It opens the choice of a surah, which offers first the surah in
 * progress (`PickScreen`), so the resume stays one tap away. Once a surah is under way, the tile
 * says where (« Al-Mulk, étape 3 sur 5 »).
 */
export function MemorizeShortcut({ onOpen }: { onOpen: () => void }) {
  const { t } = useGenderedTranslation('memorize');
  const detail = useMemorizeShortcutDetail();
  return (
    <ShortcutTile
      label={t('section.shortcut')}
      detail={detail}
      isDetailFull
      accessibilityLabel={t('section.title')}
      symbol={PATH_SYMBOL}
      tone="water"
      onPress={onOpen}
      testID="memorize-section"
    />
  );
}
