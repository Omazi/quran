import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { playFeedback } from '@/features/feedback';
import { previewGardenState } from '@/features/garden';
import {
  ActionButton,
  AppText,
  AppearanceScope,
  ArabicDisplayText,
  GlassCloseButton,
  GlassRoundButton,
  GlassSurface,
  GradientBackdrop,
  glassVeilMinimum,
  layout,
  pieceSizes,
  radius,
  spacing,
  useColors,
  useColorValues,
  useReducedMotion,
  useSafeInsets,
  useStatusBarStyle,
} from '@/ui';

import { GardenThumb } from './garden-thumb';
import type { Celebration } from './gardens-model';
import { KhatmaBadge } from './khatma-badge';
import { SHARE_SYMBOL, useBadgeShare } from './share';

const BARE_EARTH = previewGardenState({ hizbCompleted: 0 });

/**
 * The motion of the celebration (animate skill: a rare moment, the delight budget lives here;
 * purpose: delight and state indication). One orchestrated moment: the badge settles with an
 * Apple-style spring, a gold light swells once behind it, a few petals fall, then the words come
 * in one soft fade. With "reduce motion", only fades.
 */
const MOTION = {
  badgeSpring: { duration: 700, dampingRatio: 0.72 },
  badgeFromScale: 0.86,
  haloInMs: 520,
  haloOutMs: 1400,
  haloPeak: 0.9,
  haloRest: 0.45,
  /** The rays come in with the light, then rest a little below it (ui-award `.rays`, 0.8). */
  raysPeak: 0.8,
  wordsDelayMs: 380,
  wordsMs: 320,
  reducedFadeMs: 220,
  petalFallMs: 3600,
  petalStaggerMs: 140,
} as const;

/** The falling petals: where each starts across the width, and how it drifts. Decoration only. */
const PETALS = [
  { x: 0.1, drift: 18, delay: 0, size: 9 },
  { x: 0.24, drift: -14, delay: 2, size: 7 },
  { x: 0.4, drift: 12, delay: 5, size: 8 },
  { x: 0.58, drift: -16, delay: 1, size: 10 },
  { x: 0.72, drift: 14, delay: 4, size: 7 },
  { x: 0.88, drift: -12, delay: 3, size: 9 },
] as const;

/** The badge takes this share of the width, at most `BADGE_MAX` points (ui-award: 300 of 393). */
const BADGE_SHARE = 0.72;
const BADGE_MAX = 300;
/** Nor more than this share of the height: the words and the card keep their room on a small phone. */
const BADGE_HEIGHT_SHARE = 0.32;
/**
 * The rays behind the badge (ui-award `.rays`: a repeating conic gradient, 5° of light every 22.5°,
 * faded from 18 % to 78 % of its radius): sixteen thin wedges, 2.5 times the badge across.
 */
const RAYS = { count: 16, spreadDeg: 5, reach: 2.5, from: 0.18, to: 0.78, light: 0.34 } as const;

export interface KhatmaCelebrationScreenProps {
  celebration: Celebration;
  /** The name of the person's account, if any: offered for the shared picture, never put there unasked. */
  displayName?: string | null;
  onSeeGarden: () => void;
  onClose: () => void;
}

/**
 * "Khatma terminée" (khatm.png, D46): shown once, when a khatma is completed. The badge (the
 * completed garden in the gold star, the khatma's number), the invocation تقبّل الله منك, the 60
 * hizb, 604 pages and days it took, then the new garden waiting on its bare earth, and the one
 * action: see it. A success haptic marks the moment.
 */
export function KhatmaCelebrationScreen({
  celebration,
  displayName = null,
  onSeeGarden,
  onClose,
}: KhatmaCelebrationScreenProps) {
  const { t, i18n } = useTranslation('gardens');
  const colors = useColors();
  const insets = useSafeInsets();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const badgeSize = Math.min(width * BADGE_SHARE, height * BADGE_HEIGHT_SHARE, BADGE_MAX);
  const garden = t(`styles.${celebration.styleId}`);
  const nextGarden = t(`styles.${celebration.next.styleId}`);
  const days = t('celebration.days', { count: celebration.days });
  const sharing = useBadgeShare({ displayName });
  // Violet at the top whatever the phone shows: light time and battery (status-bars.md).
  useStatusBarStyle('celebration', 'light');

  useEffect(() => {
    playFeedback('celebrate');
  }, []);

  // The golden hour, by day and by night: a moment of light whose words are dark ink (D91).
  return (
    <AppearanceScope appearance="light">
      <View style={styles.screen} accessibilityViewIsModal testID="khatma-celebration">
        <GradientBackdrop name="khatmaGold" style={StyleSheet.absoluteFill} />
        {reduceMotion ? null : <Petals width={width} />}
        {/* The page scrolls when it is taller than the screen (a 375 × 667 phone, a large text
            size): the button was under the bottom edge, out of reach (review of 6 December 2026,
            bug 1). As tall as the screen at least, so a tall phone lays it out as before, and it
            only moves when there is more to see (scroll-views.md › Best practices). */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.md },
          ]}
          contentInsetAdjustmentBehavior="never"
          alwaysBounceVertical={false}
          testID="khatma-celebration-scroll"
        >
          <View style={styles.closeRow}>
            {/* Close at the leading edge, share at the trailing one (ui-award `.nav`), in the glass
              of the night over the violet top of the sky (D88 tones). */}
            <GlassCloseButton
              label={t('celebration.close')}
              onPress={onClose}
              tone="night"
              testID="khatma-celebration-close"
            />
            {/* « Partager » in the same night glass as the cross, its words light: the sky's own
              glass, monochrome over a colourful background (liquid-glass.md › Color on glass;
              D110, audit A to Z 37: the green on mauve glass looked switched off). */}
            <GlassRoundButton
              symbol={SHARE_SYMBOL}
              title={t('share.button')}
              label={t('share.buttonLabel', { khatm: celebration.khatm })}
              tone="night"
              onPress={() =>
                sharing.share({
                  khatm: celebration.khatm,
                  styleId: celebration.styleId,
                  completedOn: celebration.completedOn,
                  days: celebration.days,
                })
              }
              disabled={sharing.isBusy}
              testID="khatma-celebration-share"
            />
          </View>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('celebration.badgeLabel', { khatm: celebration.khatm, garden })}
            style={styles.badgeStage}
          >
            <BadgeEntrance size={badgeSize} reduceMotion={reduceMotion}>
              <KhatmaBadge
                view={{
                  kind: 'earned',
                  khatm: celebration.khatm,
                  styleId: celebration.styleId,
                  completedOn: celebration.completedOn,
                }}
                size={badgeSize}
              />
            </BadgeEntrance>
          </View>
          <Animated.View
            entering={FadeIn.delay(reduceMotion ? 0 : MOTION.wordsDelayMs)
              .duration(reduceMotion ? MOTION.reducedFadeMs : MOTION.wordsMs)
              .reduceMotion(ReduceMotion.Never)}
            style={styles.words}
          >
            <AppText variant="subheadEmphasized" color="heading" align="center">
              {t('celebration.badge', { garden })}
            </AppText>
            <AppText variant="display" color="heading" align="center" accessibilityRole="header">
              {t('celebration.title')}
            </AppText>
            {/* The deep gold made for a sky (D106 `goldOnSky`, 5.4:1 on the sunset; D110). */}
            <ArabicDisplayText text={t('celebration.dua')} align="center" tone="onSky" />
            {i18n.language === 'ar' ? null : (
              <AppText variant="subhead" color="ink" align="center">
                {t('celebration.duaMeaning')}
              </AppText>
            )}
            {/* The three figures lie on the sky itself (ui-award `.stat3`), no card. */}
            <View style={styles.stats} testID="khatma-celebration-stats">
              <View
                style={styles.statsRow}
                accessible
                accessibilityLabel={t('celebration.statsLabel', {
                  hizb: celebration.hizb,
                  pages: celebration.pages,
                  days: t('celebration.daysSpoken', { count: celebration.days }),
                })}
              >
                <Figure value={celebration.hizb} label={t('celebration.hizb')} />
                <View style={[styles.divider, { backgroundColor: colors.divider }]} />
                <Figure value={celebration.pages} label={t('celebration.pages')} />
                <View style={[styles.divider, { backgroundColor: colors.divider }]} />
                <Figure value={celebration.days} label={days} />
              </View>
            </View>
          </Animated.View>
          {/* The next garden, on a glass card that carries the one action (ui-award `.next`). */}
          <GlassSurface
            appearance="light"
            shape="card"
            veil={glassVeilMinimum.khatmaNext.light}
            style={styles.next}
            testID="khatma-celebration-next"
          >
            <View style={styles.nextRow}>
              <View style={styles.nextPicture} testID="khatma-celebration-next-picture">
                <GardenThumb styleId={celebration.next.styleId} state={BARE_EARTH} />
              </View>
              <View style={styles.nextWords}>
                <AppText variant="headline">{t('celebration.next')}</AppText>
                <AppText variant="footnote" color="muted">
                  {celebration.next.isSameStyle
                    ? t('celebration.nextSame', { garden: nextGarden })
                    : t('celebration.nextDetail', {
                        level: celebration.next.level,
                        garden: nextGarden,
                      })}
                </AppText>
              </View>
            </View>
            <ActionButton
              variant="filled"
              label={t('celebration.button')}
              onPress={onSeeGarden}
              testID="khatma-celebration-see"
            />
          </GlassSurface>
        </ScrollView>
        {sharing.host}
      </View>
    </AppearanceScope>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  const { i18n } = useTranslation();
  return (
    <View
      style={styles.figure}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <AppText variant="title1" color="heading" align="center">
        {new Intl.NumberFormat(`${i18n.language}-u-nu-latn`).format(value)}
      </AppText>
      <AppText variant="footnote" color="ink" align="center">
        {label}
      </AppText>
    </View>
  );
}

/** The badge settles on a spring while a gold light swells behind it, once. */
function BadgeEntrance({
  size,
  reduceMotion,
  children,
}: {
  size: number;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const values = useColorValues();
  // The golden sky is the same at night: the light keeps its strength (D91).
  const haloShare = 1;
  const rays = useSharedValue(0);
  const scale = useSharedValue(reduceMotion ? 1 : MOTION.badgeFromScale);
  const opacity = useSharedValue(0);
  const halo = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      opacity.value = withTiming(1, { duration: MOTION.reducedFadeMs });
      halo.value = withTiming(MOTION.haloRest * haloShare, { duration: MOTION.reducedFadeMs });
      rays.value = withTiming(MOTION.raysPeak, { duration: MOTION.reducedFadeMs });
      return;
    }
    rays.value = withDelay(
      MOTION.haloInMs / 2,
      withTiming(MOTION.raysPeak, { duration: MOTION.haloOutMs, easing: Easing.out(Easing.cubic) }),
    );
    scale.value = withSpring(1, MOTION.badgeSpring);
    opacity.value = withTiming(1, { duration: MOTION.haloInMs, easing: Easing.out(Easing.cubic) });
    halo.value = withSequence(
      withTiming(MOTION.haloPeak * haloShare, {
        duration: MOTION.haloInMs,
        easing: Easing.out(Easing.cubic),
      }),
      withDelay(
        120,
        withTiming(MOTION.haloRest * haloShare, {
          duration: MOTION.haloOutMs,
          easing: Easing.inOut(Easing.cubic),
        }),
      ),
    );
  }, [reduceMotion, haloShare, scale, opacity, halo, rays]);
  const badgeStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
  const haloStyle = useAnimatedStyle(() => ({ opacity: halo.value }));
  const raysStyle = useAnimatedStyle(() => ({ opacity: rays.value }));
  const haloSize = size * 1.25;
  const raysSize = size * RAYS.reach;
  return (
    <View style={[styles.entrance, { width: size, height: size }]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.halo, { width: raysSize, height: raysSize }, raysStyle]}
      >
        <Rays size={raysSize} light={values.dawnLight} />
      </Animated.View>
      <Animated.View
        style={[
          styles.halo,
          {
            width: haloSize,
            height: haloSize,
            borderRadius: haloSize / 2,
            backgroundColor: values.goldA,
            boxShadow: `0 0 ${Math.round(size * 0.25)}px ${Math.round(size * 0.12)}px ${values.goldA}`,
          },
          haloStyle,
        ]}
      />
      <Animated.View style={badgeStyle}>{children}</Animated.View>
    </View>
  );
}

/** Sixteen thin wedges of light from the badge's centre, fading out (a decoration). */
function Rays({ size, light }: { size: number; light: string }) {
  const r = size / 2;
  const step = 360 / RAYS.count;
  const wedge = (index: number) => {
    const a0 = ((index * step - 90) * Math.PI) / 180;
    const a1 = ((index * step + RAYS.spreadDeg - 90) * Math.PI) / 180;
    return `M ${r} ${r} L ${r + r * Math.cos(a0)} ${r + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${
      r + r * Math.cos(a1)
    } ${r + r * Math.sin(a1)} Z`;
  };
  return (
    <Svg width={size} height={size} accessible={false}>
      <Defs>
        <RadialGradient id="khatma-rays" cx="50%" cy="50%" r="50%">
          <Stop offset={RAYS.from} stopColor={light} stopOpacity={RAYS.light} />
          <Stop offset={RAYS.to} stopColor={light} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {Array.from({ length: RAYS.count }, (_, index) => (
        <Path key={index} d={wedge(index)} fill="url(#khatma-rays)" />
      ))}
    </Svg>
  );
}

/** A few petals fall once across the screen, behind the words. Never with "reduce motion". */
function Petals({ width }: { width: number }) {
  const { height } = useWindowDimensions();
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {PETALS.map((petal, index) => (
        <Petal key={index} petal={petal} width={width} fall={height * 0.7} />
      ))}
    </View>
  );
}

function Petal({
  petal,
  width,
  fall,
}: {
  petal: (typeof PETALS)[number];
  width: number;
  fall: number;
}) {
  const values = useColorValues();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      petal.delay * MOTION.petalStaggerMs,
      withTiming(1, { duration: MOTION.petalFallMs, easing: Easing.linear }),
    );
  }, [petal.delay, progress]);
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: p === 0 ? 0 : p < 0.15 ? p / 0.15 : 1 - Math.max(0, p - 0.6) / 0.4,
      transform: [
        { translateY: -24 + p * fall },
        { translateX: Math.sin(p * Math.PI * 2) * petal.drift },
        { rotate: `${p * 220}deg` },
      ],
    };
  });
  // Fig and gold: the fig of friends' tints is the pink the petals had before D106.
  const colour = petal.delay % 2 === 0 ? values.avatar4 : values.goldA;
  return (
    <Animated.View
      style={[
        styles.petal,
        {
          start: petal.x * width,
          width: petal.size,
          height: petal.size * 0.6,
          borderRadius: petal.size,
          backgroundColor: colour,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenMargin + spacing.xs,
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  // Share at the start, close at the end: the toolbar of a screen with no navigation bar. Above
  // the gold light of the badge, which would wash the buttons out.
  closeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  badgeStage: { alignItems: 'center' },
  entrance: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  words: { rowGap: spacing.sm },
  stats: { marginTop: spacing.sm, paddingHorizontal: spacing.md },
  next: { padding: spacing.md - 2, rowGap: spacing.sm + spacing.xs },
  statsRow: { flexDirection: 'row', alignItems: 'center' },
  figure: { flex: 1, rowGap: 2 },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  nextRow: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.md },
  // A small picture, so that the two lines of words fit beside it, none alone on its line
  // (ui-award `.next img`, 62 points; D110, audit A to Z 36).
  nextPicture: { width: pieceSizes.khatmaNextPicture },
  nextWords: { flex: 1, rowGap: 2 },
  petal: { position: 'absolute', top: 0, opacity: 0, borderRadius: radius.full },
});
