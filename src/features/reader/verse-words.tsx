import { Text, type TextStyle } from 'react-native';

import { splitVerseWords, WORD_SEPARATOR } from '@/domain/quran';
import { useColorValues } from '@/ui';

import type { VerseLook, WordLook } from './follow-model';

export interface VerseWordsProps {
  /** The verse exactly as the data gives it, in the script shown. */
  text: string;
  /** The text given to the font of the script (`quranDisplayText` for the Uthmani). */
  shown: (text: string) => string;
  look: VerseLook | null;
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
 * the words said turn green, as the garden does (`followSaid`); the word listened for lies in a pool
 * of light (`followNow`, its ink `followNowInk`); the word to say again is red on rose and always
 * underlined, never the colour alone (`followMiss`, accessibility.md › Vision: colour is not the
 * only sign). The word whose phonetics are open lies in the same light (D58). The words are the
 * verse's own, split at its single spaces and joined by them again, so the text stays the data's.
 * Nothing to light and nothing to tap: the verse in one piece.
 */
export function VerseWords({
  text,
  shown,
  look,
  selectedWord,
  onWordPress,
  fadesUpcoming,
  onLongPress,
  onVersePress,
  testID,
}: VerseWordsProps) {
  const values = useColorValues();
  const styleOf = (wordLook: WordLook): TextStyle | undefined => {
    switch (wordLook) {
      case 'read':
        return { color: values.followSaid };
      case 'current':
        return { color: values.followNowInk, backgroundColor: values.followNow };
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
              look?.kind === 'words' ? styleOf(look.looks[index] ?? 'upcoming') : undefined,
              look?.kind === 'verse' ? styleOf(look.look) : undefined,
              selectedWord === index ? { backgroundColor: values.followNow } : undefined,
            ]}
          >
            {shown(word)}
          </Text>
        </Text>
      ))}
    </Text>
  );
}
