import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { DivisionStart } from '@/domain/quran';
import { getDisplayedLanguage } from '@/i18n';
import { AppText, readerShapes, useColors } from '@/ui';

import { divisionLabel, divisionMarginGlyph } from './division-label';

const { threadBead, threadWidth, marginGlyphWidth, marginGlyphGap, mushaf } = readerShapes;
/**
 * The middle of the sheet's outer margin, from the start of the text (D148): past the air inside
 * the jadwal and its rule, half the margin between the rule and the edge of the sheet. The printed
 * mushafs put their hizb marks there, outside the frame.
 */
const MARGIN_MIDDLE = -(mushaf.jadwalTextInset + mushaf.jadwalRule + mushaf.sheetMargin / 2);

/** What a notch of the margin shows: a gold diamond, a word under it when given. */
interface MarginNotchProps {
  /** The identifier of the element (tests, and the same notch drawn twice). */
  testId: string;
  /** What VoiceOver says for the notch, in words. */
  label: string;
  /** The word or sign under the diamond; null for the diamond alone. */
  glyph: string | null;
  /** A hizb or juz start: the larger notch. */
  isBoundary: boolean;
  /** Vertical centre of the notch, from the top of the page section. */
  y: number;
}

/**
 * The shared shape of the margin's notches (D95, D104): one gold diamond in the sheet's outer
 * margin (D148: the water thread is gone from the page), the word under it, a label for
 * VoiceOver. It never takes a touch.
 */
export function MarginNotch({ testId, label, glyph, isBoundary, y }: MarginNotchProps) {
  const colors = useColors();
  const size = isBoundary ? threadBead + threadWidth : threadBead;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      pointerEvents="none"
      testID={testId}
      style={[styles.marker, { top: y - size / 2 }]}
    >
      <View
        style={[
          styles.diamond,
          {
            width: size,
            height: size,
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
          testID={`${testId}-glyph`}
        >
          {glyph}
        </AppText>
      )}
    </View>
  );
}

/**
 * A marker of the mushaf's margin where it falls on the page (D95; divisions mockup `reader.jpg`):
 * a small gold diamond in the sheet's outer margin at the height of the line where the quarter begins,
 * and in French and English the fraction of the hizb passed under it (« ¼ »). In Arabic the
 * margin keeps the diamond alone: the words of the margin set askew there could not be read
 * (divisions recommendation, second pass). Discreet on purpose: the reading comes first
 * (layout.md › Visual hierarchy). VoiceOver hears the marker in words, « Un quart du hizb 25 »,
 * where it falls in the reading; it never takes a touch.
 *
 * It sits in the sheet's outer margin, beside the gilt edge: on the leading side, the right in
 * Arabic (D148, `PageSectionView`).
 */
export function MarginMarker({ start, y }: { start: DivisionStart; y: number }) {
  const { t } = useTranslation('reader');
  const glyph = getDisplayedLanguage() === 'ar' ? null : divisionMarginGlyph(start.mark);
  return (
    <MarginNotch
      testId={`margin-marker-${start.quarter}`}
      label={divisionLabel(t, start, 'spoken')}
      glyph={glyph}
      isBoundary={start.mark === 'hizb' || start.mark === 'juz'}
      y={y}
    />
  );
}

const styles = StyleSheet.create({
  marker: {
    position: 'absolute',
    start: MARGIN_MIDDLE - marginGlyphWidth / 2,
    width: marginGlyphWidth,
    alignItems: 'center',
  },
  diamond: {
    transform: [{ rotate: '45deg' }],
    borderRadius: threadWidth / 2,
  },
  glyph: { marginTop: marginGlyphGap },
});
