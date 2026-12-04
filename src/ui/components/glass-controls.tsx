import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { getWritingDirection } from '../direction';
import { Icon } from '../native';
import type { IconSymbol } from '../native/types';
import {
  glassTones,
  glassVeilMinimum,
  layout,
  pieceSizes,
  radius,
  spacing,
  stateOpacity,
  type GlassTone,
} from '../tokens';
import { useAppearance, useColors, useElevation } from '../use-colors';
import { AppText } from './app-text';
import { GlassBackdrop } from './glass-backdrop';
import { GLASS_SHADOW } from './glass-surface';

const BACK: IconSymbol = { ios: 'chevron.backward', android: 'arrow_back' };
const CLOSE: IconSymbol = { ios: 'xmark', android: 'close' };
const NO_NETWORK: IconSymbol = { ios: 'wifi.slash', android: 'wifi_off' };

export interface GlassRoundButtonProps {
  /** An SF Symbol (and its Android twin), without a border (toolbars.md › Prefer system-provided symbols without borders). */
  symbol: IconSymbol;
  /**
   * What VoiceOver says: "Retour", "Fermer", "Partager le badge…". Required: the button may show
   * no word.
   */
  label: string;
  /**
   * The word written beside the symbol (« Partager »): the button becomes a capsule of the same
   * glass and height, its words in the glass's ink (D110; audit A to Z, 37). Without it, round.
   */
  title?: string;
  onPress: () => void;
  /**
   * `glass`: it floats over content (the sky, a page): the glass of the navigation layer, its rim
   * and its soft shadow. `well`: it sits on a piece that is already glass (the account panel): a
   * well of the glass, never glass on glass (liquid-glass.md › Review checklist). Defaults to
   * `glass`.
   */
  surface?: 'glass' | 'well';
  /**
   * `sky` (default), `night` or `deep`: the glass over the night sky or over the deep water, dark
   * whatever the phone's appearance, with its light symbol (ui-award `.glass.night`, `.glass.deep`).
   */
  tone?: GlassTone;
  /** Mirrors the symbol in Arabic outside iOS: only for symbols of reading order (back). */
  followsReadingOrder?: boolean;
  /** A toggle's state, for VoiceOver ("Marque-page", selected). */
  isSelected?: boolean;
  disabled?: boolean;
  testID?: string;
}

/**
 * The one round glass button of the design system (D74, design-system.jpg « Bouton rond : 44 »):
 * back, close and the actions at the top of a screen. 44 points, which is its touch target
 * (buttons.md › Best practices; accessibility.md › Mobility), a symbol in the glass's ink at the
 * size of body text, so that it grows with the text (sf-symbols.md › Weights and scales; typography.md › Supporting Dynamic Type), and a label for
 * VoiceOver. The glass is the system's where it exists (`GlassBackdrop`); with Reduce
 * Transparency it is opaque. Pressed: 94 % (the mockup's `.ib:active`), at once.
 */
export function GlassRoundButton({
  symbol,
  label,
  title,
  onPress,
  surface = 'glass',
  tone = 'sky',
  followsReadingOrder = false,
  isSelected,
  disabled = false,
  testID,
}: GlassRoundButtonProps) {
  const colors = useColors();
  const deviceAppearance = useAppearance();
  const appearance = tone === 'sky' ? deviceAppearance : 'dark';
  const shadow = useElevation(GLASS_SHADOW[tone]);
  const toned = tone === 'sky' ? null : glassTones[tone];
  // SF Symbols turn by themselves in right-to-left; the other sets do not.
  const isMirrored =
    followsReadingOrder && getWritingDirection() === 'rtl' && Platform.OS !== 'ios';
  const isGlass = surface === 'glass';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: isSelected }}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={({ pressed }) => [
        styles.round,
        title === undefined ? styles.roundWidth : styles.capsule,
        isGlass ? { boxShadow: shadow } : { backgroundColor: toned?.well ?? colors.glassWell },
        pressed && styles.roundPressed,
        disabled && styles.disabled,
      ]}
    >
      {isGlass ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <GlassBackdrop
            appearance={appearance}
            radius={layout.touchTarget / 2}
            veil={glassVeilMinimum.chip[appearance]}
            tone={tone}
          />
        </View>
      ) : null}
      <View style={isMirrored ? styles.mirroredOffIos : null}>
        {toned === null ? (
          <Icon symbol={symbol} textStyle="body" color="glassInk" />
        ) : (
          <Icon symbol={symbol} textStyle="body" tint={toned.ink} />
        )}
      </View>
      {title === undefined ? null : (
        <AppText variant="subheadEmphasized" color="glassInk" toneInk={toned?.ink}>
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

/** The back button: the round glass button with a chevron that points to the start of the line. */
export function GlassBackButton({
  label,
  onPress,
  disabled = false,
  surface = 'well',
  testID,
}: {
  /** What VoiceOver says: "Retour". */
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** `well` on the account panel (the default), `glass` over content. */
  surface?: GlassRoundButtonProps['surface'];
  testID?: string;
}) {
  return (
    <GlassRoundButton
      symbol={BACK}
      label={label}
      onPress={onPress}
      surface={surface}
      followsReadingOrder
      disabled={disabled}
      testID={testID}
    />
  );
}

/** The close button: the round glass button with a cross. */
export function GlassCloseButton({
  label,
  onPress,
  surface = 'glass',
  tone,
  testID,
}: {
  /** What VoiceOver says: "Fermer". */
  label: string;
  onPress: () => void;
  surface?: GlassRoundButtonProps['surface'];
  /** Over the night sky or the deep water: their glass (D88). */
  tone?: GlassTone;
  testID?: string;
}) {
  return (
    <GlassRoundButton
      symbol={CLOSE}
      label={label}
      onPress={onPress}
      surface={surface}
      tone={tone}
      testID={testID}
    />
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

/** The mockup's `.ib:active { transform: scale(.94) }`. */
const ROUND_PRESSED_SCALE = 0.94;

const styles = StyleSheet.create({
  round: {
    // 44 points on iOS (the design system's round button), the platform's target elsewhere.
    height: layout.touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The capsule keeps the round button's height and grows with its words (the mockup's
  // `.sharebtn`: 44 high, the symbol then the word).
  roundWidth: { width: layout.touchTarget },
  capsule: {
    minWidth: layout.touchTarget,
    flexDirection: 'row',
    columnGap: spacing.sm,
    paddingStart: spacing.sm + spacing.xs,
    paddingEnd: spacing.md,
  },
  roundPressed: { transform: [{ scale: ROUND_PRESSED_SCALE }] },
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
    borderRadius: radius.s,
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
