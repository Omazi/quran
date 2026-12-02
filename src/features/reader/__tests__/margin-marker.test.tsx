/**
 * The markers of the mushaf's margin in the reader (D95): a gold diamond on the thread at the line
 * where a quarter of hizb begins, its fraction under it in French and English, its words for
 * VoiceOver.
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { quranRepository, quranStructure } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { PageSectionView } from '../page-section-view';

let texts: Map<string, string>;

beforeAll(async () => {
  const verses = await quranRepository.getSurahVerses(12);
  texts = new Map(verses.map((verse) => [verse.key, verse.text]));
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

/** Lays the page out: its segment, its paragraph, then lines of 10 characters, 40 points tall. */
async function layOut(page: number, firstVerse: number) {
  await act(async () => {
    fireEvent(screen.getByTestId(`page-${page}-segment-0`), 'layout', {
      nativeEvent: { layout: { x: 0, y: 12, width: 320, height: 600 } },
    });
    fireEvent(screen.getByTestId(`verses-12-${firstVerse}-box`), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 600 } },
    });
    const lines = Array.from({ length: 200 }, (_, index) => ({
      text: 'x'.repeat(10),
      y: index * 40,
      height: 40,
    }));
    fireEvent(screen.getByTestId(`verses-12-${firstVerse}`), 'textLayout', {
      nativeEvent: { lines },
    });
  });
}

describe('the marker of the margin on page 244 (¼ of hizb 25 at 12:77)', () => {
  it('waits for the layout, then sits at the height of its line with « ¼ » under it', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderPage(244);
    expect(screen.queryByTestId('margin-marker-98')).toBeNull();
    await layOut(244, quranStructure.firstVerseOfPage(244).verse);
    const marker = screen.getByTestId('margin-marker-98');
    expect(marker.props.accessibilityLabel).toBe('Un quart du hizb 25');
    expect(screen.getByTestId('margin-marker-98-glyph')).toHaveTextContent('¼');
    expect(typeof styleOf(marker).top).toBe('number');
  });

  it('keeps the diamond alone in Arabic, its words for VoiceOver', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('ar');
    await renderPage(244);
    await layOut(244, quranStructure.firstVerseOfPage(244).verse);
    const marker = screen.getByTestId('margin-marker-98');
    expect(marker.props.accessibilityLabel).toBe('ربع الحزب 25');
    expect(screen.queryByTestId('margin-marker-98-glyph')).toBeNull();
  });

  it('draws nothing on a page where no quarter begins', async () => {
    await showLanguage('fr');
    await renderPage(243);
    expect(screen.queryByTestId(/^margin-marker-/)).toBeNull();
  });
});
