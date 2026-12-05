import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { BrandMark } from '@/features/launch';
import {
  AppearanceScope,
  ProgressThread,
  useAppearance,
  useColorValues,
  voiceStoryLayout as L,
  type StorySkyName,
} from '@/ui';

import type { OnboardingPage } from './pages';
import { indicatorTop, type StageLayout } from './stage-layout';
import { STORY_MOTION } from './config';
import { wordsArrival } from './first-drop';
import { indicatorShare } from './paging';
import { isNameOnNight, nightLook, type StoryMarks } from './story-math';
import { isSkyTopDark, skyIndexIn } from './story-skies';
import { storyPositionAt } from './story-track';
import type { FirstDrop } from './use-first-drop';

export interface StoryOverlayProps {
  readonly pages: readonly OnboardingPage[];
  readonly pageIndex: number;
  readonly position: SharedValue<number>;
  /** Where each page stands in the story of the stage: the name follows the stage's night. */
  readonly stops: readonly number[];
  /** Where the story's pages stand (its night, when it has the voice pages). */
  readonly marks: StoryMarks;
  /** The places among the skies of the pages under a sky of the day, and those skies. */
  readonly skyPlaces: readonly number[];
  readonly skies: readonly StorySkyName[];
  readonly layout: StageLayout;
  readonly isReplay: boolean;
  /** The first drop: the line of the first page comes after its words. */
  readonly firstDrop: FirstDrop;
  readonly showPage: (page: number) => void;
}

/**
 * What stays in place over the pages: the app's name at the top (`.brand`), dark on the warm sky
 * and light on the deep water, and at the bottom the line of water (ui-award `intro-*`, D98: « les
 * onze points deviennent une ligne qui suit le doigt »): the app's one progress (`ProgressThread`,
 * D88), thin, a notch between two pages, filled up to the page shown and following the finger
 * between two, from the leading edge (from the right in Arabic: right-to-left.md › Controls). It
 * replaces the system's dots (page-controls.md, deviation in SKILLS.md). It takes no touch (a
 * swipe that starts on it still turns the page); for VoiceOver it is one adjustable element that
 * turns the pages (gestures.md › Best practices: more than one way).
 */
export function StoryOverlay({
  pages,
  pageIndex,
  position,
  stops,
  marks,
  skyPlaces,
  skies,
  layout,
  isReplay,
  firstDrop,
  showPage,
}: StoryOverlayProps) {
  const { t } = useTranslation(['onboarding', 'common']);
  // The name and the line change colour at a moment, in 400 ms (motion spec §4), not with every
  // frame of the finger: the name when the night reaches the top, the line past half the night.
  const lineNight = useSharedValue(0);
  const timing = { duration: STORY_MOTION.nameColorMs, easing: Easing.inOut(Easing.ease) };
  // The name is light on the night of the voice pages, and on a sky whose top is dark: the dawn
  // of the first page by day, every sky in the dark appearance (story-skies.ts).
  const appearance = useAppearance();
  const darkTops = useMemo(
    () => skies.map((sky) => isSkyTopDark(sky, appearance)),
    [skies, appearance],
  );
  const isNameLightAt = (at: number) => {
    'worklet';
    const page = Math.round(at);
    return (
      isNameOnNight(storyPositionAt(at, stops), marks) ||
      (page < skyPlaces.length && (darkTops[skyIndexIn(page, skyPlaces)] ?? false))
    );
  };
  // Light from the first frame where the page shown asks for it (the night of the first page).
  const nameNight = useSharedValue(isNameLightAt(pageIndex) ? 1 : 0);
  useAnimatedReaction(
    () => isNameLightAt(position.get()),
    (isNight, was) => {
      if (isNight !== was) nameNight.set(withTiming(isNight ? 1 : 0, timing));
    },
  );
  useAnimatedReaction(
    () => nightLook(storyPositionAt(position.get(), stops), marks).night > 0.5,
    (isNight, was) => {
      if (isNight !== was) lineNight.set(withTiming(isNight ? 1 : 0, timing));
    },
  );
  // On the last page "Créer mon jardin" takes the indicator's room: it fades as that page comes.
  const last = pages.length - 1;
  const indicator = useAnimatedStyle(() => ({
    opacity:
      Math.min(1, Math.max(0, last - position.get())) *
      (firstDrop.plays
        ? wordsArrival('dots', firstDrop.t.get(), firstDrop.plan, firstDrop.skip.get())
        : 1),
  }));
  const inks = useColorValues();
  const dark = useAnimatedStyle(() => ({ opacity: 1 - nameNight.get() }));
  const light = useAnimatedStyle(() => ({ opacity: nameNight.get() }));
  const share = useDerivedValue(() => indicatorShare(position.get(), pages.length));
  const lineDay = useAnimatedStyle(() => ({ opacity: 1 - lineNight.get() }));
  const lineDeep = useAnimatedStyle(() => ({ opacity: lineNight.get() }));
  const value = { kind: 'counted', reached: pageIndex + 1, total: pages.length } as const;
  const words = t('pager.position', { page: pageIndex + 1, total: pages.length });
  return (
    <>
      {isReplay ? null : (
        <View
          style={[styles.brand, { top: layout.brandTop }]}
          pointerEvents="none"
          accessible
          accessibilityRole="text"
          accessibilityLabel={t('common:appName')}
          testID="onboarding-brand"
        >
          {/* The icon's calligraphy, not the word (D81; ui-complet chapter 1, change 1): dark on a
              sky of the day, light on the night and on a sky whose top is dark. */}
          <Animated.View style={dark}>
            <BrandMark size={L.brandHeight} ink={inks.heading} />
          </Animated.View>
          <Animated.View style={[styles.brandLight, light]}>
            <BrandMark size={L.brandHeight} ink={inks.onAction} />
          </Animated.View>
        </View>
      )}
      <Animated.View
        style={[styles.line, { top: indicatorTop(layout) }, indicator]}
        pointerEvents="none"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('pager.label')}
        accessibilityValue={{ text: words }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'increment')
            showPage(Math.min(pages.length - 1, pageIndex + 1));
          if (nativeEvent.actionName === 'decrement') showPage(Math.max(0, pageIndex - 1));
        }}
        testID="onboarding-pager-indicator"
      >
        {/* The line of the sky, and the line of the deep water over it (its night values): one
            shows at a time, crossing in 400 ms past half the night (opacity only). */}
        <Animated.View style={[styles.lineLayer, lineDay]}>
          <ProgressThread
            value={value}
            followedShare={share}
            weight="thin"
            isGoldWhenComplete={false}
            accessibilityLabel={t('pager.label')}
            accessibilityValue={words}
            testID="onboarding-pager-line"
          />
        </Animated.View>
        <Animated.View style={[styles.lineLayer, lineDeep]}>
          <AppearanceScope appearance="dark">
            <ProgressThread
              value={value}
              followedShare={share}
              weight="thin"
              isGoldWhenComplete={false}
              accessibilityLabel={t('pager.label')}
              accessibilityValue={words}
              testID="onboarding-pager-line-deep"
            />
          </AppearanceScope>
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  brand: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
  brandLight: { position: 'absolute', top: 0 },
  // The line between the margins of the words, centred in the indicator's row.
  line: {
    position: 'absolute',
    start: L.margin,
    end: L.margin,
    height: L.indicatorHeight,
    justifyContent: 'center',
  },
  lineLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    justifyContent: 'center',
  },
});
