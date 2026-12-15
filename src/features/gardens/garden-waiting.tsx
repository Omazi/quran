import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, ContentState, layout, ProgressIndicator, spacing, type IconSymbol } from '@/ui';

const GARDEN_SYMBOL: IconSymbol = { ios: 'leaf', android: 'eco' };

export interface GardenWaitingProps {
  /** `loading`: the garden is coming. `unavailable`: it cannot come now (offline, a server down). */
  readonly state: 'loading' | 'unavailable';
  /** Whose garden it is: a friend's name, or nothing for the person's own. */
  readonly ownerName?: string | null;
  /** Tries again; the capsule shows only with it. */
  readonly onRetry?: () => void;
  readonly testID?: string;
}

/**
 * What a garden's place shows while its own garden is not on the device (D162): never another
 * garden. While it comes, the system's activity indicator and one line that says whose garden is
 * coming (loading.md › Show something as soon as possible; progress-indicators.md › Best
 * practices: a description that adds context, not « loading »). When it cannot come, the shared
 * content state (D88): what happened, what to do, and « Réessayer » (writing.md › Provide clear
 * next steps on any blank screens).
 */
export function GardenWaiting({ state, ownerName, onRetry, testID }: GardenWaitingProps) {
  const { t } = useGenderedTranslation('gardens');
  if (state === 'unavailable') {
    return (
      <ContentState
        kind="error"
        title={t('waiting.unavailableTitle')}
        text={t('waiting.unavailableText')}
        symbol={GARDEN_SYMBOL}
        primary={
          onRetry === undefined
            ? undefined
            : { label: t('waiting.retry'), onPress: onRetry, testID: `${testID}-retry` }
        }
        testID={testID}
      />
    );
  }
  const caption =
    ownerName === undefined || ownerName === null
      ? t('waiting.own')
      : t('waiting.friend', { name: ownerName });
  return (
    <View style={styles.loading} testID={testID}>
      <ProgressIndicator accessibilityLabel={caption} />
      <AppText
        variant="subhead"
        color="heading"
        align="center"
        // The indicator says it to VoiceOver already.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={testID === undefined ? undefined : `${testID}-caption`}
      >
        {caption}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s3,
    paddingHorizontal: layout.screenMargin,
  },
});
