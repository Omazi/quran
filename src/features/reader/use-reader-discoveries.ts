import { useCallback, useEffect, useState } from 'react';

import { useDiscovery } from '@/features/discoveries';

import { READER_CONFIG } from './config';

export interface ReaderDiscoveriesInput {
  /** The page is drawn: a sheet is laid over a page that is there. */
  readonly isReady: boolean;
  /**
   * Nothing else holds the reader: no voice followed or heard, no panel, no word sheet, no recap,
   * no notice, no drop falling, the bars shown. A hint never comes over something else, and
   * leaves when something else comes.
   */
  readonly isFree: boolean;
  /** At least one page has counted, now or before. */
  readonly hasReadAPage: boolean;
  /** The phone is in Arabic: the question is not asked, the Arabic alone, set later. */
  readonly isArabicPhone: boolean;
  /** The phonetics already show another way than the default: the question has been answered. */
  readonly hasChosenPhonetics: boolean;
  /** VoiceOver is on: the bubble waits to be dismissed, it never leaves by itself. */
  readonly isScreenReaderOn: boolean;
}

export type ReaderLayer = 'sheet' | 'bubble' | 'verseNumber';

export interface ReaderDiscoveries {
  /** What the reader says now, if anything: never two at once. */
  readonly layer: ReaderLayer | null;
  readonly closeSheet: () => void;
  readonly retireBubble: () => void;
  /** The teaching on the gold numbers goes (a touch on it, or its six seconds past). */
  readonly retireVerseNumber: () => void;
  /**
   * The teaching on the gold numbers was really drawn: only then is it spent. Its bubble needs
   * the line of its number, which the page gives once it is laid out; where that never comes the
   * teaching stays due, as a hint never shown is never spent (D114, « the bubble was not shown,
   * so it is not spent »).
   */
  readonly markVerseNumberShown: () => void;
}

/**
 * What the reader says once (« le reste se découvre dans l'appli », D114; the mockups `decouverte-
 * tu-lis-l-arabe` and `decouverte-voix`). Two things, and the rule of the mockup board: one at a
 * time, each once, never before the first page is read for the bubble.
 *
 * - « Tu lis l'arabe ? »: at the first opening, a sheet over the page, except on a phone in Arabic
 *   and for someone who has already chosen. It counts as shown the moment it shows (onboarding.md
 *   › Consider providing a collection of context-specific tips; offering-help.md › Creating tips).
 * - The bubble on « Réciter »: after the first page counted. A hint-style tip that points to a
 *   control (offering-help.md › Creating tips: annotation-style when it points to one).
 * - « Touche le numéro d'un verset pour le comprendre. » (D146): after the first page read too,
 *   so it comes on a later visit than the bubble, one layer a visit being the rule. The gold
 *   number of the verse lights with the light of the recitation while it stands.
 *
 * One layer a visit at most: once the sheet has shown, the bubble waits for the next visit (it is
 * then not spent). Nothing shows while the device has not said what was shown (it never flashes
 * for someone who has seen it), nor where the app cannot remember at all.
 */
export function useReaderDiscoveries({
  isReady,
  isFree,
  hasReadAPage,
  isArabicPhone,
  hasChosenPhonetics,
  isScreenReaderOn,
}: ReaderDiscoveriesInput): ReaderDiscoveries {
  const sheet = useDiscovery('reads-arabic-sheet');
  const bubble = useDiscovery('voice-bubble');
  const verseNumber = useDiscovery('verse-number-bubble');
  const [layer, setLayer] = useState<ReaderLayer | null>(null);
  const [hasOffered, setOffered] = useState(false);
  const { sheetDelayMs, bubbleDelayMs, bubbleVisibleMs, verseBubbleVisibleMs } =
    READER_CONFIG.discoveries;
  const { markSeen: markSheetSeen } = sheet;
  const { markSeen: markBubbleSeen } = bubble;
  const { markSeen: markVerseNumberSeen } = verseNumber;

  const isKnown =
    sheet.status !== 'unknown' && bubble.status !== 'unknown' && verseNumber.status !== 'unknown';
  const isSheetDue = sheet.status === 'new' && !isArabicPhone && !hasChosenPhonetics;
  const isBubbleDue = bubble.status === 'new' && hasReadAPage;
  const isVerseNumberDue = verseNumber.status === 'new' && hasReadAPage;
  const canOffer = isKnown && isReady && isFree && !hasOffered;

  useEffect(() => {
    if (!canOffer || (!isSheetDue && !isBubbleDue && !isVerseNumberDue)) return undefined;
    const next: ReaderLayer = isSheetDue ? 'sheet' : isBubbleDue ? 'bubble' : 'verseNumber';
    const timer = setTimeout(
      () => {
        setLayer(next);
        setOffered(true);
        if (next === 'sheet') markSheetSeen();
        else if (next === 'bubble') markBubbleSeen();
      },
      next === 'sheet' ? sheetDelayMs : bubbleDelayMs,
    );
    return () => clearTimeout(timer);
  }, [
    canOffer,
    isSheetDue,
    isBubbleDue,
    isVerseNumberDue,
    markSheetSeen,
    markBubbleSeen,
    sheetDelayMs,
    bubbleDelayMs,
  ]);

  // Something else takes the reader: a bubble goes quietly (the sheet is its own layer). State
  // adjusted while drawing, so a bubble is never drawn for a frame over what took the reader.
  if (layer !== null && layer !== 'sheet' && !isFree) setLayer(null);

  // A bubble leaves by itself; for a screen reader it stays until it is dismissed.
  useEffect(() => {
    if (layer === null || layer === 'sheet' || isScreenReaderOn) return undefined;
    const stay = layer === 'bubble' ? bubbleVisibleMs : verseBubbleVisibleMs;
    const timer = setTimeout(() => setLayer(null), stay);
    return () => clearTimeout(timer);
  }, [layer, isScreenReaderOn, bubbleVisibleMs, verseBubbleVisibleMs]);

  const closeSheet = useCallback(() => setLayer((was) => (was === 'sheet' ? null : was)), []);
  const retireBubble = useCallback(() => setLayer((was) => (was === 'bubble' ? null : was)), []);
  const retireVerseNumber = useCallback(
    () => setLayer((was) => (was === 'verseNumber' ? null : was)),
    [],
  );
  const markVerseNumberShown = markVerseNumberSeen;
  return { layer, closeSheet, retireBubble, retireVerseNumber, markVerseNumberShown };
}
