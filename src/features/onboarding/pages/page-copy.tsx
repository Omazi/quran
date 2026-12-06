import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import {
  AppText,
  Icon,
  getWritingDirection,
  useColorValues,
  voiceStoryLayout as L,
  type IconSymbol,
} from '@/ui';

import { STORY_MOTION } from '../config';
import { wordsArrival } from '../first-drop';
import type { OnboardingPage } from '../pages';
import { pageFade, swipeHintNudge } from '../paging';
import { indicatorTop } from '../stage-layout';
import { copyTrail } from '../story-clock';
import { clamp, introArrival, smooth } from '../story-math';
import type { PageProps } from './page-props';

const DROP_SYMBOL: IconSymbol = { ios: 'drop.fill', android: 'water_drop' };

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
  daySkyPages,
  dropShown,
  model,
  actions,
  copyTop,
  onCopyHeight,
}: PageProps & { copyTop?: number; onCopyHeight?: (index: number, height: number) => void }) {
  const { t } = useTranslation('onboarding');
  // The words change on the page when the water comes back (D113): the ones shown leave over the
  // first half of the crossfade, the new ones come over the second, never read one over the other.
  const words = useSwappedWords(page.title, page.text, reducedMotion);
  // Page 3 of the four pages: its dry garden is a button until the water is back (D113).
  const waitsForTouch = page.revived !== undefined && index === model.revivingPage;
  const isDusk = page.sky.dusk > 0.5;
  // On a sky of the day the sentence takes a deeper ink than `muted`, which the rose of the dawn
  // and the blue of the morning wash out (story-skies.ts: 4.5:1 at least on every sky).
  // The friends' page has its golden hour (D81): the same deeper ink.
  const isOnDaySky = index < daySkyPages || page.kind === 'friends';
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
  // The words never go under the indicator (D122): taller than the room above it (a short screen,
  // a large text size), they keep that room and scroll; their own height is what is reported. A
  // scroll view only then: it would clip the words as they trail their page or rise.
  const top = copyTop ?? layout.copyTop;
  const room = indicatorTop(layout) - L.copyAboveIndicator - top;
  const [wordsHeight, setWordsHeight] = useState<number | null>(null);
  const onWordsHeight = (height: number) => {
    setWordsHeight(height);
    onCopyHeight?.(index, height);
  };
  const scrolls = wordsHeight !== null && wordsHeight > room + 1;
  const block = (shown: { title: string; text: string }) => (
    <>
      <Animated.View style={title}>
        <AppText
          variant="title1"
          color={isDusk ? 'onAction' : 'heading'}
          accessibilityRole="header"
        >
          {t(shown.title)}
        </AppText>
      </Animated.View>
      <Animated.View style={[styles.text, text]}>
        <AppText
          variant="body"
          color={isDusk ? 'onActionSecondary' : isOnDaySky ? 'skyBody' : 'muted'}
        >
          {t(shown.text)}
        </AppText>
      </Animated.View>
    </>
  );
  const content = (
    <>
      <Animated.View style={words.incoming}>{block(words.current)}</Animated.View>
      {words.previous === null ? null : (
        <Animated.View
          style={[styles.leaving, words.leaving]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {block(words.previous)}
        </Animated.View>
      )}
    </>
  );
  return (
    <>
      {waitsForTouch ? (
        <TouchableGarden
          layout={layout}
          label={sceneLabel}
          hint={t('tapGarden')}
          onPress={actions.touchGarden}
        />
      ) : (
        <SceneDescription layout={layout} label={sceneLabel} />
      )}
      <View
        style={[styles.copy, { top }, scrolls ? { maxHeight: Math.max(0, room) } : null]}
        testID={`onboarding-copy-${page.id}`}
      >
        {scrolls ? (
          <ScrollView
            style={styles.wordsScroll}
            onContentSizeChange={(_width, height) => onWordsHeight(height)}
            testID={`onboarding-copy-${page.id}-scroll`}
          >
            {content}
          </ScrollView>
        ) : (
          <View
            onLayout={(event: LayoutChangeEvent) => onWordsHeight(event.nativeEvent.layout.height)}
            testID={`onboarding-copy-${page.id}-words`}
          >
            {content}
          </View>
        )}
      </View>
      {waitsForTouch ? (
        <TouchHint
          position={position}
          index={index}
          layout={layout}
          dropShown={dropShown}
          reducedMotion={reducedMotion}
        />
      ) : null}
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

/**
 * The words a page shows, and the ones it showed until they have left (D113: page 3 says « Une
 * page suffit pour le faire revivre. » once the water is back). A crossfade, opacity only, also
 * with Reduce Motion (it moves nothing).
 */
function useSwappedWords(title: string, text: string, reducedMotion: boolean) {
  const [words, setWords] = useState<{
    current: { title: string; text: string };
    previous: { title: string; text: string } | null;
  }>({ current: { title, text }, previous: null });
  // New words: the ones shown leave while they come (adjusting state as the props change).
  if (words.current.title !== title || words.current.text !== text) {
    setWords({ current: { title, text }, previous: words.current });
  }
  const swap = useSharedValue(1);
  const hasPrevious = words.previous !== null;
  useEffect(() => {
    if (!hasPrevious) return undefined;
    const duration = reducedMotion ? STORY_MOTION.wordsSwapReducedMs : STORY_MOTION.wordsSwapMs;
    swap.set(0);
    swap.set(withTiming(1, { duration, easing: Easing.inOut(Easing.quad) }));
    const timer = setTimeout(() => setWords((now) => ({ ...now, previous: null })), duration);
    return () => clearTimeout(timer);
  }, [hasPrevious, reducedMotion, swap]);
  const incoming = useAnimatedStyle(() => ({
    opacity: hasPrevious ? clamp(swap.get() * 2 - 1) : 1,
  }));
  const leaving = useAnimatedStyle(() => ({ opacity: clamp(1 - swap.get() * 2) }));
  return { current: words.current, previous: words.previous, incoming, leaving };
}

/**
 * The dry garden of page 3 as a button (D113: « Touche ton jardin : une page suffit. »): the
 * whole garden is the target, far beyond 44 points (accessibility.md › Buttons and controls), and
 * VoiceOver says the scene, then what a touch does in the hint (gestures.md › Best practices:
 * offer more than one way — turning the page brings the water back as well).
 */
function TouchableGarden({
  layout,
  label,
  hint,
  onPress,
}: {
  layout: PageProps['layout'];
  label: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.scene, { top: layout.garden.top, height: layout.garden.height }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      testID="onboarding-touch-garden"
    />
  );
}

/**
 * « Touche ton jardin : une page suffit. » under the words of page 3, with the drop of water
 * (D113, mockup `.hint`): it comes with the drop, once the garden has dried, and slides with its
 * page. The garden's button says it to VoiceOver: hidden from it here.
 */
function TouchHint({
  position,
  index,
  layout,
  dropShown,
  reducedMotion,
}: Pick<PageProps, 'position' | 'index' | 'layout' | 'dropShown' | 'reducedMotion'>) {
  const { t } = useTranslation('onboarding');
  const colors = useColorValues();
  const style = useAnimatedStyle(() => ({
    opacity: dropShown.get() * pageFade(position.get(), index, reducedMotion),
  }));
  const top = indicatorTop(layout) - L.hintAboveIndicator - L.hintHeight;
  return (
    <Animated.View
      style={[styles.hint, styles.touchHint, { top, minHeight: L.hintHeight }, style]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="onboarding-touch-hint"
    >
      <Icon symbol={DROP_SYMBOL} tint={colors.water} textStyle="subhead" />
      <AppText variant="subheadEmphasized" color="heading" align="center" style={styles.hintText}>
        {t('tapGarden')}
      </AppText>
    </Animated.View>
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
  leaving: { position: 'absolute', top: 0, start: 0, end: 0 },
  wordsScroll: { flexGrow: 0 },
  hintText: { flexShrink: 1 },
  touchHint: { paddingHorizontal: L.margin },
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
