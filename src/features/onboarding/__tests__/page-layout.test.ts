import { introV2Shapes as V, pieceSizes, storySunShape, voiceStoryLayout as L } from '@/ui';

import {
  archipelagoLayout,
  friendsLayout,
  gardenCaptionTop,
  indicatorTop,
  recognitionPageLayout,
  settingsPageLayout,
  stageLayout,
  voicePageLayout,
  type StageSize,
} from '../stage-layout';

/** The three iPhones the owner asked for, with their safe areas. */
const SCREENS: readonly StageSize[] = [
  { width: 375, height: 667, top: 20, bottom: 0 },
  { width: 390, height: 844, top: 47, bottom: 34 },
  { width: 430, height: 932, top: 59, bottom: 34 },
];

/** Al-Fatiha on page 1 of the mushaf: seven lines. */
const FATIHA_LINES = 7;

/** From the screen's bottom edge to the bottom of the last page's sheet (D122). */
function setupSheetGap(size: StageSize): number {
  return Math.max(
    pieceSizes.accountPanelMargin,
    Math.min(L.setupSheetFromEdge, size.bottom + pieceSizes.accountPanelMargin),
  );
}

/** Long copy, as French with a large text size: two title lines, four sentence lines. */
const TALL_COPY = 190;

interface Box {
  readonly name: string;
  readonly top: number;
  readonly bottom: number;
}

function expectNoOverlap(boxes: readonly Box[]) {
  const sorted = [...boxes].sort((a, b) => a.top - b.top);
  for (let i = 1; i < sorted.length; i += 1) {
    const above = sorted[i - 1] as Box;
    const below = sorted[i] as Box;
    if (above.bottom > below.top) {
      throw new Error(
        `${above.name} (${above.top.toFixed(1)}–${above.bottom.toFixed(1)}) covers ${below.name} ` +
          `(${below.top.toFixed(1)}–${below.bottom.toFixed(1)})`,
      );
    }
  }
}

describe('the voice page: the listening pill has its own room (owner, 27 November 2026)', () => {
  it.each(SCREENS)('stacks mushaf, pill, words and indicator without overlap on %o', (size) => {
    const stage = stageLayout(size);
    for (const copyHeight of [120, TALL_COPY]) {
      const voice = voicePageLayout(stage, { lineCount: FATIHA_LINES, copyHeight });
      expectNoOverlap([
        { name: 'brand', top: stage.brandTop, bottom: stage.brandTop + L.brandHeight },
        { name: 'mushaf', top: voice.pageTop, bottom: voice.pageTop + voice.cardHeight },
        { name: 'pill', top: voice.barTop, bottom: voice.barTop + L.followHeight },
        { name: 'words', top: voice.copyTop, bottom: voice.copyTop + copyHeight },
        {
          name: 'indicator',
          top: indicatorTop(stage),
          bottom: indicatorTop(stage) + L.indicatorHeight,
        },
      ]);
      expect(indicatorTop(stage) + L.indicatorHeight).toBeLessThanOrEqual(
        size.height - size.bottom,
      );
    }
  });

  it('keeps the Quran text legible: at least 17 pt, at most the prototype’s 24 pt', () => {
    for (const size of SCREENS) {
      const voice = voicePageLayout(stageLayout(size), {
        lineCount: FATIHA_LINES,
        copyHeight: TALL_COPY,
      });
      expect(voice.pageTextSize).toBeGreaterThanOrEqual(17);
      expect(voice.pageTextSize).toBeLessThanOrEqual(L.pageTextMax);
      // A line is tall enough for the word highlight (1.45 em, MOTION-SPEC.md §4).
      expect(voice.pageLineHeight).toBeGreaterThanOrEqual(voice.pillHeight);
      expect(voice.pillHeight).toBeCloseTo(voice.pageTextSize * 1.45);
    }
  });

  it('the card’s height is its parts: head, lines, padding', () => {
    const voice = voicePageLayout(stageLayout(SCREENS[1] as StageSize), {
      lineCount: FATIHA_LINES,
      copyHeight: 150,
    });
    expect(voice.cardHeight).toBeCloseTo(voice.cardFixedHeight + 7 * voice.pageLineHeight);
  });
});

describe('the recognition page: the card rises where the button was (MOTION-SPEC.md §3)', () => {
  it.each(SCREENS)('stacks rosette, state, button or card, words, indicator on %o', (size) => {
    const stage = stageLayout(size);
    for (const copyHeight of [120, TALL_COPY]) {
      // The card of the mockup: its head and the verse, no buttons (about 160 pt).
      const page = recognitionPageLayout(stage, { copyHeight, cardHeight: 160 });
      expectNoOverlap([
        { name: 'brand', top: stage.brandTop, bottom: stage.brandTop + L.brandHeight },
        {
          name: 'rosette',
          top: page.rosetteY - page.rosetteRadius,
          bottom: page.rosetteY + page.rosetteRadius,
        },
        { name: 'state', top: page.stateTop, bottom: page.stateTop + L.listenStateHeight },
        { name: 'slot (button, then card)', top: page.slotTop, bottom: page.slotTop + 160 },
        { name: 'words', top: page.copyTop, bottom: page.copyTop + copyHeight },
        {
          name: 'indicator',
          top: indicatorTop(stage),
          bottom: indicatorTop(stage) + L.indicatorHeight,
        },
      ]);
      expect(page.rosetteRadius).toBeGreaterThan(40);
    }
  });
});

describe('the settings pages: the panel stays above the indicator, the button on screen', () => {
  // The panels as measured on the web export at 375 pt wide: the goal, the reminders with the button.
  const PANELS = { goal: 320, reminders: 494 } as const;

  it.each(SCREENS)('keeps the goal panel above the indicator, under its garden, on %o', (size) => {
    const stage = stageLayout(size);
    const goal = settingsPageLayout(stage, { kind: 'goal', panelHeight: PANELS.goal });
    expect(goal.top + PANELS.goal).toBeLessThanOrEqual(indicatorTop(stage) - L.copyAboveIndicator);
    expect(goal.top).toBeGreaterThanOrEqual(
      stage.top + L.previewTop + stage.garden.height * goal.scale,
    );
  });

  it.each(SCREENS)(
    'ends the reminders with the button on screen, where the indicator was, on %o',
    (size) => {
      const stage = stageLayout(size);
      const reminders = settingsPageLayout(stage, {
        kind: 'reminders',
        panelHeight: PANELS.reminders,
      });
      // On the last page the indicator gives its room to "Créer mon jardin".
      expect(reminders.top + PANELS.reminders).toBeLessThanOrEqual(
        size.height - size.bottom - L.indicatorFromBottom,
      );
      expect(reminders.top).toBeGreaterThanOrEqual(
        stage.top + L.previewTop + stage.garden.height * reminders.scale,
      );
      // The garden a month from now stays a garden: never under a third of its size.
      expect(reminders.scale).toBeGreaterThanOrEqual(L.previewScaleMin);
    },
  );

  it.each(SCREENS)(
    'sets the last page on a sheet of glass at the bottom, over its garden (D98), on %o',
    (size) => {
      const stage = stageLayout(size);
      const panelHeight = 500;
      const setup = settingsPageLayout(stage, { kind: 'setup', panelHeight });
      // The sheet sits where the validated mockup puts it (D122, `.sheet { bottom: 30px }` on a
      // screen whose bottom inset is 34), never closer to the inset than the account's sheet.
      expect(setup.top + panelHeight).toBeCloseTo(size.height - setupSheetGap(size));
      // The garden a month from now goes a little under the glass (the glass needs a scene to
      // float over: liquid-glass.md › Where the material belongs), never under a third of its size.
      // Where the garden is drawn: its story place, lifted (`lift`), at its scale.
      const gardenBottom = stage.garden.top + setup.lift + stage.garden.height * setup.scale;
      expect(gardenBottom).toBeGreaterThan(setup.top);
      expect(gardenBottom).toBeLessThanOrEqual(setup.top + L.setupGardenUnderSheet + 1e-6);
      expect(setup.scale).toBeGreaterThanOrEqual(L.previewScaleMin);
    },
  );

  // D122, point 2: the sheet was 90 points taller than the mockup and nothing held its top: on an
  // iPhone SE it covered the garden and bit into the app's name; at 320 points wide its title left
  // the screen. The sheet keeps the brand, the garden's caption and the garden in view; when it is
  // taller than that room it keeps the room and its content scrolls.
  const SMALL: readonly StageSize[] = [
    { width: 375, height: 667, top: 20, bottom: 0 },
    { width: 320, height: 568, top: 20, bottom: 0 },
  ];

  it.each([...SCREENS, ...SMALL])(
    'never lets the sheet rise over the app’s name or the garden’s caption, on %o',
    (size) => {
      const stage = stageLayout(size);
      const floor = stage.top + L.previewTop + L.captionTop + L.captionHeight;
      for (const panelHeight of [400, 527, 640, 900]) {
        const setup = settingsPageLayout(stage, { kind: 'setup', panelHeight });
        expect(setup.top).toBeGreaterThan(floor);
        expect(setup.top).toBeGreaterThan(stage.brandTop + L.brandHeight);
        // The sheet is never taller than its room: what does not fit scrolls inside it.
        expect(setup.height).toBe(Math.min(panelHeight, stage.setupRoom));
        expect(setup.top + setup.height).toBeCloseTo(size.height - setupSheetGap(size));
        expect(setup.scale).toBeGreaterThanOrEqual(L.previewScaleMin);
      }
    },
  );

  it('holds the whole sheet of the mockup on an iPhone SE, without scrolling', () => {
    // The mockup's sheet (`apres-page4-fr.jpg`, 393 points wide): 527 points tall.
    const stage = stageLayout(SMALL[0] as StageSize);
    expect(stage.setupRoom).toBeGreaterThanOrEqual(527);
  });

  it('changes nothing where there is room', () => {
    const stage = stageLayout(SCREENS[2] as StageSize);
    const goal = settingsPageLayout(stage, { kind: 'goal', panelHeight: PANELS.goal });
    expect(goal).toEqual({
      top: stage.goalTop,
      scale: stage.goalScale,
      lift: stage.previewLift,
      height: PANELS.goal,
    });
  });
});

describe('the story pages’ garden: the whole island, 16 points from each side (« l’île entière »)', () => {
  // The pictures were cut 16 px around the island (1170 px wide): the island is what is inside.
  const ISLAND_INSET = 16 / 1170;

  it.each(SCREENS)('keeps both tips at least 16 points from the edges on %o', (size) => {
    const { garden } = stageLayout(size);
    const islandLeft = garden.left + garden.width * ISLAND_INSET;
    const islandRight = garden.left + garden.width * (1 - ISLAND_INSET);
    expect(islandLeft).toBeGreaterThanOrEqual(16 - 1e-6);
    expect(islandRight).toBeLessThanOrEqual(size.width - 16 + 1e-6);
    expect(garden.left + garden.width / 2).toBeCloseTo(size.width / 2, 6);
  });
});

// Audit A to Z, defect 4 (D110): 128 to 220 points of empty sky between the garden and the title
// on nine pages. The garden comes down to close it, never onto the words, never higher than before.
describe('the story pages’ garden: close above the words (D110)', () => {
  const ALL = [
    ...SCREENS,
    { width: 393, height: 852, top: 59, bottom: 34 },
    { width: 393, height: 852, top: 0, bottom: 0 },
  ];

  it.each(ALL)('leaves at most the gap of the mockup above the title on %o', (size) => {
    const { garden, copyTop } = stageLayout(size);
    const gap = copyTop - (garden.top + garden.height);
    expect(gap).toBeLessThanOrEqual(L.gardenAboveCopy + 1e-6);
    expect(gap).toBeGreaterThanOrEqual(L.copyBelowGarden - 1e-6);
  });

  it.each(ALL)('keeps the garden under the recited line on %o', (size) => {
    const layout = stageLayout(size);
    expect(layout.garden.top).toBeGreaterThanOrEqual(
      layout.verseTop + L.verseLineHeight + L.gardenBelowVerse - 1e-6,
    );
  });
});

// D122, point 4: « Jardin 1 sur 7 » stayed where the story's garden had its top while that garden
// stepped back (page 2 of the first launch, page 3 of the eleven): it sat on one of the islands.
// As the mockup (`apres-page2-fr.jpg`), it hangs at the front garden's top, beside it, on nothing.
describe('the caption of the complete garden follows it as it steps back (D122)', () => {
  const ALL: readonly StageSize[] = [
    ...SCREENS,
    { width: 393, height: 852, top: 59, bottom: 34 },
    { width: 402, height: 874, top: 62, bottom: 34 },
    { width: 320, height: 568, top: 20, bottom: 0 },
  ];
  /** The widest caption of the three languages, « Jardin 1 sur 7 » with its dot, at most. */
  const CAPTION_WIDTH = 150;

  it.each(ALL)('hangs at the front garden’s top, over no island, on %o', (size) => {
    for (const isRightToLeft of [false, true]) {
      const stage = stageLayout(size);
      const archipelago = archipelagoLayout(stage, isRightToLeft);
      const top = gardenCaptionTop(stage, archipelago);
      const frontTop = stage.garden.top + archipelago.main.dy;
      expect(top).toBeCloseTo(frontTop + L.captionTop);
      const left = isRightToLeft ? size.width - L.captionStart - CAPTION_WIDTH : L.captionStart;
      for (const isle of archipelago.isles) {
        const apart =
          top >= isle.top + isle.height ||
          top + L.captionHeight <= isle.top ||
          left >= isle.left + isle.width ||
          left + CAPTION_WIDTH <= isle.left;
        expect(apart).toBe(true);
      }
    }
  });
});

// D122, point 5: the sun of a page touched its title (page 1, page 5 of the eleven, page 8 at 375).
describe('the sun of a page keeps off its words (D122)', () => {
  it.each([...SCREENS, { width: 320, height: 568, top: 20, bottom: 0 }])(
    'puts the lowest sun’s disc 16 points above the words at least, on %o',
    (size) => {
      const stage = stageLayout(size);
      expect(stage.sunLowestY + storySunShape.disc + storySunShape.aboveWords).toBeLessThanOrEqual(
        stage.copyTop,
      );
      expect(storySunShape.aboveWords).toBeGreaterThanOrEqual(16);
    },
  );
});

// D122, point 3: on an iPhone SE and at 320 points wide, page 8's labels covered one another
// (« Mostapha » over « Toi »): the gardens shrink with the screen, their labels do not.
describe('the labels of page 8 never cover one another (D122)', () => {
  const ALL: readonly StageSize[] = [
    ...SCREENS,
    { width: 393, height: 852, top: 59, bottom: 34 },
    { width: 320, height: 568, top: 20, bottom: 0 },
  ];
  // The week's card and a chip as the web export measures them at 320 points wide.
  const CARD = 176;
  const CHIP = 42;

  it.each(ALL)('stacks the friend’s label under yours, both above the week, on %o', (size) => {
    for (const isRightToLeft of [false, true]) {
      const stage = stageLayout(size);
      const place = friendsLayout(stage, CARD, CHIP, isRightToLeft);
      expect(place.otherChipTop).toBeGreaterThanOrEqual(place.youChipTop + CHIP + V.chipsApart);
      expect(place.otherChipTop + CHIP).toBeLessThanOrEqual(
        place.weekBottom - CARD - V.islesBelowVerse + 1e-6,
      );
      expect(place.you.top).toBeGreaterThanOrEqual(stage.brandTop + L.brandHeight);
    }
  });
});

// D122, point 3: at 320 points wide (display zoom), page 3's words ran under « Touche ton
// jardin : une page suffit. ». Where the tallest words of the story pages do not fit above the
// indicator, the garden gives way first (the reviewer's « réduire l'image d'abord »).
describe('the garden gives way to the words on a short screen (D122)', () => {
  const SHORT: StageSize = { width: 320, height: 568, top: 20, bottom: 0 };
  const TALL_WORDS = 204;

  it('raises the words above the indicator and shrinks the garden over them', () => {
    const before = stageLayout(SHORT);
    const after = stageLayout(SHORT, { wordsHeight: TALL_WORDS });
    expect(after.copyTop + TALL_WORDS).toBeLessThanOrEqual(
      indicatorTop(after) - L.copyAboveIndicator + 1e-6,
    );
    expect(after.garden.top + after.garden.height + L.copyBelowGarden).toBeLessThanOrEqual(
      after.copyTop + 1e-6,
    );
    expect(after.garden.height).toBeLessThan(before.garden.height);
    expect(after.garden.height).toBeGreaterThanOrEqual(before.garden.height * L.gardenGiveWayMin);
    // Still the whole island, centred.
    expect(after.garden.left + after.garden.width / 2).toBeCloseTo(SHORT.width / 2, 6);
  });

  // Page 3's words at 393 points wide, with the hint's room: two lines of title, three of text.
  const USUAL_WORDS = 181;

  it.each(SCREENS.slice(1))('changes nothing where the words fit, on %o', (size) => {
    expect(stageLayout(size, { wordsHeight: USUAL_WORDS })).toEqual(stageLayout(size));
  });
});
