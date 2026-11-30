import { Pressable, StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  GradientBackdrop,
  Icon,
  layout,
  memorialShapes,
  radius,
  spacing,
  stateOpacity,
  useColorValues,
  useElevation,
} from '@/ui';

import { Blessing, Emblem, GroupLabel } from './memorial-kit';
import { useMyMemorials } from './use-memorial';

const CHEVRON = { ios: 'chevron.forward', android: 'chevron_right' } as const;

/**
 * « En mémoire » in the Coran tab (mockup `01-entree-proches`; the Coran tab is where the owner's
 * brief puts it): the card in the colours of the dawn, the emblem, « Lire pour un défunt », one
 * sentence and « Commencer »; under it, the khatmas already made on this phone.
 */
export function MemorialEntry({
  onStart,
  onOpen,
}: {
  onStart: () => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useGenderedTranslation('memorial');
  const shadow = useElevation('card');
  const colors = useColorValues();
  const khatmas = useMyMemorials();
  return (
    <View style={styles.section} testID="memorial-entry">
      <GroupLabel title={t('entry.section')} />
      <View style={[styles.card, { boxShadow: shadow }]}>
        <GradientBackdrop name="memorialCard" style={StyleSheet.absoluteFill} />
        <View style={styles.row}>
          <Emblem textStyle="largeTitle" />
          <View style={styles.words}>
            <AppText variant="title2" color="heading">
              {t('entry.title')}
            </AppText>
            <AppText variant="subhead" color="memorialSoftInk">
              {t('entry.text')}
            </AppText>
          </View>
        </View>
        <View style={styles.start}>
          <ActionButton
            label={t('entry.start')}
            onPress={onStart}
            fullWidth={false}
            isCompact
            testID="memorial-entry-start"
          />
        </View>
        {khatmas.map((khatma) => {
          const state =
            khatma.completion !== null
              ? t('entry.rowDone')
              : t('entry.row', { done: khatma.juzDone });
          return (
            <Pressable
              key={khatma.id}
              accessibilityRole="button"
              accessibilityLabel={t('entry.rowLabel', { name: khatma.name, state })}
              onPress={() => onOpen(khatma.id)}
              style={({ pressed }) => [
                styles.khatma,
                { borderTopColor: colors.glassDivider },
                pressed && styles.pressed,
              ]}
              testID={`memorial-entry-${khatma.id}`}
            >
              <View style={styles.words}>
                <View style={styles.nameRow}>
                  <AppText variant="calloutEmphasized" color="heading">
                    {khatma.name}
                  </AppText>
                  <Blessing gender={khatma.gender} align="start" />
                </View>
                <AppText variant="subhead" color="memorialSoftInk">
                  {state}
                </AppText>
              </View>
              <Icon symbol={CHEVRON} textStyle="subhead" tint={colors.muted} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { rowGap: spacing.sm },
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: memorialShapes.cardPadding,
    rowGap: spacing.md,
  },
  row: { flexDirection: 'row', columnGap: memorialShapes.pointGap, alignItems: 'flex-start' },
  words: { flex: 1, rowGap: spacing.xs },
  start: { alignItems: 'flex-start' },
  khatma: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: layout.touchTarget,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: spacing.sm },
  pressed: { opacity: stateOpacity.pressed },
});
