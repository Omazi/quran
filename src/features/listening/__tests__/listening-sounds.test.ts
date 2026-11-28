/**
 * The sounds of a listening (audit of 27 November 2026, M2: `found` and `error` were played
 * nowhere). Every sound is muted while the microphone is open, so the outcome plays once the
 * engine has stopped: a passage found, or a listening that broke. Nothing found is no error.
 */
import { act, renderHook } from '@testing-library/react-native';

import type { SpeechEngine } from '@/domain/listening';
import type { VerseIndex } from '@/domain/recognition';
import { playFeedback } from '@/features/feedback';

import { createScenarioEngine } from '../simulated/scenarios';
import { useListening } from '../use-listening';
import { loadQuranVerseIndex } from '../verse-index-source';

jest.mock('@/features/feedback', () => ({ playFeedback: jest.fn(), playHaptic: jest.fn() }));

// A whole recitation on the fake clock, on a busy machine.
jest.setTimeout(30000);

let index: VerseIndex;

beforeAll(async () => {
  index = await loadQuranVerseIndex();
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(playFeedback).mockClear();
});
afterEach(() => jest.useRealTimers());

async function wait(milliseconds: number) {
  await act(async () => {
    for (let elapsed = 0; elapsed < milliseconds; elapsed += 100) {
      jest.advanceTimersByTime(100);
      await Promise.resolve();
      await Promise.resolve();
    }
  });
}

/** Stable, as in the app: a new function at each render would start a new listening. */
const loadVerseIndex = () => Promise.resolve(index);

async function listenWith(engine: SpeechEngine) {
  return await renderHook(() => useListening({ engine, loadVerseIndex, autoStart: true }));
}

describe('the sounds of a listening', () => {
  it('plays "found" for a passage found, once the microphone is closed', async () => {
    const engine = createScenarioEngine('found');
    const order: string[] = [];
    const stop = engine.stop.bind(engine);
    jest.spyOn(engine, 'stop').mockImplementation(async () => {
      await stop();
      order.push('stopped');
    });
    jest.mocked(playFeedback).mockImplementation((event) => {
      order.push(event);
    });
    const { result } = await listenWith(engine);
    await wait(20000);
    expect(result.current.state.status).toBe('found');
    expect(playFeedback).toHaveBeenCalledWith('found');
    expect(order.indexOf('stopped')).toBeLessThan(order.indexOf('found'));
    expect(jest.mocked(playFeedback).mock.calls.filter(([e]) => e === 'found')).toHaveLength(1);
  });

  it('plays "error" when the listening breaks', async () => {
    const engine = createScenarioEngine('found');
    jest.spyOn(engine, 'start').mockRejectedValue(new Error('no microphone'));
    const { result } = await listenWith(engine);
    await wait(100);
    expect(result.current.state.status).toBe('failed');
    expect(playFeedback).toHaveBeenCalledWith('error');
  });

  it('plays nothing when nothing was found, or when the microphone is refused', async () => {
    const nothing = await listenWith(createScenarioEngine('nothing'));
    await wait(20000);
    expect(nothing.result.current.state.status).toBe('not-found');
    const denied = await listenWith(createScenarioEngine('denied'));
    await wait(100);
    expect(denied.result.current.state.status).toBe('microphone-denied');
    expect(playFeedback).not.toHaveBeenCalled();
  });
});
