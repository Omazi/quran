import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useVoiceLevel } from '@/features/listening/rosette/use-voice-level';
import { WaterRosette } from '@/features/listening/rosette/water-rosette';
import {
  AppText,
  Icon,
  fontFamily,
  motion,
  quranDisplayText,
  radius,
  textStyles,
  useColorValues,
  useQuranInkRoom,
  voiceStoryLayout as L,
  voiceStoryDetails as D,
  voiceStoryShadows,
} from '@/ui';

import { RECOGNITION_STORY as S, recognitionStory, type StoryState } from '../recognition-story';
import type { RecognitionPageLayout } from '../stage-layout';
import { useDemoVoice } from '../use-demo-voice';
import { useSamplePassage } from '../use-sample-passage';
import { isNear, type StageProps } from './stage-props';

/** The rosette's lines turn to gold in the time of Reconnaître's seal (D89: 0.5 s, in and out). */
const GOLD_MS = 500;

/**
 * The recognition page, told as a story (owner, 27 November 2026; maquette-wow MOTION-SPEC.md §3):
 * a cue (the button "Écouter" with its pulsing ring, a finger coming), the finger taps, the
 * button goes and the rosette of Reconnaître listens on the same deep water (D89, D98: its rings
 * follow the demonstration's voice), its lines turn to gold with « Trouvé », and only then the card of the passage rises, into the room the button had (Al-Kahf
 * 18:10, the validated mockup's passage, its text from the data layer). Once per visit; it then
 * rests on the card. With reduce motion, the card is shown at once.
 *
 * A demonstration: nothing here takes a touch, and screen readers hear the page's words and the
 * scene's description instead (the rest of the stage does the same).
 */
export function RecognitionDemo({
  recognition,
  onCardHeight,
  ...stage
}: StageProps & {
  recognition: RecognitionPageLayout;
  /** The card's measured height: the page's layout gives it its slot. */
  onCardHeight: (height: number) => void;
}) {
  const { engine, marks, pageIndex, reducedMotion } = stage;
  const { t, i18n } = useTranslation('onboarding');
  const light = useColorValues('light');
  const dark = useColorValues('dark');
  const passage = useSamplePassage(true);
  // The name in the language of the interface: Arabic in Arabic, as the voice page does (D122).
  const surahName = i18n.language === 'ar' ? passage.surahArabic : passage.surahName;
  // Room for the signs over the verse's first line and under its last (ink-centre.ts).
  const room = useQuranInkRoom(L.foundVerseSize, L.foundVerseSize * L.foundVerseLineEm);
  const isHere = pageIndex === marks.recognition;
  // The state the rosette and the line under it show, kept in React state: it changes 4 times.
  const [state, setState] = useState<StoryState>(reducedMotion ? 'where' : 'tap');
  useAnimatedReaction(
    () => recognitionStory(engine.recognitionMs.get(), reducedMotion).state,
    (now, before) => {
      if (now !== before) scheduleOnRN(setState, now);
    },
  );
  const isListening = isHere && state === 'listening';
  const subscribe = useDemoVoice(isListening && !reducedMotion);
  const level = useVoiceLevel(subscribe, state !== 'tap');
  const isFound = state === 'found' || state === 'where';
  const gold = useSharedValue(isFound ? 1 : 0);
  useEffect(() => {
    const to = isFound ? 1 : 0;
    gold.set(
      reducedMotion
        ? to
        : withTiming(to, { duration: GOLD_MS, easing: Easing.bezier(...motion.curves.inOut) }),
    );
  }, [isFound, reducedMotion, gold]);
  const button = useAnimatedStyle(() => {
    const look = recognitionStory(engine.recognitionMs.get(), reducedMotion);
    const pressed = 1 - (1 - S.pressScale) * look.press;
    const gone = S.buttonGoneScale + (1 - S.buttonGoneScale) * look.button;
    return { opacity: look.button, transform: [{ scale: Math.min(pressed, gone) }] };
  });
  const ring = useAnimatedStyle(() => {
    const look = recognitionStory(engine.recognitionMs.get(), reducedMotion);
    if (look.ring === 0) return { opacity: 0 };
    const k = look.ring;
    const eased = 1 - Math.pow(1 - k, 3);
    return {
      opacity: S.ringOpacity * (1 - k),
      transform: [{ scale: S.ringFrom + (S.ringTo - S.ringFrom) * eased }],
    };
  });
  const finger = useAnimatedStyle(() => {
    const look = recognitionStory(engine.recognitionMs.get(), reducedMotion);
    const from = { x: L.tapFinger * 0.4, y: L.tapFinger * 0.55 };
    const to = { x: -L.tapFinger * 0.9, y: -L.tapFinger * 0.8 };
    return {
      opacity: look.finger,
      transform: [
        { translateX: from.x + (to.x - from.x) * look.finger },
        { translateY: from.y + (to.y - from.y) * look.finger },
        { scale: 1 - 0.2 * look.press },
      ],
    };
  });
  const card = useAnimatedStyle(() => {
    const look = recognitionStory(engine.recognitionMs.get(), reducedMotion);
    const fade = Math.min(1, look.card * (S.cardRiseMs / S.cardFadeMs));
    return {
      opacity: look.card === 0 ? 0 : fade,
      transform: reducedMotion
        ? []
        : [
            { translateY: (1 - look.card) * L.storyCardTravel },
            { scale: S.cardScaleFrom + (1 - S.cardScaleFrom) * look.card },
          ],
    };
  });
  if (!isNear(pageIndex, marks.recognition)) return null;
  const stateLine =
    state === 'where'
      ? t('recognition.where', { surah: surahName, verse: passage.verse })
      : t(`recognition.state.${state}`);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="onboarding-recognition"
    >
      <View style={[styles.rosetteLine, { top: recognition.rosetteY }]}>
        <WaterRosette
          starRadius={recognition.rosetteRadius}
          level={level}
          found={gold}
          reducedMotion={reducedMotion}
          testID="onboarding-rosette"
        />
      </View>
      <View
        style={[styles.state, { top: recognition.stateTop, height: L.listenStateHeight }]}
        testID="onboarding-recognition-state"
      >
        <AppText variant="headline" color="onAction" align="center" numberOfLines={1}>
          {stateLine}
        </AppText>
      </View>
      <Animated.View
        style={[
          styles.tap,
          { top: recognition.slotTop + L.tapButtonTop, backgroundColor: dark.followBarStart },
          button,
        ]}
        testID="onboarding-recognition-tap"
      >
        <Animated.View style={[styles.ring, { borderColor: dark.tapRing }, ring]} />
        <Icon
          symbol={{ ios: 'mic.fill', android: 'mic' }}
          tint={dark.onFollowBar}
          textStyle="body"
        />
        <Text style={[textStyles.headline, { color: dark.onFollowBar }]}>
          {t('recognition.listen')}
        </Text>
        <Animated.View
          style={[styles.finger, { backgroundColor: dark.tapFinger }, finger]}
          testID="onboarding-recognition-finger"
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.card,
          { top: recognition.slotTop, backgroundColor: light.surfaceInset },
          card,
        ]}
        onLayout={(event: LayoutChangeEvent) => onCardHeight(event.nativeEvent.layout.height)}
        testID="onboarding-found-card"
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTitle}>
            <Text style={[textStyles.footnote, styles.bold, { color: light.action }]}>
              {t('recognition.found')}
            </Text>
            <Text style={[textStyles.title3, { color: light.heading }]}>
              {t('recognition.where', { surah: surahName, verse: passage.verse })}
            </Text>
          </View>
          <View style={[styles.pagePill, { backgroundColor: light.actionTonal }]}>
            <Text style={[textStyles.footnote, styles.bold, { color: light.action }]}>
              {t('recognition.page', { page: passage.page })}
            </Text>
          </View>
        </View>
        {passage.text === null ? null : (
          <View style={[styles.verse, { backgroundColor: light.foundVerseBack }]}>
            <Text style={[styles.verseText, room, { color: light.ink }]} accessibilityLanguage="ar">
              {quranDisplayText(passage.text)}
            </Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // A line of no height at the rosette's centre: the rosette is centred on it (as Reconnaître's).
  rosetteLine: {
    position: 'absolute',
    start: 0,
    end: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  state: { position: 'absolute', start: L.margin, end: L.margin, justifyContent: 'center' },
  tap: {
    position: 'absolute',
    alignSelf: 'center',
    height: L.tapButtonHeight,
    borderRadius: L.tapButtonHeight / 2,
    paddingStart: L.tapPaddingStart,
    paddingEnd: L.tapPaddingEnd,
    flexDirection: 'row',
    alignItems: 'center',
    gap: L.tapGap,
  },
  ring: {
    position: 'absolute',
    top: -L.tapRingInset,
    bottom: -L.tapRingInset,
    start: -L.tapRingInset,
    end: -L.tapRingInset,
    borderRadius: L.tapButtonHeight / 2 + L.tapRingInset,
    borderWidth: D.tapRingWidth,
  },
  finger: {
    position: 'absolute',
    end: -L.tapFinger * 0.4,
    bottom: -L.tapFinger * 0.75,
    width: L.tapFinger,
    height: L.tapFinger,
    borderRadius: L.tapFinger / 2,
  },
  card: {
    position: 'absolute',
    start: L.foundInset,
    end: L.foundInset,
    borderRadius: L.foundRadius,
    padding: L.foundPadding,
    gap: D.hairGap,
    boxShadow: voiceStoryShadows.found,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { flexShrink: 1, gap: D.hairGap },
  bold: { fontWeight: '600' },
  pagePill: {
    paddingHorizontal: D.pagePillPaddingH,
    paddingVertical: D.pagePillPaddingV,
    borderRadius: radius.md,
  },
  verse: {
    marginTop: D.verseTop,
    paddingHorizontal: D.versePaddingH,
    paddingVertical: D.versePaddingV,
    borderRadius: radius.lg,
  },
  verseText: {
    fontFamily: fontFamily.quran,
    fontSize: L.foundVerseSize,
    lineHeight: L.foundVerseSize * L.foundVerseLineEm,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
});
