import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { quranStructure } from '@/data/quran';
import { getDisplayedLanguage } from '@/i18n';
import {
  AmiriBoldText,
  AppText,
  centredLine,
  fadedColor,
  inkMetrics,
  readerShapes,
  textStyles,
  useBackdropGradient,
  useColors,
  useColorValues,
  useReducedMotion,
} from '@/ui';

// The index exports the names of these styles only; the reader's fonts read them the same way.
import { quranTextStyles } from '@/ui/tokens';

import { arabicIndicDigits } from './arabic-digits';
import { READER_CONFIG } from './config';
import { drawnThreadShare } from './page-thread';
import { surahDisplayName } from './surah-name';
import { useThreadState } from './thread-store';

const { mushaf } = readerShapes;

/**
 * The pieces of a sheet of the mushaf (D148, « la page reliée », validated mockup
 * `lecteur-v3/mushaf`, `A-page-reliee.jpg`, values of `proto/pageA.py`). The Quran is the page
 * itself: a sheet of ivory laid on the surround, a jadwal of gold round its text, a band of gold
 * at its head that names the surah, a folio at its foot, the gilt edge of the book beside it. Every
 * piece is a plain view, a border or a gradient — about twenty-five views a sheet, none masked or
 * blurred — and the stripes of the gilt edge one small vector drawing (`docs/DECISIONS.md`, D148,
 * « Ce que ça coûte »).
 */

/** The paper of the sheet, from its head to its foot (`readerPage`). */
export function useSheetPaper(): { head: string; foot: string } {
  const stops = useBackdropGradient('readerPage');
  const head = stops[0]?.[1] ?? '';
  const foot = stops[stops.length - 1]?.[1] ?? head;
  return { head, foot };
}

const CORNERS = ['top-start', 'top-end', 'bottom-start', 'bottom-end'] as const;
type Corner = (typeof CORNERS)[number];

/**
 * The jadwal (`.cadre`): the double frame of the printed mushafs, a rule of gold and, a few points
 * inside, a fainter one; at each corner the rule doubles its weight over a short length, as the
 * Ottoman frames thicken theirs, so the frame never reads as a CSS border. Decoration: VoiceOver
 * goes straight to the text inside.
 */
export function Jadwal({ page, children }: { page: number; children: ReactNode }) {
  const { ornamentLine } = useColorValues();
  return (
    <View testID={`jadwal-${page}`} style={[styles.jadwal, { borderColor: ornamentLine }]}>
      <View
        pointerEvents="none"
        testID={`jadwal-${page}-inner`}
        style={[styles.inner, { borderColor: ornamentLine }]}
      />
      {CORNERS.map((corner) => (
        <View
          key={corner}
          pointerEvents="none"
          testID={`jadwal-${page}-corner-${corner}`}
          style={[styles.corner, CORNER_STYLES[corner], { borderColor: ornamentLine }]}
        />
      ))}
      {children}
    </View>
  );
}

export interface SurahBandProps {
  /** The page whose head it crowns; absent for a surah that opens lower on the page. */
  page?: number;
  /** The surah named. */
  surah: number;
  /**
   * The surah opens here: the band is its header, « سورة البقرة », a heading for VoiceOver with its
   * place of revelation and its verses (spec 7). Otherwise it is the running head of the page,
   * « البقرة », a decoration: the folio says the page.
   */
  opens: boolean;
  /** The size of the Quran text around it, in points, before Dynamic Type. */
  textSize: number;
  /** The line height of that text: the band grows with it. */
  lineHeight: number;
}

/**
 * The illuminated band (`.bandeau`): a wash of gold that fades downwards, a rule of gold under it,
 * and in the middle the surah's name in gold Amiri between two lozenges and two fading fillets. It
 * replaces both the floating title pill and the framed cartouche of the old reader: at the head of
 * a sheet it names the surah the page belongs to, and where a surah opens it is that surah's header.
 * A surah that opens lower on the page has the same band, with a rule above it too.
 *
 * The name is centred by its letters (`centredLine`, as the cartouche was): Amiri keeps more room
 * under its letters than above. It follows the person's text size with the text around it.
 */
export function SurahBand({ page, surah, opens, textSize, lineHeight }: SurahBandProps) {
  const { t } = useTranslation('reader');
  const colors = useColors();
  const { ornamentLine } = useColorValues();
  const info = quranStructure.surah(surah);
  const name = opens ? t('page.surahTitle', { name: info.nameArabic }) : info.nameArabic;
  const fontSize = textSize * mushaf.bandNameScale;
  // The band's line is the mockup's 36 points at the default size, and grows with the text; it is
  // never shorter than the ink of the name (`centredLine`): no hamza crosses the rule.
  const bandLine = lineHeight * (mushaf.bandHeight / quranTextStyles.mushafPage.lineHeight);
  const line = centredLine(inkMetrics.quranTitle, fontSize, bandLine);
  const wash = `linear-gradient(180deg, ${fadedColor(ornamentLine, mushaf.bandWash)}, ${fadedColor(
    ornamentLine,
    0,
  )})`;
  const header = opens
    ? {
        accessible: true,
        accessibilityRole: 'header' as const,
        accessibilityLanguage: 'ar',
        accessibilityLabel: t('page.cartouche.spoken', {
          title: name,
          place: t(`page.cartouche.${info.revelationPlace}`),
          verses: t('page.cartouche.verses', { count: arabicIndicDigits(info.verseCount) }),
        }),
        testID: `surah-header-${surah}`,
      }
    : {
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      };
  return (
    <View
      testID={page === undefined ? `surah-band-${surah}` : `band-${page}`}
      style={[
        styles.band,
        page === undefined && styles.bandInText,
        { borderColor: ornamentLine, backgroundImage: wash },
      ]}
    >
      <View {...header} style={styles.bandRow}>
        <Fillet color={ornamentLine} towards="end" />
        <Lozenge color={ornamentLine} />
        <AmiriBoldText
          dynamicTypeRamp="title1"
          numberOfLines={1}
          fontSize={fontSize}
          lineHeight={line.lineHeight}
          style={[
            styles.bandName,
            { transform: [{ translateY: line.translateY }], color: colors.ornament },
          ]}
        >
          {name}
        </AmiriBoldText>
        <Lozenge color={ornamentLine} />
        <Fillet color={ornamentLine} towards="start" />
      </View>
    </View>
  );
}

/** A fillet of gold that fades away from the name (`.filet`). */
function Fillet({ color, towards }: { color: string; towards: 'start' | 'end' }) {
  const clear = fadedColor(color, 0);
  const isRightToLeft = getDisplayedLanguage() === 'ar';
  // Physical directions for the gradient: the fillet fades away from the name in both writings.
  const fadesLeft = (towards === 'end') !== isRightToLeft;
  return (
    <View
      style={[
        styles.fillet,
        {
          backgroundImage: `linear-gradient(90deg, ${fadesLeft ? clear : color}, ${
            fadesLeft ? color : clear
          })`,
        },
      ]}
    />
  );
}

/** A lozenge of gold, a small square turned a quarter (`.losange`). */
function Lozenge({ color }: { color: string }) {
  return <View style={[styles.lozenge, { backgroundColor: color }]} />;
}

/**
 * The folio under the frame (`.folio`): the surah and the page, in small capitals, widely spaced,
 * in the third ink, a grey lozenge between them. Arabic is never tracked nor capitalised (its
 * letters join). VoiceOver hears where the page ends, as it did between two pages before.
 */
export function Folio({ page, surah }: { page: number; surah: number }) {
  const { t } = useTranslation('reader');
  const { ink3 } = useColorValues();
  const isArabic = getDisplayedLanguage() === 'ar';
  const latin = isArabic ? null : styles.folioLatin;
  return (
    <View
      accessible
      accessibilityLabel={t('page.footerSpoken', { page })}
      style={styles.folio}
      testID={`folio-${page}`}
    >
      <AppText variant="caption" color="ink3" style={latin} numberOfLines={1}>
        {surahDisplayName(surah)}
      </AppText>
      <View style={[styles.lozenge, styles.folioLozenge, { backgroundColor: ink3 }]} />
      <AppText variant="caption" color="ink3" style={latin} numberOfLines={1}>
        {t('bar.page', { page })}
      </AppText>
    </View>
  );
}

/**
 * The gilt edge of the book beside the sheet (`.tranche`): the edges of the pages under it, thin
 * stripes, gilded as far as the page has been read — the water thread's work (D65), in the book's
 * own gold: it fills as the page gathers its reading time and stays full once the page counts. A
 * picture of what the pill and the binding say in words: VoiceOver does not hear it, it takes no
 * touch. With Reduce Motion it moves by still steps.
 */
export function SheetEdge({ page }: { page: number }) {
  const state = useThreadState(page);
  const isMotionReduced = useReducedMotion();
  const { ornamentLine, hairlineStrong } = useColorValues();
  const { foot } = useSheetPaper();
  const [height, setHeight] = useState(0);
  const target = state === null ? 0 : drawnThreadShare(state, isMotionReduced);
  const fill = useSharedValue(target);
  useEffect(() => {
    fill.value = isMotionReduced
      ? target
      : withTiming(target, { duration: READER_CONFIG.thread.followMs });
  }, [fill, isMotionReduced, target]);
  const fillStyle = useAnimatedStyle(() => ({ height: height * fill.value }));
  const gold = fadedColor(ornamentLine, mushaf.edgeGoldOpacity);
  const patternId = `edge-${page}`;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)}
      testID={`sheet-edge-${page}`}
      style={[styles.edge, { backgroundColor: fadedColor(foot, mushaf.edgePaperOpacity) }]}
    >
      <Animated.View
        testID={`sheet-edge-${page}-gilt`}
        style={[
          styles.edgeGilt,
          { backgroundImage: `linear-gradient(180deg, ${gold} 78%, ${fadedColor(gold, 0)})` },
          isMotionReduced ? { height: `${target * 100}%` } : fillStyle,
        ]}
      />
      {height > 0 ? (
        <Svg width={mushaf.edgeWidth} height={height} style={StyleSheet.absoluteFill}>
          <Defs>
            <Pattern
              id={patternId}
              patternUnits="userSpaceOnUse"
              width={mushaf.edgeWidth}
              height={mushaf.edgeStripeStep}
            >
              <Rect width={mushaf.edgeWidth} height={mushaf.edgeStripe} fill={hairlineStrong} />
            </Pattern>
          </Defs>
          <Rect width={mushaf.edgeWidth} height={height} fill={`url(#${patternId})`} />
        </Svg>
      ) : null}
    </View>
  );
}

/**
 * The shadow the sheet casts on the surround under it (`.feuille`'s two box shadows): a soft fall
 * and a darker contact line, drawn as two gradients in the gap below the sheet. The same image as
 * the mockup's blurred shadows, without their cost: on iOS a `boxShadow` is a shadow layer under a
 * mask layer (React Native's `RCTBoxShadow.mm`), and a mask makes Core Animation draw offscreen,
 * every frame of the scroll, for each sheet kept in the list (D148, « Ce que ça coûte »).
 */
export function SheetShadow({ page }: { page: number }) {
  const { shadow } = useColorValues();
  const fall = `linear-gradient(180deg, ${fadedColor(shadow, mushaf.sheetShadowOpacity)}, ${fadedColor(
    shadow,
    0,
  )})`;
  const contact = `linear-gradient(180deg, ${fadedColor(
    shadow,
    mushaf.sheetShadowContactOpacity,
  )}, ${fadedColor(shadow, 0)})`;
  return (
    <View
      pointerEvents="none"
      testID={`sheet-shadow-${page}`}
      style={[styles.shadowFall, { backgroundImage: fall }]}
    >
      <View style={[styles.shadowContact, { backgroundImage: contact }]} />
    </View>
  );
}

const CORNER_WEIGHT = mushaf.jadwalRule * 2;
const CORNER_STYLES: Readonly<Record<Corner, object>> = {
  'top-start': {
    top: -mushaf.jadwalRule,
    start: -mushaf.jadwalRule,
    borderTopWidth: CORNER_WEIGHT,
    borderStartWidth: CORNER_WEIGHT,
  },
  'top-end': {
    top: -mushaf.jadwalRule,
    end: -mushaf.jadwalRule,
    borderTopWidth: CORNER_WEIGHT,
    borderEndWidth: CORNER_WEIGHT,
  },
  'bottom-start': {
    bottom: -mushaf.jadwalRule,
    start: -mushaf.jadwalRule,
    borderBottomWidth: CORNER_WEIGHT,
    borderStartWidth: CORNER_WEIGHT,
  },
  'bottom-end': {
    bottom: -mushaf.jadwalRule,
    end: -mushaf.jadwalRule,
    borderBottomWidth: CORNER_WEIGHT,
    borderEndWidth: CORNER_WEIGHT,
  },
};

const styles = StyleSheet.create({
  jadwal: { borderWidth: mushaf.jadwalRule },
  inner: {
    position: 'absolute',
    top: mushaf.jadwalInnerInset,
    bottom: mushaf.jadwalInnerInset,
    start: mushaf.jadwalInnerInset,
    end: mushaf.jadwalInnerInset,
    borderWidth: mushaf.jadwalInnerRule,
    opacity: mushaf.jadwalInnerOpacity,
  },
  corner: { position: 'absolute', width: mushaf.jadwalCorner, height: mushaf.jadwalCorner },
  band: {
    minHeight: mushaf.bandHeight,
    borderBottomWidth: mushaf.bandRule,
    justifyContent: 'center',
  },
  // A surah that opens lower on the page: the band is ruled above and below, with air around it.
  bandInText: {
    borderTopWidth: mushaf.bandRule,
    marginTop: mushaf.jadwalTextTop,
    marginBottom: mushaf.jadwalTextBottom,
    marginHorizontal: -mushaf.jadwalTextInset,
  },
  bandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: mushaf.bandLozenge + mushaf.bandLozenge / 3,
    paddingHorizontal: mushaf.jadwalTextInset,
  },
  bandName: { includeFontPadding: false, textAlign: 'center', flexShrink: 1 },
  // A whole point: a gradient thinner than a pixel is not drawn by every renderer.
  fillet: {
    width: mushaf.bandFillet,
    height: mushaf.bandFilletWeight,
    opacity: mushaf.bandFilletOpacity,
  },
  lozenge: {
    width: mushaf.bandLozenge,
    height: mushaf.bandLozenge,
    transform: [{ rotate: '45deg' }],
    opacity: mushaf.bandLozengeOpacity,
  },
  folio: {
    marginTop: mushaf.folioGap,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: mushaf.bandLozenge + mushaf.bandLozenge / 3,
  },
  folioLatin: {
    textTransform: 'uppercase',
    letterSpacing: mushaf.folioTracking * textStyles.caption.fontSize,
  },
  folioLozenge: {
    width: mushaf.folioLozenge,
    height: mushaf.folioLozenge,
    opacity: mushaf.folioLozengeOpacity,
  },
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: -(mushaf.edgeWidth + mushaf.edgeGap),
    width: mushaf.edgeWidth,
    overflow: 'hidden',
  },
  edgeGilt: { position: 'absolute', top: 0, start: 0, end: 0 },
  shadowFall: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: -mushaf.sheetShadowFall,
    height: mushaf.sheetShadowFall,
  },
  shadowContact: { height: mushaf.sheetShadowContact },
});
