import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { getWritingDirection } from '../direction';
import { Icon } from '../native';
import type { IconSymbol } from '../native/types';
import { layout, pieceSizes, radius, spacing, stateOpacity } from '../tokens';
import { useColors } from '../use-colors';
import { AppText } from './app-text';

const BACK: IconSymbol = { ios: 'chevron.backward', android: 'arrow_back' };
const NO_NETWORK: IconSymbol = { ios: 'wifi.slash', android: 'wifi_off' };

/**
 * The round back button of the account panel (`.round.back`): 44 points, the glass's fill, a
 * chevron in the action colour that points to the start of the line (right-to-left.md: back
 * points right in Arabic; `chevron.backward` turns by itself on iOS).
 */
export function GlassBackButton({
  label,
  onPress,
  disabled = false,
  testID,
}: {
  /** What VoiceOver says: "Retour". */
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const colors = useColors();
  // SF Symbols' `chevron.backward` turns by itself in right-to-left; the other sets do not.
  const isMirrored = getWritingDirection() === 'rtl' && Platform.OS !== 'ios';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={({ pressed }) => [
        styles.round,
        { backgroundColor: colors.glassField, borderColor: colors.glassFieldEdge },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={isMirrored ? styles.mirroredOffIos : null}>
        <Icon symbol={BACK} color="actionTint" />
      </View>
    </Pressable>
  );
}

export type StrengthLevel = 'weak' | 'fair' | 'strong';

const FILLED: Readonly<Record<StrengthLevel, number>> = { weak: 1, fair: 2, strong: 3 };
const BAR_COUNT = 3;

/**
 * The password gauge (`.meter`): three bars and the word that says the level. The word says
 * everything the colour says (accessibility.md › Vision: never colour alone); VoiceOver reads
 * "Solidité du mot de passe, Solide".
 */
export function StrengthMeter({
  level,
  label,
  valueLabel,
  testID,
}: {
  level: StrengthLevel;
  /** What the gauge measures, for VoiceOver. */
  label: string;
  /** The word of the level: "Trop faible", "Correct", "Solide". */
  valueLabel: string;
  testID?: string;
}) {
  const colors = useColors();
  const fill = { weak: colors.accountError, fair: colors.meterFair, strong: colors.meterStrong }[
    level
  ];
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ text: valueLabel }}
      style={styles.meter}
      testID={testID}
    >
      {Array.from({ length: BAR_COUNT }, (_, index) => (
        <View
          key={index}
          style={[styles.bar, { backgroundColor: index < FILLED[level] ? fill : colors.meterOff }]}
        />
      ))}
      <AppText
        variant="footnote"
        color={level === 'weak' ? 'accountError' : 'muted'}
        style={styles.meterWord}
      >
        {valueLabel}
      </AppText>
    </View>
  );
}

/**
 * A box on the panel that says what happened and what to do (`.notice`): "Pas de connexion à
 * Internet" — what was typed is kept, try again when the network is back.
 */
export function GlassNotice({ title, text }: { title: string; text: string }) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: colors.accountErrorFill }]}
    >
      <Icon symbol={NO_NETWORK} textStyle="subheadEmphasized" color="accountError" />
      <View style={styles.noticeWords}>
        <AppText variant="subheadEmphasized">{title}</AppText>
        <AppText variant="footnote" color="muted">
          {text}
        </AppText>
      </View>
    </View>
  );
}

/** A suggestion that can be taken (`.chip`): the glass's fill, green words, 44 points to touch. */
export function GlassChip({
  label,
  accessibilityLabel,
  onPress,
  testID,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  testID?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: colors.glassField, borderColor: colors.glassFieldEdge },
        pressed && styles.pressed,
      ]}
    >
      <AppText variant="subheadEmphasized" color="actionTint" style={styles.latin}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: radius.full,
    borderWidth: pieceSizes.accountFieldEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mirroredOffIos: { transform: [{ scaleX: -1 }] },
  meter: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    marginHorizontal: spacing.xs,
  },
  bar: {
    flex: 1,
    maxWidth: pieceSizes.meterBarMaxWidth,
    height: pieceSizes.meterBarHeight,
    borderRadius: radius.full,
  },
  meterWord: { marginStart: 'auto' },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  noticeWords: { flex: 1, rowGap: spacing.xs },
  chip: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: pieceSizes.accountFieldEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  latin: { writingDirection: 'ltr' },
  pressed: { opacity: stateOpacity.pressed },
  disabled: { opacity: stateOpacity.disabled },
});
