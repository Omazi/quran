/**
 * The phonetics in the reader (D58; maquette phonétique, shots 01 to 05 and 07): the three
 * displays, the colour of the hard sounds, the sheet of a tapped word, the Tт panel, and both
 * lines lit while a recitation is followed.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider, type AppSettings, type AppStore } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import uthmaniData from '../../../../assets/data/verses/uthmani.json';
import { gapBelowInk, inkMetrics, PHONETIC_GAP } from '@/ui';
import { palette, radius } from '@/ui/tokens';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { buildFollowTrack } from '../follow-model';
import { ReaderScreen } from '../reader-screen';
import { useReader } from '../use-reader';
import type { RecitationFollow } from '../use-recitation-follow';
import { useScriptTexts } from '../use-script-texts';

jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));

const clock = () => new Date('2026-11-24T10:00:00');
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
  start: jest.fn(),
  stop: jest.fn(),
  recap: null,
  dismissRecap: jest.fn(),
};

function Reader({ page, follow }: { page: number; follow: RecitationFollow }) {
  const { model, actions } = useReader(page, { monotonicClock: () => 0, clock });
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
      follow={follow}
      uthmaniTextOf={uthmani.status === 'ready' ? uthmani.textOf : null}
    />
  );
}

async function openReader(
  settings: Partial<AppSettings>,
  page = 1,
  follow: RecitationFollow = IDLE,
): Promise<AppStore> {
  const store = createTestAppStore({ settings: { onboardingCompleted: true, ...settings } });
  await render(
    <AppStoreProvider store={store}>
      <Reader page={page} follow={follow} />
    </AppStoreProvider>,
  );
  await waitFor(() => expect(screen.getByTestId(`page-section-${page}`)).toBeOnTheScreen());
  return store;
}

/** The Latin a line or a word shows, its nested runs joined. */
function textOf(testID: string): string {
  const node = screen.getByTestId(testID);
  const collect = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.map(collect).join('');
    if (value !== null && typeof value === 'object' && 'props' in value) {
      return collect((value as { props: { children?: unknown } }).props.children);
    }
    return '';
  };
  // The line draws its hyphens and spaces unbreakable; the words are the same.
  return collect(node.props.children).replaceAll('\u2011', '-').replaceAll('\u00A0', ' ');
}

beforeAll(async () => {
  await showLanguage('fr');
});

describe('the Arabic alone, as before (the default, and "Oui")', () => {
  it('shows no Latin, and a tap on a word is not a button', async () => {
    await openReader({ phoneticDisplay: 'arabic', phoneticWordTap: false });
    expect(screen.queryByTestId('latin-1:1')).toBeNull();
    expect(screen.queryByTestId('verse-1:1-word-0')).toBeNull();
  });
});

describe('Arabic + phonetics: the sounds under each verse', () => {
  it('writes each verse under its Arabic, one Latin word per Arabic word, the French way', async () => {
    await openReader({ phoneticDisplay: 'arabic-phonetic', phoneticWordTap: true });
    expect(textOf('latin-1:1')).toBe('bismi llâhi r-raḥmâni r-raḥîm');
    expect(textOf('latin-1:2')).toBe('al-ḥamdou lillâhi rabbi l-‘âlamîn');
    expect(screen.getByTestId('verse-block-1:2')).toBeOnTheScreen();
  });

  it('sets the Latin under the lowest ink of the Arabic, with a gap, verse and basmala', async () => {
    await openReader({ phoneticDisplay: 'arabic-phonetic' }, 2);
    const { fontScale } = Dimensions.get('window');
    for (const [arabic, latin] of [
      ['verse-block-2:2', 'latin-2:2'],
      ['basmala', 'latin-basmala'],
    ] as const) {
      const text = StyleSheet.flatten(screen.getByTestId(arabic).props.style);
      const gap = StyleSheet.flatten(screen.getByTestId(latin).props.style).marginTop;
      expect(gap).toBe(gapBelowInk(inkMetrics.quran, text.fontSize, text.lineHeight, fontScale));
      expect(gap).toBeGreaterThanOrEqual(PHONETIC_GAP);
    }
  });

  it('writes the English way in English, and VoiceOver reads it in that language', async () => {
    await showLanguage('en');
    await openReader({ phoneticDisplay: 'arabic-phonetic' });
    expect(textOf('latin-1:2')).toBe('al-ḥamdu lillāhi rabbi l-‘ālamīn');
    expect(screen.getByTestId('latin-1:2')).toHaveProp('accessibilityLanguage', 'en');
    await showLanguage('fr');
  });

  it('has VoiceOver read the French spelling in French', async () => {
    await openReader({ phoneticDisplay: 'arabic-phonetic' });
    expect(screen.getByTestId('latin-1:2')).toHaveProp('accessibilityLanguage', 'fr');
  });

  it('draws the hard sounds in the phonetics gold when the colours are on, not when off', async () => {
    await openReader({ phoneticDisplay: 'arabic-phonetic', phoneticColours: true });
    const word = screen.getByTestId('latin-1:2-word-0');
    const golden = within(word).getByText('ḥ');
    expect(StyleSheet.flatten(golden.props.style)).toMatchObject({
      color: palette.phoneticHard.light,
    });
  });

  it('leaves every letter in the line’s ink when the colours are off', async () => {
    await openReader({ phoneticDisplay: 'arabic-phonetic', phoneticColours: false });
    const word = screen.getByTestId('latin-1:2-word-0');
    expect(within(word).queryByText('ḥ')).toBeNull();
    expect(textOf('latin-1:2-word-0')).toBe('al-ḥamdou');
  });
});

describe('the phonetics alone', () => {
  it('shows the Latin without the Arabic, each verse with its number', async () => {
    await openReader({ phoneticDisplay: 'phonetic' }, 2);
    expect(screen.queryByTestId('verse-block-2:2')).toBeNull();
    expect(textOf('latin-2:1')).toBe('alif lâm mîm');
    expect(screen.getByLabelText('Verset 2')).toBeOnTheScreen();
  });

  it('keeps the owner’s line under the surah’s title: the Quran is the Arabic', async () => {
    await openReader({ phoneticDisplay: 'phonetic' }, 2);
    expect(screen.getByText('Une aide pour prononcer : le Coran reste l’arabe')).toBeOnTheScreen();
  });

  it('writes that line in an information banner on the inset tone (refonte 6.7)', async () => {
    setDeviceConditions({ os: 'android' });
    try {
      await openReader({ phoneticDisplay: 'phonetic' }, 2);
      expect(styleOf(screen.getByTestId('phonetic-note'))).toMatchObject({
        backgroundColor: palette.inset.light,
        borderRadius: radius.s,
      });
    } finally {
      resetDeviceConditions();
    }
  });
});

describe('the sheet of a tapped word', () => {
  it('opens on a Latin word: the word, its syllables, the sound to watch, no meaning', async () => {
    await openReader({ phoneticDisplay: 'arabic-phonetic', phoneticWordTap: true });
    await fireEvent.press(screen.getByTestId('latin-1:2-word-0'));
    expect(textOf('word-sheet-latin')).toBe('al-ḥamdou');
    expect(screen.getByTestId('word-sheet-syllables')).toHaveProp(
      'accessibilityLabel',
      'Syllabes : al, ḥam, dou',
    );
    expect(screen.getByText('Son à soigner')).toBeOnTheScreen();
    expect(screen.getByTestId('word-sheet-sound-0')).toHaveTextContent(/h soufflé/);
    expect(screen.queryByText(/Sens du mot/)).toBeNull();
  });

  it('opens on an Arabic word too, and goes to the word after and before', async () => {
    await openReader({ phoneticDisplay: 'arabic', phoneticWordTap: true });
    await fireEvent.press(screen.getByTestId('verse-1:1-word-3'));
    expect(textOf('word-sheet-latin')).toBe('r-raḥîm');
    await fireEvent.press(screen.getByTestId('word-sheet-next'));
    expect(textOf('word-sheet-latin')).toBe('al-ḥamdou');
    await fireEvent.press(screen.getByTestId('word-sheet-previous'));
    expect(textOf('word-sheet-latin')).toBe('r-raḥîm');
  });

  it('moves along the words with two quiet green capsules, the syllables in capsules (refonte 6.8)', async () => {
    await openReader({ phoneticDisplay: 'arabic-phonetic', phoneticWordTap: true });
    await fireEvent.press(screen.getByTestId('latin-1:2-word-0'));
    for (const id of ['word-sheet-previous', 'word-sheet-next']) {
      expect(styleOf(screen.getByTestId(id))).toMatchObject({
        backgroundColor: palette.actionTonal.light,
        borderRadius: radius.full,
      });
    }
    const syllables = screen.getByTestId('word-sheet-syllables');
    expect(styleOf(syllables.children[0] as never)).toMatchObject({ borderRadius: radius.full });
  });

  it('cannot go before the first word of the Quran', async () => {
    await openReader({ phoneticDisplay: 'arabic', phoneticWordTap: true });
    await fireEvent.press(screen.getByTestId('verse-1:1-word-0'));
    expect(screen.getByTestId('word-sheet-previous')).toBeDisabled();
  });

  it('says there is nothing hard in a word without a hard sound', async () => {
    await openReader({ phoneticDisplay: 'arabic', phoneticWordTap: true });
    await fireEvent.press(screen.getByTestId('verse-1:1-word-0'));
    expect(screen.getByTestId('word-sheet-no-sound')).toBeOnTheScreen();
  });

  it('closes with a tap on the page', async () => {
    await openReader({ phoneticDisplay: 'arabic', phoneticWordTap: true });
    await fireEvent.press(screen.getByTestId('verse-1:1-word-0'));
    await fireEvent.press(screen.getByTestId('page-section-1'));
    expect(screen.queryByTestId('word-sheet')).toBeNull();
  });
});

describe('the « Affichage » sheet (D91)', () => {
  it('offers the script, the size and the phonetics: none, on tap, under each verse, alone', async () => {
    const store = await openReader({ phoneticDisplay: 'arabic', phoneticWordTap: false });
    await fireEvent.press(screen.getByTestId('reader-text-size'));
    expect(screen.getByRole('header', { name: 'Affichage' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Aucune' })).toBeChecked();
    // No colours to choose while no phonetics are shown.
    expect(screen.queryByTestId('reader-phonetic-colours')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Au toucher' }));
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
    expect(store.getState().settings.phoneticWordTap).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Sous chaque verset' }));
    expect(store.getState().settings.phoneticDisplay).toBe('arabic-phonetic');
    await fireEvent.press(screen.getByTestId('reader-display-only'));
    expect(store.getState().settings.phoneticDisplay).toBe('phonetic');
    await fireEvent(screen.getByTestId('reader-phonetic-colours'), 'valueChange', false);
    expect(store.getState().settings.phoneticColours).toBe(false);
    await fireEvent.press(screen.getByRole('radio', { name: 'Aucune' }));
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
    expect(store.getState().settings.phoneticWordTap).toBe(false);
    expect(screen.getByTestId('reader-text-larger')).toBeOnTheScreen();
    expect(screen.getByText('L’écran reste allumé pendant la lecture.')).toBeOnTheScreen();
  });
});

describe('following a recitation lights the word in both lines', () => {
  it('lights the current word in the Arabic and the Latin, the words to come faint', async () => {
    const uthmani: Readonly<Record<string, readonly string[]>> = uthmaniData;
    const track = buildFollowTrack(
      { surah: 1, verse: 1 },
      ({ surah, verse }) => uthmani[String(surah)]![verse - 1]!,
      1,
    );
    const follow: RecitationFollow = {
      ...IDLE,
      status: 'following',
      track,
      state: { next: 2, current: 1, reread: null, misheard: false, recent: [], sinceMatch: 0 },
      target: track[1] ?? null,
    };
    await openReader({ phoneticDisplay: 'arabic-phonetic' }, 1, follow);
    const latinCurrent = StyleSheet.flatten(screen.getByTestId('latin-1:1-word-1').props.style);
    expect(latinCurrent).toMatchObject({ fontWeight: '600', textDecorationLine: 'underline' });
    const latinUpcoming = StyleSheet.flatten(screen.getByTestId('latin-1:1-word-3').props.style);
    expect(latinUpcoming).toMatchObject({ color: palette.followUpcomingInk.light });
    const arabicCurrent = StyleSheet.flatten(screen.getByTestId('verse-1:1-word-1').props.style);
    expect(arabicCurrent).toMatchObject({ backgroundColor: palette.followCurrentBack.light });
  });
});
