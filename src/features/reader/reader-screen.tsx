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
  getWritingDirection,
  layout,
  readerShapes,
  spacing,
  useColorValues,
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
import { ReaderBinding, ReaderBottomBar, ReaderTopBar } from './reader-chrome';
import { dropStartY, readerGeometry } from './reader-geometry';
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
const { mushaf } = readerShapes;
/**
 * The middle of the gilt edge beside the sheets, from the leading side of the screen (D148): the
 * page's drop beads there, where the water thread used to end (D65).
 */
const EDGE_X = mushaf.sheetSide - mushaf.edgeGap - mushaf.edgeWidth / 2;
/** Between the end of a page's text and the end of its section: the frame, the folio, the gap. */
const PAGE_FOOTER_ROOM =
  mushaf.jadwalTextBottom + mushaf.jadwalRule + mushaf.sheetFoot + mushaf.sheetGap;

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
 * The reader, « la page reliée » (D148, validated mockup `lecteur-v3/mushaf`, owner's « Vas-y avec
 * ce modèle », 11 December 2026): the Quran is the page itself. Its sheets of ivory by day, of warm
 * vellum at night (the reader follows the hour and the phone's dark appearance), lie one under the
 * other on a darker surround, each framed by its jadwal of gold, crowned by the band of its surah,
 * its folio under the frame and its gilt edge beside it; the scroll is continuous, as before (owner:
 * « comme aujourd'hui »). No garden while reading: it would distract (owner). The controls leave
 * the text: back, bookmark and text size are bare glyphs in the head margin of the sheet; the water
 * given today, « Écouter » and « Réciter » lie in the leather binding at the foot, which carries the
 * bar of a recitation while one is heard. A tap on the text steps the tools aside and brings them
 * back (going-full-screen.md › Prioritize content by temporarily hiding toolbars); the binding
 * stays, with the page number.
 *
 * Each sheet's gilt edge gilds as its page gathers its reading time; when a page counts (spec 3), a
 * single drop forms at the edge and falls into a small glass pill, which says what grew. While the
 * end of a page that will count nears the screen, that drop follows the finger, and gravity
 * finishes its fall once the page counts (D65).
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

  // The gilt edge is on the leading side: the right in Arabic (`left` is physical).
  const edgeX = getWritingDirection() === 'rtl' ? width - EDGE_X : EDGE_X;
  // The ring of the pill once it was laid out; before, the day's counter below it, which the drop
  // under the finger slides toward (D65; both sit at the leading side, a few points apart).
  const to: Point = { x: ringX ?? counterX ?? width / 2, y: geometry.pillCenterY };
  // The drop under the finger beads where the page's thread meets the bottom of the clear text.
  const scrollFrom: Point = { x: edgeX, y: geometry.dropMaxY };
  // The counter shows the count before the pages while their drops fall, and moves one page with
  // each drop that lands.
  const todayShown = moment.phase === 'falling' ? moment.todayShown : model.today.pagesRead;

  return (
    <View style={styles.root} testID="reader">
      <Surround />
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
      {/* The status bar lies on the surround: the sheets pass under it. */}
      <StatusBarSurround height={insets.top} />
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
              from={{ x: edgeX, y: drop.fall.fromY }}
              to={to}
              timings={drop.fall.timings}
            />
          ))}
      <ReaderBinding
        bottomInset={insets.bottom}
        page={model.page}
        isVisible={model.barsVisible || isFollowing || isListening || !isTextShown}
      >
        {isFollowing ? (
          <View testID="reader-follow">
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
          <ListeningBar
            snapshot={recitation.snapshot}
            onOpenPlayer={recitation.openPlayer}
            onOpenRepeat={recitation.openRepeat}
            onTogglePlay={recitation.togglePlay}
            onPrevious={recitation.previous}
            onNext={recitation.next}
            surface="binding"
          />
        ) : (
          <ReaderBottomBar
            isVisible={model.barsVisible && shownWord === null}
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
      </ReaderBinding>
      {recitation !== null && !isFollowing ? (
        <View
          style={[styles.listeningBar, { bottom: geometry.bottomBarOffset + spacing.sm }]}
          pointerEvents="box-none"
        >
          <OfflineBubble snapshot={recitation.snapshot} onSeeDownloads={recitation.openDownloads} />
        </View>
      ) : null}
      {discoveries.layer === 'bubble' ? (
        <VoiceBubble
          bottom={geometry.bottomBarOffset + spacing.sm}
          isMotionReduced={isMotionReduced}
          onDismiss={discoveries.retireBubble}
          // The bubble stands the glass inset from the screen's edge.
          pointerFromEnd={
            reciteFromEnd === undefined ? undefined : reciteFromEnd - readerShapes.glassSideInset
          }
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
 * The surround the sheets lie on (D148, mockup `lecteur-v3/mushaf`, `body`): a warm stone by day,
 * almost black at night, lit from above, so the ivory sheets read as a book laid on a table. The
 * sheets carry their own paper; between two of them, this is what shows.
 */
function Surround() {
  const { readerSurround, readerSurroundDeep } = useColorValues();
  return (
    <View
      pointerEvents="none"
      testID="reader-surround"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: readerSurroundDeep,
          backgroundImage: `radial-gradient(${SURROUND_LIGHT}, ${readerSurround} 0%, ${readerSurroundDeep} 100%)`,
        },
      ]}
    />
  );
}

/** The surround's light: a wide ellipse from the top of the screen (`proto/pageA.py`). */
const SURROUND_LIGHT = `${mushaf.surroundLight.x * 100}% ${mushaf.surroundLight.y * 100}% at 50% 0%`;

/** The status bar's band, on the surround: the sheets scroll under it. */
function StatusBarSurround({ height }: { height: number }) {
  const { readerSurround } = useColorValues();
  return (
    <View
      pointerEvents="none"
      testID="reader-status-surround"
      style={[styles.statusSurround, { height, backgroundColor: readerSurround }]}
    />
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
  statusSurround: { position: 'absolute', top: 0, start: 0, end: 0 },
  messageRoom: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
    alignItems: 'center',
  },
  message: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  // The listening bar stands where the reader's bar stands (`.playbar`: 12 from the sides).
  listeningBar: {
    position: 'absolute',
    start: readerShapes.glassSideInset,
    end: readerShapes.glassSideInset,
  },
  centred: { flex: 1, justifyContent: 'center', paddingHorizontal: layout.screenMargin },
  action: { paddingHorizontal: layout.screenMargin, paddingVertical: spacing.md },
});
