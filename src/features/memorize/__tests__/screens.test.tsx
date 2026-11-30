/**
 * The memorization screens (docs/design/le-prof, approved 27 November 2026): the section of the
 * Coran tab, the path, a round, and the recital by heart with its red word and its end.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import imlaei from '../../../../assets/data/verses/imlaei.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { splitVerseWords } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { createRecitalScenarioEngine } from '@/features/listening/simulated/scenarios';

import { MemorizeSection } from '../memorize-section';
import { PathScreen } from '../path-screen';
import { RecitalScreen } from '../recital-screen';
import { RoundScreen } from '../round-screen';
import { buildRound } from '../rounds';
import type { SurahTexts } from '../use-surah-texts';
import { MEMORIZE_SCREEN_CONFIG } from '../config';
import type { MicrophonePermission, SpeechEngine } from '@/domain/listening';

const U = uthmani as unknown as Record<string, string[]>;
const I = imlaei as unknown as Record<string, string[]>;
function textsOf(surah: number): SurahTexts {
  const heardVerses = (I[String(surah)] ?? []).map((verse) => splitVerseWords(verse));
  return {
    uthmani: { surah, verses: U[String(surah)] ?? [] },
    heardWords: heardVerses.flat(),
    heardVerses,
    elsewhere: (U[String(surah + 1)] ?? []).slice(0, 5).flatMap((verse) => splitVerseWords(verse)),
  };
}

async function play(milliseconds: number) {
  await act(async () => {
    jest.advanceTimersByTime(milliseconds);
    await Promise.resolve();
  });
}

beforeEach(async () => {
  await showLanguage('fr');
});
afterEach(() => jest.useRealTimers());

describe('the section "Mémoriser" of the Coran tab', () => {
  it('says what it is and opens the choice of a surah', async () => {
    const onOpen = jest.fn();
    await render(<MemorizeSection onOpen={onOpen} onResume={() => undefined} />);
    expect(screen.getByText('Mémoriser')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Choisir une sourate' }));
    expect(onOpen).toHaveBeenCalled();
  });
});

describe('the path of a surah', () => {
  it('opens with reading only: the next steps say when they open', async () => {
    await render(<PathScreen surah={113} onOpenStep={() => undefined} onLeave={() => undefined} />);
    expect(screen.getByTestId('memorize-step-read')).not.toBeDisabled();
    expect(screen.getByTestId('memorize-step-gaps')).toBeDisabled();
    expect(screen.getAllByText('S’ouvre à 80 % de l’étape d’avant').length).toBeGreaterThan(0);
  });
});

describe('a round of gaps', () => {
  it('writes the right word into its place and says it is right', async () => {
    jest.useFakeTimers();
    const texts = textsOf(1);
    await render(
      <RoundScreen
        step="gaps"
        title="Al-Fatiha"
        texts={texts}
        seed={31}
        createVoiceEngine={() => null}
        onScore={() => undefined}
        onLeave={() => undefined}
      />,
    );
    expect(screen.getByText('Quel mot manque ?')).toBeOnTheScreen();
    const first = buildRound('gaps', texts.uthmani, 31, texts.elsewhere)[0];
    if (first?.kind !== 'gap') throw new Error('a gap first');
    await fireEvent.press(screen.getByTestId(`memorize-choice-${first.answer}`));
    expect(screen.getByText('Juste')).toBeOnTheScreen();
  });

  it('says when the voice is not there and offers the choices (no dead end)', async () => {
    await render(
      <RoundScreen
        step="continue"
        title="Al-Fatiha"
        texts={textsOf(1)}
        seed={31}
        createVoiceEngine={() => null}
        onScore={() => undefined}
        onLeave={() => undefined}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Dire la suite' }));
    expect(
      screen.getByText('La voix n’est pas disponible ici. Choisis la suite :'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('memorize-choice-0')).toBeOnTheScreen();
  });
});

/**
 * A speech engine as the phone's is on a first tap: the microphone may need asking, and `start`
 * waits for the voice model (seconds on an iPhone 13) until the test lets it go.
 */
function slowEngine(permission: MicrophonePermission = 'granted') {
  const words = new Set<(heard: readonly string[]) => void>();
  let ready: () => void = () => undefined;
  const engine: SpeechEngine = {
    getMicrophonePermission: async () => permission,
    requestMicrophonePermission: async () => permission,
    start: jest.fn(() => new Promise<void>((resolve) => (ready = resolve))),
    stop: jest.fn(async () => undefined),
    onLevel: () => () => undefined,
    onWords: (listener) => {
      words.add(listener);
      return () => words.delete(listener);
    },
    onEnd: () => () => undefined,
  };
  return {
    engine,
    modelLoaded: () => ready(),
    say: (heard: readonly string[]) => words.forEach((listener) => listener(heard)),
  };
}

function continueRound(createVoiceEngine: () => SpeechEngine | null) {
  return render(
    <RoundScreen
      step="continue"
      title="Al-Fatiha"
      texts={textsOf(1)}
      seed={31}
      createVoiceEngine={createVoiceEngine}
      onScore={() => undefined}
      onLeave={() => undefined}
    />,
  );
}

describe('« Dire la suite » never goes dead (device report, iPhone 13, 28 November 2026)', () => {
  it('shows the microphone opening, then listening, and a second tap ends the listening', async () => {
    jest.useFakeTimers();
    const voice = slowEngine();
    await continueRound(() => voice.engine);
    await fireEvent.press(screen.getByRole('button', { name: 'Dire la suite' }));
    await play(0);
    // The model is still loading: the button says so and is busy, not silently inert.
    const opening = screen.getByRole('button', { name: 'Ouverture du micro…' });
    expect(opening).toBeBusy();
    // The way out stays there the whole time.
    expect(screen.getByRole('button', { name: 'Choisir parmi les réponses' })).toBeOnTheScreen();
    await act(async () => voice.modelLoaded());
    await play(0);
    expect(screen.getByText('J’écoute… dis la suite du verset.')).toBeOnTheScreen();
    // Tapping again is never ignored: it ends the listening and judges what was heard (nothing).
    await fireEvent.press(screen.getByRole('button', { name: 'Terminer' }));
    expect(voice.engine.stop).toHaveBeenCalled();
    expect(screen.getByText('Je n’ai pas bien entendu. Choisis la suite :')).toBeOnTheScreen();
    expect(screen.getByTestId('memorize-choice-0')).toBeOnTheScreen();
  });

  it('says calmly that the microphone is refused, and offers the choices', async () => {
    jest.useFakeTimers();
    const voice = slowEngine('denied');
    await continueRound(() => voice.engine);
    await fireEvent.press(screen.getByRole('button', { name: 'Dire la suite' }));
    await play(0);
    expect(
      screen.getByText(
        'Le micro n’est pas autorisé : tu peux l’autoriser dans les Réglages. Choisis la suite :',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('memorize-choice-0')).toBeOnTheScreen();
    expect(voice.engine.start).not.toHaveBeenCalled();
  });

  it('does not listen forever when nothing is heard: it offers the choices', async () => {
    jest.useFakeTimers();
    const voice = slowEngine();
    await continueRound(() => voice.engine);
    await fireEvent.press(screen.getByRole('button', { name: 'Dire la suite' }));
    await play(0);
    await act(async () => voice.modelLoaded());
    await play(MEMORIZE_SCREEN_CONFIG.spokenAnswerFirstWordMs);
    expect(screen.getByText('Je n’ai pas bien entendu. Choisis la suite :')).toBeOnTheScreen();
    expect(screen.getByTestId('memorize-choice-0')).toBeOnTheScreen();
  });

  it('says « Juste » as soon as the words said make the answer right, without waiting for a silence (D78)', async () => {
    jest.useFakeTimers();
    const voice = slowEngine();
    const texts = textsOf(1);
    const [first] = buildRound('continue', texts.uthmani, 31, texts.elsewhere);
    if (first?.kind !== 'continuation') throw new Error('a continuation was expected');
    const said = (texts.heardVerses[first.verse - 1] ?? []).slice(
      first.shown.length,
      first.shown.length + first.rest.length,
    );
    await continueRound(() => voice.engine);
    await fireEvent.press(screen.getByRole('button', { name: 'Dire la suite' }));
    await play(0);
    await act(async () => voice.modelLoaded());
    await play(0);
    await act(async () => voice.say(said));
    expect(screen.getByText('Juste')).toBeOnTheScreen();
    expect(voice.engine.stop).toHaveBeenCalled();
  });

  it('choosing among the answers while it listens closes the microphone', async () => {
    jest.useFakeTimers();
    const voice = slowEngine();
    await continueRound(() => voice.engine);
    await fireEvent.press(screen.getByRole('button', { name: 'Dire la suite' }));
    await play(0);
    await act(async () => voice.modelLoaded());
    await play(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Choisir parmi les réponses' }));
    expect(voice.engine.stop).toHaveBeenCalled();
    expect(screen.getByTestId('memorize-choice-0')).toBeOnTheScreen();
    expect(screen.queryByText('J’écoute… dis la suite du verset.')).toBeNull();
  });
});

describe('the recital by heart', () => {
  it('turns the slip red with "Redis ce mot", goes on, and ends with the score and no watering', async () => {
    jest.useFakeTimers();
    const texts = textsOf(1);
    const onScore = jest.fn();
    await render(
      <RecitalScreen
        title="Al-Fatiha"
        texts={texts}
        createEngine={() => createRecitalScenarioEngine(texts.heardWords, true)}
        onScore={onScore}
        onReview={() => undefined}
        onLeave={() => undefined}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer' }));
    let sawRed = false;
    for (let step = 0; step < 80 && screen.queryByTestId('memorize-end') === null; step += 1) {
      await play(500);
      if (screen.queryByTestId('memorize-say-again') !== null) sawRed = true;
    }
    expect(sawRed).toBe(true);
    expect(screen.getByTestId('memorize-end')).toBeOnTheScreen();
    expect(screen.getByText('28 mots sur 29')).toBeOnTheScreen();
    expect(screen.getByText('Repris')).toBeOnTheScreen();
    expect(screen.queryByText(/arros/)).toBeNull();
    expect(onScore).toHaveBeenCalledWith(28 / 29);
  }, 120_000);

  it('writes its word counter as one isolated left-to-right run, so Arabic does not read "/29 3"', async () => {
    jest.useFakeTimers();
    const texts = textsOf(1);
    await render(
      <RecitalScreen
        title="Al-Fatiha"
        texts={texts}
        createEngine={() => createRecitalScenarioEngine(texts.heardWords, true)}
        onScore={() => undefined}
        onReview={() => undefined}
        onLeave={() => undefined}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer' }));
    expect(screen.getByText(/^\u2066\d+\/29\u2069$/)).toBeOnTheScreen();
  });

  it('says when the phone has no speech engine, with a way back', async () => {
    const onLeave = jest.fn();
    await render(
      <RecitalScreen
        title="Al-Fatiha"
        texts={textsOf(1)}
        createEngine={() => null}
        onScore={() => undefined}
        onReview={() => undefined}
        onLeave={onLeave}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer' }));
    expect(screen.getByTestId('memorize-recital-unavailable')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retour au chemin' }));
    expect(onLeave).toHaveBeenCalled();
  });
});

describe('in Arabic', () => {
  it('names the section الحفظ and uses the plain form when the gender is not said', async () => {
    await showLanguage('ar');
    await render(<MemorizeSection onOpen={() => undefined} onResume={() => undefined} />);
    expect(screen.getByText('الحفظ')).toBeOnTheScreen();
    expect(screen.getByText('اختر سورة')).toBeOnTheScreen();
  });
});
