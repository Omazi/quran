import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '../native';
import type { IconSymbol } from '../native/types';
import {
  layout,
  pieceSizes,
  radius,
  spacing,
  stateOpacity,
  type IconColorRole,
  type PaletteRole,
} from '../tokens';
import { useColors, useElevation } from '../use-colors';
import { AppText } from './app-text';

/**
 * `action`: the pale green of a quiet action ("Reconnaître"). `water`: the pale water of a path
 * that progresses ("Mémoriser"). `gold`: the gold of remembrance ("Pour un défunt"), a wash of
 * `goldLine`, never a button colour.
 */
export type ShortcutTone = 'action' | 'water' | 'gold';

export interface ShortcutTileProps {
  /** The verb or noun of the card: "Mémoriser". */
  label: string;
  /**
   * Where the person is in it, under the label (« Al-Mulk, étape 3 sur 5 »): the shortcut says its
   * state (ui-award, coran.jpg). Omitted before there is any.
   */
  detail?: string;
  /** A system symbol, or `mark` for one of the app's own (the rosette). */
  symbol?: IconSymbol;
  mark?: ReactNode;
  tone: ShortcutTone;
  onPress: () => void;
  /** What a screen reader says, when it says more than the label ("Reconnaître un passage"). */
  accessibilityLabel?: string;
  testID?: string;
}

const TONES: Readonly<Record<ShortcutTone, { background: PaletteRole; symbol: IconColorRole }>> = {
  action: { background: 'actionTonal', symbol: 'actionInk' },
  water: { background: 'waterTrack', symbol: 'water' },
  gold: { background: 'goldLine', symbol: 'goldInk' },
};

/**
 * One of the Quran tab's shortcuts (ui-award, `coran.jpg`, step 6): a white card on the paper with
 * its symbol in a small tinted tile, its word, and under it where the person is in it. The whole
 * card is the button, 44 points and more, with a press state (buttons.md › Best practices); the
 * symbol never stands alone (buttons.md › Content). Quiet on purpose: the one filled button of
 * the screen is « Reprendre » (buttons.md › Style). The words may take two lines at large text
 * sizes rather than be cut (typography.md › Supporting Dynamic Type). VoiceOver hears the label,
 * then the state.
 */
export function ShortcutTile({
  label,
  detail,
  symbol,
  mark,
  tone,
  onPress,
  accessibilityLabel,
  testID,
}: ShortcutTileProps) {
  const colors = useColors();
  const shadow = useElevation('card');
  const look = TONES[tone];
  const spoken = accessibilityLabel ?? label;
  const isGold = tone === 'gold';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail === undefined ? spoken : `${spoken}, ${detail}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.shortcut,
        { backgroundColor: colors.card, boxShadow: shadow },
        pressed && styles.pressed,
      ]}
    >
      <View
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={testID === undefined ? undefined : `${testID}-tile`}
        style={[styles.tile, !isGold && { backgroundColor: colors[look.background] }]}
      >
        {isGold ? (
          <View
            style={[styles.wash, { backgroundColor: colors[look.background] }]}
            testID={testID === undefined ? undefined : `${testID}-wash`}
          />
        ) : null}
        {mark ??
          (symbol === undefined ? null : (
            <Icon symbol={symbol} textStyle="title3" color={look.symbol} />
          ))}
      </View>
      <View style={styles.words}>
        <AppText variant="headline" color="ink" numberOfLines={2}>
          {label}
        </AppText>
        {detail === undefined ? null : (
          <AppText
            variant="subhead"
            color="ink2"
            numberOfLines={2}
            testID={testID && `${testID}-detail`}
          >
            {detail}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shortcut: {
    flex: 1,
    minWidth: 0,
    minHeight: layout.touchTarget,
    alignItems: 'flex-start',
    gap: spacing.s3,
    padding: spacing.s4,
    borderRadius: radius.l,
  },
  words: { alignSelf: 'stretch', gap: spacing.s1 / 2 },
  tile: {
    width: pieceSizes.shortcutTile,
    height: pieceSizes.shortcutTile,
    borderRadius: radius.s,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  wash: { ...StyleSheet.absoluteFill, opacity: pieceSizes.shortcutGoldWash },
  pressed: { opacity: stateOpacity.pressed },
});
