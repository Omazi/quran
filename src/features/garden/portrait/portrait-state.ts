/**
 * What the garden's portrait shows (D133): the garden of an evening, its light, its glows. Pure:
 * numbers and ids in, a request out. The garden module decides what the garden is; this file only
 * tells it the evening (the hizb finished, the pages of the next) and names what it draws.
 */

import { quranStructure } from '@/data/quran';
import {
  computeGardenState,
  GARDEN_CATALOG,
  REFERENCE_GARDEN_VARIANT,
  type GardenState,
} from '@/domain/garden';
import type { HizbPageRange } from '@/domain/quran';
import { HIZB_COUNT } from '@/domain/quran/types';
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';

import { gardenStage, type GardenStage } from '../garden-picture';
import { growingTarget } from '../growth-motion';
import { GARDEN_3D } from '../garden3d/config';
import type { StageFrame } from '../garden3d/camera-rig';
import { islandExtent, stageFrameFor, type ViewSize } from '../garden3d/stage-frame';
import { PORTRAIT } from './config';

/** The growing element of an evening, as the 3D garden draws it. */
export interface PortraitGrowth {
  readonly hizb: number;
  /** 0 to 1. */
  readonly growth: number;
}

/** The garden of an evening: for the picture (`state`) and for the 3D garden (`stage`, `growth`). */
export interface PortraitScene {
  readonly state: GardenState;
  readonly stage: GardenStage;
  readonly growth: PortraitGrowth | null;
}

/**
 * Any day gives the same garden: a `GardenState` holds no date, the rules count days (as
 * `previewGardenState`).
 */
const EVENING = parseLocalDate('2026-01-01');

function pagesOfHizb(hizb: number, ranges: readonly HizbPageRange[]): number {
  const range = ranges[hizb - 1];
  if (range === undefined || range.hizb !== hizb) {
    throw new RangeError(`The mushaf has no hizb ${hizb}.`);
  }
  return range.lastPage - range.firstPage + 1;
}

/**
 * The garden with `hizbDone` hizb finished and `pagesInHizb` pages of the next one read: as the
 * person saw it that evening, read that day (the profile shows what the reading made grow: the
 * days of a period are days read, and the water runs). Phase, water and growth come from
 * `computeGardenState`.
 *
 * Throws a `RangeError` for a number of hizb outside 0 to 60, or pages that are not a whole
 * number from 0 to one less than the next hizb's (a whole hizb read is one more hizb done).
 */
export function portraitScene(
  hizbDone: number,
  pagesInHizb: number,
  ranges: readonly HizbPageRange[] = quranStructure.hizbPageRanges(),
  thirst: PortraitThirst | null = null,
): PortraitScene {
  if (!Number.isInteger(hizbDone) || hizbDone < 0 || hizbDone > HIZB_COUNT) {
    throw new RangeError(`A garden has a whole number of hizb from 0 to 60, not ${hizbDone}.`);
  }
  const pagesOfNext = hizbDone === HIZB_COUNT ? 0 : pagesOfHizb(hizbDone + 1, ranges);
  if (
    !Number.isInteger(pagesInHizb) ||
    pagesInHizb < 0 ||
    pagesInHizb >= Math.max(1, pagesOfNext)
  ) {
    throw new RangeError(
      `The hizb after ${hizbDone} has ${pagesOfNext} pages: ${pagesInHizb} pages cannot be read in it.`,
    );
  }
  const wateredDays = new Set<LocalDate>([EVENING]);
  const state = computeGardenState({
    hizbCompleted: hizbDone,
    currentHizbProgress: pagesOfNext === 0 ? 0 : pagesInHizb / pagesOfNext,
    wateredDays,
    firstHizbCompletedOn: hizbDone === 0 ? null : addDays(EVENING, -1),
    // No khatma finished on a known day: a garden of 60 is shown as the garden module shows it.
    completedOn: null,
    today: EVENING,
    pauses: [],
    variant: REFERENCE_GARDEN_VARIANT,
  });
  const shown = thirstyState(state, thirst);
  const growing = growingTarget(shown);
  return {
    state: shown,
    stage: gardenStage(shown),
    growth: growing === null ? null : { hizb: growing.hizb, growth: growing.growth },
  };
}

/**
 * The evening's garden with the thirst of now over it (D142): the same elements and the same
 * growth, its water and its days without reading as they really are, so that `gardenStage` dries
 * the foliage by the garden module's own rule. Throws a `RangeError` for days that are not a
 * whole number of them.
 */
function thirstyState(state: GardenState, thirst: PortraitThirst | null): GardenState {
  if (thirst === null) return state;
  if (!Number.isInteger(thirst.droughtDays) || thirst.droughtDays < 0) {
    throw new RangeError(
      `A garden has a whole number of days without water, not ${thirst.droughtDays}.`,
    );
  }
  return { ...state, water: thirst.water, droughtDays: thirst.droughtDays };
}

function hizbOfId(id: string): number {
  const element = GARDEN_CATALOG.find((candidate) => candidate.id === id);
  if (element === undefined) {
    throw new RangeError(`The garden's catalogue has no element "${id}".`);
  }
  return element.hizb;
}

/**
 * The hizb of the elements that glow, in order, each once: only those in the garden that evening
 * (an element that has not come yet has nothing to light). Throws a `RangeError` for an id the
 * catalogue does not have.
 */
export function glowHizbsOf(ids: readonly string[], hizbDone: number): number[] {
  const hizbs = new Set(ids.map(hizbOfId));
  return [...hizbs].filter((hizb) => hizb <= hizbDone).sort((a, b) => a - b);
}

/** The hizb of the touched element, or null (none, or not in the garden that evening). */
export function focusHizbOf(id: string | null, hizbDone: number): number | null {
  if (id === null) return null;
  const hizb = hizbOfId(id);
  return hizb <= hizbDone ? hizb : null;
}

/** What one image of the portrait is: the 3D garden draws exactly this. */
export interface PortraitRequest {
  /** The same for two requests of the same image. */
  readonly key: string;
  readonly stage: GardenStage;
  readonly growth: PortraitGrowth | null;
  /** The hour of the mockup's day whose light falls on the garden (`skyStateAt`). */
  readonly hour: number;
  /** The hizb of the elements in the gold glow. */
  readonly glow: readonly number[];
  /** The hizb of the touched element, whose light is kept while the rest is dimmed. */
  readonly focus: number | null;
}

/**
 * The thirst of the garden as it is NOW (D142, decision D139 point D133-2): the water and the days
 * without reading of the person's real garden, taken from it as the garden module gives them.
 * The portrait lays them over the watered evening it computes, so that what grew stays what grew
 * and only the look thirsts — the same rule the home follows. Only today's portrait asks for it;
 * a past evening of the band is shown as it was, watered, and asks for none.
 */
export interface PortraitThirst {
  readonly water: GardenState['water'];
  readonly droughtDays: number;
}

export interface PortraitAsk {
  readonly hizbDone: number;
  readonly pagesInHizb: number;
  readonly hour: number;
  readonly glow: readonly string[];
  readonly focus: string | null;
  /** The garden's thirst now, or nothing: the evening is then shown watered, as before. */
  readonly thirst?: PortraitThirst | null;
}

/**
 * The image asked for. A touched element glows alone and the rest of the garden is dimmed (the
 * mockup's « un mot touché »). Throws a `RangeError` for an hour outside 0 to 24, and as
 * `portraitScene` and `glowHizbsOf` do.
 */
export function portraitRequest(ask: PortraitAsk): PortraitRequest {
  if (!Number.isFinite(ask.hour) || ask.hour < 0 || ask.hour >= 24) {
    throw new RangeError(`An hour of the day is from 0 to 24, not ${ask.hour}.`);
  }
  const scene = portraitScene(
    ask.hizbDone,
    ask.pagesInHizb,
    quranStructure.hizbPageRanges(),
    ask.thirst ?? null,
  );
  const focus = focusHizbOf(ask.focus, ask.hizbDone);
  const glow = focus === null ? glowHizbsOf(ask.glow, ask.hizbDone) : [focus];
  const { stage, growth } = scene;
  const key = [
    `${stage.count}-${stage.water}-${stage.foliage}`,
    growth === null ? '' : `${growth.hizb}:${growth.growth}`,
    ask.hour,
    glow.join(','),
    focus ?? '',
  ].join('|');
  return { key, stage, growth, hour: ask.hour, glow, focus };
}

/**
 * The frame of the portrait in its view (« l'île entière », D75's rule, `stageFrameFor`): the
 * whole island, `island.margin` points from the view's sides, as large as the view allows. The
 * island's box holds the tallest thing of every stage, so a later garden fits the same frame.
 */
export function portraitFrameFor(view: ViewSize): StageFrame {
  return stageFrameFor(view, null);
}

/**
 * Width over height of the portrait's view: the island's box and `island.margin` points around
 * it, at `PORTRAIT.referenceWidth`. A wider phone has a few points more air above and below; its
 * width still decides the island's size.
 */
export const PORTRAIT_ASPECT_RATIO: number = (() => {
  const extent = islandExtent(GARDEN_3D.picture.elevation);
  const { margin } = GARDEN_3D.island;
  const width = PORTRAIT.referenceWidth;
  const scale = (width - 2 * margin) / (extent.right - extent.left);
  return width / ((extent.top - extent.bottom) * scale + 2 * margin);
})();
