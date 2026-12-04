import { StyleSheet, View } from 'react-native';

import { pieceSizes, radius } from '../tokens';
import { useColorValues } from '../use-colors';
import { veilColor } from './glass-rim';
import { StarMark } from './star-mark';

/** A step's node on a path: reached (gold star), in progress (water bead), to come (small ring). */
export type PathThreadNode = 'done' | 'now' | 'ahead';

/** A half of the channel above or below a node (see `PathThread`). */
export type PathThreadLine = 'none' | 'gold' | 'goldToWater' | 'water' | 'track';

export interface PathThreadProps {
  node: PathThreadNode;
  /** The half of the channel from the step before. */
  above: PathThreadLine;
  /** The half of the channel to the next step. */
  below: PathThreadLine;
  /** The space to the next step: the channel runs through it, so the path has no break. */
  gapBelow: number;
  testID?: string;
}

/** The light ring around the bead in progress (`.node.now`: 4 points of water at 22 %). */
const NOW_HALO_ALPHA = 0.22;

/**
 * « Le fil d'eau » standing as a path (audit A to Z, board `10-mes-jardins`, D109; D88): the column
 * at the leading side of one step of a path, its node, and the halves of the channel that link it
 * to the steps before and after. Gold between the khatmas completed (the reward), water to the one
 * in progress (the progression), the empty channel towards those to come. Each step draws its own
 * column, as tall as its row, so the path follows rows of any height (Dynamic Type). A decoration:
 * the words of each step say what the path shows (accessibility.md › Vision: never colour alone),
 * so VoiceOver skips it. Mirrors with the row in Arabic.
 */
export function PathThread({ node, above, below, gapBelow, testID }: PathThreadProps) {
  const colors = useColorValues();
  const { gardenPath, thread } = pieceSizes;
  const lineStyle = (line: PathThreadLine) => {
    switch (line) {
      case 'none':
        return null;
      case 'gold':
        return { backgroundColor: colors.goldLine };
      case 'goldToWater':
        return {
          backgroundColor: colors.waterFill,
          backgroundImage: `linear-gradient(180deg, ${colors.goldLine}, ${colors.waterFill})`,
        };
      case 'water':
        return { backgroundColor: colors.waterFill };
      case 'track':
        return { backgroundColor: colors.waterTrack };
    }
  };
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.column, { width: gardenPath.column, marginBottom: -gapBelow }]}
      testID={testID}
    >
      <View style={[styles.axis, { width: gardenPath.node }]}>
        <View style={[styles.half, { width: thread.standingThickness }, lineStyle(above)]} />
        <View
          style={[
            styles.node,
            {
              width: gardenPath.node,
              height: gardenPath.node,
              backgroundColor: colors.canvas,
            },
          ]}
        >
          {node === 'done' ? <StarMark size={gardenPath.doneStar} variant="seal" /> : null}
          {node === 'now' ? (
            <View
              style={{
                width: gardenPath.nowDot,
                height: gardenPath.nowDot,
                borderRadius: radius.full,
                backgroundColor: colors.waterFill,
                boxShadow: `0px 0px 0px ${gardenPath.nowHalo}px ${veilColor(colors.waterFill, NOW_HALO_ALPHA)}, 0px 0px ${thread.glow}px ${colors.waterGlow}`,
              }}
            />
          ) : null}
          {node === 'ahead' ? (
            <View
              style={{
                width: gardenPath.aheadDot,
                height: gardenPath.aheadDot,
                borderRadius: radius.full,
                borderWidth: gardenPath.aheadRing,
                borderColor: colors.inkFaint,
              }}
            />
          ) : null}
        </View>
        <View style={[styles.half, { width: thread.standingThickness }, lineStyle(below)]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch', alignItems: 'flex-start' },
  axis: { flex: 1, alignItems: 'center' },
  half: { flex: 1, borderRadius: radius.full },
  node: { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
