/**
 * The verses of prostration in the margin of a real page (D104): the marker of 16:50 appears at
 * the line of its verse once the page is laid out, and no page without a verse of prostration
 * draws one.
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { quranRepository, quranStructure } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { PageSectionView } from '../page-section-view';

const SAJDA: VerseRef = { surah: 16, verse: 50 };
const PAGE = quranStructure.pageOfVerse(SAJDA);

let texts: Map<string, string>;

beforeAll(async () => {
  texts = new Map();
  for (const surah of [...quranStructure.surahsOnPage(PAGE), ...quranStructure.surahsOnPage(1)]) {
    const verses = await quranRepository.getSurahVerses(surah);
    for (const verse of verses) texts.set(verse.key, verse.text);
  }
});

afterEach(resetDeviceConditions);

const textOf = (ref: VerseRef) => texts.get(`${ref.surah}:${ref.verse}`) ?? '';

async function renderPage(page: number) {
  await render(
    <PageSectionView
      page={page}
      script="uthmani"
      textScale={1}
      textOf={textOf}
      onTap={jest.fn()}
      onSegmentLayout={jest.fn()}
      onParagraphLayout={jest.fn()}
      lookOfVerse={null}
      phonetics={null}
    />,
  );
}

/** Lays every segment and paragraph of the page out: lines of 200 characters, 40 points tall. */
async function layOut(page: number) {
  await act(async () => {
    for (const segment of screen.getAllByTestId(new RegExp(`^page-${page}-segment-\\d+$`))) {
      fireEvent(segment, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 600 } },
      });
    }
    for (const box of screen.getAllByTestId(/^verses-\d+-\d+-box$/)) {
      fireEvent(box, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 600 } },
      });
    }
    const lines = Array.from({ length: 200 }, (_, index) => ({
      text: 'x'.repeat(200),
      y: index * 40,
      height: 40,
    }));
    for (const paragraph of screen.getAllByTestId(/^verses-\d+-\d+$/)) {
      fireEvent(paragraph, 'textLayout', { nativeEvent: { lines } });
    }
  });
}

describe('the verses of prostration in the margin of their page (D104)', () => {
  it('shows the marker of 16:50 once the page is laid out, with its words for VoiceOver', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderPage(PAGE);
    expect(screen.queryByTestId('sajda-marker-16-50')).toBeNull();
    await layOut(PAGE);
    const marker = screen.getByTestId('sajda-marker-16-50');
    expect(marker.props.accessibilityLabel).toBe('Verset de prosternation');
    expect(screen.getByTestId('sajda-marker-16-50-glyph')).toHaveTextContent('سجدة');
  });

  it('draws no sajda marker on a page without a verse of prostration', async () => {
    await showLanguage('fr');
    await renderPage(1);
    await layOut(1);
    expect(screen.queryByTestId(/^sajda-marker-/)).toBeNull();
  });
});
