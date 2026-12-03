import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, GlassBackButton, GlassCloseButton, layout, spacing } from '@/ui';

/**
 * The top of a view of the listening sheet: its title in the serif of the titles, a line under it,
 * and the round close button of the mockup (`.vhead`). A view reached from another has a back
 * button at the leading edge instead (sheets.md › Anatomy: Back moves to the previous step, it
 * does not dismiss; the sheet still closes with a swipe or its grabber).
 */
export function SheetHeader({
  title,
  subtitle,
  canGoBack,
  onBack,
  onClose,
}: {
  title: string;
  subtitle?: string;
  canGoBack: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  const { t } = useGenderedTranslation('recitations');
  return (
    <View style={styles.header}>
      {canGoBack ? (
        <GlassBackButton label={t('back')} onPress={onBack} testID="listen-sheet-back" />
      ) : null}
      <View style={styles.words}>
        <AppText variant="title2">{title}</AppText>
        {subtitle === undefined ? null : (
          <AppText variant="footnote" color="inkSecondary">
            {subtitle}
          </AppText>
        )}
      </View>
      {canGoBack ? null : (
        <GlassCloseButton
          label={t('close')}
          onPress={onClose}
          surface="well"
          testID="listen-sheet-close"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: spacing.s3,
    paddingHorizontal: layout.screenMargin,
  },
  words: { flex: 1, justifyContent: 'center', minHeight: layout.touchTarget },
});
