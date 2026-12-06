/**
 * The success haptic of a right answer said aloud (D78): every haptic is muted while the
 * microphone is open (`silenceWhileListening` holds the `microphone` suppression until `stop` is
 * done; `deviceFeedback.haptic` drops what comes meanwhile). The verdict closes the microphone, so
 * its haptic must wait for the close, or it is never felt.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import imlaei from '../../../../assets/data/verses/imlaei.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { appSuppression } from '@/data/feedback';
import { silenceWhileListening } from '@/data/speech/microphone-silence';
import type { SpeechEngine } from '@/domain/listening';
import { splitVerseWords } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { RoundScreen } from '../round-screen';
import { buildRound } from '../rounds';
import type { SurahTexts } from '../use-surah-texts';

/** Each haptic asked, with whether the app's feedback was muted at that moment. */
const felt: { kind: string; muted: boolean }[] = [];
jest.mock('@/features/feedback', () => ({
  playHaptic: (kind: string) => {
    // Required lazily: the mock factory runs before the imports above.
    const { appSuppression: suppression } =
      jest.requireActual<typeof import('@/data/feedback')>('@/data/feedback');
    felt.push({ kind, muted: suppression.isSuppressed() });
  },
}));

const U = uthmani as unknown as Record<string, string[]>;
const I = imlaei as unknown as Record<string, string[]>;
const heardVerses = (I['1'] ?? []).map((verse) => splitVerseWords(verse));
const texts: SurahTexts = {
  uthmani: { surah: 1, verses: U['1'] ?? [] },
  basmala: null,
  heardWords: heardVerses.flat(),
  heardVerses,
  elsewhere: (U['2'] ?? []).slice(0, 5).flatMap((verse) => splitVerseWords(verse)),
};

/** The phone's engine as the app wraps it: the microphone closes a moment after `stop`. */
function phoneEngine() {
  const words = new Set<(heard: readonly string[]) => void>();
  const engine: SpeechEngine = {
    getMicrophonePermission: async () => 'granted',
    requestMicrophonePermission: async () => 'granted',
    start: async () => undefined,
    stop: () => new Promise<void>((resolve) => setTimeout(resolve, 50)),
    onLevel: () => () => undefined,
    onWords: (listener) => {
      words.add(listener);
      return () => words.delete(listener);
    },
    onEnd: () => () => undefined,
  };
  return {
    engine: silenceWhileListening(engine, appSuppression),
    say: (heard: readonly string[]) => words.forEach((listener) => listener(heard)),
  };
}

async function play(milliseconds: number) {
  await act(async () => {
    jest.advanceTimersByTime(milliseconds);
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(async () => {
  felt.length = 0;
  await showLanguage('fr');
});
afterEach(() => jest.useRealTimers());

it('feels the success of a right answer said aloud once the microphone is closed, never muted', async () => {
  jest.useFakeTimers();
  const voice = phoneEngine();
  const [first] = buildRound('continue', texts.uthmani, 31, texts.elsewhere);
  if (first?.kind !== 'continuation') throw new Error('a continuation was expected');
  const said = (texts.heardVerses[first.verse - 1] ?? []).slice(
    first.shown.length,
    first.shown.length + first.rest.length,
  );
  await render(
    <RoundScreen
      step="continue"
      title="Al-Fatiha"
      texts={texts}
      seed={31}
      createVoiceEngine={() => voice.engine}
      onScore={() => undefined}
      onLeave={() => undefined}
    />,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Dire la suite' }));
  await play(0);
  expect(appSuppression.isSuppressed()).toBe(true);
  await act(async () => voice.say(said));
  // The verdict is shown at once…
  expect(screen.getByText('Juste')).toBeOnTheScreen();
  // …and felt once the microphone has closed, not before.
  expect(felt).toEqual([]);
  await play(50);
  expect(felt).toEqual([{ kind: 'success', muted: false }]);
});
