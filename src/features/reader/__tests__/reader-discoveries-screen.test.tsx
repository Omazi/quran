/**
 * What the reader says once, on the screen (D114; mockups `decouverte-tu-lis-l-arabe` and
 * `decouverte-voix`): the sheet « Tu lis l'arabe ? » laid on the real page at its first opening,
 * and the bubble on « Réciter » after the first page counted. In three languages, mirrored in
 * Arabic, for VoiceOver and with Reduce Motion.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { parseLocalDate } from '@/domain/shared/local-date';
import { createMemoryStorage } from '@/data/storage/memory-storage';
import { DiscoveryLogProvider } from '@/features/discoveries';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider, createDiscoveryLog, type AppSettings, type AppStore } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
} from '@/ui/test-support/environment';

import { READER_CONFIG } from '../config';
import { ReaderScreen } from '../reader-screen';
import { useReader } from '../use-reader';
import type { RecitationFollow } from '../use-recitation-follow';
import { useScriptTexts } from '../use-script-texts';

jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));

const { sheetDelayMs, chosenCloseMs, bubbleDelayMs, bubbleVisibleMs } = READER_CONFIG.discoveries;
const clock = () => new Date('2026-11-24T10:00:00');
const TODAY = parseLocalDate('2026-11-24');
const start = jest.fn();
const IDLE: RecitationFollow = {
  status: 'idle',
  track: [],
  state: { next: 0, current: null, reread: null, misheard: false, recent: [], sinceMatch: 0 },
  target: null,
  rereadWord: null,
  subscribeToLevel: null,
  isHearing: false,
  heardWords: [],
  failure: null,
  start,
  stop: jest.fn(),
  recap: null,
  dismissRecap: jest.fn(),
};

function Reader() {
  const { model, actions } = useReader(1, { monotonicClock: () => 0, clock });
  const texts = useScriptTexts(model.script);
  const uthmani = useScriptTexts('uthmani');
  return (
    <ReaderScreen
      model={model}
      actions={actions}
      fontStatus="ready"
      texts={texts}
      openContents={jest.fn()}
      close={jest.fn()}
      follow={IDLE}
      uthmaniTextOf={uthmani.status === 'ready' ? uthmani.textOf : null}
    />
  );
}

interface Opened {
  readonly store: AppStore;
  readonly storage: ReturnType<typeof createMemoryStorage>;
}

/** Opens the reader on page 1, with what the device remembers (`storage`) and the settings given. */
async function openReader(
  settings: Partial<AppSettings> = {},
  storage = createMemoryStorage(),
): Promise<Opened> {
  const store = createTestAppStore({ settings: { onboardingCompleted: true, ...settings } });
  await render(
    <AppStoreProvider store={store}>
      <DiscoveryLogProvider log={createDiscoveryLog(storage)}>
        <Reader />
      </DiscoveryLogProvider>
    </AppStoreProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('page-section-1')).toBeOnTheScreen());
  return { store, storage };
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
  });
}

/** The person has read a page: what the store holds once one has counted. */
async function aPageCounts(store: AppStore) {
  await act(async () => {
    store.getState().recordPageRead({ page: 1, date: TODAY });
  });
}

async function remember(
  storage: Opened['storage'],
  ...names: Parameters<ReturnType<typeof createDiscoveryLog>['mark']>
) {
  const log = createDiscoveryLog(storage);
  for (const name of names) await log.mark(name);
}

beforeEach(() => {
  start.mockClear();
  jest.useFakeTimers();
});
afterEach(async () => {
  jest.useRealTimers();
  await resetDeviceConditions();
  await showLanguage('fr');
});

describe('« Tu lis l’arabe ? » on the real page', () => {
  it('lays itself on the page at its first opening, with its three answers and where to change it', async () => {
    await showLanguage('fr');
    await openReader();
    expect(screen.queryByTestId('reader-reads-arabic')).toBeNull();
    await advance(sheetDelayMs);
    expect(screen.getByTestId('reader-reads-arabic')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Tu lis l’arabe ?' })).toBeOnTheScreen();
    expect(screen.getByText(/La phonétique écrit les sons du Coran/)).toBeOnTheScreen();
    for (const name of [
      'Oui, Le texte arabe, seul',
      'Un peu, L’arabe ; touche un mot pour sa phonétique',
      'Pas encore, La phonétique sous chaque verset',
    ]) {
      expect(screen.getByRole('radio', { name })).toBeOnTheScreen();
    }
    expect(
      screen.getByText(
        'Tu pourras changer à tout moment : menu Affichage, en haut du lecteur, ou Réglages.',
      ),
    ).toBeOnTheScreen();
    // The real page is behind it, not a preview.
    expect(screen.getByTestId('page-section-1')).toBeOnTheScreen();
  });

  it('says it in English', async () => {
    await showLanguage('en');
    await openReader();
    await advance(sheetDelayMs);
    expect(screen.getByRole('header', { name: 'Do you read Arabic?' })).toBeOnTheScreen();
    expect(
      screen.getByRole('radio', { name: 'Not yet, The phonetics under each verse' }),
    ).toBeOnTheScreen();
  });

  it('is not asked on a phone in Arabic: the Arabic alone, as before', async () => {
    await showLanguage('ar');
    const { store } = await openReader();
    await advance(sheetDelayMs * 3);
    expect(screen.queryByTestId('reader-reads-arabic')).toBeNull();
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
  });

  it('is not asked of someone who already chose how the phonetics show', async () => {
    await showLanguage('fr');
    await openReader({ phoneticDisplay: 'arabic-phonetic', phoneticWordTap: true });
    await advance(sheetDelayMs * 3);
    expect(screen.queryByTestId('reader-reads-arabic')).toBeNull();
  });

  it('applies an answer at once, behind it, then closes once the answer has been seen', async () => {
    await showLanguage('fr');
    const { store } = await openReader();
    await advance(sheetDelayMs);
    expect(screen.queryByTestId('latin-1:1')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: /^Pas encore/ }));
    expect(store.getState().settings.phoneticDisplay).toBe('arabic-phonetic');
    expect(store.getState().settings.phoneticWordTap).toBe(true);
    expect(screen.getByRole('radio', { name: /^Pas encore/ })).toBeChecked();
    expect(screen.getByTestId('latin-1:1')).toBeOnTheScreen();
    expect(screen.getByTestId('reader-reads-arabic')).toBeOnTheScreen();
    await advance(chosenCloseMs);
    expect(screen.queryByTestId('reader-reads-arabic')).toBeNull();
  });

  it.each([
    ['Oui', 'arabic', false],
    ['Un peu', 'arabic', true],
  ] as const)('« %s » sets the display %s and the tap on a word %s', async (name, display, tap) => {
    await showLanguage('fr');
    const { store } = await openReader({ phoneticDisplay: 'arabic', phoneticWordTap: false });
    await advance(sheetDelayMs);
    await fireEvent.press(screen.getByRole('radio', { name: new RegExp(`^${name}`) }));
    expect(store.getState().settings.phoneticDisplay).toBe(display);
    expect(store.getState().settings.phoneticWordTap).toBe(tap);
  });

  it('does not block: closed by its grabber, the setting keeps its default', async () => {
    await showLanguage('fr');
    const { store } = await openReader();
    await advance(sheetDelayMs);
    await fireEvent.press(screen.getByTestId('reader-reads-arabic-close'));
    expect(screen.queryByTestId('reader-reads-arabic')).toBeNull();
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
    expect(store.getState().settings.phoneticWordTap).toBe(false);
  });

  it('names its grabber for VoiceOver', async () => {
    await showLanguage('fr');
    await openReader();
    await advance(sheetDelayMs);
    expect(screen.getByRole('button', { name: 'Fermer la question' })).toBeOnTheScreen();
  });

  it('is shown once: not again at the next opening', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await openReader({}, storage);
    await advance(sheetDelayMs);
    expect(screen.getByTestId('reader-reads-arabic')).toBeOnTheScreen();
    await act(async () => Promise.resolve());
    // A new opening, after a restart: the same storage.
    await openReader({}, storage);
    await advance(sheetDelayMs * 3);
    expect(screen.queryByTestId('reader-reads-arabic')).toBeNull();
    expect(await createDiscoveryLog(storage).has('reads-arabic-sheet')).toBe(true);
  });
});

describe('the bubble on « Réciter »', () => {
  it('never comes before the first page counted', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    await openReader({}, storage);
    await advance(bubbleDelayMs * 3);
    expect(screen.queryByTestId('reader-voice-bubble')).toBeNull();
  });

  it('comes once a page has counted, with the words of the page of the voice', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    expect(screen.getByTestId('reader-voice-bubble')).toBeOnTheScreen();
    expect(screen.getByText('Lis à voix haute, l’appli te suit.')).toBeOnTheScreen();
    expect(
      screen.getByText('Chaque mot s’allume quand tu le récites ; un mot mal lu passe en rouge.'),
    ).toBeOnTheScreen();
  });

  it('is one element for VoiceOver, with its two sentences and a hint to close it', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    const bubble = screen.getByRole('button', {
      name: 'Lis à voix haute, l’appli te suit. Chaque mot s’allume quand tu le récites ; un mot mal lu passe en rouge.',
    });
    expect(bubble.props.accessibilityHint).toBe('Ferme l’astuce');
  });

  it('closes at a touch, and does not come back', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    await fireEvent.press(screen.getByTestId('reader-voice-bubble'));
    expect(screen.queryByTestId('reader-voice-bubble')).toBeNull();
    await advance(bubbleDelayMs * 5);
    expect(screen.queryByTestId('reader-voice-bubble')).toBeNull();
  });

  it('leaves by itself after its time', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    await advance(bubbleVisibleMs);
    expect(screen.queryByTestId('reader-voice-bubble')).toBeNull();
  });

  it('stays for VoiceOver until it is dismissed', async () => {
    await showLanguage('fr');
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    await advance(bubbleVisibleMs * 5);
    expect(screen.getByTestId('reader-voice-bubble')).toBeOnTheScreen();
  });

  it('is retired by « Réciter » itself: the person found the button', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    await fireEvent.press(screen.getByRole('button', { name: 'Réciter, suivi par l’appli' }));
    expect(start).toHaveBeenCalled();
    expect(screen.queryByTestId('reader-voice-bubble')).toBeNull();
  });

  it('does not stand in the way of the page: a view that lets touches through around it', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    expect(screen.getByTestId('reader-voice-bubble-room')).toHaveProp('pointerEvents', 'box-none');
  });

  it('is never there with the sheet: the sheet first, the bubble at the next visit', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(sheetDelayMs);
    expect(screen.getByTestId('reader-reads-arabic')).toBeOnTheScreen();
    expect(screen.queryByTestId('reader-voice-bubble')).toBeNull();
    await fireEvent.press(screen.getByTestId('reader-reads-arabic-close'));
    await advance(bubbleDelayMs * 5);
    expect(screen.queryByTestId('reader-voice-bubble')).toBeNull();
  });

  it('is shown in Arabic, to a woman in the feminine, and mirrored', async () => {
    await showLanguage('ar');
    setDeviceConditions({ rightToLeft: true });
    const storage = createMemoryStorage();
    const { store } = await openReader({ gender: 'female' }, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    expect(screen.getByText('اقرئي بصوت مسموع، والتطبيق يتابعك.')).toBeOnTheScreen();
    expect(
      screen.getByText('كل كلمة تُضيء حين تتلينها، والكلمة الخاطئة تصير حمراء.'),
    ).toBeOnTheScreen();
    expect(directionDependentStyles(screen.getByTestId('reader-voice-bubble-room'))).toEqual([]);
  });

  it('comes with Reduce Motion too, as a fade and not a movement', async () => {
    await showLanguage('fr');
    setDeviceConditions({ reducedMotion: true });
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    expect(screen.getByTestId('reader-voice-bubble')).toBeOnTheScreen();
  });

  it('keeps 44 points to touch', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await remember(storage, 'reads-arabic-sheet');
    const { store } = await openReader({}, storage);
    await aPageCounts(store);
    await advance(bubbleDelayMs);
    const style = (screen.getByTestId('reader-voice-bubble').props as { style: unknown }).style;
    const flat = [style].flat(3) as { minHeight?: number }[];
    expect(Math.max(...flat.map((s) => s?.minHeight ?? 0))).toBeGreaterThanOrEqual(44);
  });
});
