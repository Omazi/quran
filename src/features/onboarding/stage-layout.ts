/**
 * Where each piece of the first launch's stage sits, from the size of the screen and its safe
 * area, as the owner's chosen prototype places them (`layout()`). Computed once per size; the
 * stage then moves the pieces with transforms only.
 */

import { GARDEN_PICTURE_PIXELS, islandPictureWidth } from '@/features/garden';
import { firstDropShapes as F, voiceStoryDetails as D, voiceStoryLayout as L } from '@/ui';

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
  /** The recited line's top, the thread's centre line, the words' top. */
  readonly verseTop: number;
  readonly waveY: number;
  readonly copyTop: number;
  readonly glowTop: number;
  readonly hintTop: number;
  readonly brandTop: number;
  readonly dotsTop: number;
  /** Above the settings: the garden's lift from its story place, its scale on each page. */
  readonly previewLift: number;
  readonly goalScale: number;
  readonly remindersScale: number;
  readonly goalTop: number;
  readonly remindersTop: number;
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

export function stageLayout({ width: W, height: H, top, bottom }: StageSize): StageLayout {
  if (!(W > 0) || !(H > 0)) throw new RangeError(`The stage needs a size, received ${W} × ${H}.`);
  // The garden's slot is the prototype's; the garden in it is never so wide that its island comes
  // closer than 16 points to an edge (« l'île entière », D75): narrower, it is centred in the slot,
  // and the words under it stay where the prototype puts them, on their band of sky.
  const slotHeight = Math.min((W * L.gardenWidthShare) / PICTURE_RATIO, H * L.gardenHeightShare);
  const slotTop = top + Math.max(L.gardenTopMin, H * L.gardenTopShare);
  const gardenHeight = Math.min(
    slotHeight,
    islandPictureWidth(W, GARDEN_PICTURE_PIXELS.width) / PICTURE_RATIO,
  );
  const gardenWidth = gardenHeight * PICTURE_RATIO;
  const gardenTop = slotTop + (slotHeight - gardenHeight) / 2;
  const verseTop = slotTop + slotHeight + Math.max(L.verseGapMin, H * L.verseGapShare);
  const waveY = verseTop + L.verseLineHeight + Math.max(L.waveGapMin, H * L.waveGapShare);
  const copyTop = Math.max(waveY + L.copyBelowWave, H - L.copyFromBottom - bottom);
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
    verseTop,
    waveY,
    copyTop,
    glowTop: gardenTop + gardenHeight / 2 - L.glowHeight / 2,
    hintTop: H - bottom - L.hintFromBottom,
    brandTop: top + L.brandTop,
    dotsTop: H / 2 - L.dotsAboveCentre,
    previewLift: previewTop - gardenTop,
    goalScale,
    remindersScale,
    goalTop: previewTop + gardenHeight * goalScale + L.goalPanelGap,
    remindersTop: previewTop + gardenHeight * remindersScale + L.remindersPanelGap,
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
 */
export function settingsPageLayout(
  stage: StageLayout,
  { kind, panelHeight }: { kind: 'goal' | 'reminders'; panelHeight: number },
): { top: number; scale: number } {
  const top = kind === 'goal' ? stage.goalTop : stage.remindersTop;
  const scale = kind === 'goal' ? stage.goalScale : stage.remindersScale;
  const gap = kind === 'goal' ? L.goalPanelGap : L.remindersPanelGap;
  const limit =
    kind === 'goal' ? wordsLimit(stage) : stage.height - stage.bottom - L.indicatorFromBottom;
  if (top + panelHeight <= limit) return { top, scale };
  const previewTop = stage.top + L.previewTop;
  const room = limit - panelHeight - gap - previewTop;
  const fitted = Math.max(L.previewScaleMin, Math.min(scale, room / stage.garden.height));
  return { top: previewTop + stage.garden.height * fitted + gap, scale: fitted };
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
  const earthTop = stage.garden.top + EARTH_TOP.top[1] * ky;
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
