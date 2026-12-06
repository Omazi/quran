/**
 * Where each piece of the first launch's stage sits, from the size of the screen and its safe
 * area, as the owner's chosen prototype places them (`layout()`). Computed once per size; the
 * stage then moves the pieces with transforms only.
 */

import { GARDEN_PICTURE_PIXELS, islandPictureWidth } from '@/features/garden';
import {
  firstDropShapes as F,
  pieceSizes,
  storySunShape,
  introV2Shapes as V,
  voiceStoryDetails as D,
  voiceStoryLayout as L,
} from '@/ui';

import { BASMALA_INK } from './basmala-ink';
import { EARTH_TOP, FOUNTAIN } from './config';

export interface StageSize {
  readonly width: number;
  readonly height: number;
  /** The safe area's top and bottom insets. */
  readonly top: number;
  readonly bottom: number;
}

export interface StageLayout {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly bottom: number;
  /** The garden picture's box on the story pages. */
  readonly garden: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
  /**
   * Where the garden's top would be in the middle of its slot, before it comes down towards the
   * words (D110): the first page lays its basmala out in the room above this, so it stays on its
   * band of sky (`SKY_TEXT_BANDS.basmala`) and the drop falls the longer way.
   */
  readonly gardenSlotTop: number;
  /** The recited line's top, the thread's centre line, the words' top. */
  readonly verseTop: number;
  readonly waveY: number;
  readonly copyTop: number;
  /**
   * Where the words would stand had the garden not given way (D122): the pages without the
   * story's garden (the friends) keep it.
   */
  readonly usualCopyTop: number;
  readonly hintTop: number;
  readonly brandTop: number;
  readonly dotsTop: number;
  /** Above the settings: the garden's lift from its story place, its scale on each page. */
  readonly previewLift: number;
  readonly goalScale: number;
  readonly remindersScale: number;
  readonly goalTop: number;
  readonly remindersTop: number;
  /**
   * The last page's sheet (D122): the gap from the screen's bottom edge to its bottom, and the
   * most it may be tall, from there up to 8 points under the garden's caption.
   */
  readonly setupBottomGap: number;
  readonly setupRoom: number;
  /** The lowest the sun of a sky may stand: its disc 16 points above the words (D122). */
  readonly sunLowestY: number;
  /** The mushaf page of the voice page: its top, side inset, text size and line height. */
  readonly pageTop: number;
  readonly pageTextSize: number;
  readonly pageLineHeight: number;
  /** The listening rosette: its radius and centre, then its centre once the passage is found. */
  readonly rosetteRadius: number;
  readonly rosetteY: number;
  readonly listenLabelTop: number;
}

const PICTURE_RATIO = GARDEN_PICTURE_PIXELS.width / GARDEN_PICTURE_PIXELS.height;

/**
 * `words.wordsHeight`: the tallest block of words the pages set at `copyTop`, as measured (page 3's
 * with the room of « Touche ton jardin » under it). Where it does not fit above the indicator,
 * the garden gives way first (D122): it shrinks from its slot's top, never under
 * `gardenGiveWayMin` of its size, and the words rise under it.
 */
export function stageLayout(
  { width: W, height: H, top, bottom }: StageSize,
  words: { readonly wordsHeight?: number } = {},
): StageLayout {
  if (!(W > 0) || !(H > 0)) throw new RangeError(`The stage needs a size, received ${W} × ${H}.`);
  // The garden's slot is the prototype's; the garden in it is never so wide that its island comes
  // closer than 16 points to an edge (« l'île entière », D75): narrower, it is centred in the slot,
  // and the words under it stay where the prototype puts them, on their band of sky.
  const slotHeight = Math.min((W * L.gardenWidthShare) / PICTURE_RATIO, H * L.gardenHeightShare);
  // The recited line is under the mark, above the garden (D81; ui-complet chapter 2): the garden
  // starts under it, never higher than the prototype's slot.
  const verseTop = top + L.brandTop + L.brandHeight + L.verseBelowBrand;
  const slotTop = Math.max(
    top + Math.max(L.gardenTopMin, H * L.gardenTopShare),
    verseTop + L.verseLineHeight + L.gardenBelowVerse,
  );
  const fullHeight = Math.min(
    slotHeight,
    islandPictureWidth(W, GARDEN_PICTURE_PIXELS.width) / PICTURE_RATIO,
  );
  // The thread of the voice no longer runs under the garden on the story's pages (ui-complet
  // chapter 2: no equaliser); its line is where it starts on the way into the voice page's bar.
  const waveY = slotTop + slotHeight + Math.max(L.waveGapMin, H * L.waveGapShare);
  const usualCopyTop = Math.max(
    slotTop + slotHeight + L.copyBelowGarden,
    H - L.copyFromBottom - bottom,
    H * L.copyTopShare,
  );
  const lowestWords = H - bottom - L.indicatorFromBottom - L.indicatorHeight - L.copyAboveIndicator;
  const overflow =
    words.wordsHeight === undefined ? 0 : usualCopyTop + words.wordsHeight - lowestWords;
  // Short screen, tall words (D122): the garden gives way first, from its slot's top.
  const gardenHeight =
    overflow > 0
      ? Math.min(
          fullHeight,
          Math.max(
            fullHeight * L.gardenGiveWayMin,
            lowestWords - (words.wordsHeight ?? 0) - L.copyBelowGarden - slotTop,
          ),
        )
      : fullHeight;
  const gardenWidth = gardenHeight * PICTURE_RATIO;
  const centredTop = overflow > 0 ? slotTop : slotTop + (slotHeight - gardenHeight) / 2;
  const copyTop =
    overflow > 0
      ? Math.max(slotTop + gardenHeight + L.copyBelowGarden, lowestWords - (words.wordsHeight ?? 0))
      : usualCopyTop;
  // The garden comes down towards the words when the sky between them is empty (D110, audit A to
  // Z 4): at most `gardenAboveCopy` above them, never higher than its slot puts it.
  const gardenTop = Math.max(centredTop, copyTop - L.gardenAboveCopy - gardenHeight);
  const previewTop = top + L.previewTop;
  const goalScale = Math.min(L.goalPreviewMax, (H * L.goalPreviewShare) / gardenHeight);
  const remindersScale = Math.min(
    L.remindersPreviewMax,
    (H * L.remindersPreviewShare) / gardenHeight,
  );
  const pageTextSize = Math.min(L.pageTextMax, (W - 4 * L.pageInset) / L.pageTextEms);
  const rosetteRadius = Math.min(W * L.rosetteWidthShare, H * L.rosetteHeightShare);
  const rosetteY =
    top + Math.min(H * L.rosetteTopShare, copyTop - rosetteRadius * L.rosetteAboveCopy);
  // The mockup's 30 points from the edge where there is a home indicator; the account sheet's 8
  // over the inset where there is none (an iPhone SE).
  const setupBottomGap = Math.max(
    pieceSizes.accountPanelMargin,
    Math.min(L.setupSheetFromEdge, bottom + pieceSizes.accountPanelMargin),
  );
  const setupTopMin = previewTop + L.captionTop + L.captionHeight + L.setupSheetBelowCaption;
  return {
    width: W,
    height: H,
    top,
    bottom,
    garden: {
      left: (W - gardenWidth) / 2,
      top: gardenTop,
      width: gardenWidth,
      height: gardenHeight,
    },
    gardenSlotTop: centredTop,
    verseTop,
    waveY,
    copyTop,
    usualCopyTop,
    hintTop: H - bottom - L.hintFromBottom,
    brandTop: top + L.brandTop,
    dotsTop: H / 2 - L.dotsAboveCentre,
    previewLift: previewTop - gardenTop,
    goalScale,
    remindersScale,
    goalTop: previewTop + gardenHeight * goalScale + L.goalPanelGap,
    remindersTop: previewTop + gardenHeight * remindersScale + L.remindersPanelGap,
    setupBottomGap,
    setupRoom: H - setupBottomGap - setupTopMin,
    sunLowestY: copyTop - storySunShape.disc - storySunShape.aboveWords,
    pageTop: top + Math.max(L.pageTopMin, H * L.pageTopShare),
    pageTextSize,
    pageLineHeight: Math.round(pageTextSize * L.pageLineEm),
    rosetteRadius,
    rosetteY,
    listenLabelTop: rosetteY + rosetteRadius * L.rosetteLabelBelow,
  };
}

/** The top of the horizontal page indicator, above the bottom inset. */
export function indicatorTop(stage: StageLayout): number {
  return stage.height - stage.bottom - L.indicatorFromBottom - L.indicatorHeight;
}

/** The lowest the words of a page may reach: above the indicator. */
function wordsLimit(stage: StageLayout): number {
  return indicatorTop(stage) - L.copyAboveIndicator;
}

export interface VoicePageLayout {
  readonly pageTop: number;
  readonly pageTextSize: number;
  readonly pageLineHeight: number;
  /** The head of the page (the surah's cartouche): its margin above and its height. */
  readonly headTop: number;
  readonly headHeight: number;
  /** Everything of the card but its lines, and the whole card. */
  readonly cardFixedHeight: number;
  readonly cardHeight: number;
  /** The listening pill, on its own line under the page. */
  readonly barTop: number;
  /** The words of the page, under the pill. */
  readonly copyTop: number;
  /** The word highlight's height: 1.45 em. */
  readonly pillHeight: number;
}

/**
 * The voice page stacked without overlap (owner, 27 November 2026: the pill "J'écoute" drawn over
 * the title): the mushaf page under the app's name, the pill on its own line under it, the words
 * under the pill and above the indicator. The words are measured (`copyHeight`); the Quran text
 * takes the room that is left, between 17 and 22 pt (Amiri Quran, D53), its lines as printed
 * (`lineCount`).
 */
export function voicePageLayout(
  stage: StageLayout,
  { lineCount, copyHeight }: { lineCount: number; copyHeight: number },
): VoicePageLayout {
  if (!(lineCount > 0)) throw new RangeError(`The page needs lines, received ${lineCount}.`);
  const pageTop =
    Math.max(stage.pageTop - L.pageBelowBrand, stage.brandTop + L.brandHeight) + L.pageBelowBrand;
  const limit = wordsLimit(stage);
  // From the bottom: the words, the pill, then the room left for the page.
  const lowestCopy = limit - copyHeight;
  const roomForCard = lowestCopy - L.copyGapAboveWords - L.followHeight - L.pillGapAbove - pageTop;
  const widest = Math.min(L.pageTextMax, (stage.width - 4 * L.pageInset) / L.pageTextEms);
  const fixedOf = (headTop: number, headHeight: number) =>
    headTop + headHeight + D.pageHeadBottom + D.pageLinesTop + L.pageBottomPadOwn;
  const fit = (headTop: number, headHeight: number) => {
    const fixed = fixedOf(headTop, headHeight);
    const line = (roomForCard - fixed) / lineCount;
    const size = Math.min(widest, line / L.pageLineEmMin);
    return { fixed, size, line: Math.min(line, size * L.pageLineEm) };
  };
  let headTop: number = L.pageHeadTop;
  let headHeight: number = L.pageHeadHeight;
  let chosen = fit(headTop, headHeight);
  if (chosen.size < widest) {
    // A short screen: the compact head first, then the text shrinks, never under 17 pt.
    headTop = L.pageHeadTopCompact;
    headHeight = L.pageHeadHeightCompact;
    chosen = fit(headTop, headHeight);
  }
  const pageTextSize = Math.max(L.pageTextMin, Math.floor(chosen.size * 2) / 2);
  const pageLineHeight = Math.max(
    Math.ceil(pageTextSize * L.pageLineEmMin),
    Math.floor(Math.min(chosen.line, pageTextSize * L.pageLineEm)),
  );
  const cardHeight = chosen.fixed + lineCount * pageLineHeight;
  const barTop = pageTop + cardHeight + L.pillGapAbove;
  const copyTop = Math.max(barTop + L.followHeight + L.copyGapAboveWords, lowestCopy);
  return {
    pageTop,
    pageTextSize,
    pageLineHeight,
    headTop,
    headHeight,
    cardFixedHeight: chosen.fixed,
    cardHeight,
    barTop,
    copyTop,
    pillHeight: pageTextSize * L.pagePillEm,
  };
}

export interface RecognitionPageLayout {
  readonly rosetteY: number;
  readonly rosetteRadius: number;
  /** The state line under the rosette ("Touche pour écouter", "J'écoute…", "Trouvé"). */
  readonly stateTop: number;
  /** The slot under it: the button "Écouter" waits at its top, the card rises into it. */
  readonly slotTop: number;
  readonly copyTop: number;
}

/**
 * The recognition page stacked without overlap (MOTION-SPEC.md §3: the card rises into the room
 * the button had): from the bottom, the indicator, the words (measured), the slot as tall as the
 * card (measured), the state line, and the rosette in the band left under the app's name.
 */
export function recognitionPageLayout(
  stage: StageLayout,
  { copyHeight, cardHeight }: { copyHeight: number; cardHeight: number },
): RecognitionPageLayout {
  const copyTop = wordsLimit(stage) - copyHeight;
  const slotTop = copyTop - L.slotAboveCopy - cardHeight;
  const stateTop = slotTop - L.listenGap - L.listenStateHeight;
  const bandTop = stage.brandTop + L.brandHeight + L.listenGap;
  const bandBottom = stateTop - L.listenGap;
  const rosetteRadius = Math.max(0, Math.min(stage.rosetteRadius, (bandBottom - bandTop) / 2));
  // As high as the prototype puts it (34 % of the height), never into the state line.
  const rosetteY = Math.max(
    bandTop + rosetteRadius,
    Math.min(stage.rosetteY, bandBottom - rosetteRadius),
  );
  return { rosetteY, rosetteRadius, stateTop, slotTop, copyTop };
}

/**
 * A settings page (the goal, the reminders): its panel under the garden a month from now, never
 * under the indicator (the goal) or off the screen (the reminders, whose last button takes the
 * indicator's room on the last page). When the measured panel does not fit, it goes up and the
 * garden above it gets smaller, never under `previewScaleMin`.
 *
 * The last page (`setup`, D98) is a sheet of glass at the bottom, where the validated mockup puts
 * it (D122: 30 points from the edge, `setupBottomGap`): the garden a month from now above it, as
 * large as the room allows up to the story's size, its foot a little under the glass (`lift` moves
 * it there when it is at its largest). The sheet never rises over the garden's caption, the brand
 * above it, or a garden smaller than a third: taller than `setupRoom`, it keeps that height and
 * its content scrolls (`height`).
 */
export function settingsPageLayout(
  stage: StageLayout,
  { kind, panelHeight }: { kind: 'goal' | 'reminders' | 'setup'; panelHeight: number },
): { top: number; scale: number; lift: number; height: number } {
  const previewTop = stage.top + L.previewTop;
  if (kind === 'setup') {
    const height = Math.min(panelHeight, stage.setupRoom);
    const top = stage.height - stage.setupBottomGap - height;
    const foot = top + L.setupGardenUnderSheet;
    const scale = Math.max(
      L.previewScaleMin,
      Math.min(L.setupPreviewMax, (foot - previewTop) / stage.garden.height),
    );
    const gardenTop = Math.max(previewTop, foot - stage.garden.height * scale);
    return { top, scale, lift: gardenTop - stage.garden.top, height };
  }
  const top = kind === 'goal' ? stage.goalTop : stage.remindersTop;
  const scale = kind === 'goal' ? stage.goalScale : stage.remindersScale;
  const gap = kind === 'goal' ? L.goalPanelGap : L.remindersPanelGap;
  const lift = stage.previewLift;
  const limit =
    kind === 'goal' ? wordsLimit(stage) : stage.height - stage.bottom - L.indicatorFromBottom;
  if (top + panelHeight <= limit) return { top, scale, lift, height: panelHeight };
  const room = limit - panelHeight - gap - previewTop;
  const fitted = Math.max(L.previewScaleMin, Math.min(scale, room / stage.garden.height));
  return {
    top: previewTop + stage.garden.height * fitted + gap,
    scale: fitted,
    lift,
    height: panelHeight,
  };
}

export interface FirstDropLayout {
  /** The basmala written in gold ink: its font size, its baseline, the left of its line. */
  readonly size: number;
  readonly baseline: number;
  readonly left: number;
  /** The top and the bottom of its ink, and its width as the font lays it. */
  readonly inkTop: number;
  readonly inkBottom: number;
  readonly width: number;
  /** The middle of the drop where it hangs, where it lands (the middle of the earth), the way down. */
  readonly dropX: number;
  readonly dropY: number;
  readonly impactX: number;
  readonly impactY: number;
  readonly fall: number;
}

/**
 * The first page's moment on a screen (first-drop.ts): the basmala between the app's name and the
 * far corner of the earth, as large as that room and the width allow (34 points on an iPhone 13),
 * the drop hanging under its ink, over the middle of the earth where it lands. The line is laid
 * out on its ink (1.24 em over the baseline, 0.75 under: `BASMALA_INK.ink`), so nothing of it is
 * ever cut.
 */
export function firstDropLayout(stage: StageLayout): FirstDropLayout {
  const em = BASMALA_INK.unitsPerEm;
  const inkAbove = -BASMALA_INK.ink[1] / em;
  const inkBelow = BASMALA_INK.ink[3] / em;
  const ky = stage.garden.height / GARDEN_PICTURE_PIXELS.height;
  const kx = stage.garden.width / GARDEN_PICTURE_PIXELS.width;
  // The room of the basmala ends at the earth where the slot puts it (D110: the garden then comes
  // down, the drop falls further).
  const earthTop = stage.gardenSlotTop + EARTH_TOP.top[1] * ky;
  const roomTop = stage.brandTop + L.brandHeight + F.inkBelowName;
  const room = earthTop - F.dropBelowInk - F.dropAboveEarth - roomTop;
  const widest = ((stage.width - 2 * F.inkSideMargin) * em) / BASMALA_INK.advance;
  const size = Math.max(
    F.inkSizeMin,
    Math.min(F.inkSizeMax, Math.floor(Math.min(room / (inkAbove + inkBelow), widest))),
  );
  const inkHeight = (inkAbove + inkBelow) * size;
  const inkTop = roomTop + Math.max(0, (room - inkHeight) / 2);
  const baseline = inkTop + inkAbove * size;
  const inkBottom = baseline + inkBelow * size;
  const width = (BASMALA_INK.advance * size) / em;
  const dropY = inkBottom + F.dropBelowInk;
  const impactX = stage.garden.left + FOUNTAIN.cx * kx;
  const impactY = stage.garden.top + FOUNTAIN.cy * ky;
  return {
    size,
    baseline,
    left: (stage.width - width) / 2,
    inkTop,
    inkBottom,
    width,
    dropX: stage.width / 2,
    dropY,
    impactX,
    impactY,
    fall: impactY - dropY,
  };
}

/** A picture placed on the screen, in points. */
export interface PlacedPicture {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface ArchipelagoLayout {
  /**
   * The complete garden in front, as a transform of its story box (its origin is its top centre):
   * its scale, and how far its top centre moves.
   */
  readonly main: { readonly scale: number; readonly dx: number; readonly dy: number };
  /** The gardens to come, levels 2 to 7, nearest first, and how far each one is (0 to 1). */
  readonly isles: readonly (PlacedPicture & { readonly far: number })[];
  /** The dotted path from the front garden through the six, as an SVG path. */
  readonly trail: string;
}

/**
 * Page 3, « Une khatma, un nouveau jardin. » (D81): the mockup's composition (`introV2Shapes`),
 * scaled to fit between the recited line and the words. The front garden is the story's garden
 * stepped back: its box scaled about its top centre. In right to left the path is mirrored, so the
 * caption keeps its clear corner. The whole of each island stays on the screen (D75): every
 * garden is narrower than the story's, centred well inside the width.
 */
export function archipelagoLayout(stage: StageLayout, isRightToLeft: boolean): ArchipelagoLayout {
  const box = stage.garden;
  const unit = box.width / V.storyGardenWidth;
  const mockTop = Math.min(...V.isles.map((isle) => isle.top));
  const mockBottom = V.mainTop + V.mainWidth / PICTURE_RATIO;
  const top = stage.verseTop + L.verseLineHeight + V.islesBelowVerse;
  const bottom = stage.copyTop - V.mainAboveCopy;
  const fit = Math.min(1, (bottom - top) / ((mockBottom - mockTop) * unit));
  const k = unit * fit;
  const side = isRightToLeft ? -1 : 1;
  const centre = stage.width / 2;
  const mainScale = (V.mainWidth / V.storyGardenWidth) * fit;
  const mainTop = bottom - (V.mainWidth / PICTURE_RATIO) * k;
  const mapX = (x: number) => centre + side * x * k;
  const mapY = (y: number) => mainTop + (y - V.mainTop) * k;
  const isles = V.isles.map((isle, index) => {
    const width = isle.width * k;
    return {
      left: mapX(isle.x) - width / 2,
      top: mapY(isle.top),
      width,
      height: width / PICTURE_RATIO,
      far: index / (V.isles.length - 1),
    };
  });
  // The path joins the islands' middles (the mockup's `cy`: half the earth's height down).
  const middle = (mockTopOf: number, width: number) => mockTopOf + (width / PICTURE_RATIO) * 0.52;
  const points = [
    [V.mainShift, middle(V.mainTop, V.mainWidth) - 40] as const,
    ...V.isles.map((isle) => [isle.x, middle(isle.top, isle.width)] as const),
  ].map(([x, y]) => [mapX(x), mapY(y)] as const);
  let trail = `M${points[0]?.[0].toFixed(1)} ${points[0]?.[1].toFixed(1)}`;
  for (let k2 = 1; k2 < points.length; k2 += 1) {
    const a = points[k2 - 1];
    const b = points[k2];
    if (a === undefined || b === undefined) continue;
    const cx = a[0] + (b[0] - a[0]) * 0.2;
    const cy = b[1] + (a[1] - b[1]) * 0.15;
    trail += ` Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }
  return {
    main: {
      scale: mainScale,
      dx: mapX(V.mainShift) - (box.left + box.width / 2),
      dy: mainTop - box.top,
    },
    isles,
    trail,
  };
}

export interface FriendsLayout {
  readonly you: PlacedPicture;
  readonly other: PlacedPicture;
  /** The top of each garden's chip, under its picture. */
  readonly youChipTop: number;
  readonly otherChipTop: number;
  /** The bottom of the week's card (its top follows its measured height). */
  readonly weekBottom: number;
}

/**
 * Page 8, « Lis avec tes proches. » (D81): two gardens side by side, yours and a friend's, each
 * with its chip under it, then the group's week above the words. The gardens fit the room left
 * between the mark and the card (`cardHeight`, measured): they give way when the text grows.
 */
export function friendsLayout(
  stage: StageLayout,
  cardHeight: number,
  chipHeight: number,
  isRightToLeft: boolean,
): FriendsLayout {
  const weekBottom = stage.usualCopyTop - V.weekAboveCopy;
  const roomTop = stage.brandTop + L.brandHeight + V.islesBelowVerse;
  const roomBottom = weekBottom - cardHeight - V.islesBelowVerse;
  const room = roomBottom - roomTop;
  // Your garden's height for a scale of 1: your chip hangs under it, the friend's under its own
  // garden, and never less than `chipsApart` under yours (D122: the gardens shrink with a short
  // screen, the chips do not; « Mostapha » covered « Toi »).
  const youHeight = V.friendYou.width / PICTURE_RATIO;
  const scale = Math.max(
    0,
    Math.min(
      stage.width / V.mockWidth,
      (room - V.chipBelowGarden - chipHeight) / V.friendsHeight,
      (room - V.chipBelowGarden - 2 * chipHeight - V.chipsApart) / youHeight,
    ),
  );
  const youChipOffset = youHeight * scale + V.chipBelowGarden;
  const otherChipOffset = Math.max(
    V.friendsHeight * scale + V.chipBelowGarden,
    youChipOffset + chipHeight + V.chipsApart,
  );
  const span = otherChipOffset + chipHeight;
  // Where even the two chips do not fit (320 points wide, display zoom), they may use the margin
  // under the app's name rather than cover the week.
  const top =
    span <= room
      ? roomTop + (room - span) / 2
      : Math.max(stage.brandTop + L.brandHeight, roomBottom - span);
  const side = isRightToLeft ? -1 : 1;
  const place = (shape: { x: number; top: number; width: number }): PlacedPicture => {
    const width = shape.width * scale;
    return {
      left: stage.width / 2 + side * shape.x * scale - width / 2,
      top: top + shape.top * scale,
      width,
      height: width / PICTURE_RATIO,
    };
  };
  const you = place(V.friendYou);
  const other = place(V.friendOther);
  return {
    you,
    other,
    youChipTop: top + youChipOffset,
    otherChipTop: top + otherChipOffset,
    weekBottom,
  };
}

/**
 * The top of « Jardin 1 sur 7 » (D122): at the top of the front garden, which is the story's garden
 * stepped back (`main`, scaled about its top centre), as every caption hangs at its garden's top.
 * It followed the story's place before and sat on one of the islands (mockup `apres-page2-fr.jpg`:
 * beside the front garden, over nothing).
 */
export function gardenCaptionTop(stage: StageLayout, archipelago: ArchipelagoLayout): number {
  return stage.garden.top + archipelago.main.dy + L.captionTop;
}
