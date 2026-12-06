/**
 * Scenarios of the SIMULATED engine, to try every state of the listening screen before the real
 * engine exists: `/listening?scenario=several`, for instance. The words are what a speech engine
 * might write (plain Arabic, without vowels); they are searched, never shown.
 */
import type { SpeechEngine } from '@/domain/listening';

import {
  createSimulatedSpeechEngine,
  recitationSteps,
  type SimulatedScript,
} from './simulated-speech-engine';

export const SCENARIOS = [
  'found',
  'found-kahf',
  'several',
  'nothing',
  'silence',
  'denied',
  'failed',
  // D125: the speech model does not load (the screen check photographs its Arabic title).
  'model-failed',
  'listening',
  'keep-reciting',
  'follow',
] as const;

export type ScenarioName = (typeof SCENARIOS)[number];

/** The scenario when none, or an unknown one, is asked for. */
export const DEFAULT_SCENARIO: ScenarioName = 'found';

/** Silence before the first word, and after the last one before the engine ends. */
const LEAD_IN_MS = 1500;
const TAIL_MS = 1500;
/** How long the endless listening waits before replaying its voice. */
const LISTENING_LOOP_MS = 12000;
/** How long "silence" listens before the engine gives up. */
const SILENCE_MS = 6000;

/** The beginning of 2:255: ambiguous with 3:2 at first, then found. */
const AYAT_AL_KURSI = 'الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم'.split(' ');
/** "Praise be to God, Lord of the worlds": six places in the Quran. */
const PRAISE = 'الحمد لله رب العالمين'.split(' ');
/** 18:10, the passage of the mockup « Comprendre ce passage » (D56), as a voice would say it. */
const KAHF_10 =
  'إذ أوى الفتية إلى الكهف فقالوا ربنا آتنا من لدنك رحمة وهيئ لنا من أمرنا رشدا'.split(' ');
/** "I went to the market this morning to buy bread": not from the Quran. */
const UNRELATED = 'ذهبت إلى السوق صباحا لشراء الخبز'.split(' ');

/**
 * 18:10 as recited for the voice-following screen (voix.png): « إذ », then « الفتية », the
 * word after « أوى », which was left out; then the voice goes on without a word the follower
 * can place, for a minute.
 */
const FOLLOW_WORDS = ['إذ', 'الفتية'];
const FOLLOW_VOICE_MS = 60000;
/** Plain syllables of voice, for the time after the last word. */
const VOICE_ONLY = Array.from({ length: 80 }, () => 'و');

function recitation(words: readonly string[], seed: number): SimulatedScript {
  const steps = recitationSteps(words, { startAt: LEAD_IN_MS, seed });
  const last = steps[steps.length - 1]?.at ?? LEAD_IN_MS;
  return { permission: 'undetermined', steps: [...steps, { at: last + TAIL_MS, end: 'finished' }] };
}

function scriptOf(name: ScenarioName): SimulatedScript {
  switch (name) {
    case 'found':
      return recitation(AYAT_AL_KURSI, 1);
    case 'found-kahf':
      return recitation(KAHF_10, 7);
    case 'several':
      return recitation(PRAISE, 2);
    case 'nothing':
      return recitation(UNRELATED, 3);
    case 'silence':
      return { permission: 'undetermined', steps: [{ at: SILENCE_MS, end: 'finished' }] };
    case 'denied':
      return { permission: 'undetermined', answer: 'denied', steps: [] };
    case 'failed':
      return { permission: 'granted', steps: [], startFails: true };
    case 'model-failed':
      return { permission: 'granted', steps: [], startFails: 'model-failed' };
    case 'follow': {
      const words = recitationSteps(FOLLOW_WORDS, { startAt: LEAD_IN_MS, seed: 5 });
      const last = words[words.length - 1]?.at ?? LEAD_IN_MS;
      const voice = recitationSteps(VOICE_ONLY, { startAt: last + LEAD_IN_MS, seed: 6 }).filter(
        (step) => 'level' in step,
      );
      return {
        permission: 'undetermined',
        steps: [...words, ...voice, { at: last + FOLLOW_VOICE_MS, end: 'finished' }],
      };
    }
    case 'keep-reciting': {
      // The shared beginning of six places, then the voice goes on without a word the search can
      // use: the recognition hesitates and the screen asks to keep reciting (D55).
      const words = recitationSteps(PRAISE, { startAt: LEAD_IN_MS, seed: 8 });
      const last = words[words.length - 1]?.at ?? LEAD_IN_MS;
      const voice = recitationSteps(VOICE_ONLY, { startAt: last + 600, seed: 9 }).filter(
        (step) => 'level' in step,
      );
      return { permission: 'undetermined', steps: [...words, ...voice] };
    }
    case 'listening': {
      // The voice of a recitation without its words: the screen keeps listening.
      const voice = recitationSteps(AYAT_AL_KURSI, { startAt: LEAD_IN_MS, seed: 4 });
      return {
        permission: 'undetermined',
        steps: voice.filter((step) => 'level' in step),
        loopEvery: LISTENING_LOOP_MS,
      };
    }
  }
}

export function parseScenario(value: string | undefined): ScenarioName {
  return SCENARIOS.find((name) => name === value) ?? DEFAULT_SCENARIO;
}

/** A simulated engine that plays the named scenario. */
export function createScenarioEngine(name: ScenarioName): SpeechEngine {
  return createSimulatedSpeechEngine(scriptOf(name));
}

const SLIP_WORDS = ['الوسواس', 'الخناس'] as const;
const SLIP_ELSEWHERE = ['الفلق', 'غاسق'] as const;

/**
 * A recitation by heart of the surah being memorized, for the tests and the screenshots of
 * `/memorize/<surah>/by-heart?scenario=recital`: its words as an engine writes them (the imla'i
 * text). With `withSlip`, at three quarters of the surah the reader says two words of another
 * surah in place of the expected one (it turns red), then says it again (the red clears) and
 * goes on.
 */

export function createRecitalScenarioEngine(
  heardWords: readonly string[],
  withSlip: boolean,
): SpeechEngine {
  const at = Math.floor(heardWords.length * 0.75);
  const canSlip = withSlip && at + 3 < heardWords.length;
  // Two words of another surah said in place of the right one (D70: words from further on in the
  // same surah are passed over as unheard, the engine drops words; two other words are a slip).
  const slip = heardWords.includes(SLIP_WORDS[0]) ? SLIP_ELSEWHERE : SLIP_WORDS;
  const said = canSlip
    ? [...heardWords.slice(0, at), ...slip, ...heardWords.slice(at)]
    : heardWords;
  return createSimulatedSpeechEngine(recitation(said, 7));
}
