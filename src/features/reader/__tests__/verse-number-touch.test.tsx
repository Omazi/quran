/**
 * « On peut toucher un verset » (D146, validated mockup `lecteur-v2`, planche 3 A, and the
 * owner's answer of 11 December 2026): once, after a first page has been read, the gold number of
 * a verse lights with the light of the recitation and a bubble says what it does; it goes by
 * itself after six seconds, once and never twice. And at every touch, the number lights under the
 * finger while it is pressed, so a touch that lands by chance is answered.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { quranRepository, quranStructure } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, styleOf } from '@/ui/test-support/environment';
import { palette } from '@/ui/tokens';

import { PageSectionView } from '../page-section-view';

const PAGE = 3;
let texts: Map<string, string>;

beforeAll(async () => {
  texts = new Map();
  for (const surah of quranStructure.surahsOnPage(PAGE)) {
    for (const verse of await quranRepository.getSurahVerses(surah)) {
      texts.set(verse.key, verse.text);
    }
  }
});

afterEach(resetDeviceConditions);

const textOf = (ref: VerseRef) => texts.get(`${ref.surah}:${ref.verse}`) ?? '';
const FIRST = quranStructure.firstVerseOfPage(PAGE);
const markId = (ref: VerseRef) => `verse-mark-${ref.surah}:${ref.verse}`;

async function renderPage({
  taughtVerse = null,
  onTaughtDismiss,
  onTaughtShown = jest.fn(),
}: {
  taughtVerse?: VerseRef | null;
  onTaughtDismiss?: () => void;
  onTaughtShown?: () => void;
} = {}) {
  await showLanguage('fr');
  await render(
    <PageSectionView
      page={PAGE}
      script="uthmani"
      textScale={1}
      textOf={textOf}
      onTap={jest.fn()}
      onSegmentLayout={jest.fn()}
      onParagraphLayout={jest.fn()}
      lookOfVerse={null}
      phonetics={null}
      onOpenVerse={jest.fn()}
      taughtVerse={taughtVerse}
      onTaughtDismiss={onTaughtDismiss}
      onTaughtShown={onTaughtShown}
    />,
  );
}

/** Lays the page out: lines of 200 characters, 40 points tall (as `sajda-page.test.tsx` does). */
async function layOut() {
  await act(async () => {
    for (const segment of screen.getAllByTestId(new RegExp(`^page-${PAGE}-segment-\\d+$`))) {
      fireEvent(segment, 'layout', {
        nativeEvent: { layout: { x: 0, y: 12, width: 320, height: 600 } },
      });
    }
    for (const box of screen.getAllByTestId(/^verses-\d+-\d+-box$/)) {
      fireEvent(box, 'layout', {
        nativeEvent: { layout: { x: 0, y: 8, width: 320, height: 600 } },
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

describe('the gold number under the finger', () => {
  it('lights while it is pressed, and goes out when the finger leaves', async () => {
    await renderPage();
    const mark = screen.getByTestId(markId(FIRST));
    expect(styleOf(mark).textShadowColor).toBeUndefined();
    await act(async () => {
      fireEvent(mark, 'pressIn');
    });
    expect(styleOf(screen.getByTestId(markId(FIRST))).textShadowColor).toBe(
      palette.followNowLight.light,
    );
    await act(async () => {
      fireEvent(mark, 'pressOut');
    });
    expect(styleOf(screen.getByTestId(markId(FIRST))).textShadowColor).toBeUndefined();
  });
});

describe('the teaching, once', () => {
  it('lights the number of the taught verse and no other', async () => {
    await renderPage({ taughtVerse: FIRST, onTaughtDismiss: jest.fn() });
    expect(styleOf(screen.getByTestId(markId(FIRST))).textShadowColor).toBe(
      palette.followNowLight.light,
    );
    const next = { surah: FIRST.surah, verse: FIRST.verse + 1 };
    expect(styleOf(screen.getByTestId(markId(next))).textShadowColor).toBeUndefined();
  });

  it('says the sentence in a bubble under the line of that number, once the page is laid out', async () => {
    const dismiss = jest.fn();
    const shown = jest.fn();
    await renderPage({ taughtVerse: FIRST, onTaughtDismiss: dismiss, onTaughtShown: shown });
    expect(screen.queryByTestId('reader-verse-bubble')).toBeNull();
    // A teaching that was never drawn is never spent: the page must be laid out first.
    expect(shown).not.toHaveBeenCalled();
    await layOut();
    expect(shown).toHaveBeenCalled();
    const bubble = screen.getByTestId('reader-verse-bubble');
    expect(bubble).toHaveTextContent('Touche le numéro d’un verset pour le comprendre.');
    // One button for VoiceOver, whose hint says that it closes.
    expect(bubble.props.accessibilityRole).toBe('button');
    expect(bubble.props.accessibilityHint).toBe('Ferme l’astuce');
    expect(
      StyleSheet.flatten(screen.getByTestId('reader-verse-bubble-room').props.style),
    ).toMatchObject({ position: 'absolute', top: 48 });
    fireEvent.press(bubble);
    expect(dismiss).toHaveBeenCalled();
  });

  it('adds nothing at all to the page the rest of the time', async () => {
    await renderPage();
    await layOut();
    expect(screen.queryByTestId('reader-verse-bubble')).toBeNull();
    expect(styleOf(screen.getByTestId(markId(FIRST))).textShadowColor).toBeUndefined();
  });
});
