import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AppText, Icon, getWritingDirection, voiceStoryLayout as L } from '@/ui';

import { STORY_MOTION } from '../config';
import { wordsArrival } from '../first-drop';
import type { OnboardingPage } from '../pages';
import { pageFade, swipeHintNudge } from '../paging';
import { indicatorTop } from '../stage-layout';
import { copyTrail } from '../story-clock';
import { introArrival, smooth } from '../story-math';
import { DAY_SKY_PAGES } from '../story-skies';
import type { PageProps } from './page-props';

/**
 * The words of a story or feature page (`.copy`): the title and its sentence, low on the screen,
 * light on the dusk of the two voice pages. The page slides sideways with the finger (the pager
 * moves it) and fades as `1 − 1.1 × distance` (MOTION-SPEC.md §4), the title and the sentence
 * trailing it a little; with "reduce motion" nothing slides and the words fade out, then in. On
 * the first page the title and the sentence arrive at 320 and 420 ms, rising 16 and 20 points
 * (motion spec §2). First
 * comes the scene, described in words for screen readers: the pictures are decoration.
 *
 * `copyTop` places the words where the page's own layout wants them (the voice and recognition
 * pages stack their pieces from the words up), and `onCopyHeight` gives their measured height.
 */
export function PageCopy({
  page,
  index,
  position,
  layout,
  reducedMotion,
  introMs,
  firstDrop,
  sceneLabel,
  copyTop,
  onCopyHeight,
}: PageProps & { copyTop?: number; onCopyHeight?: (index: number, height: number) => void }) {
  const { t } = useTranslation('onboarding');
  const isDusk = page.sky.dusk > 0.5;
  // On a sky of the day the sentence takes a deeper ink than `muted`, which the rose of the dawn
  // and the blue of the morning wash out (story-skies.ts: 4.5:1 at least on every sky).
  // The friends' page has its golden hour (D81): the same deeper ink.
  const isOnDaySky = index < DAY_SKY_PAGES || page.kind === 'friends';
  const isRightToLeft = getWritingDirection() === 'rtl';
  // The title and the sentence trail their page a little, the sentence more: they come one after
  // the other and settle together, held by the finger (story-clock.ts, `copyTrail`).
  const title = useAnimatedStyle(() => {
    // With the first drop, the first page's words come after the impact (first-drop.ts).
    const arrival =
      index !== 0
        ? 1
        : firstDrop.plays
          ? wordsArrival('title', firstDrop.t.get(), firstDrop.plan, firstDrop.skip.get())
          : introArrival(introMs.get(), STORY_MOTION.introCopyDelayMs, reducedMotion);
    const opacity = pageFade(position.get(), index, reducedMotion) * arrival;
    const translateY = reducedMotion ? 0 : (1 - arrival) * L.introTitleRise;
    // Still with "reduce motion": the words only fade.
    if (reducedMotion) return { opacity, transform: [{ translateY }] };
    const translateX = copyTrail(
      position.get(),
      index,
      STORY_MOTION.titleTrail,
      layout.width,
      isRightToLeft,
      false,
    );
    return { opacity, transform: [{ translateX }, { translateY }] };
  });
  const text = useAnimatedStyle(() => {
    const arrival =
      index !== 0
        ? 1
        : firstDrop.plays
          ? wordsArrival('text', firstDrop.t.get(), firstDrop.plan, firstDrop.skip.get())
          : introArrival(introMs.get(), STORY_MOTION.introTextDelayMs, reducedMotion);
    const opacity = pageFade(position.get(), index, reducedMotion) * arrival;
    const translateY = reducedMotion ? 0 : (1 - arrival) * L.introTextRise;
    if (reducedMotion) return { opacity, transform: [{ translateY }] };
    const translateX = copyTrail(
      position.get(),
      index,
      STORY_MOTION.textTrail,
      layout.width,
      isRightToLeft,
      false,
    );
    return { opacity, transform: [{ translateX }, { translateY }] };
  });
  const onLayout = (event: LayoutChangeEvent) =>
    onCopyHeight?.(index, event.nativeEvent.layout.height);
  return (
    <>
      <SceneDescription layout={layout} label={sceneLabel} />
      <View
        style={[styles.copy, { top: copyTop ?? layout.copyTop }]}
        onLayout={onLayout}
        testID={`onboarding-copy-${page.id}`}
      >
        <Animated.View style={title}>
          <AppText
            variant="title1"
            color={isDusk ? 'onAction' : 'heading'}
            accessibilityRole="header"
          >
            {t(page.title)}
          </AppText>
        </Animated.View>
        <Animated.View style={[styles.text, text]}>
          <AppText
            variant="body"
            color={isDusk ? 'onActionSecondary' : isOnDaySky ? 'skyBody' : 'muted'}
          >
            {t(page.text)}
          </AppText>
        </Animated.View>
      </View>
      {index === 0 ? (
        <SwipeHint
          position={position}
          layout={layout}
          introMs={introMs}
          firstDrop={firstDrop}
          reducedMotion={reducedMotion}
        />
      ) : null}
    </>
  );
}

/** An element over the scene for screen readers: the scene in words. */
export function SceneDescription({
  layout,
  label,
}: {
  layout: PageProps['layout'];
  label: string;
}) {
  return (
    <View
      style={[styles.scene, { top: layout.garden.top, height: layout.garden.height }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
    />
  );
}

/**
 * "Glisse pour tourner la page" with its arrow that swings towards where the page goes, over and
 * over (the mockup's `.o-hint`, MOTION-SPEC.md §4): to the left, to the right in right to left.
 * Above the page indicator; it fades as soon as the first page moves.
 */
function SwipeHint({
  position,
  layout,
  introMs,
  firstDrop,
  reducedMotion,
}: Pick<PageProps, 'position' | 'layout' | 'introMs' | 'firstDrop' | 'reducedMotion'>) {
  const { t } = useTranslation('onboarding');
  const isRightToLeft = getWritingDirection() === 'rtl';
  const nudge = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion) return;
    nudge.set(
      withRepeat(
        withTiming(1, { duration: STORY_MOTION.swipeHintLoopMs, easing: Easing.linear }),
        -1,
        false,
      ),
    );
  }, [nudge, reducedMotion]);
  const whole = useAnimatedStyle(() => ({
    opacity:
      smooth(1 - position.get() * STORY_MOTION.hintRate) *
      (firstDrop.plays
        ? wordsArrival('hint', firstDrop.t.get(), firstDrop.plan, firstDrop.skip.get())
        : reducedMotion
          ? 1
          : introArrival(introMs.get(), STORY_MOTION.introHintDelayMs, false)),
  }));
  const arrow = useAnimatedStyle(() => ({
    transform: [{ translateX: reducedMotion ? 0 : swipeHintNudge(nudge.get(), isRightToLeft) }],
  }));
  const top = indicatorTop(layout) - L.hintAboveIndicator - L.hintHeight;
  return (
    <Animated.View
      style={[styles.hint, { top, height: L.hintHeight }, whole]}
      pointerEvents="none"
      testID="onboarding-swipe-hint"
    >
      {/* On the sky of the dawn the action green reaches 3.3:1 only: the title's ink (6.4:1). */}
      <AppText variant="subheadEmphasized" color="heading" align="center">
        {t('hint')}
      </AppText>
      <Animated.View style={arrow}>
        {/* `arrow.backward` points left, and right in right to left: where the finger goes. */}
        <Icon
          symbol={{ ios: 'arrow.backward', android: 'arrow_back' }}
          color="heading"
          textStyle="headline"
        />
      </Animated.View>
    </Animated.View>
  );
}

/** Keys of the words of a scene, for the description above. */
export function sceneLabelKey(page: OnboardingPage): {
  key: string;
  values?: Record<string, number>;
} {
  switch (page.kind) {
    case 'voice':
      return { key: 'scenes.voice' };
    case 'recognition':
      return { key: 'scenes.recognition' };
    case 'friends':
      return { key: 'scenes.friends' };
    case 'memorial':
      return { key: 'scenes.memorial' };
    case 'phonetics':
      return { key: 'readsArabic.scene' };
    case 'goal':
    case 'reminders':
    case 'setup':
      return { key: 'scenes.preview' };
    case 'story':
      break;
  }
  const caption = page.caption;
  if (caption === null) return { key: 'scenes.bareEarth' };
  switch (caption.kind) {
    case 'hizb':
      return { key: 'scenes.garden', values: { hizb: caption.hizb } };
    case 'garden':
      return { key: 'scenes.gardens', values: { garden: caption.garden, total: caption.total } };
    case 'drought':
      return { key: 'scenes.drought', values: { count: caption.days } };
    case 'revival':
      return { key: 'scenes.revival' };
    case 'preview':
      return { key: 'scenes.preview' };
  }
}

const styles = StyleSheet.create({
  copy: { position: 'absolute', start: L.margin, end: L.margin },
  text: { marginTop: L.copyGap },
  scene: { position: 'absolute', start: L.margin, end: L.margin },
  // A row in the reading direction: the words, then the arrow pointing where the page goes.
  hint: {
    position: 'absolute',
    start: 0,
    end: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: L.hintGap * 2,
  },
});
