import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import {
  listeningPhase,
  type ListeningState,
  type NothingFoundReason,
  type SpeechEngine,
  type SpeechFailure,
} from '@/domain/listening';
import type { QuranStructure, VerseRef } from '@/domain/quran';
import type { VerseIndex } from '@/domain/recognition';
import type { UnderstandingEntry } from '@/domain/understanding';
import { useGenderedTranslation } from '@/features/gender';
import { useReducedMotion, type IconSymbol } from '@/ui';

import { describePassage } from './passage-words';
import { understandingOf } from './understand/use-understanding';
import { useListening } from './use-listening';
import { loadQuranHeldTexts } from './verse-index-source';
import type { LoadVerseText } from './use-verse-texts';
import { FoundView } from './views/found-view';
import { ListeningView, type ListeningViewPhase } from './views/listening-view';
import { OutcomeView } from './views/outcome-view';
import { PassagesView } from './views/passages-view';

export interface ListeningScreenProps {
  readonly engine: SpeechEngine;
  /** False when a link opened the screen: the microphone waits for the button. */
  readonly autoStart: boolean;
  /**
   * The first time « Reconnaître » opens (D114): while it waits for the button it says what it
   * does, « D'où vient ce passage ? », and that the microphone stays off until then. The caller
   * gives `autoStart` false with it: the microphone opens at the button only.
   */
  readonly isFirstOpening?: boolean;
  readonly loadVerseIndex: () => Promise<VerseIndex>;
  readonly structure: Pick<QuranStructure, 'pageOfVerse' | 'surah' | 'juzOfPage'>;
  /** Reads a verse's text, shown exactly as stored: the verses found, the opening words of a place. */
  readonly loadVerseText: LoadVerseText;
  /** Leaves the screen. */
  readonly onClose: () => void;
  /** Opens the reader at a page of the mushaf (one of several passages). */
  readonly onOpenPage: (page: number) => void;
  /** The reviewed summaries of "Comprendre ce passage" (D56; empty until reviewed). */
  readonly understandingEntries: readonly UnderstandingEntry[];
  /** Opens the reader on a verse, the verse at the reading line. */
  readonly onReadFrom: (verse: VerseRef) => void;
  /**
   * The engine's own limit for one listening (`SEARCH_LISTEN_LIMIT_MS`): the screen shows the
   * time left against it (D89). Without it, no count is shown.
   */
  readonly listenLimitMs?: number;
  /** Opens the app's page in the system settings, where the microphone is allowed. */
  readonly onOpenSettings: () => void;
  /** Told each step of a start, for the session journal (D87). */
  readonly note?: (label: string) => void;
}

/**
 * The words of each failure, in the `listening` namespace (`failed.<key>`): what broke and the fix,
 * never a vague "try again" (ux-writing: name the fix).
 */
const FAILED: Readonly<Record<SpeechFailure, string>> = {
  'microphone-unavailable': 'microphoneUnavailable',
  'no-audio': 'noAudio',
  'model-missing': 'modelMissing',
  'model-failed': 'modelFailed',
  'transcription-failed': 'transcriptionFailed',
  unknown: 'unknown',
};

/** Failures that listening again cannot fix: the one button closes. */
const FINAL_FAILURES: ReadonlySet<SpeechFailure> = new Set(['model-missing']);

/** The symbols of the one button of each state (D89; the award mockup's `ic('mic')`, …). */
const START: IconSymbol = { ios: 'mic.fill', android: 'mic' };
const AGAIN: IconSymbol = { ios: 'arrow.clockwise', android: 'refresh' };
const SETTINGS: IconSymbol = { ios: 'gearshape', android: 'settings' };

/** The words of each way a listening can end without a passage, in the `listening` namespace. */
const NOT_FOUND: Readonly<Record<NothingFoundReason, string>> = {
  'nothing-heard': 'nothingHeard',
  'too-few-words': 'tooFewWords',
  'no-match': 'noMatch',
};

/**
 * The listening screen (docs/specs/listening.md): one gesture, a whole screen that listens, a
 * result that arrives plainly (D27). It composes the views of each state; the listening itself
 * is `useListening`, the rules are the domain's.
 */
export function ListeningScreen({
  engine,
  autoStart,
  isFirstOpening = false,
  loadVerseIndex,
  structure,
  loadVerseText,
  onClose,
  onOpenPage,
  understandingEntries,
  onReadFrom,
  listenLimitMs,
  onOpenSettings,
  note,
}: ListeningScreenProps) {
  const { t, i18n } = useGenderedTranslation('listening');
  const { state, heardWords, keepReciting, listenAgain, stop } = useListening({
    engine,
    loadVerseIndex,
    autoStart,
    loadHeldTexts: loadQuranHeldTexts,
    note,
  });
  const reducedMotion = useReducedMotion();

  const describe = (passage: Parameters<typeof describePassage>[0]) =>
    describePassage(passage, structure, t, i18n.language);

  // VoiceOver hears the state, never the drawing (voiceover.md › Navigation: say when the
  // content changes).
  // Asked to keep reciting, it hears that once (the line stays until the listening ends, D55).
  const announcement = announcementOf(state, t, describe, keepReciting);
  useEffect(() => {
    if (announcement !== null) AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  const closed = state.status === 'closed';
  useEffect(() => {
    if (closed) onClose();
  }, [closed, onClose]);

  const close = {
    barTitle: t('found.screenTitle'),
    closeLabel: t('actions.close'),
    onClose,
    reducedMotion,
  };
  const again = { label: t('actions.listenAgain'), onPress: listenAgain, symbol: AGAIN };

  switch (state.status) {
    case 'found': {
      const passage = describe(state.passage);
      const { firstVerse } = passage;
      return (
        <FoundView
          passage={passage}
          loadVerseText={loadVerseText}
          understanding={understandingOf(
            firstVerse,
            understandingEntries,
            structure,
            i18n.language,
          )}
          onReadFrom={() => onReadFrom(firstVerse)}
          onListenAgain={listenAgain}
          onClose={onClose}
          reducedMotion={reducedMotion}
        />
      );
    }
    case 'ambiguous':
      return (
        <PassagesView
          passages={state.passages.candidates.map(describe)}
          totalCount={state.passages.totalCount}
          isComplete={state.passages.isComplete}
          loadVerseText={loadVerseText}
          onOpenPage={onOpenPage}
          onListenAgain={listenAgain}
          onClose={onClose}
          reducedMotion={reducedMotion}
        />
      );
    case 'not-found': {
      const key = NOT_FOUND[state.reason];
      return (
        <OutcomeView
          title={t(`${key}.title`)}
          description={t(`${key}.description`)}
          action={again}
          {...close}
          testID="listening-not-found"
        />
      );
    }
    case 'microphone-denied':
      return (
        <OutcomeView
          title={t('microphoneDenied.title')}
          description={t('microphoneDenied.description')}
          action={{ label: t('actions.openSettings'), onPress: onOpenSettings, symbol: SETTINGS }}
          {...close}
          testID="listening-microphone-denied"
        />
      );
    case 'failed': {
      const key = FAILED[state.failure];
      return (
        <OutcomeView
          title={t(`failed.${key}.title`)}
          description={t(`failed.${key}.description`)}
          action={FINAL_FAILURES.has(state.failure) ? undefined : again}
          {...close}
          testID="listening-failed"
        />
      );
    }
    case 'idle':
      // Waiting for the button: opened by a link, the microphone stays off until it is pressed.
      if (!autoStart) {
        return (
          <OutcomeView
            title={t(isFirstOpening ? 'ready.firstTitle' : 'ready.title')}
            description={t(isFirstOpening ? 'ready.firstDescription' : 'ready.description')}
            action={{ label: t('actions.start'), onPress: listenAgain, symbol: START }}
            note={isFirstOpening ? t('ready.micOff') : undefined}
            {...close}
            isReady
            testID="listening-ready"
          />
        );
      }
      return (
        <ListeningView
          subscribeToLevel={engine.onLevel}
          phase="preparing"
          heardWords={heardWords}
          keepReciting={false}
          // Before the first listening has begun there is nothing to stop: « Arrêter » leaves.
          onStop={onClose}
          onClose={onClose}
          reducedMotion={reducedMotion}
        />
      );
    default:
      // Starting, listening, and the instant before a closed screen goes away.
      return (
        <ListeningView
          subscribeToLevel={engine.onLevel}
          phase={viewPhaseOf(state)}
          heardWords={heardWords}
          keepReciting={keepReciting}
          listenLimitMs={listenLimitMs}
          onStop={stop}
          onClose={onClose}
          reducedMotion={reducedMotion}
        />
      );
  }
}

/** What the listening view says: preparing until the microphone is open. */
function viewPhaseOf(state: ListeningState): ListeningViewPhase {
  return state.status === 'listening' ? listeningPhase(state) : 'preparing';
}

/** What VoiceOver says when the screen reaches a state; null where nothing new is shown. */
function announcementOf(
  state: ListeningState,
  t: ReturnType<typeof useTranslation<'listening'>>['t'],
  describe: (passage: Extract<ListeningState, { status: 'found' }>['passage']) => {
    surah: string;
    verses: string;
  },
  keepReciting: boolean,
): string | null {
  switch (state.status) {
    case 'listening':
      return t(keepReciting ? 'listening.keepReciting' : 'listening.announcement');
    case 'found': {
      const { surah, verses } = describe(state.passage);
      return t('found.announcement', { surah, verses });
    }
    case 'ambiguous':
      return t('several.title');
    case 'not-found':
      return t(`${NOT_FOUND[state.reason]}.title`);
    case 'microphone-denied':
      return t('microphoneDenied.title');
    case 'failed':
      return t(`failed.${FAILED[state.failure]}.title`);
    default:
      return null;
  }
}
