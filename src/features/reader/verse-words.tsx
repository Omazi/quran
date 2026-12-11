import { Text, type TextStyle } from 'react-native';

import { splitVerseWords, WORD_SEPARATOR } from '@/domain/quran';
import { fadedColor, useColorValues } from '@/ui';

import { READER_CONFIG } from './config';
import { looksWithTrail, type VerseLook, type WordLook } from './follow-model';

export interface VerseWordsProps {
  /** The verse exactly as the data gives it, in the script shown. */
  text: string;
  /** The text given to the font of the script (`quranDisplayText` for the Uthmani). */
  shown: (text: string) => string;
  look: VerseLook | null;
  /** The size the verse is drawn at: the light of a word grows with it (D146). */
  textSize: number;
  /** The word whose phonetics sheet is open, by position, or null. */
  selectedWord: number | null;
  /** A tap on a word opens its phonetics; undefined when a tap shows or hides the bars. */
  onWordPress?: (word: number) => void;
  /** The words not yet recited faint (maquette phonétique `.listening .w`), with the Latin line. */
  fadesUpcoming: boolean;
  /** A long press on the verse opens its sheet, « Comprendre » (D99); undefined: no long press. */
  onLongPress?: () => void;
  /** With a long press, a short tap on a word that opens nothing (the bars, as the page does). */
  onVersePress?: () => void;
  testID: string;
}

/**
 * The words of a verse inside its paragraph. While a voice is followed (ui-award « La voix », D91):
 * the words said turn green, as the garden does (`followSaid`); the word listened for lies in a
 * pool of light (`followNowLight`, its ink `followNowInk`); the word to say again is red on rose
 * and always underlined, never the colour alone (`followMiss`, accessibility.md › Vision: colour
 * is not the only sign). The word whose phonetics are open lies in the same light (D58). The words
 * are the verse's own, split at its single spaces and joined by them again, so the text stays the
 * data's. Nothing to light and nothing to tap: the verse in one piece.
 *
 * **The pool of light is the word's own shadow** (D146, validated mockup `lecteur-v2`, planche 2
 * A, and deviation 530): a warm, round, borderless light laid by the text engine itself. React
 * Native gives no gradient and no geometry inside a paragraph — `backgroundImage` is not a text
 * attribute on iOS, and the place of a word in a justified Arabic line cannot be measured — so a
 * gradient drawn behind the word is not a thing that can exist here. The shadow is: it needs no
 * view, no measure and no second pass, it follows the word wherever the line puts it, it has no
 * edge, and nothing of it cuts the signs of the Uthmani.
 */
export function VerseWords({
  text,
  shown,
  look,
  textSize,
  selectedWord,
  onWordPress,
  fadesUpcoming,
  onLongPress,
  onVersePress,
  testID,
}: VerseWordsProps) {
  const values = useColorValues();
  const { glowReachEm, trailShares } = READER_CONFIG.recitedLight;
  /** The light around a word, at `share` of its strength: nothing else of the word changes. */
  const lightOf = (share: number): TextStyle => ({
    textShadowColor: share === 1 ? values.followNowLight : fadedColor(values.followNowLight, share),
    textShadowOffset: NO_OFFSET,
    textShadowRadius: textSize * glowReachEm,
  });
  const styleOf = (wordLook: WordLook): TextStyle | undefined => {
    switch (wordLook) {
      case 'read':
        return { color: values.followSaid };
      case 'current':
        return { color: values.followNowInk, ...lightOf(1) };
      case 'trail1':
        return trailShares[0] === undefined ? undefined : lightOf(trailShares[0]);
      case 'trail2':
        return trailShares[1] === undefined ? undefined : lightOf(trailShares[1]);
      case 'reread':
        return {
          color: values.followMiss,
          backgroundColor: values.followMissFill,
          textDecorationLine: 'underline',
          textDecorationStyle: 'dotted',
          textDecorationColor: values.followMiss,
        };
      case 'upcoming':
        return fadesUpcoming ? { color: values.followNext } : undefined;
      case 'plain':
        return undefined;
      default:
        return undefined;
    }
  };
  const isSplit = look?.kind === 'words' || selectedWord !== null || onWordPress !== undefined;
  if (!isSplit) {
    return (
      <Text
        testID={testID}
        onPress={onVersePress}
        onLongPress={onLongPress}
        suppressHighlighting
        style={look?.kind === 'verse' ? styleOf(look.look) : undefined}
      >
        {shown(text)}
      </Text>
    );
  }
  const looks = look?.kind === 'words' ? looksWithTrail(look.looks) : null;
  return (
    <Text testID={testID}>
      {splitVerseWords(text).map((word, index) => (
        <Text key={index}>
          {index === 0 ? null : WORD_SEPARATOR}
          <Text
            onPress={onWordPress === undefined ? onVersePress : () => onWordPress(index)}
            onLongPress={onLongPress}
            suppressHighlighting
            testID={`${testID}-word-${index}`}
            style={[
              looks === null ? undefined : styleOf(looks[index] ?? 'upcoming'),
              look?.kind === 'verse' ? styleOf(look.look) : undefined,
              // The word whose phonetics are open lies in the same light (D58).
              selectedWord === index ? lightOf(1) : undefined,
            ]}
          >
            {shown(word)}
          </Text>
        </Text>
      ))}
    </Text>
  );
}

/** The light is round, around the word: it is not cast from anywhere. */
const NO_OFFSET = { width: 0, height: 0 } as const;
