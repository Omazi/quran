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
 * What the shortcut is, for its symbol. `action` and `water` draw it in ink, on no tile (audit-az
 * 53, D108: the water stays the progression, the green the one action). `gold` keeps its wash of
 * `goldLine` until « Pour un défunt » leaves the Quran tab (lot 5 of the audit): its own tests
 * still hold it, and its folder is not this lot's.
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

const TONES: Readonly<
  Record<ShortcutTone, { background: PaletteRole | null; symbol: IconColorRole }>
> = {
  action: { background: null, symbol: 'ink' },
  water: { background: null, symbol: 'ink' },
  gold: { background: 'goldLine', symbol: 'goldInk' },
};

/**
 * One of the Quran tab's shortcuts (audit-az `04-coran.jpg`, D108): a low white row on the paper,
 * its symbol in ink at the leading end, its word and, beside it under, where the person is in it
 * (« Al-Mulk, étape 3 sur 5 »): a row style with a small image then a brief label
 * (lists-and-tables.md › Style). 60 points, the whole row is the button, with a press state
 * (buttons.md › Best practices); the symbol never stands alone (buttons.md › Content). Quiet on
 * purpose: the one filled button of the screen is « Reprendre » (buttons.md › Style). The words may
 * take two lines at large text sizes rather than be cut (typography.md › Supporting Dynamic Type).
 * VoiceOver hears the label, then the state.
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
        style={styles.tile}
      >
        {look.background !== null ? (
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
        <AppText variant="subheadEmphasized" color="ink" numberOfLines={2}>
          {label}
        </AppText>
        {detail === undefined ? null : (
          <AppText
            variant="footnote"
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
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.s1,
    paddingVertical: spacing.s2,
    paddingStart: spacing.s1,
    paddingEnd: spacing.s3,
    borderRadius: radius.m,
  },
  words: { flex: 1, minWidth: 0 },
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
