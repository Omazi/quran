import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { useTranslation } from 'react-i18next';

import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  ActionButton,
  AppearanceScope,
  ContentUnavailable,
  ProgressIndicator,
  Screen,
  layout,
  ltrFigure,
  readerShapes,
  spacing,
  textStyles,
  useBackdropGradient,
  useReducedMotion,
  useSafeInsets,
  useStatusBarStyle,
  type IconSymbol,
} from '@/ui';
import { splitVerseWords, type VerseRef } from '@/domain/quran';
import { useAppStore } from '@/store';
import { quranDisplayText } from '@/ui';
// Deep import: the listening feature's index imports the reader (its Quran font), so importing
// that index here would make a cycle. The bar is a leaf component of the listening screens.
import { FollowBar } from '@/features/listening/follow/follow-bar';
// Deep imports, as for the follow bar: the listening bar and its bubble are leaves of « Écouter ».
import { ListeningBar } from '@/features/recitations/listening-bar';
import { OfflineBubble } from '@/features/recitations/offline-bubble';
import type { ReaderRecitation } from '@/features/recitations/use-reader-recitation';

import { READER_CONFIG } from './config';
import { ReaderGlass } from './reader-glass';
import { dropTimings, type Point } from './drop-moment';
import { pillCopy } from './drop-pill-copy';
import { DropOverlay } from './drop-overlay';
import { DropPill, usePillLine, usePillSpoken } from './drop-pill';
import { followStartVerse, verseLook } from './follow-model';
import { DisplayPanel } from './display-panel';
import type { PagePhonetics, WordRef } from './phonetic-blocks';
import { PhoneticWordSheet } from './phonetic-word-sheet';
import { choiceOfAnswer, latinMemory, type ReadsArabicAnswer } from './phonetics';
import { ReaderBottomBar, ReaderTopBar } from './reader-chrome';
import { dropStartY, readerGeometry, type ReaderGeometry } from './reader-geometry';
import { ReaderScroll } from './reader-scroll';
import { ReadsArabicSheet } from './reads-arabic-sheet';
import { RecitationRecapSheet } from './recitation-recap-sheet';
import { ScrollDropOverlay } from './scroll-drop-overlay';
import { ThreadStoreContext } from './thread-store';
import { useDropMoment } from './use-drop-moment';
import { useReaderDiscoveries } from './use-reader-discoveries';
import { useScreenReader } from './use-screen-reader';
import { VoiceBubble } from './voice-bubble';
import type { CountedPageEvent, ReaderActions, ReaderModel } from './use-reader';
import type { QuranFontStatus } from './use-quran-font';
import type { RecitationFollow } from './use-recitation-follow';
import { useReaderPhonetics } from './use-reader-phonetics';
import type { ScriptTexts } from './use-script-texts';
import { stepWord } from './word-steps';

const NOT_FOUND_SYMBOL: IconSymbol = { ios: 'book.closed', android: 'book_2' };
const FONT_SYMBOL: IconSymbol = { ios: 'textformat', android: 'text_fields' };
const ERROR_SYMBOL: IconSymbol = { ios: 'exclamationmark.triangle', android: 'warning' };
/** The middle of the water thread, across the screen (`page-thread-view.tsx`). */
const THREAD_X = readerShapes.pageMarginThread - readerShapes.threadFromText;
/** Between the end of a page's thread and the end of its section: the page number and its air. */
const PAGE_FOOTER_ROOM = spacing.md * 2 + textStyles.footnote.lineHeight + readerShapes.threadInset;

export { surahDisplayName } from './surah-name';

export interface ReaderScreenProps {
  model: ReaderModel;
  actions: ReaderActions;
  fontStatus: QuranFontStatus;
  texts: ScriptTexts;
  /** Leaves the reader for the table of contents. */
  openContents: () => void;
  /** Leaves the reader for where the person came from. */
  close: () => void;
  /** The recitation followed from the microphone (spec 3b). */
  follow: RecitationFollow;
  /**
   * A verse of the opening page to bring to the reading line ("Lire depuis le verset 10", D56).
   * Used once, when the page first opens; null or absent: the page opens at its top.
   */
  landingVerse?: VerseRef | null;
  /**
   * The Uthmani text, once loaded: the phonetics are read from it whatever the script shown
   * (D58). Null while it loads: the page shows the Arabic alone until then.
   */
  uthmaniTextOf?: ((ref: VerseRef) => string) | null;
  /**
   * The reading is dedicated to someone (« Lire pour un défunt », D59): the title pill says
   * « Pour Abdallah » under the surah, with the emblem, in place of the page.
   */
  dedication?: string;
  /**
   * Opens the sheet of a verse, « Comprendre » (D99), from its gold number or a long press. Null
   * or absent while the sheet is not offered (flag off, no text in the language): the page is as
   * before.
   */
  onOpenVerse?: ((ref: VerseRef) => void) | null;
  /**
   * « Écouter », a reciter reads the page (D103). Null or absent while the flag `recitations` is
   * closed: the button says « Bientôt », as before.
   */
  recitation?: ReaderRecitation | null;
}

/**
 * The reader, on the validated mockup of 27 November 2026 (docs/design/maquette-wow, shots 14 to
 * 16 and 20 to 22): the Quran alone, one continuous scroll the full height of the screen, on the
 * cream paper by day and the warm night page at night (owner's decision: the reader follows the
 * hour and the phone's dark appearance). No garden while reading: it would distract (owner). The
 * controls float over the text in glass, and the text fades under them (liquid-glass.md › Review
 * checklist, 6: content fades where it meets a bar): at the top the back button, the title pill
 * and the page's actions (bookmark, text size); at the bottom the water given today, the script
 * choice and the microphone. A tap on the text hides them and brings them back
 * (going-full-screen.md › Prioritize content by temporarily hiding toolbars).
 *
 * Each page has its water thread in the margin; when a page counts (spec 3), a single drop forms
 * at the end of its thread and falls into a small glass pill, which says what grew. While the end
 * of a page that will count nears the screen, that drop follows the finger, and gravity finishes
 * its fall once the page counts (D65).
 */
export function ReaderScreen(props: ReaderScreenProps) {
  const systemScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const pageAppearance = props.model.paper === 'night' ? 'dark' : 'light';
  // The night page while the phone is light: the reader's own appearance (SKILLS.md, deviation).
  const fixed = pageAppearance === systemScheme ? null : pageAppearance;
  // Light status bar text on the night page, dark on the paper, through the stack's own option:
  // the StatusBar component had no effect on iOS (audit of 27 November 2026, I3).
  useStatusBarStyle('reader', pageAppearance === 'dark' ? 'light' : 'dark');
  return (
    <AppearanceScope appearance={fixed}>
      <ReaderPage {...props} />
    </AppearanceScope>
  );
}

function ReaderPage({
  model,
  actions,
  fontStatus,
  texts,
  openContents,
  close,
  follow,
  landingVerse = null,
  uthmaniTextOf = null,
  dedication,
  onOpenVerse = null,
  recitation = null,
}: ReaderScreenProps) {
  const { t } = useGenderedTranslation('reader');
  // Once reached, the verse is forgotten: a later script change redraws the list at the page
  // being read, not at the verse the reader was opened for.
  const [landing, setLanding] = useState<VerseRef | null>(landingVerse);
  const forgetLanding = useCallback(() => setLanding(null), []);
  const phonetics = useReaderPhonetics();
  const [selectedWord, setSelectedWord] = useState<WordRef | null>(null);
  const isTapOnWords = phonetics.wordTap && uthmaniTextOf !== null;
  // The sheet closes when the tap on words is switched off, or the text it reads is not there.
  const shownWord = isTapOnWords ? selectedWord : null;
  const pagePhonetics = useMemo((): PagePhonetics | null => {
    if (uthmaniTextOf === null) return null;
    if (phonetics.display === 'arabic' && !phonetics.wordTap) return null;
    return {
      display: phonetics.display,
      wordTap: phonetics.wordTap,
      colours: phonetics.colours,
      scheme: phonetics.scheme,
      uthmaniTextOf,
      selected: shownWord,
      onWordPress: setSelectedWord,
    };
  }, [phonetics, shownWord, uthmaniTextOf]);
  const isMotionReduced = useReducedMotion();
  const insets = useSafeInsets();
  const { width, height } = useWindowDimensions();
  const geometry = useMemo(
    () => readerGeometry({ windowHeight: height, insets }),
    [height, insets],
  );
  const [isTextSizeOpen, setTextSizeOpen] = useState(false);
  const closeTextSize = useCallback(() => setTextSizeOpen(false), []);
  const [ringX, setRingX] = useState<number | null>(null);
  const [counterX, setCounterX] = useState<number | null>(null);
  // Where the bubble on « Réciter » points: the middle of « Réciter », from the bar's end (D120).
  const [reciteFromEnd, setReciteFromEnd] = useState<number | undefined>(undefined);
  const isFollowing = follow.status === 'starting' || follow.status === 'following';
  // A reciter is heard (D103): the page follows the voice and counts nothing (D82).
  const isListening = !isFollowing && recitation?.isListening === true;
  const followMessage =
    follow.status === 'denied'
      ? t('follow.denied')
      : follow.status === 'failed'
        ? t(followFailureKey(follow.failure))
        : null;
  // « Écouter » (a reciter reads): while its flag is closed, it says so calmly and goes nowhere
  // (D83).
  const [isSoonShown, setSoonShown] = useState(false);
  useEffect(() => {
    if (!isSoonShown) return undefined;
    const timer = setTimeout(() => setSoonShown(false), READER_CONFIG.soonNoticeMs);
    return () => clearTimeout(timer);
  }, [isSoonShown]);
  const showSoon = useCallback(() => setSoonShown(true), []);
  const notice = followMessage ?? (isSoonShown ? t('bar.reciterSoon') : null);
  const { track, state } = follow;
  const script = texts.status === 'ready' ? texts.script : model.script;
  const recitationLook = isListening ? (recitation?.lookOfVerse ?? null) : null;
  const lookOfVerse = useMemo(
    () =>
      track.length === 0
        ? recitationLook
        : (ref: VerseRef, wordCount: number) => verseLook(track, state, ref, script, wordCount),
    [recitationLook, script, state, track],
  );
  // The word to read again in the script shown: in the simple script, the word at the same place
  // of the verse when both spellings count its words alike, otherwise the Uthmani word.
  const rereadWord = useMemo(() => {
    const reread = state.reread === null ? undefined : track[state.reread];
    if (reread === undefined || texts.status !== 'ready' || texts.script === 'uthmani') {
      return follow.rereadWord;
    }
    const uthmaniCount = track.filter(
      (word) => word.surah === reread.surah && word.verse === reread.verse,
    ).length;
    const simpleWords = splitVerseWords(texts.textOf(reread));
    return simpleWords.length === uthmaniCount
      ? (simpleWords[reread.word] ?? follow.rereadWord)
      : follow.rereadWord;
  }, [follow.rereadWord, state.reread, texts, track]);
  const { page, surah } = model;
  const stopRecitation = recitation?.stop;
  const startFollowing = useCallback(() => {
    // One voice at a time: the reciter stops before the microphone opens (D64).
    stopRecitation?.();
    follow.start(followStartVerse(page, surah));
  }, [follow, page, stopRecitation, surah]);

  const geometryOfDrop = useCallback(
    (event: CountedPageEvent) => ({
      fromY: dropStartY(
        event.pageEndOnScreen === null ? null : event.pageEndOnScreen - PAGE_FOOTER_ROOM,
        geometry,
      ),
      toY: geometry.pillCenterY,
    }),
    [geometry],
  );
  // The page whose drop follows the scroll (D65): none with Reduce Motion, nor while a voice is
  // followed (the voice drives the scroll and counts the pages), nor before the text is drawn.
  const isTextShown = texts.status === 'ready' && fontStatus === 'ready';
  const dropPage =
    isMotionReduced || isFollowing || isListening || !isTextShown ? null : model.dropPage;
  // The page whose drop was on screen when a page counted: that page's drop is handed to gravity
  // from where it is. Read by the drop moment's effects, then updated after them.
  const shownDropPage = useRef<number | null>(null);
  const isScrollLinked = useCallback(
    (event: CountedPageEvent) => shownDropPage.current === event.page,
    [],
  );
  const { moment, drops, land } = useDropMoment(
    model.counted,
    isMotionReduced,
    geometryOfDrop,
    isScrollLinked,
  );
  useEffect(() => {
    shownDropPage.current = dropPage?.page ?? null;
  }, [dropPage]);
  const handedOff = useMemo(() => drops.filter((drop) => drop.isScrollLinked), [drops]);
  const timedDrops = useMemo(() => drops.filter((drop) => !drop.isScrollLinked), [drops]);
  const scrollOffset = useSharedValue(0);

  // Heard once, when the drop has landed (feedback.md › Make sure all feedback is accessible).
  const lineOf = usePillLine();
  const spokenOf = usePillSpoken();
  const landed = moment.phase === 'received' ? pillCopy(moment.feedback, 'received') : null;
  const spoken = landed === null ? null : spokenOf(lineOf(landed.title), lineOf(landed.detail));
  useEffect(() => {
    if (spoken !== null) AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);

  const { toggleBars, hideBars } = actions;
  // Dragging the page hides the controls (D91), unless a voice is followed (its bar stays) or a
  // phonetics sheet is open over the page.
  const onDragStart = isFollowing || isListening || shownWord !== null ? undefined : hideBars;
  const { recap, dismissRecap } = follow;
  const reviewAgain = useCallback(() => {
    const first = recap?.toReview[0];
    dismissRecap();
    if (first !== undefined) follow.start({ surah: first.surah, verse: first.verse });
  }, [dismissRecap, follow, recap]);
  const onTapText = useCallback(() => {
    if (shownWord !== null) setSelectedWord(null);
    else if (isTextSizeOpen) setTextSizeOpen(false);
    else toggleBars();
  }, [isTextSizeOpen, shownWord, toggleBars]);

  // What the reader says once (D114): « Tu lis l'arabe ? » at the first opening, the bubble on
  // « Réciter » after the first page counted. Only over a reader that nothing else holds.
  const { i18n } = useTranslation();
  const isScreenReaderOn = useScreenReader();
  const hasReadAPage = useAppStore((state) => state.journal.length > 0);
  const [answered, setAnswered] = useState<ReadsArabicAnswer | null>(null);
  const isFree =
    !isFollowing &&
    !isListening &&
    recap === null &&
    shownWord === null &&
    !isTextSizeOpen &&
    notice === null &&
    moment.phase === 'idle' &&
    model.barsVisible;
  const discoveries = useReaderDiscoveries({
    isReady: isTextShown,
    isFree,
    hasReadAPage,
    isArabicPhone: i18n.language === 'ar',
    hasChosenPhonetics: phonetics.display !== 'arabic' || phonetics.wordTap,
    isScreenReaderOn,
  });
  // While « Tu lis l'arabe ? » covers the page, the page is not read: its time waits (D115).
  const { holdForQuestion } = actions;
  const isQuestionOpen = discoveries.layer === 'sheet';
  useEffect(() => {
    holdForQuestion(isQuestionOpen);
  }, [holdForQuestion, isQuestionOpen]);
  const { setDisplay, setWordTap } = phonetics;
  const chooseReadsArabic = useCallback(
    (answer: ReadsArabicAnswer) => {
      const choice = choiceOfAnswer(answer);
      setDisplay(choice.display);
      setWordTap(choice.wordTap);
      setAnswered(answer);
    },
    [setDisplay, setWordTap],
  );
  // The verse whose gold number teaches, once, that a verse can be touched (D146): the first
  // verse of the page being read, so the number lit is on the page under the eyes. Only while the
  // sheet of a verse is offered — there would be nothing to open otherwise.
  const taughtVerse =
    discoveries.layer === 'verseNumber' && onOpenVerse !== null && lookOfVerse === null
      ? followStartVerse(page, surah)
      : null;
  const { retireBubble } = discoveries;
  // « Réciter » is the control the bubble names: using it, the person has found it.
  const listen = useCallback(() => {
    retireBubble();
    startFollowing();
  }, [retireBubble, startFollowing]);

  if (fontStatus === 'failed') {
    return (
      <ReaderUnavailable
        title={t('fontMissing.title')}
        description={t('fontMissing.description')}
        actionLabel={t('fontMissing.action')}
        symbol={FONT_SYMBOL}
        onAction={openContents}
        testID="reader-font-missing"
      />
    );
  }

  // The ring of the pill once it was laid out; before, the day's counter below it, which the drop
  // under the finger slides toward (D65; both sit at the leading side, a few points apart).
  const to: Point = { x: ringX ?? counterX ?? width / 2, y: geometry.pillCenterY };
  // The drop under the finger beads where the page's thread meets the bottom of the clear text.
  const scrollFrom: Point = { x: THREAD_X, y: geometry.dropMaxY };
  // The counter shows the count before the pages while their drops fall, and moves one page with
  // each drop that lands.
  const todayShown = moment.phase === 'falling' ? moment.todayShown : model.today.pagesRead;

  return (
    <View style={styles.root} testID="reader">
      <PageBackground />
      <View style={styles.text} testID="reader-text">
        {texts.status === 'error' ? (
          <View style={styles.centred} testID="reader-text-error">
            <ContentUnavailable
              title={t('page.error.title')}
              description={t('page.error.description')}
              symbol={ERROR_SYMBOL}
            />
          </View>
        ) : // No text before its font: the Quran is never shown in another one (spec).
        texts.status === 'loading' || fontStatus !== 'ready' ? (
          <View style={styles.centred}>
            <ProgressIndicator accessibilityLabel={t('page.loading', { page: model.page })} />
          </View>
        ) : (
          <ThreadStoreContext.Provider value={model.threads}>
            <ReaderScroll
              // The page being read: the page opened at first, and after a change of script
              // (whose text is loaded, then drawn in a new scroll) the place reached.
              initialPage={model.page}
              script={texts.script}
              textScale={model.textScale}
              textOf={texts.textOf}
              onObserve={actions.observe}
              onTap={onTapText}
              onDragStart={onDragStart}
              accessibilityLabel={t('page.scroll')}
              lookOfVerse={lookOfVerse}
              phonetics={pagePhonetics}
              // Not while a voice is followed: the page belongs to the recitation then.
              onOpenVerse={lookOfVerse === null ? onOpenVerse : null}
              followTarget={follow.target ?? (isListening ? (recitation?.target ?? null) : null)}
              landingVerse={landing}
              onLanded={forgetLanding}
              taughtVerse={taughtVerse}
              onTaughtDismiss={discoveries.retireVerseNumber}
              onTaughtShown={discoveries.markVerseNumberShown}
              isMotionReduced={isMotionReduced}
              contentInset={{ top: geometry.contentTop, bottom: geometry.contentBottom }}
              scrollOffset={scrollOffset}
            />
          </ThreadStoreContext.Provider>
        )}
      </View>
      <EdgeFades geometry={geometry} />
      <ReaderTopBar
        surah={model.surah}
        page={model.page}
        juz={model.juz}
        hizb={model.hizb}
        isBookmarked={model.isBookmarked}
        isTextSizeOpen={isTextSizeOpen}
        isVisible={model.barsVisible}
        top={geometry.topBarTop}
        onBack={close}
        onToggleBookmark={actions.toggleBookmark}
        onToggleTextSize={() => setTextSizeOpen((open) => !open)}
        dedication={dedication}
      />
      {isTextSizeOpen ? (
        <DisplayPanel
          script={model.script}
          onChooseScript={actions.chooseScript}
          display={phonetics.display}
          wordTap={phonetics.wordTap}
          colours={phonetics.colours}
          onChooseDisplay={phonetics.setDisplay}
          onWordTapChange={phonetics.setWordTap}
          onColoursChange={phonetics.setColours}
          step={model.textSizeStep}
          stepCount={READER_CONFIG.textSizeScales.length}
          canShrinkText={model.canShrinkText}
          canEnlargeText={model.canEnlargeText}
          onShrinkText={actions.shrinkText}
          onEnlargeText={actions.enlargeText}
          onChooseStep={actions.chooseTextSize}
          value={t('textSize.value', {
            step: model.textSizeStep + 1,
            count: READER_CONFIG.textSizeScales.length,
          })}
          onClose={closeTextSize}
        />
      ) : null}
      {notice !== null ? (
        <View style={[styles.messageRoom, { top: geometry.topBarBottom + spacing.sm }]}>
          <ReaderGlass style={styles.message}>
            <AppText
              variant="footnote"
              color="ink"
              align="center"
              accessibilityLiveRegion="polite"
              testID="reader-follow-message"
            >
              {notice}
            </AppText>
          </ReaderGlass>
        </View>
      ) : null}
      {moment.phase !== 'idle' ? (
        <DropPill
          moment={moment}
          offset={geometry.pillOffset}
          isMotionReduced={isMotionReduced}
          onRingLayout={setRingX}
        />
      ) : null}
      {isTextShown && !isMotionReduced ? (
        <ScrollDropOverlay
          dropPage={dropPage}
          scrollOffset={scrollOffset}
          from={scrollFrom}
          to={to}
          fallMs={dropTimings(scrollFrom.y, to.y).fallMs}
          handedOff={handedOff}
          onLanded={land}
        />
      ) : null}
      {isMotionReduced
        ? null
        : timedDrops.map((drop) => (
            <DropOverlay
              key={drop.id}
              dropId={drop.id}
              from={{ x: THREAD_X, y: drop.fall.fromY }}
              to={to}
              timings={drop.fall.timings}
            />
          ))}
      {isFollowing ? (
        <View
          style={[styles.followBar, { bottom: geometry.bottomBarOffset }]}
          testID="reader-follow"
        >
          <FollowBar
            subscribeToLevel={follow.subscribeToLevel}
            reducedMotion={isMotionReduced}
            rereadWord={rereadWord}
            isHearing={follow.isHearing}
            heardWords={follow.heardWords}
            onStop={follow.stop}
          />
        </View>
      ) : isListening && recitation !== null ? (
        <View style={[styles.listeningBar, { bottom: geometry.bottomBarOffset }]}>
          <ListeningBar
            snapshot={recitation.snapshot}
            onOpenPlayer={recitation.openPlayer}
            onOpenRepeat={recitation.openRepeat}
            onTogglePlay={recitation.togglePlay}
            onPrevious={recitation.previous}
            onNext={recitation.next}
          />
        </View>
      ) : (
        <ReaderBottomBar
          isVisible={model.barsVisible && shownWord === null}
          bottom={geometry.bottomBarOffset}
          todayPages={todayShown}
          goalPages={model.today.goalPages}
          onListen={listen}
          onListenToReciter={recitation === null ? showSoon : recitation.listen}
          isReciterReady={recitation !== null}
          isMotionReduced={isMotionReduced}
          onCounterCenter={setCounterX}
          onReciteCenterFromEnd={setReciteFromEnd}
        />
      )}
      {recitation !== null && !isFollowing ? (
        <View
          style={[
            styles.listeningBar,
            { bottom: geometry.bottomBarOffset + readerShapes.glassBarHeight + spacing.sm },
          ]}
          pointerEvents="box-none"
        >
          <OfflineBubble snapshot={recitation.snapshot} onSeeDownloads={recitation.openDownloads} />
        </View>
      ) : null}
      {!model.barsVisible && !isFollowing && !isListening && isTextShown ? (
        // With the controls away, the page number alone stays (ui-award `reader-immersed`).
        <View
          pointerEvents="none"
          style={[styles.pageNumber, { bottom: geometry.bottomBarOffset }]}
          testID="reader-page-number"
        >
          <AppText variant="caption" color="ink2" align="center" style={ltrFigure}>
            {model.page}
          </AppText>
        </View>
      ) : null}
      {discoveries.layer === 'bubble' ? (
        <VoiceBubble
          bottom={geometry.bottomBarOffset + readerShapes.glassBarHeight + spacing.sm}
          isMotionReduced={isMotionReduced}
          onDismiss={discoveries.retireBubble}
          pointerFromEnd={reciteFromEnd}
        />
      ) : null}
      {discoveries.layer === 'sheet' ? (
        <ReadsArabicSheet
          chosen={answered}
          onChoose={chooseReadsArabic}
          onClose={discoveries.closeSheet}
        />
      ) : null}
      {recap !== null && !isFollowing ? (
        <RecitationRecapSheet recap={recap} onReview={reviewAgain} onDone={dismissRecap} />
      ) : null}
      {shownWord !== null && uthmaniTextOf !== null ? (
        <WordSheet
          word={shownWord}
          uthmaniTextOf={uthmaniTextOf}
          scheme={phonetics.scheme}
          colours={phonetics.colours}
          bottomInset={insets.bottom}
          isMotionReduced={isMotionReduced}
          onSelect={setSelectedWord}
        />
      ) : null}
    </View>
  );
}

/** The sheet of the word tapped, read from the Uthmani text; nothing if it cannot be read. */
function WordSheet({
  word,
  uthmaniTextOf,
  scheme,
  colours,
  bottomInset,
  isMotionReduced,
  onSelect,
}: {
  word: WordRef;
  uthmaniTextOf: (ref: VerseRef) => string;
  scheme: ReturnType<typeof useReaderPhonetics>['scheme'];
  colours: boolean;
  bottomInset: number;
  isMotionReduced: boolean;
  onSelect: (word: WordRef | null) => void;
}) {
  const shown = useMemo(() => {
    try {
      const text = uthmaniTextOf(word);
      const latin = latinMemory.wordsOf(word, text, scheme)[word.word];
      const arabic = splitVerseWords(text)[word.word];
      if (latin === undefined || arabic === undefined) return null;
      return {
        latin,
        arabic: quranDisplayText(arabic),
        previous: stepWord(word, 'previous', uthmaniTextOf),
        next: stepWord(word, 'next', uthmaniTextOf),
      };
    } catch (error) {
      console.error(`No sheet for the word ${word.surah}:${word.verse}#${word.word}.`, error);
      return null;
    }
  }, [scheme, uthmaniTextOf, word]);
  if (shown === null) return null;
  const { previous, next } = shown;
  return (
    <PhoneticWordSheet
      latin={shown.latin}
      arabic={shown.arabic}
      scheme={scheme}
      colours={colours}
      bottomInset={bottomInset}
      isMotionReduced={isMotionReduced}
      onPrevious={previous === null ? null : () => onSelect(previous)}
      onNext={next === null ? null : () => onSelect(next)}
      onClose={() => onSelect(null)}
    />
  );
}

/**
 * The page under the text: the cream paper by day, the warm night page at night, and the light
 * the page holds (D146, validated mockup `lecteur-v2`, planche 1): a wide warm halo over the
 * reading line and a hair of shade towards the edges. The paper stops being flat, so the word
 * recited can lie *in* a light instead of being painted over it. Two ellipses laid over the
 * paper, in one layer; the shapes are `readerShapes.pageGlow` and `pageEdgeShade`, the colours
 * the `readerPageGlow` and `readerPageEdge` roles.
 */
function PageBackground() {
  const stops = useBackdropGradient('readerPage');
  const glow = useBackdropGradient('readerPageGlow');
  const edge = useBackdropGradient('readerPageEdge');
  const top = stops[0]?.[1];
  const bottom = stops[stops.length - 1]?.[1];
  return (
    <>
      <View
        pointerEvents="none"
        testID="reader-page"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: bottom,
            backgroundImage: `linear-gradient(180deg, ${top}, ${bottom})`,
          },
        ]}
      />
      <View
        pointerEvents="none"
        testID="reader-page-light"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundImage: `${radialGradient(readerShapes.pageGlow, glow)}, ${radialGradient(
              readerShapes.pageEdgeShade,
              edge,
            )}`,
          },
        ]}
      />
    </>
  );
}

/** One ellipse over the whole screen, from its shape in shares of it and its stops. */
function radialGradient(
  shape: { radii: { x: number; y: number }; centre: { x: number; y: number } },
  stops: readonly (readonly [number, string])[],
): string {
  const share = (value: number) => `${value * 100}%`;
  const written = stops.map(([at, color]) => `${color} ${share(at)}`).join(', ');
  return `radial-gradient(${share(shape.radii.x)} ${share(shape.radii.y)} at ${share(
    shape.centre.x,
  )} ${share(shape.centre.y)}, ${written})`;
}

/**
 * The text fades under the glass controls (maquette-wow, the mask of `.rd-scroll`): hidden behind
 * the top controls and fading in below them, fading out above the bottom bar. In the colour of
 * the page at each end, so nothing else changes.
 */
function EdgeFades({ geometry }: { geometry: ReaderGeometry }) {
  const stops = useBackdropGradient('readerPage');
  const top = stops[0]?.[1] ?? '';
  const bottom = stops[stops.length - 1]?.[1] ?? '';
  const { height } = useWindowDimensions();
  const topSolid = (geometry.fadeTopStart / geometry.fadeTopEnd) * 100;
  const bottomHeight = height - geometry.fadeBottomStart;
  const bottomClear = ((geometry.fadeBottomEnd - geometry.fadeBottomStart) / bottomHeight) * 100;
  return (
    <>
      <View
        pointerEvents="none"
        testID="reader-fade-top"
        style={[
          styles.fadeTop,
          {
            height: geometry.fadeTopEnd,
            backgroundImage: `linear-gradient(180deg, ${top} ${topSolid}%, ${top}00 100%)`,
          },
        ]}
      />
      <View
        pointerEvents="none"
        testID="reader-fade-bottom"
        style={[
          styles.fadeBottom,
          {
            height: bottomHeight,
            backgroundImage: `linear-gradient(180deg, ${bottom}00 0%, ${bottom} ${bottomClear}%)`,
          },
        ]}
      />
    </>
  );
}

/** The message of a follow that failed: the fix when the failure names one. */
function followFailureKey(failure: RecitationFollow['failure']): string {
  switch (failure) {
    case 'model-missing':
      return 'follow.failedModelMissing';
    case 'no-audio':
      return 'follow.failedNoAudio';
    case 'microphone-unavailable':
      return 'follow.failedMicrophone';
    default:
      return 'follow.failed';
  }
}

interface ReaderUnavailableProps {
  title: string;
  description: string;
  actionLabel: string;
  symbol: IconSymbol;
  onAction: () => void;
  testID: string;
}

/**
 * A reader with nothing to show: the system's empty state says why and what to do, and one button
 * leads to the table of contents (writing.md › Best practices: clear next steps on a blank screen).
 */
export function ReaderUnavailable({
  title,
  description,
  actionLabel,
  symbol,
  onAction,
  testID,
}: ReaderUnavailableProps) {
  return (
    <Screen background="pageGround" testID={testID}>
      <View style={styles.barRoom} />
      <ContentUnavailable title={title} description={description} symbol={symbol} />
      <View style={styles.action}>
        {/* The app's own capsule (D87): the system button alone in its host did not answer. */}
        <ActionButton label={actionLabel} onPress={onAction} testID={`${testID}-action`} />
      </View>
    </Screen>
  );
}

/** The page asked for does not exist: only 1 to 604 do. */
export function ReaderNotFound({ openContents }: { openContents: () => void }) {
  const { t } = useGenderedTranslation('reader');
  return (
    <ReaderUnavailable
      title={t('notFound.title')}
      description={t('notFound.description')}
      actionLabel={t('notFound.action')}
      symbol={NOT_FOUND_SYMBOL}
      onAction={openContents}
      testID="reader-not-found"
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // The room of the system navigation bar, which floats over a reader that has nothing to show.
  barRoom: { height: Platform.select(READER_CONFIG.navigationBarHeight) },
  text: { flex: 1 },
  fadeTop: { position: 'absolute', top: 0, start: 0, end: 0 },
  fadeBottom: { position: 'absolute', bottom: 0, start: 0, end: 0 },
  messageRoom: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
    alignItems: 'center',
  },
  message: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  // Floating over the bottom of the page, as in voix.png, where the bottom bar stands.
  followBar: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
  },
  // The listening bar stands where the reader's bar stands (`.playbar`: 12 from the sides).
  listeningBar: {
    position: 'absolute',
    start: readerShapes.glassSideInset,
    end: readerShapes.glassSideInset,
  },
  centred: { flex: 1, justifyContent: 'center', paddingHorizontal: layout.screenMargin },
  pageNumber: { position: 'absolute', start: 0, end: 0 },
  action: { paddingHorizontal: layout.screenMargin, paddingVertical: spacing.md },
});
