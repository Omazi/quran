import { Pressable, StyleSheet } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, Icon, layout, spacing, stateOpacity, useColors } from '@/ui';
import { ReaderGlass } from '@/features/reader/reader-glass';

import { SYMBOLS } from './parts';
import type { RecitationSnapshot } from './recitation-controller';
import { surahName } from './surah-name';

/**
 * Listening with no network and the surah not downloaded (maquette `listen-offline`, D103): the
 * reader's bubble of glass says what is missing and offers the one useful gesture, « Voir » the
 * downloads (writing.md: a state says what to do; feedback.md › Best practices: in words, not the
 * colour alone). Nothing when the recording could be played.
 */
export function OfflineBubble({
  snapshot,
  onSeeDownloads,
}: {
  snapshot: RecitationSnapshot;
  onSeeDownloads: () => void;
}) {
  const { t } = useGenderedTranslation('recitations');
  const colors = useColors();
  const { session } = snapshot;
  if (session.phase !== 'unavailable') return null;
  const surah = session.item.kind === 'verse' ? session.item.verse.surah : session.item.surah;
  const isOffline = session.reason === 'offline';
  return (
    <ReaderGlass style={styles.bubble} testID="listening-offline">
      <Icon symbol={SYMBOLS.offline} textStyle="body" color="thirst" />
      <AppText
        variant="subhead"
        color="glassInk"
        style={styles.words}
        accessibilityLiveRegion="polite"
        testID="listening-offline-text"
      >
        {isOffline ? t('bar.offline', { surah: surahName(surah) }) : t('bar.failed')}
      </AppText>
      {isOffline ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('bar.seeSpoken')}
          onPress={onSeeDownloads}
          testID="listening-offline-see"
          style={({ pressed }) => [
            styles.see,
            { backgroundColor: colors.actionTonal },
            pressed && styles.pressed,
          ]}
        >
          <AppText variant="headline" color="actionInk">
            {t('bar.see')}
          </AppText>
        </Pressable>
      ) : null}
    </ReaderGlass>
  );
}

const styles = StyleSheet.create({
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    paddingVertical: spacing.s2,
    paddingStart: spacing.s4,
    paddingEnd: spacing.s2,
  },
  words: { flex: 1 },
  see: {
    minHeight: layout.touchTarget,
    minWidth: layout.touchTarget,
    paddingHorizontal: spacing.s4,
    borderRadius: layout.touchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
});
