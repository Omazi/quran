import { useGenderedTranslation } from '@/features/gender';

// The mark alone, not the listening module: that module reaches the reader, and the reader it.
import { RosetteMark } from '@/features/listening/rosette/rosette-mark';
import { pieceSizes, ShortcutTile } from '@/ui';

export interface RecognizeShortcutProps {
  onRecognize: () => void;
}

/**
 * « Reconnaître », the first of the Quran tab's three shortcuts (refonte 6.1, approved by the owner
 * on 29 November 2026; it replaces the green card « Quel est ce passage ? »): the app's rosette,
 * the sign of recognition wherever the app offers it, on pale green, its verb under it. VoiceOver
 * hears what it does, « Reconnaître un passage » (buttons.md › Content).
 */
export function RecognizeShortcut({ onRecognize }: RecognizeShortcutProps) {
  const { t } = useGenderedTranslation('reader');
  return (
    <ShortcutTile
      label={t('contents.shortcut.recognize')}
      accessibilityLabel={t('contents.recognize')}
      mark={<RosetteMark size={pieceSizes.markInButton} tone="tonal" />}
      tone="action"
      onPress={onRecognize}
      testID="contents-recognize"
    />
  );
}
