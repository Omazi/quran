/**
 * « Comprendre », the sheet of a verse (D99): the route, the model, the screen in French, English
 * and Arabic, and the way in that stays shut while the sheet has nothing to show. Every text below
 * is a [FIXTURE]: the app ships no commentary yet.
 */
import { render, renderHook, screen, waitFor, fireEvent } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import appJson from '../../../../app.json';
import { CHOSEN_EDITIONS, type AvailableEdition } from '@/data/understanding';
import type { VerseRef } from '@/domain/quran';
import type { CommentaryText } from '@/domain/understanding';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { loadQuranVerseText } from '@/features/listening';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { useVerseSheet } from '../use-verse-sheet';
import { canOfferVerseSheet, verseSheetHref } from '../use-verse-sheet-entry';
import { readVerseSheetFlag } from '../verse-sheet-flag';
import type { VerseSheetSources } from '../verse-sheet-model';
import { VerseSheetScreen } from '../verse-sheet-screen';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() };
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: string }) => {
    const { Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
    return <MockText testID="redirect">{href}</MockText>;
  },
}));

afterEach(async () => {
  jest.clearAllMocks();
  await resetDeviceConditions();
});

const KAHF_10: VerseRef = { surah: 18, verse: 10 };
const EDITIONS: readonly AvailableEdition[] = CHOSEN_EDITIONS.map((edition) => ({
  ...edition,
  version: edition.id === 'rashid-fr' ? '[FIXTURE] 1.0.4' : null,
}));
const TEXTS: Readonly<Record<string, CommentaryText>> = {
  'rashid-fr': {
    text: '[FIXTURE] Le sens « exact »  ',
    footnotes: '[FIXTURE] [1] Une note.\n[2] Une autre.',
  },
  'pickthall-en': { text: '[FIXTURE] The meaning', footnotes: null },
  'ibn-kathir-ar': { text: '[FIXTURE] نص التفسير', footnotes: null },
};

function sourcesWith(overrides: Partial<VerseSheetSources> = {}): VerseSheetSources {
  return {
    editions: EDITIONS,
    textOf: jest.fn(async (editionId: string) => TEXTS[editionId] ?? null),
    verseText: loadQuranVerseText,
    ...overrides,
  };
}

function SheetOf({ sources, verse = KAHF_10 }: { sources: VerseSheetSources; verse?: VerseRef }) {
  const model = useVerseSheet(verse, sources);
  return <VerseSheetScreen model={model} onClose={mockRouter.back} />;
}

async function openSheet(language: 'fr' | 'en' | 'ar', sources = sourcesWith()) {
  await showLanguage(language);
  await render(<SheetOf sources={sources} />);
  await waitFor(() => expect(screen.getByTestId('verse-sheet-frame')).toBeOnTheScreen());
}

describe('the sheet in French (D99)', () => {
  it('names the verse and its place, frames the verse exactly as stored, then the meaning', async () => {
    await openSheet('fr');
    expect(screen.getByTestId('verse-sheet-title')).toHaveTextContent('Al-Kahf, verset 10');
    expect(screen.getByText('Page 294 du mushaf, juz 15')).toBeOnTheScreen();
    const stored = await loadQuranVerseText(KAHF_10);
    expect(screen.getByTestId('verse-sheet-verse').props.accessibilityLabel).toContain(stored);
    expect(screen.getByTestId('verse-sheet-not-quran')).toHaveTextContent(
      'Ce qui suit est une explication écrite par des savants. Ce n’est pas le Coran.',
    );
    expect(screen.getByText('Le sens')).toBeOnTheScreen();
    // Word for word, spaces included: QuranEnc's conditions forbid any change.
    expect(screen.getByTestId('verse-sheet-meaning-text-0').props.children).toBe(
      '[FIXTURE] Le sens « exact »  ',
    );
    // The notes are part of QuranEnc's text: each on its own line under the meaning, untouched.
    expect(screen.getByTestId('verse-sheet-meaning-note-0').props.children).toBe(
      '[FIXTURE] [1] Une note.',
    );
    expect(screen.getByTestId('verse-sheet-meaning-note-1').props.children).toBe('[2] Une autre.');
  });

  it('signs the block with its source, its version and its author', async () => {
    await openSheet('fr');
    expect(screen.getByText('Source : QuranEnc.com, version [FIXTURE] 1.0.4')).toBeOnTheScreen();
    expect(screen.getByText('Auteur : Rachid Maach')).toBeOnTheScreen();
  });

  it('shows no tafsir: Ibn Kathir is in Arabic (mockup, question 5 A)', async () => {
    const sources = sourcesWith();
    await openSheet('fr', sources);
    expect(screen.queryByTestId('verse-sheet-tafsir')).toBeNull();
    expect(sources.textOf).toHaveBeenCalledTimes(1);
    expect(sources.textOf).toHaveBeenCalledWith('rashid-fr', KAHF_10);
  });

  it('closes', async () => {
    await openSheet('fr');
    await fireEvent.press(screen.getByTestId('verse-sheet-close'));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(screen.getByTestId('verse-sheet-close').props.accessibilityLabel).toBe('Fermer');
  });
});

describe('the sheet in English and in Arabic', () => {
  it('English: Pickthall, signed, and no tafsir', async () => {
    await openSheet('en');
    expect(screen.getByTestId('verse-sheet-title')).toHaveTextContent('Al-Kahf, verse 10');
    expect(screen.getByText('The meaning')).toBeOnTheScreen();
    expect(
      screen.getByText('Source: The Meaning of the Glorious Koran (1930), public domain'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Author: Marmaduke Pickthall')).toBeOnTheScreen();
    expect(screen.queryByTestId('verse-sheet-tafsir')).toBeNull();
  });

  it('Arabic: no meaning (no short tafsir yet), then Ibn Kathir, clearly marked', async () => {
    await openSheet('ar');
    expect(screen.getByTestId('verse-sheet-title')).toHaveTextContent('الكهف، الآية 10');
    expect(screen.queryByTestId('verse-sheet-meaning')).toBeNull();
    expect(screen.queryByTestId('verse-sheet-shortTafsir')).toBeNull();
    expect(screen.getByText('التفسير')).toBeOnTheScreen();
    expect(screen.getByTestId('verse-sheet-not-quran')).toHaveTextContent(
      'ما يلي شرحٌ كتبه أهل العلم، وليس من القرآن.',
    );
    expect(screen.getByText(/^المصدر: تفسير ابن كثير، مركز تفسير/)).toBeOnTheScreen();
    expect(screen.getByText('المؤلف: أبو الفداء إسماعيل بن كثير (ت. 774هـ)')).toBeOnTheScreen();
  });
});

describe('the states of the sheet', () => {
  it('says plainly when the chosen sources say nothing of the verse, without the warning', async () => {
    await openSheet('fr', sourcesWith({ textOf: async () => null }));
    expect(screen.getByText('Les sources choisies ne disent rien de ce verset.')).toBeOnTheScreen();
    expect(screen.queryByTestId('verse-sheet-not-quran')).toBeNull();
  });

  it('a text that cannot be read is an error, never a missing block', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await showLanguage('fr');
    const broken = sourcesWith({ textOf: () => Promise.reject(new Error('broken')) });
    await render(<SheetOf sources={broken} />);
    await waitFor(() => expect(screen.getByTestId('verse-sheet-error')).toBeOnTheScreen());
    expect(screen.queryByTestId('verse-sheet-frame')).toBeNull();
  });

  it('starts loading, with the place already known', async () => {
    await showLanguage('fr');
    const sources = sourcesWith();
    const { result } = await renderHook(() => useVerseSheet(KAHF_10, sources));
    expect(result.current.place).toEqual({ surahName: 'Al-Kahf', verse: 10, page: 294, juz: 15 });
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });
});

describe('the way in (D99: open only where the sheet has something to show)', () => {
  it('the app ships with the flag on (3 December 2026: Rashid Maach and Ibn Kathir are in)', () => {
    expect(readVerseSheetFlag(appJson.expo.extra)).toBe(true);
    expect(readVerseSheetFlag({ features: { verseSheet: true } })).toBe(true);
    expect(readVerseSheetFlag({ features: { verseSheet: 'yes' } })).toBe(false);
    expect(readVerseSheetFlag(null)).toBe(false);
  });

  it('opens only with the flag on and a text in the language', () => {
    expect(canOfferVerseSheet(true, 'fr', EDITIONS)).toBe(true);
    expect(canOfferVerseSheet(false, 'fr', EDITIONS)).toBe(false);
    expect(canOfferVerseSheet(true, 'fr', [])).toBe(false);
    const arabicOnly = EDITIONS.filter((edition) => edition.language === 'ar');
    expect(canOfferVerseSheet(true, 'ar', arabicOnly)).toBe(true);
    expect(canOfferVerseSheet(true, 'en', arabicOnly)).toBe(false);
  });

  it('names the sheet of a verse by its address', () => {
    expect(verseSheetHref(KAHF_10)).toBe('/verse?surah=18&verse=10');
  });

  it('the route goes home while the sheet is not offered, and for a verse that does not exist', async () => {
    await showLanguage('en');
    const Route = jest.requireActual<{ default: ComponentType }>('@/app/verse').default;
    mockParams = { surah: '18', verse: '10' };
    await render(<Route />);
    expect(screen.getByTestId('redirect')).toHaveTextContent('/');
    mockParams = { surah: '18', verse: '111', preview: 'sample' };
    await render(<Route />);
    expect(screen.getByTestId('redirect')).toHaveTextContent('/');
  });

  it('the preview of the photographs shows example texts that say so', async () => {
    await showLanguage('fr');
    const Route = jest.requireActual<{ default: ComponentType }>('@/app/verse').default;
    mockParams = { surah: '18', verse: '10', preview: 'sample' };
    await render(<Route />);
    await waitFor(() => expect(screen.getByTestId('verse-sheet-meaning')).toBeOnTheScreen());
    expect(screen.getByTestId('verse-sheet-meaning-text-0').props.children).toMatch(
      /^\[Exemple de maquette\]/,
    );
    expect(screen.getByText('Source : [Exemple] QuranEnc.com')).toBeOnTheScreen();
  });
});

describe('the data of 3 December 2026 (D99, « Données du 3 décembre »)', () => {
  const ARABIC_TEXT = (overrides: Partial<CommentaryText>): CommentaryText => ({
    text: '[FIXTURE] نص التفسير',
    footnotes: null,
    ...overrides,
  });

  it('English stays shut: Pickthall is not in the app, so the sheet has nothing to show', async () => {
    const { commentaryRepository } =
      jest.requireActual<typeof import('@/data/understanding')>('@/data/understanding');
    expect(canOfferVerseSheet(true, 'en', commentaryRepository.editions)).toBe(false);
    expect(canOfferVerseSheet(true, 'fr', commentaryRepository.editions)).toBe(true);
    expect(canOfferVerseSheet(true, 'ar', commentaryRepository.editions)).toBe(true);
    await showLanguage('en');
    const Route = jest.requireActual<{ default: ComponentType }>('@/app/verse').default;
    mockParams = { surah: '18', verse: '10' };
    await render(<Route />);
    expect(screen.getByTestId('redirect')).toHaveTextContent('/');
  });

  it('Arabic: the tafsir downloads at the first opening, the verse already shown', async () => {
    let finish: (text: CommentaryText) => void = () => undefined;
    const sources = sourcesWith({
      needsDownload: () => true,
      textOf: () => new Promise<CommentaryText>((resolve) => (finish = resolve)),
    });
    await openSheet('ar', sources);
    expect(screen.getByTestId('verse-sheet-tafsir-downloading')).toBeOnTheScreen();
    expect(screen.getByText('جارٍ تنزيل تفسير هذه السورة')).toBeOnTheScreen();
    finish(ARABIC_TEXT({}));
    await waitFor(() => expect(screen.getByTestId('verse-sheet-tafsir')).toBeOnTheScreen());
    expect(screen.queryByTestId('verse-sheet-tafsir-downloading')).toBeNull();
  });

  it('Arabic offline at the first opening: says so, and tries again on request', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { CommentaryUnavailableError } =
      jest.requireActual<typeof import('@/data/understanding')>('@/data/understanding');
    let isOnline = false;
    const sources = sourcesWith({
      needsDownload: () => true,
      textOf: jest.fn(async () => {
        if (!isOnline) throw new CommentaryUnavailableError('offline', '[FIXTURE] offline');
        return ARABIC_TEXT({});
      }),
    });
    await openSheet('ar', sources);
    await waitFor(() => expect(screen.getByTestId('verse-sheet-tafsir-offline')).toBeOnTheScreen());
    expect(screen.getByText(/اتصل بالإنترنت ثم أعد المحاولة/)).toBeOnTheScreen();
    isOnline = true;
    await fireEvent.press(screen.getByTestId('verse-sheet-tafsir-offline-retry'));
    await waitFor(() => expect(screen.getByTestId('verse-sheet-tafsir')).toBeOnTheScreen());
  });

  it('Arabic: the introduction of the book is folded under its title, not the commentary of 1:1', async () => {
    const sources = sourcesWith({
      textOf: async () =>
        ARABIC_TEXT({ text: 'بسم الله [FIXTURE]', introduction: 'مقدمة مفيدة [FIXTURE]\r\nثانية' }),
    });
    await openSheet('ar', sources);
    expect(screen.getByTestId('verse-sheet-tafsir-text-0').props.children).toBe(
      'بسم الله [FIXTURE]',
    );
    const disclosure = screen.getByTestId('verse-sheet-tafsir-introduction');
    expect(disclosure.props.accessibilityLabel).toBe('مقدمة التفسير');
    expect(disclosure.props.accessibilityState).toMatchObject({ expanded: false });
    expect(screen.queryByTestId('verse-sheet-tafsir-introduction-text-0')).toBeNull();
    await fireEvent.press(disclosure);
    expect(screen.getByTestId('verse-sheet-tafsir-introduction-text-0').props.children).toBe(
      'مقدمة مفيدة [FIXTURE]',
    );
    expect(screen.getByTestId('verse-sheet-tafsir-introduction-text-1').props.children).toBe(
      'ثانية',
    );
  });

  it('Arabic: names the verses Ibn Kathir explains together', async () => {
    // The editor's notes are taken out before, on reading (D130, the repository's test).
    const sources = sourcesWith({
      textOf: async () => ARABIC_TEXT({ text: 'أ ب', sharedWith: { first: 9, last: 12 } }),
    });
    await openSheet('ar', sources);
    expect(screen.getByTestId('verse-sheet-tafsir-group')).toHaveTextContent(
      'فُسِّرت مع الآيات من 9 إلى 12',
    );
    expect(screen.getByTestId('verse-sheet-tafsir-text-0').props.children).toBe('أ ب');
  });
});
