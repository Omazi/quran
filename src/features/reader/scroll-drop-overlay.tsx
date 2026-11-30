import { useEffect, useRef } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, motion, textStyles, useColors } from '@/ui';

import { READER_CONFIG } from './config';
import { FORM_FROM_SCALE, FORM_SAG_POINTS, type Point } from './drop-moment';
import { DROP_SYMBOL, DropSplash, splashTiming } from './drop-overlay';
import {
  dropFinishAt,
  handoffVelocity,
  planDropFinish,
  scrollDropFrame,
  scrollDropPose,
  scrollDropProgress,
  scrollDropRamp,
  smoothedVelocity,
  type DropFinishPlan,
} from './drop-scroll';
import type { DropPageOnScreen } from './scroll-reading';

/**
 * Drops finishing their fall at once: one under the finger hands off while the last one may still
 * be falling (a page is at least a screen long, a fall under a second). A third reuses the oldest.
 */
const SLOT_COUNT = 2;
/** animate › Easing: the strong ease-out for what enters or leaves. */
const EASE_OUT = Easing.bezier(...motion.curves.out);

/**
 * The blend of the size and stretch at the hand-off: Reanimated's `Easing.out(Easing.cubic)`,
 * written out so that the worklet needs no curve built at run time.
 */
function easeOutCubic(t: number): number {
  'worklet';
  return 1 - (1 - t) ** 3;
}
/** The ring moves when the pill comes: the drop's aim follows it, critically damped (apple-design › Behavior over animation, Move: damping 1, response 0.4). */
const AIM_SPRING = { duration: 400, dampingRatio: 1 } as const;

/** A drop handed to gravity: where it left the finger, and how it looked then. */
interface FinishState {
  readonly dropId: number;
  readonly plan: DropFinishPlan;
  readonly scale0: number;
  readonly opacity0: number;
}

interface FinishSlot {
  readonly state: SharedValue<FinishState | null>;
  readonly clock: SharedValue<number>;
  readonly splash: SharedValue<number>;
  /** Where the drop landed across the screen: its splash stays there if the ring moves on. */
  readonly landedX: SharedValue<number>;
}

/** What the screen asks of the UI thread: drops to hand off, then the page whose drop to follow. */
interface Command {
  readonly sequence: number;
  readonly handoffs: readonly { readonly dropId: number; readonly slot: number }[];
  readonly page: number | null;
  readonly end: number;
  readonly viewportHeight: number;
  readonly ramp: number;
}

export interface ScrollDropOverlayProps {
  /** The page whose drop the scroll moves (`nextDropPage`); null when none. */
  dropPage: DropPageOnScreen | null;
  /** The scroll's offset, on the UI thread (`ReaderScroll`). */
  scrollOffset: SharedValue<number>;
  /** The end of the thread in the clear text, where the drop beads, and the pill's ring. */
  from: Point;
  to: Point;
  /** How long the time-based drop takes to fall from `from` to `to`: its gravity. */
  fallMs: number;
  /** The drops of pages that counted while this one followed the scroll: gravity finishes them. */
  handedOff: readonly { readonly id: number }[];
  /** A drop reached the pill: the screen moves the counter and plays the splash's feedback. */
  onLanded: (dropId: number) => void;
}

/**
 * The reader's drop under the finger (owner's decision of 29 November 2026, D65). While the end of
 * the page that will count nears the screen, the scroll alone moves the drop: it beads at the end
 * of the page's thread, then slides toward the pill, and goes back or shrinks away when the
 * reader scrolls back (gestures › Track phase). When the page counts, gravity finishes the fall
 * from where the drop is, at the speed the finger gave it (apple-design › Velocity handoff), and it
 * splashes in the ring. A drop whose page did not count after all shrinks away. Everything moves
 * on the UI thread, by transforms only, with no React render per scroll event or per frame
 * (gestures › No React state per move event); nothing runs while nothing moves (D52, D57). The
 * same water symbol as the time-based drop (`DropOverlay`). Never drawn with Reduce Motion: the
 * screen does not mount it.
 */
export function ScrollDropOverlay({
  dropPage,
  scrollOffset,
  from,
  to,
  fallMs,
  handedOff,
  onLanded,
}: ScrollDropOverlayProps) {
  const colors = useColors();
  const end = useSharedValue(Number.NaN);
  const height = useSharedValue(1);
  const ramp = useSharedValue(1);
  const followed = useSharedValue<number | null>(null);
  const presence = useSharedValue(0);
  const velocity = useSharedValue(0);
  const sampledAt = useSharedValue(0);
  const aimX = useSharedValue(to.x);
  const command = useSharedValue<Command>({
    sequence: 0,
    handoffs: [],
    page: null,
    end: Number.NaN,
    viewportHeight: 1,
    ramp: 1,
  });
  const slots: readonly FinishSlot[] = [useFinishSlot(), useFinishSlot()];

  useEffect(() => {
    aimX.set(withSpring(to.x, AIM_SPRING));
  }, [aimX, to.x]);

  // The screen's changes go to the UI thread as one command, in order: the drops handed off are
  // taken from where they are on screen before the next page's drop takes the place.
  const sequence = useRef(0);
  const assigned = useRef(new Set<number>());
  const nextSlot = useRef(0);
  const page = dropPage?.page ?? null;
  const pageEnd = dropPage?.end ?? Number.NaN;
  const viewportHeight = dropPage?.viewportHeight ?? null;
  useEffect(() => {
    const handoffs = handedOff
      .filter((drop) => !assigned.current.has(drop.id))
      .map((drop) => {
        assigned.current.add(drop.id);
        const slot = nextSlot.current;
        nextSlot.current = (slot + 1) % SLOT_COUNT;
        return { dropId: drop.id, slot };
      });
    sequence.current += 1;
    command.set({
      sequence: sequence.current,
      handoffs,
      page,
      end: pageEnd,
      viewportHeight: viewportHeight ?? Number.NaN,
      ramp: viewportHeight === null ? Number.NaN : scrollDropRamp(viewportHeight),
    });
  }, [command, handedOff, page, pageEnd, viewportHeight]);

  useAnimatedReaction(
    () => command.get(),
    (next, previous) => {
      if (previous !== null && next.sequence === previous.sequence) return;
      const now = Date.now();
      for (const { dropId, slot: index } of next.handoffs) {
        const slot = slots[index];
        if (slot === undefined) continue;
        const pose = scrollDropPose(
          scrollDropProgress(end.get(), scrollOffset.get(), height.get(), ramp.get()),
        );
        const shown = presence.get() * pose.opacity;
        const plan = planDropFinish(
          pose.s,
          handoffVelocity(velocity.get(), now - sampledAt.get()),
          fallMs,
        );
        slot.state.set({
          dropId,
          plan,
          scale0: pose.scale * (FORM_FROM_SCALE + (1 - FORM_FROM_SCALE) * presence.get()),
          opacity0: shown,
        });
        slot.splash.set(0);
        slot.clock.set(0);
        slot.clock.set(
          withTiming(
            plan.durationMs,
            { duration: Math.max(1, plan.durationMs), easing: Easing.linear },
            (finished) => {
              if (finished !== true) return;
              slot.landedX.set(aimX.get());
              slot.splash.set(withTiming(1, splashTiming()));
              scheduleOnRN(onLanded, dropId);
            },
          ),
        );
        // The drop under the finger is now this falling one.
        presence.set(0);
      }
      if (next.page === null) {
        // Its page will not count after all: it shrinks away where it is.
        presence.set(
          withTiming(0, {
            duration: READER_CONFIG.drop.scroll.presenceMs,
            easing: EASE_OUT,
          }),
        );
        followed.set(null);
        return;
      }
      if (next.page !== followed.get()) {
        velocity.set(0);
        presence.set(
          withTiming(1, {
            duration: READER_CONFIG.drop.scroll.presenceMs,
            easing: EASE_OUT,
          }),
        );
      }
      followed.set(next.page);
      end.set(next.end);
      height.set(next.viewportHeight);
      ramp.set(next.ramp);
    },
  );

  // The speed of the drop under the finger, for the hand-off: sampled at each scroll event only.
  useAnimatedReaction(
    () => ({
      s: scrollDropPose(scrollDropProgress(end.get(), scrollOffset.get(), height.get(), ramp.get()))
        .s,
      end: end.get(),
    }),
    (next, previous) => {
      const now = Date.now();
      const elapsed = now - sampledAt.get();
      if (previous === null || previous.end !== next.end || !(elapsed > 0)) {
        if (previous === null || previous.end !== next.end) velocity.set(0);
        sampledAt.set(now);
        return;
      }
      velocity.set(smoothedVelocity(velocity.get(), (next.s - previous.s) / elapsed, elapsed));
      sampledAt.set(now);
    },
  );

  const followingStyle = useAnimatedStyle(() => {
    const pose = scrollDropPose(
      scrollDropProgress(end.get(), scrollOffset.get(), height.get(), ramp.get()),
    );
    const size = FORM_FROM_SCALE + (1 - FORM_FROM_SCALE) * presence.get();
    const frame = scrollDropFrame(pose, from, { x: aimX.get(), y: to.y }, size);
    return {
      opacity: pose.opacity * presence.get(),
      transform: [
        { translateX: frame.x },
        { translateY: frame.y },
        { scaleX: frame.scaleX },
        { scaleY: frame.scaleY },
      ],
    };
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="reader-scroll-drop">
      <Animated.View style={[styles.drop, followingStyle]} testID="reader-scroll-drop-following">
        <Icon symbol={DROP_SYMBOL} textStyle="title3" tint={colors.waterFill} />
      </Animated.View>
      {slots.map((slot, index) => (
        <FinishingDrop
          key={index}
          slot={slot}
          from={from}
          to={to}
          aimX={aimX}
          tint={colors.waterFill}
          testID={`reader-scroll-drop-falling-${index}`}
        />
      ))}
    </View>
  );
}

function useFinishSlot(): FinishSlot {
  return {
    state: useSharedValue<FinishState | null>(null),
    clock: useSharedValue(0),
    splash: useSharedValue(0),
    landedX: useSharedValue(0),
  };
}

/** A drop gravity finishes, from where it left the finger to the ring, then its splash. */
function FinishingDrop({
  slot,
  from,
  to,
  aimX,
  tint,
  testID,
}: {
  slot: FinishSlot;
  from: Point;
  to: Point;
  aimX: SharedValue<number>;
  tint: ColorValue;
  testID: string;
}) {
  const style = useAnimatedStyle(() => {
    const state = slot.state.get();
    const elapsed = slot.clock.get();
    if (state === null || elapsed >= state.plan.durationMs) {
      return { opacity: 0, transform: [{ translateX: to.x }, { translateY: to.y }] };
    }
    const fall = dropFinishAt(elapsed, state.plan);
    // The size it had under the finger, and the stretch of its speed, come in over a moment.
    const blend = easeOutCubic(Math.min(1, elapsed / READER_CONFIG.drop.scroll.blendMs));
    const aim = { x: aimX.get(), y: to.y };
    const span = to.y - (from.y + FORM_SAG_POINTS);
    const frame = scrollDropFrame(
      {
        s: fall.s,
        scale: state.scale0 + (1 - state.scale0) * blend,
        opacity: 1,
        sag: FORM_SAG_POINTS,
      },
      from,
      aim,
      1,
      fall.velocity * span * blend,
    );
    return {
      opacity: state.opacity0 + (1 - state.opacity0) * blend,
      transform: [
        { translateX: frame.x },
        { translateY: frame.y },
        { scaleX: frame.scaleX },
        { scaleY: frame.scaleY },
      ],
    };
  });
  // The pill's ring moves when its words change on landing: the splash stays where the drop landed.
  const splashPlace = useAnimatedStyle(() => ({
    transform: [{ translateX: slot.landedX.get() }],
  }));
  return (
    <>
      <Animated.View style={[styles.drop, style]} testID={testID}>
        <Icon symbol={DROP_SYMBOL} textStyle="title3" tint={tint} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, splashPlace]}
        testID={`${testID}-splash`}
      >
        <DropSplash at={{ x: 0, y: to.y }} progress={slot.splash} />
      </Animated.View>
    </>
  );
}

const DROP_SIZE = textStyles.title3.fontSize;

const styles = StyleSheet.create({
  // As the time-based drop: drawn around its middle, it stretches from its tip.
  drop: {
    position: 'absolute',
    left: -DROP_SIZE / 2,
    top: -DROP_SIZE / 2,
    transformOrigin: 'top',
  },
});
