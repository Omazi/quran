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
  testID: string;
}

/**
 * The words of a verse inside its paragraph. While a voice is followed (voix.png), the word just
 * recited lies on light gold and the word to read again is red on rose; the word whose phonetics
 * are open lies on the same gold (D58). The words are the verse's own, split at its single spaces
 * and joined by them again, so the text stays the data's. Nothing to light and nothing to tap:
 * the verse in one piece.
 */
export function VerseWords({
  text,
  shown,
  look,
  selectedWord,
  onWordPress,
  fadesUpcoming,
  testID,
}: VerseWordsProps) {
  const values = useColorValues();
  const styleOf = (wordLook: WordLook): TextStyle | undefined => {
    switch (wordLook) {
      case 'current':
        return { backgroundColor: values.followCurrentBack };
      case 'reread':
        return { color: values.followRereadInk, backgroundColor: values.followRereadBack };
      case 'upcoming':
        return fadesUpcoming ? { color: values.followUpcomingInk } : undefined;
      default:
        return undefined;
    }
  };
  const isSplit = look?.kind === 'words' || selectedWord !== null || onWordPress !== undefined;
  if (!isSplit) {
    return (
      <Text testID={testID} style={look?.kind === 'verse' ? styleOf(look.look) : undefined}>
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
            onPress={onWordPress === undefined ? undefined : () => onWordPress(index)}
            suppressHighlighting
            testID={`${testID}-word-${index}`}
            style={[
              look?.kind === 'words' ? styleOf(look.looks[index] ?? 'upcoming') : undefined,
              look?.kind === 'verse' ? styleOf(look.look) : undefined,
              selectedWord === index ? { backgroundColor: values.followCurrentBack } : undefined,
            ]}
          >
            {shown(word)}
          </Text>
        </Text>
      ))}
    </Text>
  );
}
