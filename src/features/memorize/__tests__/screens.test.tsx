/**
 * The memorization screens (docs/design/le-prof, approved 27 November 2026): the section of the
 * Coran tab, the path, a round, and the recital by heart with its red word and its end.
 */
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import imlaei from '../../../../assets/data/verses/imlaei.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { splitVerseWords } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { createRecitalScenarioEngine } from '@/features/listening/simulated/scenarios';

import { MemorizeShortcut } from '../memorize-section';
import { PathScreen } from '../path-screen';
import { useMemorizeProgress } from '../progress-store';
import { RecitalScreen } from '../recital-screen';
import { RoundScreen } from '../round-screen';
import { buildRound } from '../rounds';
import type { SurahTexts } from '../use-surah-texts';
import { MEMORIZE_SCREEN_CONFIG } from '../config';
import type { MicrophonePermission, SpeechEngine } from '@/domain/listening';
import {
  LARGEST_FONT_SCALE,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
} from '@/ui/test-support/environment';
import { textStyles } from '@/ui';

const U = uthmani as unknown as Record<string, string[]>;
const I = imlaei as unknown as Record<string, string[]>;
function textsOf(surah: number): SurahTexts {
  const heardVerses = (I[String(surah)] ?? []).map((verse) => splitVerseWords(verse));
  return {
    uthmani: { surah, verses: U[String(surah)] ?? [] },
    basmala: surah === 1 || surah === 9 ? null : (U['1']?.[0] ?? null),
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

describe('the shortcut "Mémoriser" of the Coran tab (refonte 6.1)', () => {
  it('names itself and opens the choice of a surah', async () => {
    const onOpen = jest.fn();
    await render(<MemorizeShortcut onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: /^Mémoriser/ }));
    expect(onOpen).toHaveBeenCalled();
  });
});

describe('the shortcut "Mémoriser" says where the person is', () => {
  it('says what it does before a surah is under way (D114), for VoiceOver too, and no step yet', async () => {
    await render(<MemorizeShortcut onOpen={() => undefined} />);
    const sentence = 'Apprends une sourate par cœur, pas à pas, jusqu’à la réciter de mémoire.';
    expect(screen.getByText(sentence)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: `Mémoriser, ${sentence}` })).toBeOnTheScreen();
    expect(screen.queryByText(/étape/)).toBeNull();
  });

  it('shows the whole sentence at any text size: it is not cut at two lines', async () => {
    await render(<MemorizeShortcut onOpen={() => undefined} />);
    const detail = screen.getByTestId('memorize-section-detail');
    expect(detail.props.numberOfLines).toBeUndefined();
  });

  it('says what it does in English and in Arabic, the plain form while the gender is not said', async () => {
    await showLanguage('en');
    await render(<MemorizeShortcut onOpen={() => undefined} />);
    expect(
      screen.getByText(
        'Learn a surah by heart, step by step, until you can recite it from memory.',
      ),
    ).toBeOnTheScreen();
    await showLanguage('ar');
    expect(screen.getByText('احفظ سورة خطوة خطوة حتى تتلوها غيبًا.')).toBeOnTheScreen();
  });

  it('gives its place to where the person is once a surah is under way: said once, not twice', async () => {
    const { result } = await renderHook(() => useMemorizeProgress());
    await act(async () => {
      result.current.record(67, 'read', 1);
    });
    await render(<MemorizeShortcut onOpen={() => undefined} />);
    expect(screen.queryByText(/Apprends une sourate par cœur/)).toBeNull();
    expect(screen.getByText(/Al-Mulk, étape/)).toBeOnTheScreen();
  });

  it('says the surah and its step, « Al-Mulk, étape 3 sur 5 », for VoiceOver too', async () => {
    const { result } = await renderHook(() => useMemorizeProgress());
    await act(async () => {
      result.current.record(67, 'read', 1);
      result.current.record(67, 'gaps', 0.9);
    });
    await render(<MemorizeShortcut onOpen={() => undefined} />);
    expect(screen.getByText('Al-Mulk, étape 3 sur 5')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Mémoriser, Al-Mulk, étape 3 sur 5' }),
    ).toBeOnTheScreen();
  });

  it('says it in English and in Arabic', async () => {
    // The progress of the test before is still there: Al-Mulk, three steps open.
    await showLanguage('en');
    await render(<MemorizeShortcut onOpen={() => undefined} />);
    expect(screen.getByText('Al-Mulk, step 3 of 5')).toBeOnTheScreen();
    await showLanguage('ar');
    expect(screen.getByText(/، الخطوة 3 من 5$/)).toBeOnTheScreen();
  });
});

describe('the path of a surah', () => {
  it('opens with reading only: the next steps say when they open', async () => {
    await render(<PathScreen surah={113} onOpenStep={() => undefined} onLeave={() => undefined} />);
    expect(screen.getByTestId('memorize-step-read')).not.toBeDisabled();
    expect(screen.getByTestId('memorize-step-gaps')).toBeDisabled();
    expect(screen.getAllByText('S’ouvre à 80 % de l’étape d’avant').length).toBeGreaterThan(0);
  });

  it('walks five steps on a thread of water that says where the path is, in words too (D96)', async () => {
    const { result } = await renderHook(() => useMemorizeProgress());
    await act(async () => {
      result.current.record(112, 'read', 1);
      result.current.record(112, 'gaps', 0.9);
    });
    await render(<PathScreen surah={112} onOpenStep={() => undefined} onLeave={() => undefined} />);
    expect(screen.getByRole('header', { name: 'Al-Ikhlas' })).toBeOnTheScreen();
    expect(screen.getByText('Étape\u00a03\u00a0sur\u00a05 : La suite')).toBeOnTheScreen();
    const thread = screen.getByTestId('memorize-path-thread');
    expect(thread).toHaveAccessibilityValue({ text: 'Étape\u00a03\u00a0sur\u00a05 : La suite' });
    expect(thread).toHaveProp('accessibilityLabel', 'Chemin de la sourate');
    // The steps done keep their best score; the step of the day carries the one button.
    expect(screen.getByText('100 %')).toBeOnTheScreen();
    expect(screen.getByText('90 %')).toBeOnTheScreen();
    expect(screen.getByTestId('memorize-path-continue')).toBeOnTheScreen();
    // Only the next closed step says when it opens; the last one says what it will be.
    expect(screen.getAllByText('S’ouvre à 80 % de l’étape d’avant')).toHaveLength(1);
    expect(screen.getByText('Une page blanche : récite, elle s’écrit.')).toBeOnTheScreen();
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
    // The listening bar of the mockup (planche-06): « J'écoute », and its round stop.
    expect(screen.getByTestId('memorize-listening')).toHaveTextContent(/J’écoute/);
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
    expect(screen.queryByTestId('memorize-listening')).toBeNull();
  });
});

/** The words in the mist are kept from VoiceOver: the queries must look at them anyway. */
const HIDDEN_TOO = { includeHiddenElements: true } as const;

describe('the verse in the middle, its rest in the mist (D96)', () => {
  it('names the verse under it and keeps the rest hidden, from the eyes and from VoiceOver', async () => {
    const texts = textsOf(1);
    const [first] = buildRound('continue', texts.uthmani, 31, texts.elsewhere);
    if (first?.kind !== 'continuation') throw new Error('a continuation was expected');
    await continueRound(() => null);
    expect(screen.getByText(`Al-Fatiha, verset ${first.verse}`)).toBeOnTheScreen();
    first.rest.forEach((_, index) => {
      expect(screen.getByTestId(`memorize-rest-${index}`, HIDDEN_TOO)).toHaveProp(
        'accessibilityElementsHidden',
        true,
      );
      expect(screen.getByTestId(`memorize-rest-${index}-mist`, HIDDEN_TOO)).toBeTruthy();
    });
  });

  it('lets each word said leave the mist at once, before any verdict, and all of them on « Juste »', async () => {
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
    await act(async () => voice.say(said.slice(0, 1)));
    expect(screen.getByTestId('memorize-rest-0', HIDDEN_TOO)).toHaveProp(
      'accessibilityElementsHidden',
      false,
    );
    expect(screen.getByTestId('memorize-rest-1', HIDDEN_TOO)).toHaveProp(
      'accessibilityElementsHidden',
      true,
    );
    expect(screen.queryByText('Juste')).toBeNull();
    await act(async () => voice.say(said));
    expect(screen.getByText('Juste')).toBeOnTheScreen();
    first.rest.forEach((_, index) => {
      expect(screen.getByTestId(`memorize-rest-${index}`, HIDDEN_TOO)).toHaveProp(
        'accessibilityElementsHidden',
        false,
      );
    });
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
    expect(screen.getByLabelText('28 mots sur 29')).toBeOnTheScreen();
    expect(screen.getByText('Repris')).toBeOnTheScreen();
    expect(screen.queryByText(/arros/)).toBeNull();
    expect(onScore).toHaveBeenCalledWith(28 / 29);
  }, 120_000);

  it('writes the words said by heart in the hero figure, which wraps rather than overflow at the largest text (D97)', async () => {
    jest.useFakeTimers();
    setDeviceConditions({ fontScale: LARGEST_FONT_SCALE });
    try {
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
      for (let step = 0; step < 80 && screen.queryByTestId('memorize-end') === null; step += 1) {
        await play(500);
      }
      const figure = screen.getByText('28');
      expect(styleOf(figure)).toMatchObject({ fontSize: textStyles.hero.fontSize });
      expect(textStyles.hero.fontSize).toBe(64);
      expect(figure.props.numberOfLines).toBeUndefined();
      expect(styleOf(screen.getByTestId('memorize-end-figure'))).toMatchObject({
        flexWrap: 'wrap',
      });
    } finally {
      await resetDeviceConditions();
    }
  }, 120_000);

  it('says in words how far the page is written, beside its thread of water (D96)', async () => {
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
    const counter = screen.getByText(/^\d+ mots sur 29$/);
    expect(screen.getByTestId('memorize-recital-thread')).toHaveAccessibilityValue({
      text: counter.props.children as string,
    });
  });

  it('ends on a page that writes itself: the count, the surah by heart, and the way back', async () => {
    jest.useFakeTimers();
    const texts = textsOf(112);
    await render(
      <RecitalScreen
        title="Al-Ikhlas"
        texts={texts}
        createEngine={() => createRecitalScenarioEngine(texts.heardWords, false)}
        onScore={() => undefined}
        onReview={() => undefined}
        onLeave={() => undefined}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer' }));
    for (let step = 0; step < 80 && screen.queryByTestId('memorize-end') === null; step += 1) {
      await play(500);
    }
    const total = texts.heardWords.length;
    expect(screen.getByLabelText(`${total} mots sur ${total}`)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Al-Ikhlas, de mémoire' })).toBeOnTheScreen();
    expect(screen.getByText('Rien à revoir. Tu la connais par cœur.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retour au chemin' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Réciter encore' })).toBeOnTheScreen();
  }, 120_000);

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
  it('names the shortcut الحفظ and uses the plain form when the gender is not said', async () => {
    await showLanguage('ar');
    await render(<MemorizeShortcut onOpen={() => undefined} />);
    expect(screen.getByRole('button', { name: /^الحفظ/ })).toHaveTextContent(/^احفظ/);
  });
});
