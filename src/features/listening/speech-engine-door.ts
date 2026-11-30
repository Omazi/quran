/**
 * The one door to a speech engine for the listening screens (docs/DECISIONS.md, D42).
 *
 * - A published build listens with the real engine of the phone (`@/data/speech`: the native
 *   microphone and Whisper). Where the app has no real engine (the web, Android for now), there
 *   is none, and the route sends the address home.
 * - In development (`__DEV__`) and in a test build made with `EXPO_PUBLIC_STATE_PREVIEW=1`
 *   (docs/BUILD.md), the SIMULATED engine is also there, for the tests and the screenshots: it
 *   plays the scenario named in the address (`/listening?scenario=several`), and stands in for
 *   the real engine where there is none (the web, Expo Go).
 *
 * Both flags are known when the bundle is built, so a published bundle loses the branch below and
 * the simulation with it (docs/specs/listening.md, section 2: it never serves in the published
 * version). The condition must stay written out next to the `require`, or the bundler could not
 * drop it.
 */
import { createDeviceSpeechEngine } from '@/data/speech';
// The limits alone, plain data, without the engine.
import { SPEECH_ENGINE_CONFIG } from '@/data/speech/config';
import type { SpeechEngine } from '@/domain/listening';

type Simulation = typeof import('./simulated/scenarios');

const simulation: Simulation | null =
  __DEV__ || process.env.EXPO_PUBLIC_STATE_PREVIEW === '1'
    ? // A conditional `require` is the only form the bundler can leave out; it has no type of its own.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./simulated/scenarios') as Simulation)
    : null;

/**
 * The longest one listening for a passage lasts before the phone's engine ends it by itself
 * (`SPEECH_ENGINE_CONFIG.search.maxListenMs`): the listening screen counts the time left against
 * it (D89). Read only: the limit itself is the engine's.
 */
export const SEARCH_LISTEN_LIMIT_MS = SPEECH_ENGINE_CONFIG.search.maxListenMs;

/**
 * A new engine for finding a passage (`/listening`): the scenario named in the address where the
 * simulation is there, otherwise the phone's own engine; null when there is neither.
 */
export function createListeningEngine(scenario: string | undefined): SpeechEngine | null {
  if (simulation !== null && scenario !== undefined) {
    return simulation.createScenarioEngine(simulation.parseScenario(scenario));
  }
  const device = createDeviceSpeechEngine('search');
  if (device !== null || simulation === null) return device;
  return simulation.createScenarioEngine(simulation.parseScenario(undefined));
}

/**
 * The reader's follow (D79): a word is lit for good only once Whisper heard something after it,
 * so that a held vowel (madd, tartil) read twice the same never moves the place on.
 */
const READER_ENGINE = Object.freeze({ lastWordWaitsForMore: true });

/**
 * A new engine for following a recitation (`/voice-follow`): the simulated recitation of 18:10
 * when the address names a scenario and the simulation is there, otherwise the phone's own
 * engine, or the simulation where the phone has none; null when there is neither.
 */
export function createFollowEngine(scenario: string | undefined): SpeechEngine | null {
  if (simulation !== null && scenario !== undefined) {
    return simulation.createScenarioEngine('follow');
  }
  const device = createDeviceSpeechEngine('follow', READER_ENGINE);
  if (device !== null || simulation === null) return device;
  return simulation.createScenarioEngine('follow');
}

/**
 * A new engine for reciting a surah by heart (`/memorize/<surah>/by-heart`): with a scenario
 * (`recital`, or `recital-slip` for one red word) where the simulation is there, the simulated
 * recitation of `heardWords`; otherwise the phone's own engine, in its "follow" mode; null where
 * there is none (the web without the simulation), and the screen says so.
 */
export function createRecitalEngine(
  scenario: string | undefined,
  heardWords: readonly string[],
): SpeechEngine | null {
  if (simulation !== null && (scenario === 'recital' || scenario === 'recital-slip')) {
    return simulation.createRecitalScenarioEngine(heardWords, scenario === 'recital-slip');
  }
  return createDeviceSpeechEngine('follow');
}
