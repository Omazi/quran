import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { Icon } from '../native';
import {
  appleTextStyles,
  emphasisWeight,
  layout,
  memorialShapes,
  stateOpacity,
  textStyles,
} from '../tokens';
import { useColorValues } from '../use-colors';
import { Avatar } from './avatar';

/** Who holds a part: an initial and a colour index, or the person using the app. */
export interface TileReader {
  readonly initial: string;
  readonly color: 'self' | number;
}

export interface PartTileProps {
  /** The number as the language writes it ("١٧" in every language, as the mockup). */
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

const CHECK = { ios: 'checkmark', android: 'check' } as const;

/**
 * A cell of the grid of the parts (lire-pour-un-defunt `.tile`): the number, then who reads it or
 * « Libre », and the thread of what is read; a part read to its end in pale gold with a check, a
 * free part on a dashed outline, the chosen one outlined in the action colour. Never colour alone:
 * the check, the word « Libre » and the initials say the same (accessibility.md › Vision). The
 * whole cell is one button of at least 44 points (accessibility.md › Mobility).
 */
export function PartTile({
  number,
  status,
  readers,
  fraction,
  freeLabel,
  mineLabel,
  isSelected,
  isMine,
  accessibilityLabel,
  onPress,
  testID,
}: PartTileProps) {
  const colors = useColorValues();
  const isDone = status === 'done';
  const isFree = status === 'free' && !isMine;
  const surface = isSelected
    ? {
        backgroundColor: colors.glassVeil,
        borderColor: colors.actionTint,
        borderWidth: memorialShapes.selectedEdge,
      }
    : isMine
      ? {
          backgroundColor: colors.memorialMine,
          borderColor: colors.actionTint,
          borderWidth: memorialShapes.mineEdge,
        }
      : isDone
        ? {
            backgroundColor: colors.memorialDoneBottom,
            backgroundImage: `linear-gradient(160deg, ${colors.memorialDoneTop}, ${colors.memorialDoneBottom})`,
            borderColor: colors.memorialDoneEdge,
            borderWidth: 1,
          }
        : isFree
          ? {
              borderColor: colors.memorialFreeEdge,
              borderWidth: memorialShapes.freeEdge,
              borderStyle: 'dashed' as const,
            }
          : {
              backgroundColor: colors.glassTonal,
              borderColor: colors.glassDivider,
              borderWidth: 1,
            };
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
      {isDone ? (
        <View style={styles.check}>
          <Icon symbol={CHECK} textStyle="caption" tint={colors.memorialCheck} />
        </View>
      ) : null}
      <CellText variant="cellNumber" color={isDone ? colors.memorialDoneInk : colors.heading}>
        {number}
      </CellText>
      {isMine && mineLabel !== undefined ? (
        <CellText variant="caption" color={colors.actionTint} isEmphasized style={styles.mine}>
          {mineLabel}
        </CellText>
      ) : readers.length === 0 ? (
        <CellText variant="caption" color={colors.muted}>
          {freeLabel}
        </CellText>
      ) : (
        <View style={styles.readers}>
          {readers.slice(0, 2).map((reader, index) => (
            <View key={index} style={index > 0 ? styles.overlap : null}>
              <Avatar content={{ initial: reader.initial }} color={reader.color} size="tiny" />
            </View>
          ))}
        </View>
      )}
      {status === 'reading' && !isMine ? (
        <View style={[styles.bar, { backgroundColor: colors.glassDivider }]}>
          <View
            style={[
              styles.barFill,
              { backgroundColor: colors.water, width: `${Math.max(6, fraction * 100)}%` },
            ]}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: Math.max(layout.touchTarget, memorialShapes.cellHeight),
    borderRadius: memorialShapes.cellRadius,
    alignItems: 'center',
    paddingTop: memorialShapes.cellTop,
    rowGap: memorialShapes.cellRowGap,
  },
  pressed: { opacity: stateOpacity.pressed },
  check: {
    position: 'absolute',
    top: memorialShapes.cellCheckTop,
    end: memorialShapes.cellCheckEnd,
  },
  readers: { flexDirection: 'row' },
  overlap: { marginStart: -memorialShapes.cellReaderOverlap },
  mine: { marginTop: memorialShapes.cellMineTop },
  cellText: { textAlign: 'center' },
  bar: {
    position: 'absolute',
    start: memorialShapes.cellBarInset,
    end: memorialShapes.cellBarInset,
    bottom: memorialShapes.cellBarBottom,
    height: memorialShapes.cellBarHeight,
    borderRadius: memorialShapes.cellBarHeight,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: memorialShapes.cellBarHeight },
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
  variant: 'cellNumber' | 'caption';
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
