/**
 * The voice on a real iPhone (docs/DECISIONS.md, D64): the TestFlight of `31c4f54` closed on the
 * iPhone 13 of the owner within about two seconds of opening the listening, without a JavaScript
 * error, as the build of `16b908f` had. These tests hold the rules taken after it: the load says
 * whether it worked, nothing listens on a model that did not load, no flash attention on the
 * phone's GPU, one microphone at a time, and a trail of breadcrumbs that pinpoints the step.
 */
import { SpeechEngineError, type MicrophonePermission } from '@/domain/listening';

import { createNativeAudioCapture, type NativeVoiceCapture } from '../native-audio-capture';
import {
  createWhisperSpeechEngine,
  type AudioCapture,
  type AudioListeners,
  type EngineTimers,
  type Transcriber,
} from '../whisper-speech-engine';
import {
  WHISPER_CONTEXT_OPTIONS,
  createWhisperTranscriber,
  isNotedReading,
  type WhisperBinding,
} from '../whisper-transcriber';

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** A clock that never moves: no timer is left behind. */
function stillTimers(): EngineTimers {
  return { setTimeout: () => 0, clearTimeout: () => undefined };
}

function fakeWhisper(context: Record<string, unknown> = {}) {
  const whisper = {
    id: 7,
    gpu: true,
    reasonNoGPU: '',
    transcribeData: jest.fn((_data: ArrayBuffer, _options: Record<string, unknown>) => ({
      promise: Promise.resolve({ result: ' قل هو ' }),
    })),
    release: jest.fn(async () => undefined),
    ...context,
  };
  const binding = { initWhisper: jest.fn(async (_options: Record<string, unknown>) => whisper) };
  return { binding, whisper, load: () => binding as unknown as WhisperBinding };
}

describe('how Whisper is opened on the phone', () => {
  it('keeps flash attention off: whisper.rn’s default, never tried on the iPhone’s GPU', async () => {
    expect(WHISPER_CONTEXT_OPTIONS.useFlashAttn).toBe(false);
    const { binding, load } = fakeWhisper();
    await createWhisperTranscriber(load).prepare();
    expect(binding.initWhisper).toHaveBeenCalledWith(
      expect.objectContaining({ useFlashAttn: false }),
    );
  });

  it('asks for the GPU (whisper.rn’s default) and no Core ML encoder (none is shipped)', async () => {
    const { binding, load } = fakeWhisper();
    await createWhisperTranscriber(load).prepare();
    expect(binding.initWhisper).toHaveBeenCalledWith(
      expect.objectContaining({ useGpu: true, useCoreMLIos: false, isBundleAsset: true }),
    );
  });

  it('opens the next load on the processor after a load that failed on the GPU', async () => {
    const { binding, load } = fakeWhisper();
    binding.initWhisper.mockRejectedValueOnce(new Error('Failed to load the model'));
    const notes: string[] = [];
    const transcriber = createWhisperTranscriber(load, { note: (label) => notes.push(label) });
    await expect(transcriber.prepare()).rejects.toMatchObject({ failure: 'model-failed' });
    await transcriber.prepare();
    expect(binding.initWhisper).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ useGpu: true }),
    );
    expect(binding.initWhisper).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ useGpu: false }),
    );
    expect(notes).toContain('voice model: loading (gpu asked, flashAttn off)');
    expect(notes).toContain('voice model: loading (gpu off after a failure, flashAttn off)');
  });

  it('does not give up the GPU for a model file that is missing (no Whisper was opened)', async () => {
    const { binding, load } = fakeWhisper();
    let missing = true;
    const transcriber = createWhisperTranscriber(load, {
      checkModel: async () => {
        if (missing) throw new SpeechEngineError('model-missing', 'not in the app');
      },
    });
    await expect(transcriber.prepare()).rejects.toMatchObject({ failure: 'model-missing' });
    missing = false;
    await transcriber.prepare();
    expect(binding.initWhisper).toHaveBeenCalledWith(expect.objectContaining({ useGpu: true }));
  });
});

describe('the load says whether it worked', () => {
  it('notes “ready”, with what whisper.rn chose: GPU on or off and why', async () => {
    const { load } = fakeWhisper({
      gpu: false,
      reasonNoGPU: 'Metal is not supported in simulator',
    });
    const notes: string[] = [];
    await createWhisperTranscriber(load, { note: (label) => notes.push(label) }).prepare();
    expect(notes).toEqual([
      'voice model: loading (gpu asked, flashAttn off)',
      'voice model: ready (gpu off: Metal is not supported in simulator, flashAttn off)',
    ]);
  });

  it('notes “ready (gpu on)” when Metal runs it', async () => {
    const { load } = fakeWhisper();
    const notes: string[] = [];
    await createWhisperTranscriber(load, { note: (label) => notes.push(label) }).prepare();
    expect(notes[1]).toBe('voice model: ready (gpu on, flashAttn off)');
  });

  it('notes “failed” with the failure and the reason', async () => {
    const { binding, load } = fakeWhisper();
    binding.initWhisper.mockRejectedValueOnce(new Error('Failed to load the model'));
    const notes: string[] = [];
    await expect(
      createWhisperTranscriber(load, { note: (label) => notes.push(label) }).prepare(),
    ).rejects.toThrow();
    expect(notes[1]).toBe('voice model: failed: model-failed: Failed to load the model');
  });

  it('notes a missing model file as failed, without opening Whisper', async () => {
    const { binding, load } = fakeWhisper();
    const notes: string[] = [];
    await expect(
      createWhisperTranscriber(load, {
        note: (label) => notes.push(label),
        checkModel: async () => {
          throw new SpeechEngineError('model-missing', 'x.bin is not in the app');
        },
      }).prepare(),
    ).rejects.toThrow();
    expect(binding.initWhisper).not.toHaveBeenCalled();
    expect(notes[1]).toBe('voice model: failed: model-missing: x.bin is not in the app');
  });

  it('notes when the model is freed', async () => {
    const { whisper, load } = fakeWhisper();
    const notes: string[] = [];
    const transcriber = createWhisperTranscriber(load, { note: (label) => notes.push(label) });
    await transcriber.prepare();
    await transcriber.release?.();
    expect(whisper.release).toHaveBeenCalledTimes(1);
    expect(notes.slice(-1)).toEqual(['voice model: freed']);
  });
});

describe('the readings leave a trail', () => {
  it('notes the start and the end of each of the first readings of a model', async () => {
    const { load } = fakeWhisper();
    const notes: string[] = [];
    const transcriber = createWhisperTranscriber(load, { note: (label) => notes.push(label) });
    await transcriber.transcribe(new Int16Array(16000));
    expect(notes.slice(2)).toEqual([
      'transcribe: chunk 1 start (1.0 s of audio)',
      expect.stringMatching(/^transcribe: chunk 1 end \(\d+ ms\)$/),
    ]);
  });

  it('tells how long each reading took, on the native call alone (D72)', async () => {
    const { load } = fakeWhisper();
    let clock = 1000;
    const times: number[] = [];
    const transcriber = createWhisperTranscriber(load, {
      now: () => {
        clock += 250;
        return clock;
      },
      onReadingTime: (ms) => times.push(ms),
    });
    await transcriber.transcribe(new Int16Array(16000));
    await transcriber.transcribe(new Int16Array(16000));
    expect(times).toEqual([250, 250]);
  });

  it('tells no time for a reading that failed, nor for a held reading', async () => {
    const { whisper, load } = fakeWhisper();
    whisper.transcribeData.mockReturnValueOnce({ promise: Promise.reject(new Error('busy')) });
    const times: number[] = [];
    const transcriber = createWhisperTranscriber(load, {
      findReadHeld: () => jest.fn(async () => '[]'),
      onReadingTime: (ms) => times.push(ms),
    });
    await expect(transcriber.transcribe(new Int16Array(8000))).rejects.toThrow('busy');
    await transcriber.readHeld?.(new Int16Array(8000), [], 3);
    expect(times).toEqual([]);
  });

  it('notes a reading that failed', async () => {
    const { whisper, load } = fakeWhisper();
    whisper.transcribeData.mockReturnValueOnce({ promise: Promise.reject(new Error('busy')) });
    const notes: string[] = [];
    const transcriber = createWhisperTranscriber(load, { note: (label) => notes.push(label) });
    await expect(transcriber.transcribe(new Int16Array(8000))).rejects.toThrow('busy');
    expect(notes.slice(-1)).toEqual(['transcribe: chunk 1 failed: busy']);
  });

  it('keeps the trail short: the first three readings, then one in ten', () => {
    const noted = Array.from({ length: 30 }, (_, i) => i + 1).filter(isNotedReading);
    expect(noted).toEqual([1, 2, 3, 10, 20, 30]);
  });

  it('counts the readings again from one for each model loaded', async () => {
    const { load } = fakeWhisper();
    const notes: string[] = [];
    const transcriber = createWhisperTranscriber(load, { note: (label) => notes.push(label) });
    await transcriber.transcribe(new Int16Array(1600));
    await transcriber.release?.();
    await transcriber.transcribe(new Int16Array(1600));
    expect(notes.filter((label) => label.startsWith('transcribe: chunk 1 start'))).toHaveLength(2);
  });

  it('notes the held reading (the audio check) around the native call', async () => {
    const { load } = fakeWhisper();
    const notes: string[] = [];
    const read = jest.fn(async () => '[]');
    const transcriber = createWhisperTranscriber(load, {
      note: (label) => notes.push(label),
      findReadHeld: () => read,
    });
    await transcriber.readHeld?.(new Int16Array(1600), [], 0);
    expect(notes.slice(-2)).toEqual([
      'held reading: start (0 texts, 0.1 s of audio)',
      expect.stringMatching(/^held reading: end \(\d+ ms\)$/),
    ]);
  });
});

function fakeNative(): NativeVoiceCapture & {
  emit: (event: string, payload: Record<string, unknown>) => void;
  starts: () => number;
} {
  const listeners = new Map<string, Set<(event: never) => void>>();
  let starts = 0;
  return {
    getPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    start: jest.fn(async () => {
      starts += 1;
    }),
    stop: jest.fn(async () => undefined),
    addListener: ((event: string, listener: (event: never) => void) => {
      const set = listeners.get(event) ?? new Set();
      set.add(listener);
      listeners.set(event, set);
      return { remove: () => set.delete(listener) };
    }) as NativeVoiceCapture['addListener'],
    emit: (event, payload) => {
      for (const listener of listeners.get(event) ?? []) listener(payload as never);
    },
    starts: () => starts,
  };
}

describe('the microphone leaves a trail', () => {
  const listeners: AudioListeners = {
    onAudio: () => undefined,
    onEnd: () => undefined,
  };

  it('notes the native start before it is called, and once it has opened', async () => {
    const native = fakeNative();
    const notes: string[] = [];
    (native.start as jest.Mock).mockImplementation(async () => {
      notes.push('(native start runs)');
    });
    const capture = createNativeAudioCapture(native, undefined, (label) => notes.push(label));
    await capture.start(listeners);
    expect(notes).toEqual([
      'mic: starting (audio session .record, engine, tap)',
      '(native start runs)',
      'mic: recording started',
    ]);
  });

  it('notes the first audio received, once', async () => {
    const native = fakeNative();
    const notes: string[] = [];
    const capture = createNativeAudioCapture(native, undefined, (label) => notes.push(label));
    await capture.start(listeners);
    native.emit('onAudio', { pcm: 'AAAA' });
    native.emit('onAudio', { pcm: 'AAAA' });
    expect(notes.filter((label) => label === 'mic: first audio')).toHaveLength(1);
  });

  it('notes a start that failed, and why', async () => {
    const native = fakeNative();
    (native.start as jest.Mock).mockRejectedValueOnce(new Error('session refused'));
    const notes: string[] = [];
    const capture = createNativeAudioCapture(native, undefined, (label) => notes.push(label));
    await expect(capture.start(listeners)).rejects.toThrow('session refused');
    expect(notes.slice(-1)).toEqual(['mic: start failed: session refused']);
  });

  it('notes the end the module decided, and the stop of a microphone that was open', async () => {
    const native = fakeNative();
    const notes: string[] = [];
    const capture = createNativeAudioCapture(native, undefined, (label) => notes.push(label));
    await capture.start(listeners);
    native.emit('onEnd', { reason: 'interrupted', message: 'a call' });
    expect(notes.slice(-1)).toEqual(['mic: ended (interrupted: a call)']);
    await capture.start(listeners);
    await capture.stop();
    expect(notes.slice(-2)).toEqual(['mic: stopping', 'mic: stopped']);
  });

  it('does not note the stop of a microphone that was not open', async () => {
    const native = fakeNative();
    const notes: string[] = [];
    const capture = createNativeAudioCapture(native, undefined, (label) => notes.push(label));
    await capture.stop();
    expect(notes).toEqual([]);
  });
});

function trackingCapture(permission: MicrophonePermission = 'granted'): AudioCapture & {
  starts: () => number;
} {
  let starts = 0;
  return {
    getPermission: async () => permission,
    requestPermission: async () => permission,
    start: async () => {
      starts += 1;
    },
    stop: async () => undefined,
    starts: () => starts,
  };
}

function idleTranscriber(prepare: () => Promise<void> = async () => undefined): Transcriber {
  return { prepare, transcribe: async () => '' };
}

describe('nothing listens on a model that did not load', () => {
  it('never opens the microphone when the model failed to load', async () => {
    const capture = trackingCapture();
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: idleTranscriber(async () => {
        throw new SpeechEngineError('model-failed', 'Failed to load the model');
      }),
      timers: stillTimers(),
    });
    await expect(engine.start()).rejects.toMatchObject({ failure: 'model-failed' });
    expect(capture.starts()).toBe(0);
  });

  it('never opens the microphone when the model file is missing', async () => {
    const capture = trackingCapture();
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: idleTranscriber(async () => {
        throw new SpeechEngineError('model-missing', 'not in the app');
      }),
      timers: stillTimers(),
    });
    await expect(engine.start()).rejects.toMatchObject({ failure: 'model-missing' });
    expect(capture.starts()).toBe(0);
  });

  it('opens the microphone once for two starts asked together (the first gives way)', async () => {
    const capture = trackingCapture();
    let release: () => void = () => undefined;
    const loading = new Promise<void>((resolve) => {
      release = resolve;
    });
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: idleTranscriber(() => loading),
      timers: stillTimers(),
    });
    const first = engine.start();
    const second = engine.start();
    release();
    const [given, kept] = await Promise.allSettled([first, second]);
    await settle();
    expect(capture.starts()).toBe(1);
    // The first says it gave way, never a silent success (D87); the second listens.
    expect(given.status).toBe('rejected');
    expect(kept.status).toBe('fulfilled');
  });
});

describe('the microphone module (Swift, read as text: it is compiled on GitHub’s Macs only)', () => {
  const fs = jest.requireActual<{ readFileSync: (file: string, encoding: 'utf8') => string }>(
    'node:fs',
  );
  const path = jest.requireActual<{ resolve: (...parts: string[]) => string }>('node:path');
  const root = path.resolve(expect.getState().testPath ?? '', '../../../../..');
  const swift = fs.readFileSync(
    path.resolve(root, 'modules/voice-capture/ios/VoiceCaptureModule.swift'),
    'utf8',
  );

  it('changes its engine on one queue only: start, stop and the system’s stops', () => {
    expect(swift).toMatch(/AsyncFunction\("start"\)[^]*?controlQueue\.sync/);
    expect(swift).toMatch(/AsyncFunction\("stop"\)[^]*?controlQueue\.sync/);
    expect(swift).toMatch(/interruptionNotification[^]*?controlQueue\.async/);
    expect(swift).toMatch(/didEnterBackgroundNotification[^]*?controlQueue\.async/);
  });

  it('writes its step where the diagnostics read it at the next launch', () => {
    const start = fs.readFileSync(
      path.resolve(root, 'src/features/diagnostics/start-diagnostics.ts'),
      'utf8',
    );
    expect(swift).toContain('"voice-capture-step.txt"');
    expect(start).toContain("createDeviceRecordFile('voice-capture-step.txt')");
  });
});
