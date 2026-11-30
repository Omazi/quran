import Svg, { G, Path } from 'react-native-svg';
import { View } from 'react-native';

import { useColorValues } from '../use-colors';

export interface StarMarkProps {
  /** Width and height, in points. */
  size: number;
  /**
   * `outline`: the thin gold star at the top of the account sheet (docs/design/compte, state 01).
   * `seal`: the filled gold star that seals the envelope ("Vérifie ta boîte", state 14), or its
   * grey (`isFaded`) when the link has expired (state 16).
   * `medal`: the thin gold star alone, without its inside lines, that holds a surah's number in
   * the Quran tab's list (refonte 6.1, `.medal`).
   */
  variant: 'outline' | 'seal' | 'medal';
  isFaded?: boolean;
}

/** The eight-pointed star of the mockup (`STAR(r)`): 16 points, every other one inside. */
function starPath(r: number): string {
  const inner = Math.SQRT1_2 / Math.cos(Math.PI / 8);
  const points = Array.from({ length: 16 }, (_, i) => {
    const length = i % 2 === 1 ? r * inner : r;
    const angle = (i * Math.PI) / 8 - Math.PI / 2;
    return `${i === 0 ? 'M' : 'L'}${(Math.cos(angle) * length).toFixed(2)} ${(Math.sin(angle) * length).toFixed(2)}`;
  });
  return `${points.join('')}Z`;
}

/** Its inside lines (`INSIDE(r)`): from each inner corner to the square turned on its point. */
function insidePath(r: number): string {
  const inner = Math.SQRT1_2 / Math.cos(Math.PI / 8);
  const square = Math.SQRT2 - 1;
  const at = (length: number, angle: number) =>
    `${(Math.cos(angle) * length).toFixed(2)} ${(Math.sin(angle) * length).toFixed(2)}`;
  return Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const hub = at(r * square, angle);
    return `M${at(r * inner, angle - Math.PI / 8)}L${hub}L${at(r * inner, angle + Math.PI / 8)}M${at(r, angle)}L${hub}`;
  }).join('');
}

const VIEW = 30;
const RADIUS = 26;
const OUTLINE_WIDTH = 1.6;
const SEAL_LINE_WIDTH = 0.9;
/** The medal's line: 0.9 in the mockup's 24-point box, at this drawing's scale. */
const MEDAL_WIDTH = 2.1;

/**
 * The app's eight-pointed star, the same geometry as the rosette and the star pattern
 * (SKILLS.md, deviation 81: repeated geometry, not an illustration). Decorative: screen readers
 * skip it, the words beside it say everything.
 */
export function StarMark({ size, variant, isFaded = false }: StarMarkProps) {
  const colors = useColorValues();
  const gold = isFaded ? colors.dotEmpty : colors.ornament;
  const star = starPath(RADIUS);
  const inside = insidePath(RADIUS);
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`}>
        {variant === 'medal' ? (
          <G fill="none" stroke={colors.goldLine} strokeWidth={MEDAL_WIDTH} strokeLinejoin="round">
            <Path d={star} />
          </G>
        ) : variant === 'outline' ? (
          <G fill="none" stroke={gold} strokeWidth={OUTLINE_WIDTH} strokeLinejoin="round">
            <Path d={star} />
            <Path d={inside} opacity={0.7} />
          </G>
        ) : (
          <G>
            <Path d={star} fill={gold} />
            <Path
              d={inside}
              fill="none"
              stroke={colors.onAction}
              strokeWidth={SEAL_LINE_WIDTH * 2}
              opacity={0.55}
            />
          </G>
        )}
      </Svg>
    </View>
  );
}
