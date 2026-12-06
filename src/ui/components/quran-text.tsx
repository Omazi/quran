import { Platform, StyleSheet, Text, View } from 'react-native';

import { quranDisplayText } from '../quran-display';
import { fontFamily as fonts, quranTextStyles, type QuranTextStyleName } from '../tokens';
import { useColors } from '../use-colors';
import { useQuranInkRoom } from '../use-ink-room';

/** One run of a Quran text: words, or a verse mark, which the mushaf draws in its ornament. */
export interface QuranTextRun {
  readonly text: string;
  readonly isVerseMark?: boolean;
}

export interface QuranTextProps {
  /** The text exactly as the data layer gives it, cut only between whole runs. */
  runs: readonly QuranTextRun[];
  variant: QuranTextStyleName;
  /** `center` for a verse read on its own; `start` (the right edge) for a line in a row. */
  align?: 'center' | 'start';
  /** What a screen reader says; defaults to the runs joined by spaces. */
  accessibilityLabel?: string;
  /** A title of the screen: screen readers can move to it (voiceover.md › Navigation). */
  isHeading?: boolean;
  /**
   * `ink` (default), or `ornament`: the gold of a verse set alone as the signature of a screen
   * (lire-pour-un-defunt: « إِنَّا لِلَّهِ… » over the dawn). Gold keeps 3:1 for large text.
   */
  tone?: 'ink' | 'ornament';
  /**
   * One line, cut at the end of the line rather than ellipsized (« Reprendre »: the first line of
   * the page, which fades out where it is cut). Every word stays the data's.
   */
  numberOfLines?: 1;
  testID?: string;
}

/**
 * Quran text outside the mushaf page: the bundled font, ink, and a verse mark in the ornament
 * colour, as the reader draws them. The text is the data's: runs are joined by a space, the
 * separator of the data, and drawn through `quranDisplayText` (the publisher's signs as the font
 * draws them, D53); screen readers get the runs as stored. It always reads right to left, whatever the language of the interface
 * (right-to-left.md › Text alignment: a paragraph aligns according to its own language), and
 * screen readers read it in Arabic.
 *
 * Show it only once the Quran font is loaded (`useQuranFont`): never in another font.
 */
export function QuranText({
  runs,
  variant,
  align = 'center',
  accessibilityLabel,
  isHeading = false,
  tone = 'ink',
  numberOfLines,
  testID,
}: QuranTextProps) {
  const colors = useColors();
  const { fontFamily, fontSize, lineHeight, ramp } = quranTextStyles[variant];
  // Room for the signs over the first line and under the last (the simple script's font keeps its
  // ink in its box: no room).
  const room = useQuranInkRoom(fontSize, lineHeight);
  const isCutLine = numberOfLines === 1;
  return (
    <View
      style={[
        styles.rightToLeft,
        isCutLine ? styles.cutLineFrame : null,
        isCutLine ? (Platform.OS === 'web' ? styles.clips : styles.measuresWhole) : null,
      ]}
    >
      <Text
        accessibilityLanguage="ar"
        accessibilityRole={isHeading ? 'header' : undefined}
        accessibilityLabel={accessibilityLabel ?? runs.map((run) => run.text).join(' ')}
        dynamicTypeRamp={ramp}
        numberOfLines={numberOfLines}
        ellipsizeMode={numberOfLines === undefined ? undefined : 'clip'}
        testID={testID}
        style={[
          styles.text,
          {
            fontFamily,
            fontSize,
            lineHeight,
            color: tone === 'ink' ? colors.ink : colors.ornament,
          },
          fontFamily === fonts.quran ? room : null,
          align === 'center' ? styles.centre : styles.start,
        ]}
      >
        {runs.map((run, index) => (
          <Text key={index} style={run.isVerseMark ? { color: colors.ornament } : undefined}>
            {(index === 0 ? '' : ' ') + (run.isVerseMark ? run.text : quranDisplayText(run.text))}
          </Text>
        ))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // The block is laid out right to left, so `start` is its right edge in every interface.
  rightToLeft: { direction: 'rtl' },
  // A line cut to one line (D120). iOS lays out a line wider than its text box from the box's left
  // edge, whatever the alignment: a text that clipped itself lost the first letters of an Arabic
  // line on the right (« ال » for « قال »). So the text never overflows its own box: in a row
  // that scrolls, Yoga measures the child at its whole width (the rule a horizontal ScrollView
  // relies on), the right-to-left row puts its start on the right edge, and the row clips what
  // goes past the left, the end of the line. A View does not scroll: nothing moves under a finger.
  // A browser would draw a scroll bar; there the text clips itself from its start edge (CSS), so
  // the row only clips.
  cutLineFrame: { flexDirection: 'row', justifyContent: 'flex-start' },
  measuresWhole: { overflow: 'scroll' },
  clips: { overflow: 'hidden' },
  text: { writingDirection: 'rtl' },
  centre: { textAlign: 'center' },
  start: { textAlign: 'auto' },
});
