import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { DivisionStart } from '@/domain/quran';
import { getDisplayedLanguage } from '@/i18n';
import { AppText, readerShapes, useColors } from '@/ui';

import { divisionLabel, divisionMarginGlyph } from './division-label';

const { threadBead, threadFromText, threadWidth, marginGlyphWidth, marginGlyphGap } = readerShapes;
/** The middle of the water thread, from the start of the text (see `PageThreadView`). */
const THREAD_MIDDLE = -(threadFromText + threadWidth / 2) + threadWidth / 2;

/**
 * A marker of the mushaf's margin where it falls on the page (D95; divisions mockup `reader.jpg`):
 * a small gold diamond on the water thread at the height of the line where the quarter begins,
 * and in French and English the fraction of the hizb passed under it (« ¼ »). In Arabic the
 * margin keeps the diamond alone: the words of the margin set askew there could not be read
 * (divisions recommendation, second pass). Discreet on purpose: the reading comes first
 * (layout.md › Visual hierarchy). VoiceOver hears the marker in words, « Un quart du hizb 25 »,
 * where it falls in the reading; it never takes a touch.
 *
 * It sits in the page's left margin in every interface language, like the thread (the page lays
 * out left to right, `PageSectionView`).
 */
export function MarginMarker({ start, y }: { start: DivisionStart; y: number }) {
  const { t } = useTranslation('reader');
  const colors = useColors();
  const glyph = getDisplayedLanguage() === 'ar' ? null : divisionMarginGlyph(start.mark);
  const isBoundary = start.mark === 'hizb' || start.mark === 'juz';
  const size = isBoundary ? threadBead + threadWidth : threadBead;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={divisionLabel(t, start, 'spoken')}
      pointerEvents="none"
      testID={`margin-marker-${start.quarter}`}
      style={[styles.marker, { top: y - size / 2 }]}
    >
      <View
        style={[
          styles.diamond,
          {
            width: size,
            height: size,
            marginLeft: -size / 2,
            backgroundColor: colors.ornament,
          },
        ]}
      />
      {glyph === null ? null : (
        <AppText
          variant="caption"
          color="goldInk"
          align="center"
          style={styles.glyph}
          testID={`margin-marker-${start.quarter}-glyph`}
        >
          {glyph}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  marker: {
    position: 'absolute',
    left: THREAD_MIDDLE - marginGlyphWidth / 2,
    width: marginGlyphWidth,
  },
  diamond: {
    left: marginGlyphWidth / 2,
    transform: [{ rotate: '45deg' }],
    borderRadius: threadWidth / 2,
  },
  glyph: { marginTop: marginGlyphGap },
});
