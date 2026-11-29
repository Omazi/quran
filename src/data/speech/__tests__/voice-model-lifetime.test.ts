/**
 * The voice model's lifetime (docs/DECISIONS.md, D57): one Whisper context at a time, never loaded
 * in the background, let go after a while unused, on a memory warning and in the background —
 * never while the microphone listens. Three closures of the owner's iPhone 13 in a few minutes
 * (29 November 2026) had Whisper (~290 MB with Metal, D52) resident under the 3D gardens, and the
 * third load finished while the app was in the background.
 */
import { createSuppression } from '@/data/feedback/suppression';

import { createVoiceModelLifetime, VOICE_MODEL_IDLE_MS } from '../voice-model-lifetime';
import {
  createWhisperTranscriber,
  type AppStateLike,
  type WhisperBinding,
} from '../whisper-transcriber';

function fakeAppState(initial = 'active') {
  const listeners = new Map<string, Set<(state?: string) => void>>();
  const state = {
    currentState: initial as string,
    addEventListener(type: string, listener: (state?: string) => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
      return { remove: () => set.delete(listener) };
    },
    emit(type: string, value?: string) {
      if (type === 'change' && value !== undefined) state.currentState = value;
      for (const listener of [...(listeners.get(type) ?? [])]) listener(value);
    },
  };
  return state;
}

function fakeWhisper() {
  const release = jest.fn(async () => undefined);
  const context = {
    id: 1,
    transcribeData: jest.fn(() => ({ promise: Promise.resolve({ result: 'نص' }) })),
    release,
  };
  const binding = { initWhisper: jest.fn(async () => context) };
  return { binding, release, context };
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

describe('the transcriber (one Whisper context)', () => {
  it('loads one context however many ask at once', async () => {
    const { binding } = fakeWhisper();
    const transcriber = createWhisperTranscriber(() => binding as unknown as WhisperBinding);
    await Promise.all([
      transcriber.prepare(),
      transcriber.prepare(),
      transcriber.transcribe(new Int16Array(16)),
    ]);
    expect(binding.initWhisper).toHaveBeenCalledTimes(1);
  });

  it('frees the native context on release, after the reading in progress; the next use loads again', async () => {
    const { binding, release, context } = fakeWhisper();
    let finishReading: (value: { result: string }) => void = () => undefined;
    context.transcribeData.mockImplementationOnce(() => ({
      promise: new Promise((resolve) => {
        finishReading = resolve;
      }),
    }));
    const transcriber = createWhisperTranscriber(() => binding as unknown as WhisperBinding);
    const reading = transcriber.transcribe(new Int16Array(16));
    await flush();
    const released = transcriber.release?.();
    await flush();
    // The reading still runs on its context: nothing is freed under it.
    expect(release).not.toHaveBeenCalled();
    finishReading({ result: 'تم' });
    await expect(reading).resolves.toBe('تم');
    await released;
    expect(release).toHaveBeenCalledTimes(1);
    expect(transcriber.isLoaded?.()).toBe(false);
    await transcriber.prepare();
    expect(binding.initWhisper).toHaveBeenCalledTimes(2);
  });

  it('does not load the model while the app is in the background; it waits for the app in front', async () => {
    const { binding } = fakeWhisper();
    const appState = fakeAppState('background');
    const transcriber = createWhisperTranscriber(() => binding as unknown as WhisperBinding, {
      appState: appState as unknown as AppStateLike,
    });
    const prepared = transcriber.prepare();
    await flush();
    expect(binding.initWhisper).not.toHaveBeenCalled();
    appState.emit('change', 'inactive');
    await flush();
    expect(binding.initWhisper).not.toHaveBeenCalled();
    appState.emit('change', 'active');
    await prepared;
    expect(binding.initWhisper).toHaveBeenCalledTimes(1);
  });
});

describe('the lifetime of the model', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function setUp() {
    const suppression = createSuppression();
    const appState = fakeAppState();
    const release = jest.fn(async () => undefined);
    let loaded = true;
    const note = jest.fn();
    const lifetime = createVoiceModelLifetime({
      release: async () => {
        loaded = false;
        await release();
      },
      isLoaded: () => loaded,
      suppression,
      appState,
      timers: {
        setTimeout: (callback, ms) => setTimeout(callback, ms),
        clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      },
      note,
    });
    return {
      suppression,
      appState,
      release,
      note,
      lifetime,
      load: () => {
        loaded = true;
      },
    };
  }

  it('lets a preloaded model go when no listening follows', () => {
    const { lifetime, release, note } = setUp();
    lifetime.touch();
    jest.advanceTimersByTime(VOICE_MODEL_IDLE_MS - 1);
    expect(release).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(release).toHaveBeenCalledTimes(1);
    expect(note).toHaveBeenCalledWith('voice model: released (unused)');
    lifetime.stop();
  });

  it('keeps it while the microphone listens, and lets it go a while after the listening', () => {
    const { lifetime, release, suppression } = setUp();
    lifetime.touch();
    suppression.set('microphone', true);
    jest.advanceTimersByTime(VOICE_MODEL_IDLE_MS * 5);
    expect(release).not.toHaveBeenCalled();
    suppression.set('microphone', false);
    jest.advanceTimersByTime(VOICE_MODEL_IDLE_MS);
    expect(release).toHaveBeenCalledTimes(1);
    lifetime.stop();
  });

  it('lets it go at once on a memory warning or in the background, never during a listening', () => {
    const { lifetime, release, suppression, appState, load, note } = setUp();
    suppression.set('microphone', true);
    appState.emit('memoryWarning');
    appState.emit('change', 'background');
    expect(release).not.toHaveBeenCalled();
    suppression.set('microphone', false);
    appState.emit('memoryWarning');
    expect(release).toHaveBeenCalledTimes(1);
    expect(note).toHaveBeenLastCalledWith('voice model: released (memory warning)');
    load();
    appState.emit('change', 'background');
    expect(release).toHaveBeenCalledTimes(2);
    expect(note).toHaveBeenLastCalledWith('voice model: released (background)');
    lifetime.stop();
  });

  it('does nothing when the model is not loaded', () => {
    const { lifetime, release, appState } = setUp();
    appState.emit('memoryWarning');
    expect(release).toHaveBeenCalledTimes(1);
    appState.emit('memoryWarning');
    expect(release).toHaveBeenCalledTimes(1);
    lifetime.stop();
  });
});
