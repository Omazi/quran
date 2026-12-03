import type { ComponentRef, ReactNode, RefObject } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '../native';
import type { IconSymbol } from '../native/types';
import {
  layout,
  pieceSizes,
  radius,
  spacing,
  stateOpacity,
  type PaletteRole,
  type TextColorRole,
} from '../tokens';
import { useColors } from '../use-colors';
import { AppText } from './app-text';

/** The button's own view, as a ref gives it. */
export type ActionButtonView = ComponentRef<typeof View>;

/**
 * `filled`: the main action, forest green (one per screen, two at most). `tonal`: a quieter action
 * beside it, pale green ("Partager", "Encourager"). `outline`: a white capsule with a thin border
 * ("Continuer avec Google"). `contrast`: black by day, white at night ("Continuer avec Apple").
 * `plain`: green words ("Tout voir", "Ajouter"). `destructive`: red words (removing, blocking).
 * `onAction`: a white capsule with deep green words, on the green of the listening page
 * ("Reconnaître" in the card "Quel est ce passage ?", maquettes 2026-11-26, 3A). `surface`: a
 * white capsule with a green symbol, on the cream of a field inside a card ("Partager" beside
 * "Mon code", maquettes 2026-11-26, "friends"). `glass`: the quiet action on the glass over the
 * home garden (maquette-wow `.btn.glassy`): more glass, a bright rim, green words. `glassInk`: the
 * same glass with the glass's own ink, for a quiet action beside the one green button over a
 * colourful scene ("Reconnaître" on the home garden, rapport ui-complet 4.1; liquid-glass.md › Color
 * on glass: labels stay monochrome over colourful content).
 * `google`: "Continuer avec Google" as Google's branding draws it, white by day and its dark theme
 * at night. `field`: the quiet button on the account panel (docs/design/compte `.btn.tonal`), the
 * fill of its fields with green words. `quiet`: grey words, for the way out ("Plus tard").
 */
export type ActionButtonVariant =
  | 'filled'
  | 'tonal'
  | 'outline'
  | 'contrast'
  | 'plain'
  | 'destructive'
  | 'onAction'
  | 'surface'
  | 'glass'
  | 'glassInk'
  | 'google'
  | 'field'
  | 'quiet';

export interface ActionButtonProps {
  /** Says what the button does, starting with a verb. Omit only for a button with a symbol. */
  label?: string;
  /** A symbol before the label ("Lire et arroser" has a drop), or alone. */
  symbol?: IconSymbol;
  /**
   * A small drawing before the label, in place of a symbol, when the app has its own mark for
   * the action ("Reconnaître" and its rosette). Decorative: VoiceOver reads the label.
   */
  leading?: ReactNode;
  variant?: ActionButtonVariant;
  /** What VoiceOver says. Required for a button that shows only a symbol. */
  accessibilityLabel?: string;
  /** What happens, when the label does not say it (voiceover.md › Hints). */
  accessibilityHint?: string;
  onPress: () => void;
  /** Spans the width it is given, or takes the room its content needs. Defaults to true. */
  fullWidth?: boolean;
  /** Shares a row with other buttons at the same width (flex 1). */
  grows?: boolean;
  /** The button's own view, for a transition that starts from where it is (`measureInWindow`). */
  measureRef?: RefObject<ActionButtonView | null>;
  /**
   * A smaller capsule, inside a card that is itself the call to action (3A): the 44-point
   * minimum and the size of a subhead. Defaults to false.
   */
  isCompact?: boolean;
  /**
   * The quieter of two capsules sharing a row, at the same 54-point height (rapport ui-complet 4.1,
   * `.hm-rec`): its words a size smaller and less air on its sides, so that the main action keeps
   * the room (buttons.md › Style: style, not size, of the capsule; the height stays the row's).
   */
  isSnug?: boolean;
  disabled?: boolean;
  /**
   * A done state ("Encouragé aujourd'hui"): disabled, but drawn at full strength, because its
   * label says what was done. Other disabled buttons are dimmed.
   */
  isDone?: boolean;
  /**
   * Waiting for an answer: the system's activity indicator before the label, which says what is
   * happening ("Connexion…"; buttons.md › Mobile: an activity indicator inside the button, with
   * a different label). The button cannot be pressed meanwhile, and keeps its strength.
   */
  isLoading?: boolean;
  /**
   * How a disabled capsule looks: `dimmed` (default), or `off`, the grey capsule of the account
   * mockup (`.btn.primary.off`): the ink's light fill and grey words, so that a green button
   * means "ready" and nothing else.
   */
  disabledLook?: 'dimmed' | 'off';
  /**
   * The number of lines the label was laid out on, each time it is: a row of buttons can then put
   * them one under the other rather than let a word be cut (layout.md › Adaptability).
   */
  onLabelLineCount?: (lines: number) => void;
  testID?: string;
}

const LOOK: Readonly<
  Record<
    ActionButtonVariant,
    { background?: PaletteRole; foreground: TextColorRole; border?: PaletteRole }
  >
> = {
  filled: { background: 'action', foreground: 'onAction' },
  tonal: { background: 'actionTonal', foreground: 'actionInk' },
  outline: { background: 'card', foreground: 'label', border: 'hairlineStrong' },
  contrast: { background: 'contrastButton', foreground: 'onContrastButton' },
  plain: { foreground: 'actionInk' },
  destructive: { foreground: 'danger' },
  onAction: { background: 'actionCapsule', foreground: 'onActionCapsule' },
  surface: { background: 'card', foreground: 'actionInk' },
  glass: { background: 'glassTonal', foreground: 'actionInk', border: 'glassEdge' },
  glassInk: { background: 'glassTonal', foreground: 'heading', border: 'glassEdge' },
  google: { background: 'googleButton', foreground: 'onGoogleButton', border: 'googleOutline' },
  field: { background: 'glassWell', foreground: 'actionInk', border: 'hairline' },
  quiet: { foreground: 'ink2' },
};

type Look = { background?: PaletteRole; foreground: TextColorRole; border?: PaletteRole };

const OFF_LOOK: Look = { background: 'hairline', foreground: 'ink2' };

/**
 * The capsule button of the validated mockups ("Lire et arroser", "Voir dans mon jardin",
 * "Nouvelle khatma", "Lire avec elle"): drawn here rather than by the system, so that it has their
 * forest green and their shape (SKILLS.md, deviation 70). Since D74 it is 54 points high
 * (`pieceSizes.actionHeight`) and, full width, spans the screen less its 20-point margins: one
 * width, one height, at the bottom of the screen. It keeps what the system button gives:
 * a press state (buttons.md › Best practices), at least 44 points of height, a label that wraps
 * at large text sizes rather than being cut, a disabled state VoiceOver hears, and one prominent
 * button per screen, two at most (buttons.md › Style). Words alone (`plain`, `destructive`) have
 * no capsule and keep a 44-point target (accessibility.md › Mobility).
 */
export function ActionButton({
  label,
  symbol,
  leading,
  variant = 'filled',
  accessibilityLabel,
  accessibilityHint,
  onPress,
  fullWidth = true,
  grows = false,
  isCompact = false,
  isSnug = false,
  disabled = false,
  isDone = false,
  isLoading = false,
  disabledLook = 'dimmed',
  onLabelLineCount,
  measureRef,
  testID,
}: ActionButtonProps) {
  if (label === undefined && accessibilityLabel === undefined) {
    throw new TypeError(
      'ActionButton: a button that shows only a symbol needs a label for VoiceOver',
    );
  }
  const colors = useColors();
  const isOff = disabled && disabledLook === 'off' && LOOK[variant].background !== undefined;
  const look: Look = isOff ? OFF_LOOK : LOOK[variant];
  const isWords = look.background === undefined;
  const isInert = disabled || isDone || isLoading;
  return (
    <View
      ref={measureRef}
      collapsable={false}
      style={[fullWidth ? styles.fullWidth : styles.hugging, grows ? styles.grows : null]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: disabled || isDone, busy: isLoading }}
        disabled={isInert}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [
          styles.button,
          isWords ? styles.words : styles.capsule,
          // Sharing a row, a capsule keeps its label on one line as long as it can.
          grows && !isWords ? styles.capsuleInRow : null,
          isCompact && !isWords ? styles.compact : null,
          isSnug && !isWords ? styles.snug : null,
          label === undefined ? styles.iconOnly : null,
          isCompact && label === undefined ? styles.compactIconOnly : null,
          look.background === undefined ? null : { backgroundColor: colors[look.background] },
          look.border === undefined
            ? null
            : { borderColor: colors[look.border], borderWidth: layout.outlineWidth },
          pressed && styles.pressed,
          disabled && !isOff && styles.disabled,
        ]}
      >
        {isLoading ? <ActivityIndicator color={colors[look.foreground]} /> : null}
        {symbol === undefined || isLoading ? null : (
          <Icon
            symbol={symbol}
            textStyle={isCompact || isSnug ? 'subhead' : 'headline'}
            color={look.foreground}
          />
        )}
        {leading === undefined || isLoading ? null : (
          <View
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {leading}
          </View>
        )}
        {label === undefined ? null : (
          <AppText
            variant={isCompact || isSnug ? 'subhead' : 'headline'}
            emphasized={isCompact || isSnug}
            color={look.foreground}
            align="center"
            style={styles.label}
            onTextLayout={
              onLabelLineCount === undefined
                ? undefined
                : (event) => onLabelLineCount(event.nativeEvent.lines.length)
            }
          >
            {label}
          </AppText>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fullWidth: { alignSelf: 'stretch' },
  hugging: { alignSelf: 'flex-start' },
  grows: { flexGrow: 1, flexBasis: 0 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: spacing.sm,
  },
  capsule: {
    minHeight: pieceSizes.actionHeight,
    minWidth: pieceSizes.actionHeight,
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  capsuleInRow: { paddingHorizontal: spacing.sm },
  snug: { paddingHorizontal: spacing.md },
  compact: {
    minHeight: Math.max(layout.touchTarget, pieceSizes.actionCompactHeight),
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  words: {
    minHeight: layout.touchTarget,
    minWidth: layout.touchTarget,
    paddingHorizontal: spacing.sm,
  },
  iconOnly: { paddingHorizontal: spacing.none },
  compactIconOnly: { minWidth: layout.touchTarget },
  label: { flexShrink: 1 },
  pressed: { opacity: stateOpacity.pressed },
  disabled: { opacity: stateOpacity.disabled },
});
