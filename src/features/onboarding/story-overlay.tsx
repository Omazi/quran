import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { AppText, useColorValues, voiceStoryLayout as L } from '@/ui';

import { STORY_PAGES, type OnboardingPage } from './pages';
import { indicatorTop, type StageLayout } from './stage-layout';
import { STORY_MOTION } from './config';
import { indicatorDotWidth } from './paging';
import { isNameOnNight, nightLook, storyMarks } from './story-math';
import { storyPositionAt } from './story-track';

export interface StoryOverlayProps {
  readonly pages: readonly OnboardingPage[];
  readonly pageIndex: number;
  readonly position: SharedValue<number>;
  /** Where each page stands in the story of the stage: the name follows the stage's night. */
  readonly stops: readonly number[];
  readonly layout: StageLayout;
  readonly isReplay: boolean;
  readonly showPage: (page: number) => void;
}

/**
 * What stays in place over the pages: the app's name at the top (`.brand`), dark on the warm sky
 * and light on the dusk, and the horizontal page indicator at the bottom (maquette-wow
 * MOTION-SPEC.md §4, `.o-dots`): 6 pt dots, the current page's 20 pt long, changing with the
 * finger, in the reading direction (mirrored in right to left). The dots do not take touches (a
 * swipe that starts on them still turns the page); for VoiceOver they are one adjustable element
 * that turns the pages (gestures.md › Best practices: more than one way).
 */
export function StoryOverlay({
  pages,
  pageIndex,
  position,
  stops,
  layout,
  isReplay,
  showPage,
}: StoryOverlayProps) {
  const { t } = useTranslation(['onboarding', 'common']);
  // The night belongs to the stage's story: read on its place there, not on the page's.
  const marks = useMemo(() => storyMarks(STORY_PAGES), []);
  // The name and the dots change colour at a moment, in 400 ms (motion spec §4), not with every
  // frame of the finger: the name when the night reaches the top, the dots past half the night.
  const nameNight = useSharedValue(0);
  const dotsNight = useSharedValue(0);
  const timing = { duration: STORY_MOTION.nameColorMs, easing: Easing.inOut(Easing.ease) };
  useAnimatedReaction(
    () => isNameOnNight(storyPositionAt(position.get(), stops)),
    (isNight, was) => {
      if (isNight !== was) nameNight.set(withTiming(isNight ? 1 : 0, timing));
    },
  );
  useAnimatedReaction(
    () => nightLook(storyPositionAt(position.get(), stops), marks).night > 0.5,
    (isNight, was) => {
      if (isNight !== was) dotsNight.set(withTiming(isNight ? 1 : 0, timing));
    },
  );
  // On the last page "Créer mon jardin" takes the indicator's room: it fades as that page comes.
  const last = pages.length - 1;
  const indicator = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, last - position.get())),
  }));
  const dark = useAnimatedStyle(() => ({ opacity: 1 - nameNight.get() }));
  const light = useAnimatedStyle(() => ({ opacity: nameNight.get() }));
  return (
    <>
      {isReplay ? null : (
        <View
          style={[styles.brand, { top: layout.brandTop }]}
          pointerEvents="none"
          testID="onboarding-brand"
        >
          <Animated.View style={dark}>
            <AppText variant="title2" color="heading" align="center" accessibilityRole="text">
              {t('common:appName')}
            </AppText>
          </Animated.View>
          <Animated.View
            style={[StyleSheet.absoluteFill, light]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <AppText variant="title2" color="onAction" align="center">
              {t('common:appName')}
            </AppText>
          </Animated.View>
        </View>
      )}
      <Animated.View
        style={[styles.dots, { top: indicatorTop(layout) }, indicator]}
        pointerEvents="none"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('pager.label')}
        accessibilityValue={{
          text: t('pager.position', { page: pageIndex + 1, total: pages.length }),
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'increment')
            showPage(Math.min(pages.length - 1, pageIndex + 1));
          if (nativeEvent.actionName === 'decrement') showPage(Math.max(0, pageIndex - 1));
        }}
        testID="onboarding-pager-indicator"
      >
        {pages.map((page, index) => (
          <Dot key={page.id} index={index} position={position} night={dotsNight} />
        ))}
      </Animated.View>
    </>
  );
}

/**
 * One dot: its length from the position (the current page's 20 pt, the others 6 pt), the current
 * dot's colour as a layer over the plain one (opacity, not a colour per frame), both tinted for
 * the night.
 */
function Dot({
  index,
  position,
  night,
}: {
  index: number;
  position: SharedValue<number>;
  night: SharedValue<number>;
}) {
  const day = useColorValues();
  const dark = useColorValues('dark');
  const shape = useAnimatedStyle(() => ({ width: indicatorDotWidth(index, position.get()) }));
  const plain = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(night.get(), [0, 1], [day.pageDot, dark.pageDot]),
  }));
  const current = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(index - position.get())),
    backgroundColor: interpolateColor(night.get(), [0, 1], [day.pageDotCurrent, dark.nightPageInk]),
  }));
  return (
    <Animated.View style={[styles.dot, shape]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dotFill, plain]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.dotFill, current]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  brand: { position: 'absolute', start: 0, end: 0 },
  // A row in the reading direction: the first page's dot at the start edge.
  dots: {
    position: 'absolute',
    start: 0,
    end: 0,
    height: L.indicatorHeight,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: L.indicatorGap,
  },
  dot: { height: L.indicatorDot },
  dotFill: { borderRadius: L.indicatorDot / 2 },
});
