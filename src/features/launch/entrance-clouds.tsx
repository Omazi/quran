import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type DerivedValue } from 'react-native-reanimated';

import { ENTRANCE } from './config';
import { CLOUD_FRAMES, CLOUD_THRESHOLDS } from './cloud-frames.generated';
import { crossfade } from './crossfade';
import type { EntranceFrame } from './entrance-timeline';

/**
 * How much of the cloud picture `index` shows at the threshold `open` (make_clouds.py): the next
 * picture, further open, whole; the one before it fading out over it as the threshold passes from
 * it to the next. Over each other, they give every threshold in between.
 */
export function cloudWeight(index: number, open: number): number {
  'worklet';
  return crossfade(CLOUD_THRESHOLDS, index, open, 'over');
}

function CloudPicture({
  frame,
  index,
  source,
}: {
  frame: DerivedValue<EntranceFrame>;
  index: number;
  source: number;
}) {
  const style = useAnimatedStyle(() => ({ opacity: cloudWeight(index, frame.get().cloudOpen) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" />
    </Animated.View>
  );
}

/**
 * The clouds the entrance crosses (D149): the flat mist of the launch screen, the relief of the
 * clouds coming on it, then the clouds opening from inside (thin places first) and spreading
 * towards the edges as they are crossed. Pictures baked once (tools/launch-clouds), laid over each
 * other; only their opacity and the zoom move, on the UI thread (animate › transform and opacity
 * only). No GL: the 3D garden keeps the only GL context of the start (D149).
 */
export function EntranceClouds({
  frame,
  theme,
  mist,
}: {
  frame: DerivedValue<EntranceFrame>;
  theme: 'day' | 'night';
  /** The launch screen's colour under it: the phone's appearance, not the hour's. */
  mist: string;
}) {
  const flat = useAnimatedStyle(() => ({ opacity: frame.get().relief < 1 ? 1 : 0 }));
  const clouds = useAnimatedStyle(() => {
    const f = frame.get();
    return {
      opacity: f.relief * f.cloudCover,
      transform: [{ scale: f.cloudZoom }],
    };
  });
  const { centre } = ENTRANCE.zoom;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="launch-clouds">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: mist }, flat]} />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: `${centre.x * 100}% ${centre.y * 100}%` },
          clouds,
        ]}
      >
        {/* The picture further open lies under the one before it, which fades out over it. */}
        {CLOUD_FRAMES[theme]
          .map((source, index) => ({ source, index }))
          .reverse()
          .map(({ source, index }) => (
            <CloudPicture key={index} frame={frame} index={index} source={source} />
          ))}
      </Animated.View>
    </View>
  );
}
