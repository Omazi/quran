/**
 * The recited line under the garden, as it is laid out (owner's iPhone, 28 November 2026: the
 * line was cut under its letters, the pill cut the signs of its word and looked cramped).
 */
import { screen } from '@testing-library/react-native';
import { I18nManager, StyleSheet } from 'react-native';
import { makeMutable } from 'react-native-reanimated';

import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { fontFamily, inkMetrics, voiceStoryLayout as L } from '@/ui';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { STORY_PAGES } from '../pages';
import { recitedLines } from '../recitation';
import { RecitedVerse, VERSE_TEXT_LINE } from '../stage/recited-line';
import type { StageProps } from '../stage/stage-props';
import { stageLayout } from '../stage-layout';
import { storyMarks } from '../story-math';

/**
 * The ink of Al-Fatiha's words in Amiri Quran, in ems over and under the baseline, measured in
 * Chromium with the app's font file (canvas `measureText`, 28 November 2026): the highest is the
 * dagger alif of «مَٰلِكِ», the deepest the mim of «ٱلرَّحِيمِ»; «يَوۡمِ» is the word of the owner's
 * photo.
 */
const FATIHA_INK = { top: 1.2605, bottom: 0.759 };
const YAWM_INK = { top: 1.018, bottom: 0.564 };

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(resetDeviceConditions);

function stage(): StageProps {
  const layout = stageLayout({ width: 390, height: 844, top: 47, bottom: 34 });
  return {
    position: makeMutable(2),
    linked: makeMutable(2),
    pager: makeMutable(1),
    veil: makeMutable(1),
    engine: {
      clock: makeMutable(0),
      introMs: makeMutable(5000),
      speed: makeMutable(0),
      level: makeMutable(0.2),
      recitationMs: makeMutable(-1),
      recognitionMs: makeMutable(-1),
    },
    layout,
    pages: STORY_PAGES,
    marks: storyMarks(STORY_PAGES),
    pageIndex: 2,
    reducedMotion: false,
  };
}

async function renderLine(fontScale = 1) {
  setDeviceConditions({ fontScale });
  const verse = { lit: makeMutable(11.5), line: makeMutable(3), shown: makeMutable(1) };
  await renderWithStore(<RecitedVerse {...stage()} fatiha={fatiha} verse={verse} />, {});
}

/** Every text of the line set in the Quran font, with its flattened style. */
function quranTexts() {
  const line = screen.getByTestId('onboarding-recited-line', { includeHiddenElements: true });
  const found: { style: ReturnType<typeof StyleSheet.flatten>; props: Record<string, unknown> }[] =
    [];
  const visit = (node: typeof line) => {
    const style = StyleSheet.flatten(node.props.style as never) as Record<string, unknown> | null;
    if (typeof node.type === 'string' && style?.fontFamily === fontFamily.quran) {
      found.push({ style: style as never, props: node.props as Record<string, unknown> });
    }
    for (const child of node.children) if (typeof child !== 'string') visit(child as typeof line);
  };
  visit(line);
  return found;
}

describe('the recited line: nothing of the Quran text is cut', () => {
  it('every word and every verse mark has a line at least the height of the font’s ink, as its own height', async () => {
    await renderLine();
    const texts = quranTexts();
    // 29 words and the marks of the seven verses.
    expect(texts.length).toBe(29 + 7);
    const ink = (inkMetrics.quran.inkTop + inkMetrics.quran.inkBottom) * L.verseTextSize;
    for (const { style } of texts) {
      const { lineHeight, height } = style as { lineHeight: number; height: number };
      expect(lineHeight).toBeGreaterThanOrEqual(ink);
      // Its own height: the row of 46 points cannot make the text shorter than its line.
      expect(height).toBe(lineHeight);
      expect(height).toBeGreaterThan(L.verseLineHeight);
    }
  });

  it.each([0.82, 1, 1.35, 2, 3.1])(
    'at a text size of ×%f the line keeps its size and its room (it is part of the picture)',
    async (fontScale) => {
      await renderLine(fontScale);
      for (const { style, props } of quranTexts()) {
        expect(props.allowFontScaling).toBe(false);
        expect((style as { height: number }).height).toBe(VERSE_TEXT_LINE.height);
      }
    },
  );

  it('sits in a row that does not clip: no hidden overflow up to the line itself', async () => {
    await renderLine();
    const line = screen.getByTestId('onboarding-recited-line', { includeHiddenElements: true });
    const visit = (node: typeof line) => {
      const style = StyleSheet.flatten(node.props.style as never) as { overflow?: string } | null;
      expect(style?.overflow).not.toBe('hidden');
      for (const child of node.children) if (typeof child !== 'string') visit(child as typeof line);
    };
    visit(line);
  });
});

describe('the pill holds the ink of its word', () => {
  // The letters are in the middle of the row and the pill is centred on the row: the baseline is
  // half the band under the pill's middle.
  const band = (inkMetrics.quran.bandTop - inkMetrics.quran.bandBottom) / 2;
  const overBaseline = L.versePillHeight / 2 + band * L.verseTextSize;
  const underBaseline = L.versePillHeight / 2 - band * L.verseTextSize;

  it('covers every word of Al-Fatiha, signs included, with air around', () => {
    expect(overBaseline - FATIHA_INK.top * L.verseTextSize).toBeGreaterThanOrEqual(2);
    expect(underBaseline - FATIHA_INK.bottom * L.verseTextSize).toBeGreaterThanOrEqual(2);
  });

  it('keeps about 8 points of air over and under «يَوۡمِ», the word of the owner’s photo', () => {
    const over = overBaseline - YAWM_INK.top * L.verseTextSize;
    const under = underBaseline - YAWM_INK.bottom * L.verseTextSize;
    expect(over).toBeGreaterThanOrEqual(7);
    expect(under).toBeGreaterThanOrEqual(7);
    // Balanced: the word sits in the middle of its pill, to a point.
    expect(Math.abs(over - under)).toBeLessThan(1.5);
  });

  it('has soft corners, generous air on each side of the word, and does not touch the next word', () => {
    expect(L.versePillRadius).toBeGreaterThanOrEqual(14);
    expect(L.versePillRadius * 2).toBeLessThan(L.versePillHeight);
    expect(L.versePillPad).toBeGreaterThanOrEqual(8);
    // The gap between two words holds the pill's air and two points more.
    expect(L.verseTextSize * L.verseLineGapEm - L.versePillPad).toBeGreaterThanOrEqual(2);
  });

  it('is three pieces under one opacity: its ends keep their shape whatever the word’s width', async () => {
    await renderLine();
    const pills = screen.getAllByTestId('onboarding-verse-pill', { includeHiddenElements: true });
    expect(pills).toHaveLength(recitedLines(fatiha).length);
    for (const pill of pills) {
      const pieces = pill.children.filter((child) => typeof child !== 'string');
      expect(pieces).toHaveLength(3);
      for (const piece of pieces) {
        const style = StyleSheet.flatten((piece as typeof pill).props.style as never) as {
          height: number;
          transform?: Record<string, unknown>[];
        };
        expect(style.height).toBe(L.versePillHeight);
        // No piece is squeezed in height, and the two ends are never stretched at all.
        for (const step of style.transform ?? []) expect(step).not.toHaveProperty('scaleY');
      }
      const ends = [pieces[0], pieces[2]].map(
        (piece) =>
          StyleSheet.flatten((piece as typeof pill).props.style as never) as {
            width: number;
            transform?: Record<string, unknown>[];
          },
      );
      for (const end of ends) {
        expect(end.width).toBe(L.versePillRadius);
        for (const step of end.transform ?? []) expect(step).not.toHaveProperty('scaleX');
      }
    }
  });
});

// Audit defect 6 (D105): in Arabic the pill's pieces showed as two grey bars to the right of the
// verse (intro-02-ar-clair.png). The pill is placed with physical coordinates measured from the
// row's left edge, but in a right-to-left interface React Native swaps `left` for `start`, and the
// verse's row is itself right to left: the pieces were anchored to the right edge, and their
// rounded ends mirrored. The pill therefore lies in a lane that reads left to right.
describe('the pill, in a right-to-left interface', () => {
  it('lies in a left-to-right lane, so its physical coordinates and round ends are not mirrored', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    await renderLine();
    const pills = screen.getAllByTestId('onboarding-verse-pill', { includeHiddenElements: true });
    for (const pill of pills) {
      const lane = pill.parent;
      const laneStyle = StyleSheet.flatten(lane?.props.style as never) as Record<string, unknown>;
      expect(laneStyle.direction).toBe('ltr');
      // The lane spans the row on both edges, so the swap of left and right cannot move it.
      expect(laneStyle).toMatchObject({ position: 'absolute', left: 0, right: 0 });
    }
  });
});
