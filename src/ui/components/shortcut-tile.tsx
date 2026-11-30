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
import { useColors } from '../use-colors';
import { AppText } from './app-text';

/**
 * `action`: the pale green of a quiet action ("Reconnaître"). `water`: the pale water of a path
 * that progresses ("Mémoriser"). `gold`: the gold of remembrance ("Pour un défunt"), a wash of
 * `goldLine`, never a button colour.
 */
export type ShortcutTone = 'action' | 'water' | 'gold';

export interface ShortcutTileProps {
  /** The verb or noun under the tile: "Reconnaître". */
  label: string;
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
 * One of the Quran tab's shortcuts (refonte 6.1, `.qr-quick`): a 44-point tile that holds a
 * symbol, its word under it, the whole column the button (buttons.md › Best practices: 44 by 44
 * points at least, a press state; buttons.md › Content: a short label beside the symbol, so the
 * symbol never stands alone). Quiet on purpose: the one filled button of the screen is
 * « Reprendre » (buttons.md › Style). The word may take two lines at large text sizes rather than
 * be cut (typography.md › Supporting Dynamic Type).
 */
export function ShortcutTile({
  label,
  symbol,
  mark,
  tone,
  onPress,
  accessibilityLabel,
  testID,
}: ShortcutTileProps) {
  const colors = useColors();
  const look = TONES[tone];
  const isGold = tone === 'gold';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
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
      <AppText variant="footnote" emphasized color="ink" align="center" numberOfLines={2}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shortcut: {
    flex: 1,
    minWidth: 0,
    minHeight: layout.touchTarget,
    alignItems: 'center',
    gap: spacing.s2 - spacing.s1 / 2,
    paddingVertical: spacing.s1 + spacing.s1 / 2,
  },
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
