/**
 * The way from the reader into the sheet of a verse, « Comprendre » (D99): the gold number of a
 * verse, or a long press on its words. While the sheet is not offered, the page is as before.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { quranRepository } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { PageSectionView } from '../page-section-view';

let texts: Map<string, string>;

beforeAll(async () => {
  const verses = await quranRepository.getSurahVerses(18);
  texts = new Map(verses.map((verse) => [verse.key, verse.text]));
});

beforeEach(async () => {
  await showLanguage('fr');
});

afterEach(async () => {
  await resetDeviceConditions();
});

const textOf = (ref: VerseRef) => texts.get(`${ref.surah}:${ref.verse}`) ?? '';

async function renderPage(onOpenVerse: ((ref: VerseRef) => void) | null, onTap = jest.fn()) {
  await render(
    <PageSectionView
      page={294}
      script="uthmani"
      textScale={1}
      textOf={textOf}
      onTap={onTap}
      onSegmentLayout={jest.fn()}
      onParagraphLayout={jest.fn()}
      lookOfVerse={null}
      phonetics={null}
      onOpenVerse={onOpenVerse}
    />,
  );
  return onTap;
}

describe('the sheet of a verse, from the page', () => {
  it('a tap on the gold number of a verse opens its sheet', async () => {
    const open = jest.fn();
    await renderPage(open);
    const mark = screen.getByTestId('verse-mark-18:10');
    expect(mark.props.accessibilityRole).toBe('link');
    expect(mark.props.accessibilityLabel).toBe('Comprendre le verset 10');
    await fireEvent.press(mark);
    expect(open).toHaveBeenCalledWith({ surah: 18, verse: 10 });
  });

  it('a long press on the verse opens its sheet; a short tap still shows or hides the bars', async () => {
    const open = jest.fn();
    const onTap = await renderPage(open);
    await fireEvent(screen.getByTestId('verse-18:10'), 'longPress');
    expect(open).toHaveBeenCalledWith({ surah: 18, verse: 10 });
    await fireEvent.press(screen.getByTestId('verse-18:10'));
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('while the sheet is not offered, the number and the words open nothing', async () => {
    await renderPage(null);
    const mark = screen.getByTestId('verse-mark-18:10');
    expect(mark.props.onPress).toBeUndefined();
    expect(mark.props.accessibilityRole).toBeUndefined();
    expect(screen.getByTestId('verse-18:10').props.onLongPress).toBeUndefined();
  });
});
