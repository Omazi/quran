import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import {
  hardLetterSegments,
  type LatinWord,
  type SoundToWatch,
  type SpellingScheme,
} from '@/domain/transliteration';
import {
  AppText,
  GlassSurface,
  Icon,
  fontFamily,
  glassVeilMinimum,
  layout,
  radius,
  spacing,
  stateOpacity,
  useAppearance,
  useColorValues,
  type IconSymbol,
} from '@/ui';

import { READER_CONFIG } from './config';
import { speechLanguageOf } from './phonetics';

const PREVIOUS_SYMBOL: IconSymbol = { ios: 'chevron.left', android: 'chevron_left' };
const NEXT_SYMBOL: IconSymbol = { ios: 'chevron.right', android: 'chevron_right' };
const { phonetics: SIZES } = READER_CONFIG;
/** The sounds explained at most: the sheet stays short (sheets.md › Best practices). */
const MOST_SOUNDS_SHOWN = 2;
/** A pull down past this distance, or flicked faster than this speed, closes the sheet. */
const DISMISS_DISTANCE = 90;
const DISMISS_VELOCITY = 900;
/** The spring back when the pull is let go short (animation-patterns, `.snappy`). */
const SETTLE_SPRING = { damping: 26, stiffness: 320 } as const;
const ENTRANCE_MS = 280;
const SHEET_MARGIN = 8;
const GRABBER = { width: 38, height: 5 } as const;
const NAV_HEIGHT = 50;

/** The letter each sound to watch is written with, in front of its explanation. */
const LETTER_OF: Readonly<Record<string, string>> = {
  H: 'ḥ',
  S: 'ṣ',
  D: 'ḍ',
  T: 'ṭ',
  Z: 'ẓ',
  E: '‘',
  hamza: '’',
  kh: 'kh',
  gh: 'gh',
  q: 'q',
  th: 'th',
  dh: 'dh',
};

export interface PhoneticWordSheetProps {
  latin: LatinWord;
  /** The word in Arabic, as the Quran font draws it. */
  arabic: string;
  scheme: SpellingScheme;
  colours: boolean;
  bottomInset: number;
  isMotionReduced: boolean;
  /** Null at the first word of the Quran. */
  onPrevious: (() => void) | null;
  /** Null at the last word of the Quran. */
  onNext: (() => void) | null;
  onClose: () => void;
}

/**
 * The sheet of a tapped word (maquette phonétique, shot 04): the word in Latin letters, big, with
 * its syllables in small chips, the Arabic beside it in the Quran font, then the sound to watch,
 * explained in a sentence; the word before and after at the bottom. No meaning of the word: no
 * source under a free licence (owner, D58). A non-modal sheet over the reader
 * (sheets.md › Use a nonmodal view…): the page stays visible and scrolls above it, its verse lit,
 * and another word can be tapped; a tap on the page, a pull down (the grabber says it) or
 * VoiceOver's escape closes it.
 */
export function PhoneticWordSheet({
  latin,
  arabic,
  scheme,
  colours,
  bottomInset,
  isMotionReduced,
  onPrevious,
  onNext,
  onClose,
}: PhoneticWordSheetProps) {
  const { t } = useTranslation('reader');
  const appearance = useAppearance();
  const values = useColorValues();
  const pull = useSharedValue(0);
  const drag = Gesture.Pan()
    .activeOffsetY(spacing.sm)
    .onUpdate((event) => {
      pull.set(Math.max(0, event.translationY));
    })
    .onEnd((event) => {
      if (event.translationY > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY) {
        runOnJS(onClose)();
      } else {
        pull.set(isMotionReduced ? 0 : withSpring(0, SETTLE_SPRING));
      }
    });
  const pulled = useAnimatedStyle(() => ({ transform: [{ translateY: pull.get() }] }));
  const sounds = latin.soundsToWatch.slice(0, MOST_SOUNDS_SHOWN);
  const hard = (text: string) =>
    hardLetterSegments(text).map((segment, index) =>
      colours && segment.isHard ? (
        <Text key={index} style={{ color: values.phonHard }}>
          {segment.text}
        </Text>
      ) : (
        segment.text
      ),
    );
  return (
    <GestureHandlerRootView
      style={[styles.room, { bottom: SHEET_MARGIN + Math.max(0, bottomInset - SHEET_MARGIN) }]}
      pointerEvents="box-none"
    >
      <GestureDetector gesture={drag}>
        <Animated.View
          entering={
            isMotionReduced
              ? FadeIn.duration(ENTRANCE_MS)
              : SlideInDown.springify().damping(SETTLE_SPRING.damping)
          }
          exiting={isMotionReduced ? FadeOut.duration(ENTRANCE_MS) : SlideOutDown}
          style={pulled}
        >
          <GlassSurface
            appearance={appearance}
            shape="sheet"
            veil={glassVeilMinimum.panel[appearance]}
            testID="word-sheet"
          >
            <View
              style={styles.content}
              onAccessibilityEscape={onClose}
              accessibilityLabel={t('phonetics.sheet.label')}
            >
              <View
                style={[styles.grabber, { backgroundColor: values.hairlineStrong }]}
                accessible={false}
              />
              <View style={styles.top}>
                <View style={styles.latinColumn}>
                  <Text
                    accessibilityLanguage={speechLanguageOf(scheme)}
                    accessibilityRole="header"
                    testID="word-sheet-latin"
                    style={[styles.latin, { color: values.ink }]}
                  >
                    {hard(latin.text)}
                  </Text>
                  <View
                    style={styles.syllables}
                    accessible
                    accessibilityLanguage={speechLanguageOf(scheme)}
                    accessibilityLabel={t('phonetics.sheet.syllables', {
                      syllables: latin.syllables.join(', '),
                    })}
                    testID="word-sheet-syllables"
                  >
                    {latin.syllables.map((syllable, index) => (
                      <View
                        key={index}
                        style={[styles.syllable, { backgroundColor: values.glassWell }]}
                      >
                        <AppText variant="footnoteEmphasized" color="ink">
                          {hard(syllable)}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
                <Text
                  accessibilityLanguage="ar"
                  testID="word-sheet-arabic"
                  style={[styles.arabic, { color: values.ink }]}
                >
                  {arabic}
                </Text>
              </View>
              <View style={[styles.section, { borderTopColor: values.goldLine }]}>
                <AppText variant="footnoteEmphasized" color="ink2">
                  {t('phonetics.sheet.sound')}
                </AppText>
                {sounds.length === 0 ? (
                  <AppText variant="subhead" color="ink" testID="word-sheet-no-sound">
                    {t('phonetics.sheet.noSound')}
                  </AppText>
                ) : (
                  sounds.map((sound, index) => (
                    <SoundLine key={index} sound={sound} testID={`word-sheet-sound-${index}`} />
                  ))
                )}
              </View>
              <View style={styles.nav}>
                <NavButton
                  label={t('phonetics.sheet.previous')}
                  symbol={PREVIOUS_SYMBOL}
                  symbolFirst
                  onPress={onPrevious}
                  testID="word-sheet-previous"
                />
                <NavButton
                  label={t('phonetics.sheet.next')}
                  symbol={NEXT_SYMBOL}
                  symbolFirst={false}
                  onPress={onNext}
                  testID="word-sheet-next"
                />
              </View>
            </View>
          </GlassSurface>
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

/** One sound to watch: its letter in the phonetics gold, then its sentence. */
function SoundLine({ sound, testID }: { sound: SoundToWatch; testID: string }) {
  const { t } = useTranslation('reader');
  const values = useColorValues();
  const isLetter = sound.kind === 'letter';
  const text = isLetter
    ? t(`phonetics.sounds.${sound.letter}`)
    : t(`phonetics.readings.${sound.reading}`);
  return (
    <AppText variant="subhead" color="ink" testID={testID}>
      {isLetter ? (
        <Text style={[styles.soundLetter, { color: values.phonHard }]}>
          {`${LETTER_OF[sound.letter] ?? ''} `}
        </Text>
      ) : null}
      {text}
    </AppText>
  );
}

/**
 * "Mot d'avant", "Mot suivant": two tonal capsules side by side (buttons.md › Style: secondary
 * actions in a quieter style), dimmed at the ends of the Quran. The chevrons follow the reading
 * direction of the Latin, left to right, in every interface (the words they move along are Latin).
 */
function NavButton({
  label,
  symbol,
  symbolFirst,
  onPress,
  testID,
}: {
  label: string;
  symbol: IconSymbol;
  symbolFirst: boolean;
  onPress: (() => void) | null;
  testID: string;
}) {
  const values = useColorValues();
  const icon = <Icon symbol={symbol} textStyle="subhead" color="actionInk" />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: onPress === null }}
      disabled={onPress === null}
      onPress={onPress ?? undefined}
      testID={testID}
      style={({ pressed }) => [
        styles.navButton,
        { backgroundColor: values.actionTonal },
        onPress === null && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {symbolFirst ? icon : null}
      <AppText variant="headline" color="actionInk">
        {label}
      </AppText>
      {symbolFirst ? null : icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  room: { position: 'absolute', start: SHEET_MARGIN, end: SHEET_MARGIN },
  content: {
    paddingHorizontal: spacing.lg - spacing.xs / 2,
    paddingTop: spacing.sm + spacing.xs / 2,
    paddingBottom: spacing.lg,
  },
  grabber: {
    alignSelf: 'center',
    width: GRABBER.width,
    height: GRABBER.height,
    borderRadius: GRABBER.height / 2,
    marginBottom: spacing.md,
  },
  // The Latin reads left to right, the Arabic stands on the right, in every interface.
  top: {
    direction: 'ltr',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  latinColumn: { flexShrink: 1 },
  latin: {
    fontSize: SIZES.sheetLatinSize,
    lineHeight: SIZES.sheetLatinSize * 1.15,
    fontWeight: '600',
    letterSpacing: -0.4,
    writingDirection: 'ltr',
  },
  syllables: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + spacing.xs / 2,
    marginTop: spacing.sm,
  },
  syllable: {
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  arabic: {
    fontFamily: fontFamily.quran,
    fontSize: SIZES.sheetArabicSize,
    lineHeight: SIZES.sheetArabicSize * 1.6,
    writingDirection: 'rtl',
  },
  // The gold rule between the word and its sound (refonte 6.8, `.rd-sep`): ornament, not a divider.
  section: {
    marginTop: spacing.md + 2,
    paddingTop: spacing.md - 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs + 2,
  },
  soundLetter: { fontWeight: '600' },
  nav: { direction: 'ltr', flexDirection: 'row', gap: spacing.sm + 2, marginTop: spacing.md + 2 },
  navButton: {
    flex: 1,
    minHeight: Math.max(NAV_HEIGHT, layout.touchTarget),
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  disabled: { opacity: stateOpacity.disabled },
  pressed: { opacity: stateOpacity.pressed },
});
