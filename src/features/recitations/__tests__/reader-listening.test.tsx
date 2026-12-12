/**
 * « Écouter » in the reader (D103), on a session made of fakes (no sound can be played here): the
 * first time the reciters open, then the voice starts from the page; the listening bar takes the
 * bar's place; the word said lies in the pool of light and the other words keep their ink; the
 * voice counts no page (D82); offline, the bubble says what is missing.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { loadSurahTimings } from '@/data/audio';
import { quranRepository, quranStructure } from '@/data/quran';
import { requiredReadingSeconds } from '@/domain/khatm';
import { splitVerseWords } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { READER_CONFIG } from '@/features/reader/config';
import { ReaderScreen } from '@/features/reader/reader-screen';
import { forgetReadingProgress } from '@/features/reader/reading-memory';
import { useReader } from '@/features/reader/use-reader';
import type { RecitationFollow } from '@/features/reader/use-recitation-follow';
import { useScriptTexts } from '@/features/reader/use-script-texts';
import { AppStoreProvider, type AppStore } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { fadedColor, palette, readerShapes } from '@/ui/tokens';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { isSessionActive } from '../recitation-controller';
import { replaceRecitationController, useRecitationSnapshot } from '../shared-controller';
import { fakeController } from '../test-support/fakes';
import { useReaderRecitation } from '../use-reader-recitation';

jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  impactAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/reader/feedback-events', () => ({ playFeedback: jest.fn() }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const WIDTH = 390;
const HEIGHT = 700;
const SECOND = 1000;
let now = 0;
const clock = () => new Date('2026-11-24T10:00:00');

const IDLE_FOLLOW: RecitationFollow = {
  status: 'idle',
  track: [],
  state: { next: 0, current: null, reread: null, misheard: false, recent: [], sinceMatch: 0 },
  target: null,
  rereadWord: null,
  subscribeToLevel: null,
  isHearing: false,
  heardWords: [],
  failure: null,
  start: jest.fn(),
  stop: jest.fn(),
  recap: null,
  dismissRecap: jest.fn(),
};

function Reader({ page }: { page: number }) {
  const listening = useRecitationSnapshot();
  const { model, actions } = useReader(page, {
    monotonicClock: () => now,
    clock,
    isReadingTimeHeld: isSessionActive(listening.session),
  });
  const texts = useScriptTexts(model.script);
  const uthmani = useScriptTexts('uthmani');
  const recitation = useReaderRecitation({
    page: model.page,
    surah: model.surah,
    script: model.script,
    uthmaniTextOf: uthmani.status === 'ready' ? uthmani.textOf : null,
  });
  return (
    <ReaderScreen
      model={model}
      actions={actions}
      fontStatus="ready"
      texts={texts}
      openContents={jest.fn()}
      close={jest.fn()}
      follow={IDLE_FOLLOW}
      recitation={recitation}
    />
  );
}

async function openReader(store: AppStore, page: number) {
  const view = await render(
    <AppStoreProvider store={store}>
      <Reader page={page} />
    </AppStoreProvider>,
  );
  await waitFor(() => expect(screen.getByTestId(`page-section-${page}`)).toBeOnTheScreen());
  return view;
}

async function showWholePage(page: number) {
  await fireEvent(screen.getByTestId(`page-cell-${page}`), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: HEIGHT - 100 } },
  });
  await fireEvent(screen.getByTestId(`page-${page}-segment-0`), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: HEIGHT - 100 } },
  });
  await scrollTo(0);
}

async function scrollTo(top: number) {
  await fireEvent.scroll(screen.getByTestId('reader-scroll'), {
    nativeEvent: {
      contentOffset: { x: 0, y: top },
      layoutMeasurement: { width: WIDTH, height: HEIGHT },
      contentSize: { width: WIDTH, height: 100_000 },
    },
  });
}

let fake: ReturnType<typeof fakeController>;

beforeEach(async () => {
  now = 0;
  mockPush.mockClear();
  forgetReadingProgress();
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  setDeviceConditions();
  fake = fakeController();
  replaceRecitationController(fake.controller);
  await showLanguage('fr');
});

afterEach(async () => {
  replaceRecitationController(null);
  await resetDeviceConditions();
});

const listenButton = () => screen.getByRole('button', { name: 'Écouter un récitant' });

describe('« Écouter » in the reader', () => {
  it('says what it does, no longer « Bientôt »', async () => {
    await openReader(createTestAppStore(), 245);
    expect(listenButton()).toHaveProp('accessibilityHint', 'Un récitant lit la page à voix haute');
  });

  it('the first time, opens the choice of a reciter, with the verse to start from', async () => {
    await openReader(createTestAppStore(), 245);
    await fireEvent.press(listenButton());
    const first = quranStructure.firstVerseOfPage(245);
    expect(mockPush).toHaveBeenCalledWith(
      `/listen?view=reciters&from=${first.surah}:${first.verse}`,
    );
    expect(fake.player.calls).toEqual([]);
  });

  it('then plays from the page, and the listening bar takes the place of the bar', async () => {
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(createTestAppStore(), 245);
    await fireEvent.press(listenButton());
    const first = quranStructure.firstVerseOfPage(245);
    const file = `${String(first.surah).padStart(3, '0')}${String(first.verse).padStart(3, '0')}`;
    expect(fake.player.calls).toContain(
      `load https://everyayah.com/data/Alafasy_128kbps/${file}.mp3`,
    );
    expect(screen.getByTestId('listening-bar')).toBeOnTheScreen();
    expect(screen.queryByTestId('reader-bottom-bar', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('Mishary Rashid Alafasy')).toBeOnTheScreen();
    expect(screen.getByTestId('listening-bar-where')).toHaveTextContent(
      `Yusuf, verset ${first.verse}`,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Verset suivant' }));
    expect(fake.player.calls).toContain(
      `load https://everyayah.com/data/Alafasy_128kbps/${file.slice(0, 3)}${String(first.verse + 1).padStart(3, '0')}.mp3`,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
    expect(fake.controller.getSnapshot().session.phase).toBe('paused');
    await fireEvent.press(screen.getByRole('button', { name: /^Mishary Rashid Alafasy\./ }));
    expect(mockPush).toHaveBeenCalledWith('/listen?view=player');
  });

  it('lies in the leather binding (D148): no glass, the transport first, the gold play button', async () => {
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(createTestAppStore(), 245);
    await fireEvent.press(listenButton());
    const bar = screen.getByTestId('listening-bar');
    expect(screen.getByTestId('reader-binding-row')).toContainElement(bar);
    expect(styleOf(bar).backgroundColor).toBeUndefined();
    // On the leather the transport comes first and the reciter's name closes the row (mockup).
    const pieces = bar.children.map((child) =>
      typeof child === 'string' ? child : child.props.testID,
    );
    expect(pieces[0]).toBe('listening-bar-transport');
    // The play button is tooled gold on the leather, not the green of the glass bar.
    const play = styleOf(screen.getByRole('button', { name: 'Pause' }));
    expect(play.borderWidth).toBe(readerShapes.mushaf.reciteRule);
    expect(play.backgroundColor).toBe(
      fadedColor(palette.goldInk.dark, readerShapes.mushaf.reciteWash),
    );
  });

  it('lights the word the reciter says, and leaves every other word in its ink', async () => {
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(createTestAppStore(), 245);
    const verse = quranStructure.firstVerseOfPage(245);
    await act(async () => fake.controller.listenFrom(verse));
    const timings = loadSurahTimings('mishary-alafasy', 12, 111);
    const runs = timings?.verses[verse.verse - 1] ?? [];
    const run = runs[1]!;
    await act(async () =>
      fake.player.status({ positionMs: run.startMs + 1, durationMs: 9000, finished: false }),
    );
    const id = `verse-${verse.surah}:${verse.verse}`;
    expect(styleOf(screen.getByTestId(`${id}-word-${run.firstWord - 1}`))).toMatchObject({
      textShadowColor: palette.followNowLight.light,
    });
    // A word beyond the wake of the recitation keeps its own ink, with no light at all (D146).
    const other = run.lastWord + READER_CONFIG.recitedLight.trailShares.length + 1;
    expect(styleOf(screen.getByTestId(`${id}-word-${other}`)).textShadowColor).toBeUndefined();
    expect(styleOf(screen.getByTestId(`${id}-word-${other}`)).color).toBeUndefined();
  });

  // D144: at the start of a verse the owner saw the whole verse light up; now the light waits on
  // the first word.
  it('at the start of a verse, lights its first word and not the whole verse', async () => {
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(createTestAppStore(), 245);
    const verse = quranStructure.firstVerseOfPage(245);
    await act(async () => fake.controller.listenFrom(verse));
    await act(async () => fake.player.status({ positionMs: 0, durationMs: 9000, finished: false }));
    const id = `verse-${verse.surah}:${verse.verse}`;
    expect(styleOf(screen.getByTestId(id)).textShadowColor).toBeUndefined();
    expect(styleOf(screen.getByTestId(`${id}-word-0`))).toMatchObject({
      textShadowColor: palette.followNowLight.light,
    });
    // The words to come keep their ink and take no light: the Quran is never greyed (D103).
    expect(styleOf(screen.getByTestId(`${id}-word-1`)).textShadowColor).toBeUndefined();
  });

  // D145, the 61 verses of the simple spelling: 2:77 shows « أَو لَا » where the timings count one
  // word. The pool of light covers both words, and the word after them keeps its place.
  it('in the simple script, lights both words of a word the timings count as one', async () => {
    const ref = { surah: 2, verse: 77 };
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(
      createTestAppStore({ settings: { readerScript: 'imlaei' } }),
      quranStructure.pageOfVerse(ref),
    );
    await act(async () => fake.controller.listenFrom(ref));
    const runs = loadSurahTimings('mishary-alafasy', ref.surah, 286)?.verses[ref.verse - 1] ?? [];
    const lit = palette.followNowLight.light;
    const [trail1, trail2] = READER_CONFIG.recitedLight.trailShares;
    await act(async () =>
      fake.player.status({ positionMs: runs[0]!.startMs + 1, durationMs: 9000, finished: false }),
    );
    const id = `verse-${ref.surah}:${ref.verse}`;
    expect(styleOf(screen.getByTestId(`${id}-word-0`))).toMatchObject({ textShadowColor: lit });
    expect(styleOf(screen.getByTestId(`${id}-word-1`))).toMatchObject({ textShadowColor: lit });
    expect(styleOf(screen.getByTestId(`${id}-word-2`)).textShadowColor).toBeUndefined();
    await act(async () =>
      fake.player.status({ positionMs: runs[1]!.startMs + 1, durationMs: 9000, finished: false }),
    );
    expect(styleOf(screen.getByTestId(`${id}-word-2`))).toMatchObject({ textShadowColor: lit });
    // The two words of the one said before keep its wake, weaker each step (D146).
    expect(styleOf(screen.getByTestId(`${id}-word-1`)).textShadowColor).toBe(
      fadedColor(lit, trail1!),
    );
    expect(styleOf(screen.getByTestId(`${id}-word-0`)).textShadowColor).toBe(
      fadedColor(lit, trail2!),
    );
  });

  // D145, the three verses of the Uthmani shown: 36:22 shows « وَمَالِيَ » where the timings count
  // « وَما » then « لِىَ ». Both light that one word, and the next word is not skipped.
  it('in the Uthmani shown, lights one word for two words of the timings', async () => {
    const ref = { surah: 36, verse: 22 };
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(createTestAppStore(), quranStructure.pageOfVerse(ref));
    await act(async () => fake.controller.listenFrom(ref));
    const runs = loadSurahTimings('mishary-alafasy', ref.surah, 83)?.verses[ref.verse - 1] ?? [];
    const lit = palette.followNowLight.light;
    const id = `verse-${ref.surah}:${ref.verse}`;
    for (const run of [runs[0]!, runs[1]!]) {
      await act(async () =>
        fake.player.status({ positionMs: run.startMs + 1, durationMs: 9000, finished: false }),
      );
      expect(styleOf(screen.getByTestId(`${id}-word-0`))).toMatchObject({ textShadowColor: lit });
      expect(styleOf(screen.getByTestId(`${id}-word-1`)).textShadowColor).toBeUndefined();
    }
    await act(async () =>
      fake.player.status({ positionMs: runs[2]!.startMs + 1, durationMs: 9000, finished: false }),
    );
    expect(styleOf(screen.getByTestId(`${id}-word-1`))).toMatchObject({ textShadowColor: lit });
    // The word said before keeps the wake of the light, not the light itself (D146).
    const [trail1] = READER_CONFIG.recitedLight.trailShares;
    expect(styleOf(screen.getByTestId(`${id}-word-0`)).textShadowColor).toBe(
      fadedColor(lit, trail1!),
    );
  });

  it('counts no page while a reciter is heard (D82), and counts again after', async () => {
    const store = createTestAppStore();
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(store, 10);
    await act(async () => fake.controller.listenFrom(quranStructure.firstVerseOfPage(10)));
    await showWholePage(10);
    const first = quranStructure.firstVerseOfPage(10);
    const last = quranStructure.lastVerseOfPage(10);
    const verses = await quranRepository.getSurahVerses(first.surah);
    const words = verses
      .filter((verse) => verse.verse >= first.verse && verse.verse <= last.verse)
      .reduce((total, verse) => total + splitVerseWords(verse.text).length, 0);
    const asked = requiredReadingSeconds(words, READER_CONFIG.readingTime);
    now += (asked + 5) * SECOND;
    await scrollTo(1);
    expect(store.getState().journal).toEqual([]);
    await act(async () => fake.controller.stop());
    now += (asked + 5) * SECOND;
    await scrollTo(0);
    expect(store.getState().journal.map((entry) => entry.page)).toEqual([10]);
  });

  it('offline, the bubble says the surah is not downloaded and leads to the downloads', async () => {
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(createTestAppStore(), 245);
    await fireEvent.press(listenButton());
    await act(async () =>
      fake.player.status({ positionMs: 0, durationMs: 0, finished: false, error: 'offline' }),
    );
    expect(screen.getByTestId('listening-offline-text')).toHaveTextContent(
      'Hors connexion. Yusuf n’est pas téléchargée pour ce récitant.',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Voir les téléchargements' }));
    expect(mockPush).toHaveBeenCalledWith('/listen?view=downloads');
  });

  it('during « Répéter », counts the listens and says « À toi » in the silence', async () => {
    fake.controller.chooseReciter('mishary-alafasy');
    await openReader(createTestAppStore(), 245);
    await act(async () =>
      fake.controller.startRepeat({
        from: { surah: 12, verse: 80 },
        to: { surah: 12, verse: 81 },
        timesPerVerse: 3,
        passes: 2,
      }),
    );
    expect(screen.getByTestId('listening-bar-where')).toHaveTextContent(
      'Verset 80, écoute 1 sur 3',
    );
    expect(screen.getByTestId('listening-bar-repeat-badge')).toHaveTextContent('3');
    expect(screen.queryByRole('button', { name: 'Verset suivant' })).toBeNull();
    await act(async () => fake.player.finish(6000));
    expect(screen.getByText('À toi : redis le verset')).toBeOnTheScreen();
    expect(screen.getByTestId('listening-bar-thread')).toBeOnTheScreen();
  });

  it('leaving the reader stops the voice', async () => {
    fake.controller.chooseReciter('mishary-alafasy');
    const view = await openReader(createTestAppStore(), 245);
    await fireEvent.press(listenButton());
    await view.unmount();
    expect(fake.controller.getSnapshot().session).toEqual({ phase: 'idle' });
  });
});
