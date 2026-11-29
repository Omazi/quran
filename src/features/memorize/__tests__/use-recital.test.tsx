import { act, renderHook } from '@testing-library/react-native';

import imlaei from '../../../../assets/data/verses/imlaei.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { createSimulatedSpeechEngine } from '@/features/listening/simulated/simulated-speech-engine';
import { createRecitalScenarioEngine } from '@/features/listening/simulated/scenarios';
import type { SpeechActivity, SpeechEngine } from '@/domain/listening';
import { useRecital } from '../use-recital';

const words = (uthmani as unknown as Record<string, string[]>)['1']!.flatMap((v) => v.split(' '));
const heard = (imlaei as unknown as Record<string, string[]>)['1']!.flatMap((v) => v.split(' '));

async function play(milliseconds: number) {
  await act(async () => {
    jest.advanceTimersByTime(milliseconds);
    await Promise.resolve();
  });
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('reciting a surah by heart with the speech engine', () => {
  it('reveals every word, turns the slip red, clears it when said again, and ends', async () => {
    const onCue = jest.fn();
    const { result } = await renderHook(() =>
      useRecital({ words, createEngine: () => createRecitalScenarioEngine(heard, true), onCue }),
    );
    await act(async () => result.current.start());
    for (let step = 0; step < 120 && result.current.status !== 'done'; step += 1) await play(500);
    expect(result.current.status).toBe('done');
    const summary = result.current.summary;
    expect(summary).toMatchObject({ reachedEnd: true, red: 0, corrected: 1 });
    expect(summary?.toReview).toEqual([Math.floor(words.length * 0.75)]);
    expect(onCue.mock.calls.filter(([cue]) => cue === 'mistake')).toHaveLength(1);
  });

  it('says the microphone was refused, and starts nothing', async () => {
    const { result } = await renderHook(() =>
      useRecital({
        words,
        createEngine: () =>
          createSimulatedSpeechEngine({ permission: 'undetermined', answer: 'denied', steps: [] }),
        onCue: () => undefined,
      }),
    );
    await act(async () => result.current.start());
    await play(100);
    expect(result.current.status).toBe('denied');
  });

  it('says when the phone has no engine, instead of a dead end', async () => {
    const { result } = await renderHook(() =>
      useRecital({ words, createEngine: () => null, onCue: () => undefined }),
    );
    await act(async () => result.current.start());
    expect(result.current.status).toBe('unavailable');
  });

  it('gives the first letter after a silence', async () => {
    const { result } = await renderHook(() =>
      useRecital({
        words,
        createEngine: () => createSimulatedSpeechEngine({ permission: 'granted', steps: [] }),
        onCue: () => undefined,
      }),
    );
    await act(async () => result.current.start());
    await play(3500);
    expect(result.current.state.hint).toBe(1);
  });
  it('counts the silence from the voice, not from the last word given: no hint while the reader recites (D68)', async () => {
    let tell: (activity: SpeechActivity) => void = () => undefined;
    const createEngine = (): SpeechEngine => ({
      ...createSimulatedSpeechEngine({ permission: 'granted', steps: [] }),
      onActivity: (listener) => {
        tell = listener;
        return () => undefined;
      },
    });
    const { result } = await renderHook(() =>
      useRecital({ words, createEngine, onCue: () => undefined }),
    );
    await act(async () => result.current.start());
    // A slow reciter: no word confirmed for 5 s, but the voice is heard all along.
    for (let step = 0; step < 10; step += 1) {
      await act(async () => tell({ voice: true, transcribing: true, partial: [] }));
      await play(500);
    }
    expect(result.current.state.hint).toBe(0);
    // Then a real silence: the first letter comes after 3 s of it.
    await act(async () => tell({ voice: false, transcribing: false, partial: [] }));
    await play(3500);
    expect(result.current.state.hint).toBe(1);
  });
});
