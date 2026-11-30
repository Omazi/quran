import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import type { GardenAnchors } from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  GlassSurface,
  getWritingDirection,
  layout,
  pieceSizes,
  radius,
  stateOpacity,
  useColorValues,
} from '@/ui';

import type { CalloutContent } from './callout-content';
import {
  placeCallout,
  type CalloutAnchor,
  type CalloutBounds,
  type CalloutMetrics,
  type CalloutPlacement,
  type CalloutSize,
} from './callout-placement';
import { CALLOUT_MOTION } from './config';

const METRICS: CalloutMetrics = {
  leader: layout.callout.leader,
  leaderMin: layout.callout.leaderMin,
  dotRadius: pieceSizes.calloutDot / 2,
  cornerInset: radius.homeCallout,
};

const EASE_OUT = Easing.bezier(...CALLOUT_MOTION.easeOut);

/** The anchor the content asks for: the plant, or the fountain when nothing grows (or not yet). */
function anchorOf(
  anchors: GardenAnchors | null,
  kind: CalloutContent['anchor'],
): CalloutAnchor | null {
  if (anchors === null) return null;
  return (kind === 'growth' ? anchors.growth : null) ?? anchors.centre;
}

interface CalloutGeometry {
  readonly boxX: SharedValue<number>;
  readonly boxY: SharedValue<number>;
  readonly lineX: SharedValue<number>;
  readonly lineTop: SharedValue<number>;
  readonly lineHeight: SharedValue<number>;
  readonly dotY: SharedValue<number>;
  /** 1 when the dot and the leader show (pinned), 0 when resting. */
  readonly pinned: SharedValue<number>;
  /** 1 below the plant, 0 above: where the pop grows from. */
  readonly below: SharedValue<number>;
  /** 1 shown, 0 faded out (the plant left the room). */
  readonly shown: SharedValue<number>;
}

export interface CalloutPlacementHandle {
  /** Give it to the garden (`LivingGarden.onAnchors`): stable, it never renders the screen. */
  readonly onAnchors: (anchors: GardenAnchors | null) => void;
  readonly geometry: CalloutGeometry;
  /** Measured once the glass has its size. */
  readonly onBoxLayout: (event: LayoutChangeEvent) => void;
  /** False while the plant is out of the room: VoiceOver and touches skip the faded callout. */
  readonly isShown: boolean;
  /** True once the callout has had a first place: its entrance plays then, where it is seen. */
  readonly isPlaced: boolean;
}

/**
 * Keeps the callout on its anchor (home design B). The garden tells where the plant stands when the
 * camera moves it (`GardenSurface.setAnchorListener`); the placement is worked out here, on the
 * JavaScript thread, and written into shared values that only the callout's own styles read: no
 * React render while the garden turns. A render happens only when the callout hides or shows again.
 */
export function useCalloutPlacement(
  anchorKind: CalloutContent['anchor'],
  bounds: CalloutBounds | null,
): CalloutPlacementHandle {
  const boxX = useSharedValue(0);
  const boxY = useSharedValue(0);
  const lineX = useSharedValue(0);
  const lineTop = useSharedValue(0);
  const lineHeight = useSharedValue(0);
  const dotY = useSharedValue(0);
  const pinned = useSharedValue(0);
  const below = useSharedValue(1);
  const shown = useSharedValue(0);
  // Shown until a placement says otherwise: before the first measure the words stay readable.
  const [isShown, setShown] = useState(true);
  const wasVisible = useRef<boolean | null>(null);
  const [size, setSize] = useState<CalloutSize | null>(null);
  const [isPlaced, setPlaced] = useState(false);
  const wasPlaced = useRef(false);

  // Undefined until the garden tells: as soon as it has a size (the still picture's fountain), then
  // from its first 3D frame on (the plant). Null: no anchor known at all, the callout rests.
  const anchors = useRef<GardenAnchors | null | undefined>(undefined);
  const inputs = useRef({ anchorKind, bounds, size });
  const apply = useCallback(() => {
    const { anchorKind: kind, bounds: room, size: measured } = inputs.current;
    if (room === null || measured === null || anchors.current === undefined) return;
    const placement: CalloutPlacement = placeCallout({
      anchor: anchorOf(anchors.current, kind),
      size: measured,
      bounds: room,
      metrics: METRICS,
    });
    const isVisible = placement.kind !== 'hidden';
    if (!wasPlaced.current) {
      wasPlaced.current = true;
      setPlaced(true);
    }
    if (placement.kind === 'pinned') {
      boxX.set(placement.box.x);
      boxY.set(placement.box.y);
      lineX.set(placement.line.x);
      lineTop.set(placement.line.top);
      lineHeight.set(placement.line.bottom - placement.line.top);
      dotY.set(placement.dot.y);
      below.set(placement.side === 'below' ? 1 : 0);
      pinned.set(1);
    } else if (placement.kind === 'resting') {
      boxX.set(placement.box.x);
      boxY.set(placement.box.y);
      pinned.set(0);
    }
    // Only when it changes: the garden reports every frame of a turn.
    if (wasVisible.current !== isVisible) {
      wasVisible.current = isVisible;
      shown.set(
        withTiming(isVisible ? 1 : 0, { duration: CALLOUT_MOTION.fadeMs, easing: EASE_OUT }),
      );
      setShown(isVisible);
    }
  }, [boxX, boxY, lineX, lineTop, lineHeight, dotY, below, pinned, shown]);

  useLayoutEffect(() => {
    inputs.current = { anchorKind, bounds, size };
    apply();
  }, [anchorKind, bounds, size, apply]);

  const onAnchors = useCallback(
    (next: GardenAnchors | null) => {
      anchors.current = next;
      apply();
    },
    [apply],
  );
  const onBoxLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (!(width > 0 && height > 0)) return;
    setSize((was) =>
      was !== null && was.width === width && was.height === height ? was : { width, height },
    );
  }, []);
  return {
    onAnchors,
    onBoxLayout,
    isShown,
    isPlaced,
    geometry: { boxX, boxY, lineX, lineTop, lineHeight, dotY, pinned, below, shown },
  };
}

export interface GrowthCalloutProps {
  content: CalloutContent;
  placement: CalloutPlacementHandle;
  appearance: 'light' | 'dark';
  /** Opacity of the glass's tint where the app draws it: `calloutVeil`, chosen over the garden. */
  veil: number;
  /** The width the box may take: the room between the screen's margins, 260 points at most. */
  maxWidth: number;
  /** The chrome's own opacity (contemplating the garden hides it, `useContemplation`). */
  chrome: SharedValue<number>;
  isMotionReduced: boolean;
  /** What the card's chevron did: the camera goes to the plant, a second tap comes back. */
  onLookAtGrowth: () => void;
}

/**
 * The callout of what grows, pinned to the plant in the home garden (design B, approved by the
 * owner on 29 November 2026), in place of the white card at the bottom of v3.
 *
 * - **Glass**, the regular variant, its tint thick enough for its two lines over the garden's
 *   colours (liquid-glass.md › Which variant: text over a busy background; › Review checklist 2: it replaces the dock's glass, it does
 *   not add one). Opaque with Reduce Transparency (`GlassBackdrop`).
 * - **A white leader and a dot** from the plant to the glass, which keep pointing at the plant in
 *   Arabic: the garden is not mirrored (right-to-left.md › Controls). The words inside align with
 *   the language.
 * - **Two lines at most for each text**, then cut: VoiceOver reads the whole text (the label), as
 *   the owner asked (deviation in SKILLS.md: typography.md › Supporting Dynamic Type).
 * - **A button** that shows the plant (the card's chevron), labelled with its words, read before
 *   « Lire et arroser » (voiceover.md › Navigation); plain text when nothing grows.
 * - **A gentle pop** from its dot when the growing item changes; opacity only with Reduce Motion
 *   (`CALLOUT_MOTION`).
 */
export function GrowthCallout({
  content,
  placement,
  appearance,
  veil,
  maxWidth,
  chrome,
  isMotionReduced,
  onLookAtGrowth,
}: GrowthCalloutProps) {
  const { t } = useGenderedTranslation('home');
  const colors = useColorValues(appearance);
  const { geometry, onBoxLayout, isShown, isPlaced } = placement;
  const entrance = useSharedValue(0);
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });
  // The pop plays when the growing item changes, and the first time the callout has a place.
  useEffect(() => {
    if (!isPlaced) return;
    entrance.set(0);
    entrance.set(withTiming(1, { duration: CALLOUT_MOTION.popMs, easing: EASE_OUT }));
  }, [content.itemKey, isPlaced, entrance]);

  const fromScale = isMotionReduced ? 1 : CALLOUT_MOTION.popFromScale;
  const { width: boxWidth, height: boxHeight } = boxSize;
  const boxStyle = useAnimatedStyle(() => {
    const scale = fromScale + (1 - fromScale) * entrance.get();
    // The pop grows from where the leader meets the glass (animate skill › 4).
    const originX =
      geometry.pinned.get() === 1 ? geometry.lineX.get() - geometry.boxX.get() : boxWidth / 2;
    const originY = geometry.pinned.get() === 1 && geometry.below.get() === 0 ? boxHeight : 0;
    return {
      opacity: geometry.shown.get() * entrance.get() * chrome.get(),
      transformOrigin: [originX, originY, 0],
      transform: [
        { translateX: geometry.boxX.get() },
        { translateY: geometry.boxY.get() },
        { scale },
      ],
    };
  });
  const lineStyle = useAnimatedStyle(() => ({
    opacity: geometry.shown.get() * geometry.pinned.get() * entrance.get() * chrome.get(),
    height: geometry.lineHeight.get(),
    transform: [
      { translateX: geometry.lineX.get() - pieceSizes.calloutLeader / 2 },
      { translateY: geometry.lineTop.get() },
    ],
  }));
  const dotStyle = useAnimatedStyle(() => ({
    opacity: geometry.shown.get() * geometry.pinned.get() * chrome.get(),
    transform: [
      { translateX: geometry.lineX.get() - pieceSizes.calloutDot / 2 },
      { translateY: geometry.dotY.get() - pieceSizes.calloutDot / 2 },
    ],
  }));
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      onBoxLayout(event);
      const { width, height } = event.nativeEvent.layout;
      setBoxSize((was) => (was.width === width && was.height === height ? was : { width, height }));
    },
    [onBoxLayout],
  );

  const text = (
    <View style={[styles.text, { direction: getWritingDirection() }]}>
      {/* The mockup's sizes (rapport 4.1, `.callout`: subhead emphasized, then footnote), which
          replace the smaller pair of design B (deviation 236). */}
      <AppText variant="subhead" emphasized color="heading" numberOfLines={2}>
        {content.title}
      </AppText>
      {content.detail === null ? null : (
        <AppText variant="footnote" color="muted" numberOfLines={2}>
          {content.detail}
        </AppText>
      )}
      {content.note === null ? null : (
        <AppText variant="footnote" color="muted" numberOfLines={2} testID="home-callout-note">
          {content.note}
        </AppText>
      )}
    </View>
  );
  const hidden = !isShown;
  return (
    // Placed in points from the screen's top left, as the garden reports them: the layer does not
    // mirror; the words inside follow the language.
    <View
      style={styles.layer}
      pointerEvents="box-none"
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      testID="home-callout"
    >
      <Animated.View
        style={[styles.line, { backgroundColor: colors.calloutLeader }, lineStyle]}
        pointerEvents="none"
      />
      <Animated.View
        style={[styles.dot, { backgroundColor: colors.calloutLeader }, dotStyle]}
        pointerEvents="none"
        testID="home-callout-dot"
      >
        <View style={[styles.dotCore, { backgroundColor: colors.action }]} />
      </Animated.View>
      <Animated.View
        style={[styles.box, { maxWidth }, boxStyle]}
        pointerEvents={hidden ? 'none' : 'box-none'}
        onLayout={onLayout}
      >
        <GlassSurface appearance={appearance} shape="callout" veil={veil}>
          {content.opensGrowth ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={content.accessibilityLabel}
              accessibilityHint={t('growing.lookHint')}
              onPress={onLookAtGrowth}
              style={({ pressed }) => [styles.inside, styles.target, pressed && styles.pressed]}
              testID={content.testID}
            >
              {text}
            </Pressable>
          ) : (
            <View
              style={styles.inside}
              accessible
              accessibilityLabel={content.accessibilityLabel}
              testID={content.testID}
            >
              {text}
            </View>
          )}
        </GlassSurface>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, direction: 'ltr' },
  // `start` in a layer that is always left to right: the screen's left edge, in Arabic too.
  box: { position: 'absolute', top: 0, start: 0 },
  inside: {
    paddingHorizontal: layout.callout.sides,
    paddingVertical: layout.callout.vertical,
    justifyContent: 'center',
  },
  target: { minHeight: layout.touchTarget },
  pressed: { opacity: stateOpacity.pressed },
  text: { rowGap: layout.callout.lineGap },
  line: { position: 'absolute', top: 0, start: 0, width: pieceSizes.calloutLeader },
  dot: {
    position: 'absolute',
    top: 0,
    start: 0,
    width: pieceSizes.calloutDot,
    height: pieceSizes.calloutDot,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotCore: {
    width: pieceSizes.calloutDotCore,
    height: pieceSizes.calloutDotCore,
    borderRadius: radius.full,
  },
});
