import { View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { recitationShapes } from '../tokens';
import { useAppearance, useColorValues } from '../use-colors';

export interface ReciterSealProps {
  /** The star of the voice: its number of points and the step of its one line ({8/3}). */
  readonly points: number;
  readonly step: number;
  /** Width and height, in points. */
  readonly size: number;
  /**
   * `paper` (default): gold on the paper, in a round seal. `deep`: light gold on the deep water,
   * in a square with rounded corners: the player's picture.
   */
  readonly ground?: 'paper' | 'deep';
  readonly testID?: string;
}

const greatestDivisor = (a: number, b: number): number => (b === 0 ? a : greatestDivisor(b, a % b));

/**
 * A star polygon {n/m} drawn in one line from point to point (`starPath` of the mockup): when n
 * and m share a divisor, as many lines as that divisor, each closed.
 */
export function starPolygonPath(points: number, step: number, radius: number, turn = 0): string {
  if (!Number.isSafeInteger(points) || points < 5 || !Number.isSafeInteger(step) || step < 2) {
    throw new RangeError(`No star {${points}/${step}}`);
  }
  const lines = greatestDivisor(points, step);
  let path = '';
  for (let start = 0; start < lines; start += 1) {
    let index = start;
    let isFirst = true;
    do {
      const angle = (index * 2 * Math.PI) / points + turn;
      const x = (radius * Math.sin(angle)).toFixed(2);
      const y = (-radius * Math.cos(angle)).toFixed(2);
      path += `${isFirst ? 'M' : 'L'}${x} ${y}`;
      isFirst = false;
      index = (index + step) % points;
    } while (index !== start);
    path += 'Z';
  }
  return path;
}

const S = recitationShapes;

/**
 * The seal of a reciter (maquette comprendre-ecouter, `seal()`): a star drawn in one line, a
 * smaller one turned inside it, a dot, two thin rings. Each voice has its own star; no photograph
 * of a person, ever (owner's decision of 3 December 2026). Repeated geometry, like the app's
 * eight-pointed star (SKILLS.md, deviation 81), not an illustration. Decorative: the reciter's
 * name is always written beside it.
 */
export function ReciterSeal({ points, step, size, ground = 'paper', testID }: ReciterSealProps) {
  const colors = useColorValues();
  const appearance = useAppearance();
  const isDeep = ground === 'deep';
  const star = starPolygonPath(points, step, S.sealStar);
  const inner = starPolygonPath(points, Math.max(2, step - 1), S.sealInnerStar, Math.PI / points);
  const view = S.sealView;
  const gradientId = `seal-${ground}-${points}-${step}`;
  const strong = isDeep ? colors.goldLight : colors.goldInk;
  const fine = isDeep ? colors.goldB : colors.goldLine;
  const ring = isDeep ? colors.goldLight : colors.goldLine;
  // The deep picture: the star drawn smaller in its square (`.seal.deep svg { scale: .74 }`).
  const scale = isDeep ? S.deepSealScale : 1;
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width: size, height: size }}
      testID={testID}
    >
      <Svg width={size} height={size} viewBox={`${-view} ${-view} ${view * 2} ${view * 2}`}>
        <Defs>
          <RadialGradient
            id={gradientId}
            cx="0"
            cy={view * (isDeep ? S.sealLight.deepY : S.sealLight.paperY)}
            r={view * S.sealLight.reach}
            gradientUnits="userSpaceOnUse"
          >
            {isDeep
              ? [
                  <Stop key="top" offset="0" stopColor={colors.water} />,
                  <Stop key="middle" offset={S.sealLight.deepMiddle} stopColor={colors.deep} />,
                  <Stop key="bottom" offset="1" stopColor={colors.deep2} />,
                ]
              : [
                  <Stop key="top" offset="0" stopColor={colors.card} />,
                  <Stop
                    key="rim"
                    offset="1"
                    stopColor={colors.goldLight}
                    stopOpacity={S.sealGroundGold[appearance]}
                  />,
                ]}
          </RadialGradient>
        </Defs>
        {isDeep ? (
          <Rect
            x={-view}
            y={-view}
            width={view * 2}
            height={view * 2}
            rx={view * 2 * S.deepSealCorner}
            fill={`url(#${gradientId})`}
          />
        ) : (
          <>
            <Circle r={view} fill={colors.card} />
            <Circle
              r={view}
              fill={`url(#${gradientId})`}
              stroke={colors.goldLine}
              strokeWidth={S.sealEdge}
              strokeOpacity={S.sealEdgeOpacity}
            />
          </>
        )}
        <G scale={scale} fill="none" strokeLinejoin="round">
          <Circle
            r={S.sealRing}
            stroke={ring}
            strokeWidth={S.sealStroke.ring}
            opacity={S.sealRingOpacity}
          />
          <Circle
            r={S.sealRingInner}
            stroke={ring}
            strokeWidth={S.sealStroke.ringInner}
            strokeDasharray={[...S.sealRingDash]}
            strokeLinecap="round"
            opacity={S.sealRingInnerOpacity}
          />
          <Path
            d={star}
            stroke={strong}
            strokeWidth={isDeep ? S.sealStroke.deepStar : S.sealStroke.star}
          />
          <Path d={inner} stroke={fine} strokeWidth={S.sealStroke.innerStar} />
          <Circle r={S.sealDot} fill={ring} />
        </G>
      </Svg>
    </View>
  );
}
