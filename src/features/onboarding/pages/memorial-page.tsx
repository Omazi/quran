import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { quranStructure } from '@/data/quran';
// Deep imports: the verse of « Lire pour un défunt » and how its words are read from the Quran data,
// without the memorial's screens (the reader's phonetics are imported the same way).
import { INNA_LILLAH } from '@/features/memorial/quotes';
import { useQuoteTexts } from '@/features/memorial/use-quotes';
import {
  AppText,
  Avatar,
  GlassSurface,
  QuranText,
  SkyGradient,
  getWritingDirection,
  glassVeilMinimum,
  introV2Shapes as V,
  memorialShapes,
  memorialSkies,
  radius,
  spacing,
  useAppearance,
  useColorValues,
  voiceStoryLayout as L,
} from '@/ui';

import { INTRO_PICTURE_PIXELS, introBase, introWater } from '../intro-pictures';
import { pageSlide } from '../paging';
import { indicatorTop } from '../stage-layout';
import { isNear } from '../stage/stage-props';
import { RELEASE_AFTER_MS, useLingering } from '../stage/steady-layers';
import { IntroPicture } from '../stage/intro-picture';
import { SceneDescription } from './page-copy';
import type { GardenBox, PageProps } from './page-props';

/** The garden in their name: a level-1 garden of the introduction's own set, growing (20 hizb). */
const GARDEN = { base: 'h20-f0', water: 'h20-f0-w2' } as const;

/**
 * The example khatma in 30 parts (the mockup's `WHO`): the first five read, eleven taken by
 * relatives (an initial each, then the colour of its avatar), the others free. No name of the
 * deceased: nobody is invented. The initials are words of the language (`memorial.initials`, in
 * the order of the parts): the mockup's in French and English; in Arabic those of the names page 8
 * already writes, م, ت and س (D122: they were Latin letters).
 */
const TAKEN: Readonly<Record<number, number>> = {
  6: 1,
  7: 2,
  9: 3,
  10: 4,
  13: 2,
  14: 1,
  17: 0,
  18: 4,
  21: 3,
  23: 3,
  26: 4,
};
/** The parts taken, in order: the n-th takes the n-th initial of `memorial.initials`. */
const TAKEN_PARTS = Object.keys(TAKEN).map(Number);
const READ = 5;
const PARTS = 30;
/** Above this text size the garden gives its room to the words (présentation v2: « grand texte »). */
const LARGE_TEXT = 1.2;
/** The proportions of the garden pictures (1170 / 816). */
const GARDEN_RATIO = INTRO_PICTURE_PIXELS.width / INTRO_PICTURE_PIXELS.height;

/**
 * « Lire pour un défunt. » (D81; présentation v2, page 9): the dawn of the memorial screens, a
 * garden in their name, the verse « إِنَّا لِلَّهِ وَإِنَّآ إِلَيۡهِ رَٰجِعُونَ » in gold ink (read from
 * the Quran data, D59), and a khatma shared in thirty parts: read, taken by a relative, free,
 * marked « Exemple ». Its own sky: like « Tu lis l'arabe ? », the page slides over the friends'
 * stage and hides it; the sky fades in place. The words sit where every page has them.
 */
export function MemorialPage({
  page,
  index,
  position,
  layout,
  sceneLabel,
  onMemorialGarden,
}: PageProps) {
  const { t, i18n } = useTranslation(['onboarding', 'memorial']);
  const appearance = useAppearance();
  const sky = memorialSkies[appearance === 'dark' ? 'night' : 'dawn'];
  const quotes = useQuoteTexts([INNA_LILLAH]);
  const info = quranStructure.surah(INNA_LILLAH.surah);
  const surah = i18n.language === 'ar' ? info.nameArabic : info.nameTransliterated;
  const fade = useAnimatedStyle(() => ({
    opacity: pageSlide(position.get(), index, 0, false, true).opacity,
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fade]} testID="onboarding-memorial">
      <SkyGradient top={sky.top} mid={sky.mid} low={sky.low} bottom={sky.low} />
      <SceneDescription layout={layout} label={sceneLabel} />
      <View
        style={[
          styles.column,
          {
            paddingTop: layout.brandTop + L.brandHeight + V.islesBelowVerse,
            paddingBottom: layout.height - indicatorTop(layout) + L.copyAboveIndicator,
          },
        ]}
        pointerEvents="none"
      >
        {/* The garden's room: what the words leave it. The garden itself is drawn by the pager's
            overlay (`MemorialGarden`), which keeps its pictures while pages are flicked (D69). */}
        <View
          style={styles.gardenRoom}
          onLayout={(event) => {
            const { x, y, width, height } = event.nativeEvent.layout;
            onMemorialGarden?.({ x, y, width, height });
          }}
        />
        <View
          style={styles.verse}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {quotes.status === 'ready' ? (
            <View style={styles.verseInk}>
              <QuranText
                runs={[{ text: quotes.textOf(INNA_LILLAH) }]}
                variant="memorialIntroVerse"
                tone="ornament"
                testID="onboarding-memorial-verse"
              />
            </View>
          ) : null}
          <AppText variant="footnote" color="memorialSoftInk" align="center">
            {t('memorial:referenceExtract', { surah, verse: INNA_LILLAH.verse })}
          </AppText>
        </View>
        <SharedKhatma
          appearance={appearance}
          cell={
            (layout.width - 2 * L.margin - 2 * V.partsPadding - (V.partsColumns - 1) * V.partsGap) /
            V.partsColumns
          }
        />
        <View style={styles.copy}>
          <AppText variant="title1" color="heading" accessibilityRole="header">
            {t(page.title)}
          </AppText>
          <AppText variant="body" color="memorialSoftInk" style={styles.text}>
            {t(page.text)}
          </AppText>
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * The garden in their name, in the room the page measured, sliding and fading with the page. In
 * the pager's overlay, not in the page: a page is mounted only beside the one shown, and its two
 * pictures were mounted and let go at every flick around it; here they stay a moment once the page
 * is left (D69, `flick-churn.test.tsx`). It shrinks with large text: the words take the room.
 */
export function MemorialGarden({
  position,
  index,
  pageIndex,
  box,
  layout,
  reducedMotion,
}: {
  position: PageProps['position'];
  index: number;
  pageIndex: number;
  box: GardenBox | null;
  layout: PageProps['layout'];
  reducedMotion: boolean;
}) {
  const { fontScale } = useWindowDimensions();
  const isRightToLeft = getWritingDirection() === 'rtl';
  const isMounted = useLingering(isNear(pageIndex, index), RELEASE_AFTER_MS);
  const style = useAnimatedStyle(() => {
    const look = pageSlide(position.get(), index, layout.width, isRightToLeft, reducedMotion);
    return { opacity: look.opacity, transform: [{ translateX: look.translateX }] };
  });
  if (!isMounted || box === null) return null;
  const share = fontScale > LARGE_TEXT ? V.memorialGardenShareLarge : V.memorialGardenShare;
  const width = Math.min(layout.width * share, box.height * GARDEN_RATIO);
  const height = width / GARDEN_RATIO;
  const base = introBase(GARDEN.base);
  const water = introWater(GARDEN.water);
  return (
    <Animated.View
      style={[
        styles.overlayGarden,
        {
          left: (layout.width - width) / 2,
          top: box.y + (box.height - height) / 2,
          width,
          height,
        },
        style,
      ]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="onboarding-memorial-garden"
    >
      {base === undefined ? null : <IntroPicture asset={base} />}
      {water === undefined ? null : <IntroPicture asset={water} />}
    </Animated.View>
  );
}

/** The khatma in thirty parts, on glass: read in pale gold, taken by a relative, free (dashed). */
function SharedKhatma({ appearance, cell }: { appearance: 'light' | 'dark'; cell: number }) {
  const { t } = useTranslation('onboarding');
  const values = useColorValues();
  const initials = t('memorial.initials').split(' ');
  const done = {
    backgroundColor: values.memorialDoneBottom,
    backgroundImage: `linear-gradient(180deg, ${values.memorialDoneTop}, ${values.memorialDoneBottom})`,
    borderColor: values.memorialDoneEdge,
  };
  return (
    <View
      style={styles.parts}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="onboarding-memorial-parts"
    >
      <GlassSurface
        appearance={appearance}
        shape="card"
        veil={glassVeilMinimum.memorialCard[appearance]}
        style={styles.partsCard}
      >
        <View style={styles.partsHead}>
          <AppText variant="subheadEmphasized" color="heading" style={styles.grow}>
            {t('memorial.parts')}
          </AppText>
          <View style={[styles.example, { backgroundColor: values.glassWell }]}>
            <AppText variant="caption" color="muted">
              {t('memorial.example')}
            </AppText>
          </View>
        </View>
        <View style={styles.grid}>
          {Array.from({ length: PARTS }, (_, k) => {
            const part = k + 1;
            const taken = TAKEN[part];
            if (taken !== undefined) {
              const initial = initials[TAKEN_PARTS.indexOf(part)] ?? '';
              return (
                <View key={part} style={[styles.cell, { width: cell }]}>
                  <Avatar content={{ initial }} color={taken} size="tiny" />
                </View>
              );
            }
            const isRead = part <= READ;
            return (
              <View
                key={part}
                style={[
                  styles.cell,
                  { width: cell },
                  styles.cellBox,
                  isRead ? done : { borderColor: values.memorialFreeEdge, borderStyle: 'dashed' },
                ]}
              >
                <AppText
                  variant="caption"
                  color={isRead ? 'memorialDoneInk' : 'muted'}
                  emphasized={isRead}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                >
                  {String(part)}
                </AppText>
              </View>
            );
          })}
        </View>
        <View style={styles.key}>
          <View style={styles.keyItem}>
            <View style={[styles.keyMark, styles.cellBox, done]} />
            <AppText variant="caption" color="muted">
              {t('memorial.done')}
            </AppText>
          </View>
          <View style={styles.keyItem}>
            <View style={[styles.keyMark, styles.keyRound, { backgroundColor: values.avatar4 }]} />
            <AppText variant="caption" color="muted">
              {t('memorial.taken')}
            </AppText>
          </View>
          <View style={styles.keyItem}>
            <View
              style={[
                styles.keyMark,
                styles.cellBox,
                { borderColor: values.memorialFreeEdge, borderStyle: 'dashed' },
              ]}
            />
            <AppText variant="caption" color="muted">
              {t('memorial.free')}
            </AppText>
          </View>
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    paddingHorizontal: L.margin,
  },
  gardenRoom: { flex: 1, minHeight: spacing.s12 },
  overlayGarden: { position: 'absolute' },
  verse: { alignItems: 'center', gap: spacing.s1 },
  // The verse's foot: its lowest marks keep clear of the reference (as the memorial's own intro).
  verseInk: { paddingBottom: memorialShapes.verseFoot },
  parts: { marginTop: spacing.s3 },
  partsCard: { padding: V.partsPadding, gap: spacing.s2 + 2 },
  partsHead: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1, minWidth: 0 },
  example: {
    paddingHorizontal: spacing.s2,
    paddingVertical: spacing.s1 / 2,
    borderRadius: radius.s,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: V.partsGap },
  cell: {
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellBox: { borderRadius: radius.s / 2, borderWidth: StyleSheet.hairlineWidth * 3 },
  key: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.s4 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.s1 },
  keyMark: { width: V.partsKey, height: V.partsKey },
  keyRound: { borderRadius: radius.full },
  copy: { marginTop: spacing.s5 },
  text: { marginTop: L.copyGap },
});
