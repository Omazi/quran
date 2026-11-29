import { Text, type TextStyle } from 'react-native';

import { hardLetterSegments, type LatinWord, type SpellingScheme } from '@/domain/transliteration';
import { useColorValues } from '@/ui';

import type { WordLook } from './follow-model';
import { speechLanguageOf } from './phonetics';

/** A space that does not break, inside a Latin word written in two parts ("alif lām mīm"). */
const NO_BREAK_SPACE = '\u00A0';
/** A hyphen that does not break: "l-mulku" never ends a line on "l-" (seen on the web shots). */
const NO_BREAK_HYPHEN = '\u2011';

/** A Latin word as it is drawn: one piece, never cut at its space or its hyphen. */
export function unbreakable(word: string): string {
  return word.replaceAll(' ', NO_BREAK_SPACE).replaceAll('-', NO_BREAK_HYPHEN);
}
const WORD_SEPARATOR = ' ';
/** The weight of the word being recited in the Latin line (`.listening .pw.sel`). */
const CURRENT_WEIGHT: TextStyle['fontWeight'] = '600';

export interface LatinLineProps {
  words: readonly LatinWord[];
  scheme: SpellingScheme;
  /** "Sons à soigner en couleur": the hard letters in the phonetics gold. */
  colours: boolean;
  fontSize: number;
  lineHeight: number;
  /** The Latin under the Arabic is quieter; the Latin alone takes the page's ink. */
  tone: 'under-arabic' | 'alone';
  align: 'left' | 'center';
  /** The space above the line, in points: under Arabic, it clears the ink of the line above. */
  topGap?: number;
  /** While a recitation is followed: how each word looks, by position. */
  looks: readonly WordLook[] | null;
  /** The word whose sheet is open, by position, or null. */
  selectedWord: number | null;
  /** A tap on a word, when a tap opens its phonetics; undefined otherwise. */
  onWordPress?: (word: number) => void;
  testID: string;
}

/**
 * One verse in Latin letters (D58; maquette phonétique `.ph`): one Latin word for each Arabic
 * word, in the same order, so the word lit or tapped in the Arabic is lit here too. Left to right
 * whatever the interface; VoiceOver reads it in the language of its spelling (French for "ou" and
 * "ch", English for u and sh). The hard letters take the gold when the person asks
 * (`hardLetterSegments`).
 */
export function LatinLine({
  words,
  scheme,
  colours,
  fontSize,
  lineHeight,
  tone,
  align,
  topGap = 0,
  looks,
  selectedWord,
  onWordPress,
  testID,
}: LatinLineProps) {
  const values = useColorValues();
  const ink = tone === 'alone' ? values.ink : values.phoneticInk;
  const lookStyle = (look: WordLook | undefined): TextStyle | undefined => {
    switch (look) {
      case 'current':
        return {
          color: values.ink,
          fontWeight: CURRENT_WEIGHT,
          textDecorationLine: 'underline',
          textDecorationColor: values.ornamentLine,
        };
      case 'reread':
        return { color: values.followRereadInk, backgroundColor: values.followRereadBack };
      case 'upcoming':
        return { color: values.followUpcomingInk };
      default:
        return looks === null ? undefined : { color: values.ink };
    }
  };
  return (
    <Text
      accessibilityLanguage={speechLanguageOf(scheme)}
      testID={testID}
      style={{
        marginTop: topGap,
        fontSize,
        lineHeight,
        color: ink,
        textAlign: align,
        writingDirection: 'ltr',
      }}
    >
      {words.map((word, index) => {
        const isSelected = selectedWord === index;
        const look = looks?.[index];
        return (
          <Text key={index}>
            {index === 0 ? null : WORD_SEPARATOR}
            <Text
              onPress={onWordPress === undefined ? undefined : () => onWordPress(index)}
              suppressHighlighting
              testID={`${testID}-word-${index}`}
              style={[
                lookStyle(look),
                isSelected
                  ? { backgroundColor: values.followCurrentBack, color: values.ink }
                  : null,
              ]}
            >
              {hardLetterSegments(unbreakable(word.text)).map((segment, part) =>
                colours && segment.isHard && look !== 'upcoming' ? (
                  <Text key={part} style={{ color: values.phoneticHard }}>
                    {segment.text}
                  </Text>
                ) : (
                  segment.text
                ),
              )}
            </Text>
          </Text>
        );
      })}
    </Text>
  );
}
