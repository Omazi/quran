import Svg, { G, Path } from 'react-native-svg';

import { LAUNCH_MARK } from './mark-geometry';

/** The drops and the leaf sit a little lighter than the word, as the maquette signs (`.62`). */
const ACCENT_OPACITY = 0.62;

export interface BrandMarkProps {
  /** The side of the square the mark is drawn in, in points. */
  size: number;
  /** The one ink of the whole mark: chosen by the caller on what is behind it. */
  ink: string;
  testID?: string;
}

/**
 * The calligraphy of the app's icon, still and in one ink: the signature of a contemplated garden
 * and of a picture to share (award review v3). It is the icon's own outline (`LAUNCH_MARK`), not
 * text and not a new drawing (charter: no hand-drawn illustration). Decorative: the words beside
 * it name the app, screen readers skip it.
 */
export function BrandMark({ size, ink, testID }: BrandMarkProps) {
  const { x, y, size: side } = LAUNCH_MARK.viewBox;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`${x} ${y} ${side} ${side}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      <Path d={LAUNCH_MARK.word} fill={ink} />
      <G opacity={ACCENT_OPACITY}>
        {LAUNCH_MARK.drops.map((d) => (
          <Path key={d.slice(0, 24)} d={d} fill={ink} />
        ))}
        <Path d={LAUNCH_MARK.leaf} fill={ink} fillRule="evenodd" />
      </G>
    </Svg>
  );
}
