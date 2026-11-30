import { useGenderedTranslation } from '@/features/gender';
import { ShortcutTile, type IconSymbol } from '@/ui';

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

const PATH_SYMBOL: IconSymbol = {
  ios: 'point.topleft.down.to.point.bottomright.curvepath',
  android: 'route',
};

/**
 * « Mémoriser », the second of the Quran tab's shortcuts (refonte 6.1, approved by the owner on 29
 * November 2026; it replaces the card with its sentence and two buttons): the path symbol on pale
 * water, the verb under it. It opens the choice of a surah, which offers first the surah in
 * progress (`PickScreen`), so the resume stays one tap away.
 */
export function MemorizeShortcut({ onOpen }: { onOpen: () => void }) {
  const { t } = useGenderedTranslation('memorize');
  return (
    <ShortcutTile
      label={t('section.shortcut')}
      accessibilityLabel={t('section.title')}
      symbol={PATH_SYMBOL}
      tone="water"
      onPress={onOpen}
      testID="memorize-section"
    />
  );
}
