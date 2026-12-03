import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BrandMark } from '@/features/launch';
import { GARDEN_PICTURE_PIXELS } from '@/features/garden';
import {
  SkyGradient,
  StorySunLight,
  accountDawnShapes as A,
  firstDropShapes as F,
  storySkies,
  useColorValues,
  voiceStoryLayout as L,
} from '@/ui';

import { introBase } from '../intro-pictures';
import { gardenPlanLines } from './first-drop-layers';
import { IntroPicture } from './intro-picture';

export interface DawnEarthProps {
  /** The screen, in points, and its safe area's top. */
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly testID?: string;
}

/** The bare earth of the first page (`g0`), as the presentation ships it. */
const BARE_EARTH = introBase('h00-f0');

/**
 * The dawn of the presentation's first page, still (ui-award `account`, D98: « le ciel d'aube de
 * la page 1, la terre et son plan »): its sky and its one sun, the bare earth, wider than the
 * screen, with the plan of the garden traced in gold, and the app's name above. The account's
 * panel of glass floats over it: the garden it protects is the one that is about to grow. The sky
 * keeps its day values in both appearances, as the mockup draws it (`account-dark`): it is a
 * scene, and the glass over it takes the appearance. A picture: screen readers never reach it,
 * touches go through.
 */
export function DawnEarth({ width, height, top, testID }: DawnEarthProps) {
  // The sky keeps its day values: so do the plan and the name drawn on it.
  const colors = useColorValues('light');
  const earthWidth = width * A.earthWidthShare;
  const box = useMemo(
    () => ({
      width: earthWidth,
      height: (earthWidth * GARDEN_PICTURE_PIXELS.height) / GARDEN_PICTURE_PIXELS.width,
    }),
    [earthWidth],
  );
  const lines = useMemo(() => gardenPlanLines(box), [box]);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      <SkyGradient {...storySkies.dawn.light} />
      <StorySunLight
        name="dawn"
        width={width}
        height={height}
        appearance="light"
        testID={testID === undefined ? undefined : `${testID}-sun`}
      />
      <View
        style={[
          styles.earth,
          {
            top: top + A.earthBelowTop,
            left: (width - box.width) / 2,
            width: box.width,
            height: box.height,
          },
        ]}
      >
        {BARE_EARTH === undefined ? null : <IntroPicture asset={BARE_EARTH} />}
        {/* Laid over the picture as the picture is laid: both absolute (on the web a static view
            is painted under an absolute sibling). */}
        <Svg
          width={box.width}
          height={box.height}
          style={StyleSheet.absoluteFill}
          testID={testID === undefined ? undefined : `${testID}-plan`}
        >
          {lines.map((line) => (
            <Path
              key={line.d}
              d={line.d}
              fill="none"
              stroke={colors.planGold}
              strokeOpacity={F.planGlowOpacity}
              strokeWidth={F.planGlowLine}
              strokeLinejoin="round"
            />
          ))}
          {lines.map((line) => (
            <Path
              key={`${line.d}-line`}
              d={line.d}
              fill="none"
              stroke={colors.planGold}
              strokeWidth={F.planLine}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </Svg>
      </View>
      <View style={[styles.brand, { top: top + A.brandTop }]}>
        <BrandMark size={L.brandHeight} ink={colors.onAction} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  earth: { position: 'absolute' },
  brand: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
});
