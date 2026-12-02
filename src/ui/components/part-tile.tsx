import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import {
  appleTextStyles,
  emphasisWeight,
  layout,
  memorialShapes,
  radius,
  stateOpacity,
  textStyles,
} from '../tokens';
import { colorValuesFor, useColorValues } from '../use-colors';
import { Avatar } from './avatar';

/** Who holds a part: an initial and a colour index, or the person using the app. */
export interface TileReader {
  readonly initial: string;
  readonly color: 'self' | number;
}

export interface PartTileProps {
  /** The number as the language writes it ("17", "١٧" in Arabic: ui-award `memorial-choose`, D94). */
  number: string;
  status: 'free' | 'reading' | 'done';
  /** Up to two readers (a juz shared by two); none when free. */
  readers: readonly TileReader[];
  /** Share read of a part under way, 0 to 1. */
  fraction: number;
  /** The word under a free number: "Libre". */
  freeLabel: string;
  /** The word under my own part once I took it: "Toi". */
  mineLabel?: string;
  isSelected: boolean;
  isMine: boolean;
  /** What VoiceOver says: "Juz 17, libre". */
  accessibilityLabel: string;
  /** Null: the cell cannot be chosen (nothing free in it). */
  onPress: (() => void) | null;
  testID?: string;
}

/**
 * A cell of the grid of the parts, award redesign (ui-award `memorial-choose`, `.grid30`, D94): a
 * square of at least 50 points with its number; a part read in gold, a part a relative holds on a
 * wash of water with the relative's initial at its trailing bottom corner, my part in full green,
 * the chosen one outlined in green, a free part on the card with a line around it. Never colour
 * alone: the legend under the grid names the four, and VoiceOver reads each cell's whole label
 * (accessibility.md › Vision). The whole cell is one button of 44 points at least.
 */
export function PartTile({
  number,
  status,
  readers,
  fraction: _fraction,
  freeLabel: _freeLabel,
  mineLabel: _mineLabel,
  isSelected,
  isMine,
  accessibilityLabel,
  onPress,
  testID,
}: PartTileProps) {
  const colors = useColorValues();
  const isDone = status === 'done' && !isMine;
  const isHeld = status === 'reading' && !isMine && !isSelected;
  const surface = isMine
    ? { backgroundColor: colors.action }
    : isSelected
      ? {
          backgroundColor: colors.card,
          borderColor: colors.action,
          borderWidth: memorialShapes.selectedEdge,
        }
      : isDone
        ? {
            backgroundColor: colors.goldB,
            backgroundImage: `linear-gradient(160deg, ${colors.goldA}, ${colors.goldB})`,
          }
        : isHeld
          ? { backgroundColor: colors.card }
          : {
              backgroundColor: colors.card,
              borderColor: colors.hairlineStrong,
              borderWidth: memorialShapes.freeEdge,
            };
  // Ink on gold in both appearances: the gold is the same by night.
  const ink = isMine
    ? colors.onAction
    : isSelected
      ? colors.actionInk
      : isDone
        ? colorValuesFor('light').heading
        : isHeld
          ? colors.water
          : colors.heading;
  const reader = readers[0];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSelected, disabled: onPress === null }}
      disabled={onPress === null}
      onPress={onPress ?? undefined}
      testID={testID}
      style={({ pressed }) => [styles.tile, surface, pressed && styles.pressed]}
    >
      {isHeld ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.wash,
            { backgroundColor: colors.waterFill, opacity: HELD_WASH },
          ]}
        />
      ) : null}
      <CellText variant="subheadEmphasized" color={ink}>
        {number}
      </CellText>
      {isHeld && reader !== undefined ? (
        <View style={[styles.badge, { borderColor: colors.canvas }]}>
          <Avatar content={{ initial: reader.initial }} color={reader.color} size="tiny" />
        </View>
      ) : null}
    </Pressable>
  );
}

/** A part a relative holds: the card washed with 16 % of the water (`.grid30 .take`). */
const HELD_WASH = 0.16;

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    aspectRatio: 1,
    minHeight: Math.max(layout.touchTarget, memorialShapes.gridCellLeast),
    borderRadius: memorialShapes.cellRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
  // The initial of who reads it, over the corner, ringed with the page's colour (`.take em`).
  badge: {
    position: 'absolute',
    end: -memorialShapes.cellBadgeOffset,
    bottom: -memorialShapes.cellBadgeOffset,
    borderRadius: radius.full,
    borderWidth: memorialShapes.selectedEdge - layout.outlineWidth / 2,
  },
  wash: { borderRadius: memorialShapes.cellRadius },
  cellText: { textAlign: 'center' },
});

/**
 * A word in a cell: the charter's style, growing with the person's text size up to
 * `cellMaxTextScale`, beyond which the cell would cut it (typography.md › Supporting Dynamic Type:
 * the grid keeps its five columns; VoiceOver reads the whole cell's label at any size).
 */
function CellText({
  variant,
  color,
  isEmphasized = false,
  style,
  children,
}: {
  variant: 'cellNumber' | 'caption' | 'subheadEmphasized';
  color: string;
  isEmphasized?: boolean;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
}) {
  const { fontSize, lineHeight, fontWeight } = textStyles[variant];
  return (
    <Text
      dynamicTypeRamp={appleTextStyles[variant]}
      maxFontSizeMultiplier={memorialShapes.cellMaxTextScale}
      importantForAccessibility="no"
      style={[
        styles.cellText,
        { fontSize, lineHeight, color, fontWeight: isEmphasized ? emphasisWeight : fontWeight },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
