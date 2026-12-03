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
  version: edition.id === 'hamidullah-fr' ? '[FIXTURE] 1.0.4' : null,
}));
const TEXTS: Readonly<Record<string, CommentaryText>> = {
  'hamidullah-fr': { text: '[FIXTURE] Le sens « exact »  ', footnotes: '[FIXTURE] (1) Une note.' },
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
    expect(screen.getByTestId('verse-sheet-meaning-text').props.children).toBe(
      '[FIXTURE] Le sens « exact »  ',
    );
    expect(screen.getByTestId('verse-sheet-meaning-notes')).toHaveTextContent(
      '[FIXTURE] (1) Une note.',
    );
  });

  it('signs the block with its source, its version and its author', async () => {
    await openSheet('fr');
    expect(screen.getByText('Source : QuranEnc.com, version [FIXTURE] 1.0.4')).toBeOnTheScreen();
    expect(screen.getByText('Auteur : Muhammad Hamidullah')).toBeOnTheScreen();
  });

  it('shows no tafsir: Ibn Kathir is in Arabic (mockup, question 5 A)', async () => {
    const sources = sourcesWith();
    await openSheet('fr', sources);
    expect(screen.queryByTestId('verse-sheet-tafsir')).toBeNull();
    expect(sources.textOf).toHaveBeenCalledTimes(1);
    expect(sources.textOf).toHaveBeenCalledWith('hamidullah-fr', KAHF_10);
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

describe('the way in stays shut (D99: nothing unfinished)', () => {
  it('the app ships with the flag off', () => {
    expect(readVerseSheetFlag(appJson.expo.extra)).toBe(false);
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
    await showLanguage('fr');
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
    expect(screen.getByTestId('verse-sheet-meaning-text').props.children).toMatch(
      /^\[Exemple de maquette\]/,
    );
    expect(screen.getByText('Source : [Exemple] QuranEnc.com')).toBeOnTheScreen();
  });
});
