/**
 * The spoken answer of « Dire la suite » (D78): judged as soon as the words make it right, the
 * engine told to finish when the words of its latest reading make it right, otherwise after a
 * silence counted from the voice, never while the engine still reads.
 */
import type {
  MicrophonePermission,
  SpeechActivity,
  SpeechEndReason,
  SpeechEngine,
} from '@/domain/listening';

import { MEMORIZE_SCREEN_CONFIG } from '../config';
import { listenForSpokenAnswer, type SpokenEnd } from '../spoken-answer-listening';

const SILENCE = MEMORIZE_SCREEN_CONFIG.spokenAnswerSilenceMs;
const FIRST_WORD = MEMORIZE_SCREEN_CONFIG.spokenAnswerFirstWordMs;
const EXPECTED = ['مالك', 'يوم', 'الدين'];

/** Right when the expected words are all there, in order (as judgeSpokenContinuation). */
function isComplete(heard: readonly string[]): boolean {
  let found = 0;
  for (const word of heard) if (word === EXPECTED[found]) found += 1;
  return found === EXPECTED.length;
}

function fakeEngine({
  activity = true,
  canFinish = true,
  permission = 'granted',
}: { activity?: boolean; canFinish?: boolean; permission?: MicrophonePermission } = {}) {
  const words = new Set<(words: readonly string[]) => void>();
  const ends = new Set<(reason: SpeechEndReason) => void>();
  const activities = new Set<(activity: SpeechActivity) => void>();
  const engine: SpeechEngine = {
    getMicrophonePermission: jest.fn(async () => permission),
    requestMicrophonePermission: jest.fn(async () => permission),
    start: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
    finish: canFinish ? jest.fn() : undefined,
    onLevel: () => () => undefined,
    onWords: (listener) => {
      words.add(listener);
      return () => words.delete(listener);
    },
    onEnd: (listener) => {
      ends.add(listener);
      return () => ends.delete(listener);
    },
    onActivity: activity
      ? (listener) => {
          activities.add(listener);
          return () => activities.delete(listener);
        }
      : undefined,
  };
  let shown: SpeechActivity = { voice: false, transcribing: false, partial: [] };
  return {
    engine,
    say: (heard: readonly string[]) => words.forEach((listener) => listener(heard)),
    show: (change: Partial<SpeechActivity>) => {
      shown = { ...shown, ...change };
      activities.forEach((listener) => listener(shown));
    },
    end: (reason: SpeechEndReason) => ends.forEach((listener) => listener(reason)),
  };
}

async function listen(voice: ReturnType<typeof fakeEngine>) {
  const done = jest.fn<void, [SpokenEnd, readonly string[]]>();
  const progress: string[] = [];
  const closings: Promise<void>[] = [];
  const listening = listenForSpokenAnswer({
    engine: voice.engine,
    isComplete,
    onDone: (end, heard, closed) => {
      closings.push(closed);
      done(end, heard);
    },
    onProgress: (step) => progress.push(step),
  });
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  return { done, progress, listening, closings };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('rule 1: the final words make the answer right', () => {
  it('judges at once, without waiting for a silence, and closes the microphone', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    voice.say(['مالك', 'يوم']);
    expect(done).not.toHaveBeenCalled();
    voice.say(['الدين']);
    expect(done).toHaveBeenCalledWith('heard', ['مالك', 'يوم', 'الدين']);
    expect(voice.engine.stop).toHaveBeenCalled();
  });

  it('judges at once even while the reader goes on reciting the verse', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    voice.say(['مالك', 'يوم', 'الدين', 'إياك']);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('judges at once with an engine that does not tell its activity', async () => {
    const voice = fakeEngine({ activity: false });
    const { done } = await listen(voice);
    voice.say(EXPECTED);
    expect(done).toHaveBeenCalledWith('heard', EXPECTED);
  });
});

describe('rule 2: the voice stopped and the pending words make it right', () => {
  it('tells the engine to finish instead of waiting for its pause, and judges on the final words', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    voice.say(['مالك']);
    voice.show({ partial: ['يوم', 'الدين'] });
    expect(voice.engine.finish).not.toHaveBeenCalled();
    voice.show({ voice: false });
    expect(voice.engine.finish).toHaveBeenCalledTimes(1);
    // Nothing is judged on words that are not final.
    expect(done).not.toHaveBeenCalled();
    voice.say(['يوم', 'الدين']);
    expect(done).toHaveBeenCalledWith('heard', EXPECTED);
  });

  it('never finishes while a voice is heard: the reader may be inside the last word', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true, partial: EXPECTED });
    jest.advanceTimersByTime(FIRST_WORD + SILENCE);
    expect(voice.engine.finish).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
  });

  it('finishes once only, then waits for the engine: a final reading that is not right is judged as it is', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true, partial: EXPECTED });
    voice.show({ voice: false });
    voice.show({ transcribing: true });
    voice.show({ transcribing: false });
    expect(voice.engine.finish).toHaveBeenCalledTimes(1);
    voice.say(['مالك', 'يوم', 'الذين']);
    voice.show({ partial: [] });
    expect(done).not.toHaveBeenCalled();
    voice.end('finished');
    expect(done).toHaveBeenCalledWith('heard', ['مالك', 'يوم', 'الذين']);
  });

  it('pending words that do not make it right do not finish', async () => {
    const voice = fakeEngine();
    await listen(voice);
    voice.show({ voice: true, partial: ['مالك', 'يوم'] });
    voice.show({ voice: false });
    expect(voice.engine.finish).not.toHaveBeenCalled();
  });

  it('without finish on the engine, waits for the final words', async () => {
    const voice = fakeEngine({ canFinish: false });
    const { done } = await listen(voice);
    voice.show({ voice: true, partial: EXPECTED });
    voice.show({ voice: false });
    expect(done).not.toHaveBeenCalled();
    voice.say(EXPECTED);
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe('rule 3: a wrong or unsure answer is judged after a silence counted from the voice', () => {
  it('judges after the silence, counted from when the voice stopped, not from the words', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    voice.show({ voice: false });
    jest.advanceTimersByTime(SILENCE - 500);
    voice.say(['قل', 'هو']);
    jest.advanceTimersByTime(499);
    expect(done).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledWith('heard', ['قل', 'هو']);
  });

  it('never judges while the engine still reads, or holds words not final yet', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    voice.say(['قل']);
    voice.show({ voice: false, transcribing: true });
    jest.advanceTimersByTime(SILENCE * 3);
    expect(done).not.toHaveBeenCalled();
    voice.show({ transcribing: false, partial: ['هو'] });
    expect(done).not.toHaveBeenCalled();
    voice.say(['هو']);
    voice.show({ partial: [] });
    expect(done).toHaveBeenCalledWith('heard', ['قل', 'هو']);
  });

  it('a voice that comes back restarts the silence', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    voice.say(['قل']);
    voice.show({ voice: false });
    jest.advanceTimersByTime(SILENCE - 1);
    voice.show({ voice: true });
    jest.advanceTimersByTime(SILENCE);
    expect(done).not.toHaveBeenCalled();
    voice.show({ voice: false });
    jest.advanceTimersByTime(SILENCE);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('a voice that gave no word (a cough) does not end it before the first-word limit', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    voice.show({ voice: false });
    jest.advanceTimersByTime(SILENCE);
    expect(done).not.toHaveBeenCalled();
    jest.advanceTimersByTime(FIRST_WORD - SILENCE);
    expect(done).toHaveBeenCalledWith('heard', []);
  });

  it('without activity from the engine, judges as before: the silence after the last words given', async () => {
    const voice = fakeEngine({ activity: false });
    const { done } = await listen(voice);
    voice.say(['قل']);
    jest.advanceTimersByTime(SILENCE - 1);
    voice.say(['هو']);
    jest.advanceTimersByTime(SILENCE - 1);
    expect(done).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledWith('heard', ['قل', 'هو']);
  });
});

describe('rule 4: nothing heard', () => {
  it('ends after the first-word limit when nothing was heard', async () => {
    const voice = fakeEngine();
    const { done, progress } = await listen(voice);
    expect(progress).toEqual(['starting', 'listening']);
    jest.advanceTimersByTime(FIRST_WORD - 1);
    expect(done).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledWith('heard', []);
  });

  it('never ends on the first-word limit while a voice is heard or read (a slow phone)', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.show({ voice: true });
    jest.advanceTimersByTime(FIRST_WORD + 1000);
    voice.show({ voice: false, transcribing: true });
    jest.advanceTimersByTime(SILENCE * 2);
    expect(done).not.toHaveBeenCalled();
    voice.say(EXPECTED);
    expect(done).toHaveBeenCalledWith('heard', EXPECTED);
  });

  it('ends after the first-word limit with an engine that tells no activity', async () => {
    const voice = fakeEngine({ activity: false });
    const { done } = await listen(voice);
    jest.advanceTimersByTime(FIRST_WORD);
    expect(done).toHaveBeenCalledWith('heard', []);
  });
});

describe('the way the listening ends', () => {
  it('says when the microphone is closed: the haptic of the verdict waits for it (D78, D64)', async () => {
    const voice = fakeEngine();
    let closeMicrophone: () => void = () => undefined;
    (voice.engine.stop as jest.Mock).mockImplementationOnce(
      () => new Promise<void>((resolve) => (closeMicrophone = resolve)),
    );
    const { done, closings } = await listen(voice);
    voice.show({ voice: true });
    voice.say(EXPECTED);
    // The verdict is told at once, the microphone still closing.
    expect(done).toHaveBeenCalledTimes(1);
    let closed = false;
    void closings[0]!.then(() => (closed = true));
    await Promise.resolve();
    expect(closed).toBe(false);
    closeMicrophone();
    await Promise.resolve();
    await Promise.resolve();
    expect(closed).toBe(true);
  });

  it('settles the closing even when the microphone fails to close', async () => {
    const voice = fakeEngine();
    (voice.engine.stop as jest.Mock).mockRejectedValueOnce(new Error('busy'));
    const { closings } = await listen(voice);
    voice.say(EXPECTED);
    await expect(closings[0]).resolves.toBeUndefined();
  });

  it('says the microphone is refused, without starting the engine', async () => {
    const voice = fakeEngine({ permission: 'denied' });
    const { done } = await listen(voice);
    expect(done).toHaveBeenCalledWith('denied', []);
    expect(voice.engine.start).not.toHaveBeenCalled();
  });

  it('says it failed when the engine cannot start', async () => {
    const voice = fakeEngine();
    (voice.engine.start as jest.Mock).mockRejectedValueOnce(new Error('no model'));
    const { done } = await listen(voice);
    expect(done).toHaveBeenCalledWith('failed', []);
  });

  it('says it failed when the engine breaks, with what was heard', async () => {
    const voice = fakeEngine();
    const { done } = await listen(voice);
    voice.say(['مالك']);
    voice.end('failed');
    expect(done).toHaveBeenCalledWith('failed', ['مالك']);
  });

  it('finish by hand judges what was heard; cancel gives no verdict; either is told once only', async () => {
    const voice = fakeEngine();
    const first = await listen(voice);
    voice.say(['مالك']);
    first.listening.finish();
    first.listening.finish();
    voice.end('finished');
    expect(first.done).toHaveBeenCalledTimes(1);
    expect(first.done).toHaveBeenCalledWith('heard', ['مالك']);

    const other = fakeEngine();
    const second = await listen(other);
    second.listening.cancel();
    other.say(EXPECTED);
    jest.advanceTimersByTime(FIRST_WORD);
    expect(second.done).not.toHaveBeenCalled();
    expect(other.engine.stop).toHaveBeenCalled();
  });
});
