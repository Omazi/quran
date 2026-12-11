import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { splitVerseWords, type VerseRef } from '@/domain/quran';
import type { LatinWord, SpellingScheme } from '@/domain/transliteration';
import type { PhoneticDisplay, ReaderScript } from '@/store';
import {
  AppText,
  Icon,
  radius,
  spacing,
  useColors,
  useColorValues,
  useLatinGapBelowQuran,
  type IconSymbol,
} from '@/ui';

import { READER_CONFIG } from './config';
import type { VerseLook, WordLook } from './follow-model';
import { LatinLine } from './latin-line';
import { latinMemory } from './phonetics';
import { VERSE_MARK_FONT_FAMILY } from './script-fonts';
import { ScriptText } from './script-text';
import type { SectionVerse } from './section-content';
import { VerseWords } from './verse-words';

const NOTE_SYMBOL: IconSymbol = { ios: 'info.circle', android: 'info' };
const BEFORE_MARK = ' ';
const { phonetics: SIZES } = READER_CONFIG;

/** A word of the Quran, by its verse and its position in the verse (from 0). */
export interface WordRef extends VerseRef {
  readonly word: number;
}

/** What the page needs to draw the phonetics (D58). */
export interface PagePhonetics {
  readonly display: PhoneticDisplay;
  readonly wordTap: boolean;
  readonly colours: boolean;
  readonly scheme: SpellingScheme;
  /** The Uthmani text: the phonetics are always read from it, whatever the script shown. */
  readonly uthmaniTextOf: (ref: VerseRef) => string;
  readonly selected: WordRef | null;
  readonly onWordPress: (word: WordRef) => void;
}

/** The Latin words of a verse, or null when the Uthmani text cannot give them (never shown half). */
export function latinWordsOf(phonetics: PagePhonetics, ref: VerseRef): readonly LatinWord[] | null {
  try {
    return latinMemory.wordsOf(ref, phonetics.uthmaniTextOf(ref), phonetics.scheme);
  } catch (error) {
    console.error(`No phonetics for ${ref.surah}:${ref.verse}.`, error);
    return null;
  }
}

/** The follow looks of the words, by position, for the Latin line. */
function wordLooks(look: VerseLook | null, count: number): readonly WordLook[] | null {
  if (look === null) return null;
  if (look.kind === 'words') return look.looks;
  return Array.from({ length: count }, () => look.look);
}

export interface PhoneticVersesProps {
  surah: number;
  verses: readonly SectionVerse[];
  phonetics: PagePhonetics;
  script: ReaderScript;
  shown: (text: string) => string;
  textSize: number;
  lineHeight: number;
  /** The reader's text size factor: the Latin grows with the Arabic. */
  textScale: number;
  /** How the Arabic paragraph of each verse is aligned (justified up to a size, `Block`). */
  align: 'justify' | 'auto';
  lookOfVerse: ((ref: VerseRef, wordCount: number) => VerseLook | null) | null;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * The verses of a surah segment with their phonetics (maquette phonétique, shots 02, 03, 05, 07):
 * one block per verse, the Arabic justified then its Latin line under it, or the Latin alone with
 * the verse number in a small gold ring; a hairline of gold between two verses. While a word's
 * sheet is open, the other verses step back (`.word-mode`).
 */
export function PhoneticVerses({
  surah,
  verses,
  phonetics,
  script,
  shown,
  textSize,
  lineHeight,
  textScale,
  align,
  lookOfVerse,
  onLayout,
}: PhoneticVersesProps) {
  const isAlone = phonetics.display === 'phonetic';
  // The Latin under the Arabic starts under its lowest ink: the Arabic's own room is taken back
  // as a margin (`ScriptText`), so without this the Latin sat on the kasras.
  const latinGap = useLatinGapBelowQuran(textSize, lineHeight);
  return (
    <View onLayout={onLayout} testID={`verses-${surah}-${verses[0]?.verse ?? 0}`}>
      {verses.map((verse, index) => {
        const words = latinWordsOf(phonetics, verse);
        const arabicCount = splitVerseWords(verse.text).length;
        // In the simple script, a word maps to its Latin word only when both count alike.
        const isAligned = words !== null && words.length === arabicCount;
        const look = lookOfVerse?.(verse, arabicCount) ?? null;
        const selected = phonetics.selected;
        const isThisVerse =
          selected !== null && selected.surah === verse.surah && selected.verse === verse.verse;
        const press = phonetics.wordTap
          ? (word: number) => phonetics.onWordPress({ ...verse, word })
          : undefined;
        return (
          <View
            key={verse.verse}
            style={[
              styles.verse,
              isAlone && styles.verseAlone,
              selected !== null && !isThisVerse && { opacity: SIZES.otherVersesOpacity },
            ]}
          >
            {index === 0 ? null : <VerseRule />}
            {isAlone ? (
              <View style={styles.aloneRow}>
                <VerseNumber verse={verse.verse} />
                <View style={styles.aloneText}>
                  {words === null ? null : (
                    <LatinLine
                      words={words}
                      scheme={phonetics.scheme}
                      colours={phonetics.colours}
                      fontSize={SIZES.aloneSize * textScale}
                      lineHeight={SIZES.aloneHeight * textScale}
                      tone="alone"
                      align="left"
                      looks={wordLooks(look, words.length)}
                      selectedWord={isThisVerse ? selected.word : null}
                      onWordPress={press}
                      testID={`latin-${verse.surah}:${verse.verse}`}
                    />
                  )}
                </View>
              </View>
            ) : (
              <>
                <ScriptText
                  script={script}
                  textSize={textSize}
                  lineHeight={lineHeight}
                  align={align}
                  testID={`verse-block-${verse.surah}:${verse.verse}`}
                >
                  <VerseWords
                    text={verse.text}
                    shown={shown}
                    look={look}
                    textSize={textSize}
                    selectedWord={isThisVerse && isAligned ? selected.word : null}
                    onWordPress={isAligned ? press : undefined}
                    fadesUpcoming
                    testID={`verse-${verse.surah}:${verse.verse}`}
                  />
                  <MarkText mark={verse.mark} />
                </ScriptText>
                {words === null ? null : (
                  <LatinLine
                    topGap={latinGap}
                    words={words}
                    scheme={phonetics.scheme}
                    colours={phonetics.colours}
                    fontSize={SIZES.lineSize * textScale}
                    lineHeight={SIZES.lineHeight * textScale}
                    tone="under-arabic"
                    align="left"
                    looks={wordLooks(look, words.length)}
                    selectedWord={isThisVerse ? selected.word : null}
                    onWordPress={press}
                    testID={`latin-${verse.surah}:${verse.verse}`}
                  />
                )}
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}

function MarkText({ mark }: { mark: string }) {
  const colors = useColors();
  // The Uthmani's mark in both scripts, drawn by the Quran font (audit A à Z, défaut 26).
  return (
    <Text style={{ color: colors.goldInk, fontFamily: VERSE_MARK_FONT_FAMILY }}>
      {`${BEFORE_MARK}${mark}`}
    </Text>
  );
}

/** The verse number of the Latin alone, in a thin gold ring (`.mode-ph .vb .num`). */
function VerseNumber({ verse }: { verse: number }) {
  const { t } = useTranslation('reader');
  const values = useColorValues();
  return (
    <View
      accessible
      accessibilityLabel={t('phonetics.verseSpoken', { verse })}
      style={[styles.number, { borderColor: values.goldLine }]}
    >
      <AppText variant="footnoteEmphasized" color="goldInk" align="center">
        {String(verse)}
      </AppText>
    </View>
  );
}

/** Between two verses, a quiet hairline, gold at its centre (`.vb + .vb::before`). */
function VerseRule() {
  const { goldLine: ornamentLine } = useColorValues();
  const clear = `${ornamentLine}00`;
  return (
    <View
      style={[
        styles.rule,
        { backgroundImage: `linear-gradient(90deg, ${clear}, ${ornamentLine}73, ${clear})` },
      ]}
    />
  );
}

/**
 * « Une aide pour prononcer : le Coran reste l’arabe », under a surah's title (owner, D58), as the
 * refonte draws it (6.7, `.banner.inf`): an information banner on the inset tone, the system's
 * information symbol at its start, the sentence beside it (writing.md › Choose the right delivery
 * method: a quiet note in place, not an alert).
 */
export function PhoneticNote() {
  const { t } = useTranslation('reader');
  const colors = useColors();
  return (
    <View style={[styles.note, { backgroundColor: colors.inset }]} testID="phonetic-note">
      <Icon symbol={NOTE_SYMBOL} textStyle="footnote" color="ink2" />
      <AppText variant="footnote" color="ink2" style={styles.noteText}>
        {t('phonetics.note')}
      </AppText>
    </View>
  );
}

export interface PhoneticBasmalaProps {
  phonetics: PagePhonetics;
  textScale: number;
  /** The size and line of the Arabic basmala above (not drawn when the Latin is alone). */
  textSize: number;
  lineHeight: number;
}

/** The Latin of the basmala, centred under it (`.vb.bas .ph`). */
export function PhoneticBasmala({
  phonetics,
  textScale,
  textSize,
  lineHeight,
}: PhoneticBasmalaProps) {
  const gapBelowArabic = useLatinGapBelowQuran(textSize, lineHeight);
  const ref = { surah: 1, verse: 1 };
  const words = latinWordsOf(phonetics, ref);
  if (words === null) return null;
  const isAlone = phonetics.display === 'phonetic';
  return (
    <LatinLine
      topGap={isAlone ? 0 : gapBelowArabic}
      words={words}
      scheme={phonetics.scheme}
      colours={phonetics.colours}
      fontSize={(isAlone ? SIZES.basmalaAloneSize : SIZES.basmalaSize) * textScale}
      lineHeight={SIZES.lineHeight * textScale}
      tone="under-arabic"
      align="center"
      looks={null}
      selectedWord={null}
      testID="latin-basmala"
    />
  );
}

const NUMBER_SIZE = 24;

const styles = StyleSheet.create({
  verse: { paddingBottom: spacing.md + spacing.xs },
  // The Latin alone is denser (`.mode-ph .vb`: 20 points between two verses, the rule within).
  verseAlone: { paddingBottom: spacing.sm + spacing.xs },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: '30%', marginBottom: spacing.md },
  aloneRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  aloneText: { flex: 1 },
  number: {
    width: NUMBER_SIZE,
    height: NUMBER_SIZE,
    borderRadius: NUMBER_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s2,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
    borderRadius: radius.s,
    marginBottom: spacing.s3,
  },
  noteText: { flex: 1 },
});
