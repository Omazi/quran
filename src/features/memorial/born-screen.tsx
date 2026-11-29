import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGenderedTranslation } from '@/features/gender';
import { ActionButton, AppText, spacing } from '@/ui';

import { Blessing, MemorialBar, MemorialCard, MemorialScene, useGardenRoom } from './memorial-kit';
import type { KhatmaModel } from './memorial-model';
import { useMemorialSky } from './memorial-sky';

export interface MemorialBornScreenProps {
  model: KhatmaModel;
  /** With no server, the line that says the link does not reach another phone yet. */
  showsNotice: boolean;
  onInvite: () => void;
  onChoose: () => void;
}

/**
 * 2. « Son jardin est né » (mockup `06c-son-jardin-est-ne`): the name and the formula over the
 * garden born at step 8 (the water already runs, never bare earth), and the glass card that invites
 * the family. The system's share sheet carries the link (activity-views.md). « Choisir ma part »
 * leads on to the grid. The lantern of the mockup is not in the app's garden: the sentence does not
 * speak of it (D59).
 */
export function MemorialBornScreen({
  model,
  showsNotice,
  onInvite,
  onChoose,
}: MemorialBornScreenProps) {
  const { t } = useGenderedTranslation('memorial');
  const sky = useMemorialSky();
  const { room, onHeaderLayout, onCardLayout } = useGardenRoom();
  const context = model.gender;
  return (
    <MemorialScene sky={sky} gardenStep={model.gardenStep} room={room} testID="memorial-born">
      <MemorialBar appearance={sky.appearance} />
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
        <View style={styles.header} onLayout={onHeaderLayout}>
          <AppText variant="largeTitle" color="heading" align="center">
            {model.name}
          </AppText>
          <Blessing gender={model.gender} align="center" />
        </View>
        <View style={styles.fill} />
        <MemorialCard
          appearance={sky.appearance}
          onLayout={onCardLayout}
          testID="memorial-born-card"
        >
          <View style={styles.card}>
            <AppText variant="title2" color="heading">
              {t('born.title', { context })}
            </AppText>
            <AppText variant="body" color="muted">
              {t('born.text', { context })}
            </AppText>
            <View style={styles.actions}>
              <ActionButton
                label={t('born.invite')}
                symbol={{ ios: 'square.and.arrow.up', android: 'share' }}
                onPress={onInvite}
                testID="memorial-born-invite"
              />
              <ActionButton
                variant="plain"
                label={t('born.choose')}
                onPress={onChoose}
                testID="memorial-born-choose"
              />
            </View>
            {showsNotice ? (
              <AppText variant="footnote" color="muted" testID="memorial-notice">
                {t('notice')}
              </AppText>
            ) : null}
          </View>
        </MemorialCard>
      </SafeAreaView>
    </MemorialScene>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { paddingTop: spacing.xxl, paddingHorizontal: spacing.lg },
  card: { rowGap: spacing.sm },
  actions: { marginTop: spacing.sm, rowGap: spacing.xs },
});
