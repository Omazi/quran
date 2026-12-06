import { StyleSheet, Text, View } from 'react-native';

import { quranTextStyles } from '../tokens';
import { useColors } from '../use-colors';
import { AmiriBoldText } from './amiri-bold-text';

export interface ArabicDisplayTextProps {
  /** Arabic words as the data layer or the locale files give them: a surah's name, a blessing. */
  text: string;
  /** `start` (the right edge) beside a name in a card; `center` under a title. */
  align?: 'start' | 'center';
  /**
   * `title` (default): the calligraphic size of a surah name. `blessing`: a short formula set beside
   * a name, smaller (lire-pour-un-defunt: « رَحِمَهُ اللَّهُ » after the name, 22 points).
   */
  variant?: 'title' | 'blessing';
  /**
   * `ornament` (default): the gold of the ornaments, on cream and sunrise surfaces. `onSky`: the
   * deep gold made for a sky (`goldOnSky`, D106), on the sunset of « Khatma terminée » (D110).
   */
  tone?: 'ornament' | 'onSky';
  testID?: string;
}

/**
 * An Arabic name or phrase set large in the calligraphic font of surah names, in gold
 * (accueil.png: "الكهف" in the card to resume; khatm.png: "تقبّل الله منك"). Not for verses, which
 * `QuranText` sets in Amiri Quran. It always reads right to left and is heard in Arabic. Gold is
 * the ornament colour, which keeps 3:1 for large text on the cream and sunrise surfaces it sits on
 * (accessibility.md › Vision).
 */
export function ArabicDisplayText({
  text,
  align = 'start',
  variant = 'title',
  tone = 'ornament',
  testID,
}: ArabicDisplayTextProps) {
  const colors = useColors();
  const look = [
    { color: tone === 'onSky' ? colors.goldOnSky : colors.ornament },
    align === 'center' ? styles.centre : styles.start,
  ];
  if (variant === 'title') {
    // A name in Amiri Bold: drawn with the room its letters need (D123).
    const { fontSize, lineHeight, ramp } = quranTextStyles.surahName;
    return (
      <View style={styles.rightToLeft}>
        <AmiriBoldText
          dynamicTypeRamp={ramp}
          testID={testID}
          fontSize={fontSize}
          lineHeight={lineHeight}
          style={look}
        >
          {text}
        </AmiriBoldText>
      </View>
    );
  }
  const { fontFamily, fontSize, lineHeight, ramp } = quranTextStyles.blessing;
  return (
    <View style={styles.rightToLeft}>
      <Text
        accessibilityLanguage="ar"
        dynamicTypeRamp={ramp}
        testID={testID}
        style={[styles.text, { fontFamily, fontSize, lineHeight }, look]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  rightToLeft: { direction: 'rtl' },
  text: { writingDirection: 'rtl' },
  centre: { textAlign: 'center' },
  start: { textAlign: 'auto' },
});
