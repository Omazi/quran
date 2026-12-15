/**
 * What the home screen tells its garden since « L'eau d'abord » (D111, mockups validated by the
 * owner on 5 December 2026): how it rests, which traces of the gold plan stay, where the ring of
 * light is, and the water of the day. Presentation only: no rule of the garden lives here, the
 * garden module still says what has grown and whether there is water. Pure: the model in.
 */

import type { TFunction } from 'i18next';

import {
  earthPlanShown,
  gardenStage,
  groundShownOf,
  homeFramingFor,
  LEVEL_1_ART,
  type GardenArt,
  type GardenSceneTint,
  type GroundKind,
  type GrowthRingPlace,
  type StageFraming,
  type WaterMood,
} from '@/features/garden';
import { gardenSceneLabel, gardenStateName } from '@/features/garden/garden-words';
import type { GardenState } from '@/domain/garden';

import type { HomeReadyModel } from './home-model';
import { isYoungDrought, isYoungGarden, youngGardenLabel } from './young-garden';

/**
 * The garden the home screen draws: the person's, as the garden module computed it; a young
 * garden waiting for water keeps its ground whole, and never shows the dead earth (D115).
 */
export function homeGardenOf(model: HomeReadyModel): GardenState {
  return isYoungDrought(model) ? groundShownOf(model.garden) : model.garden;
}

/** The water level of a garden whose channels run (`gardenStage`: 0 dry, 1 low, 2 flowing). */
const WATER_FLOWING = 2;

/**
 * The place the home garden rests in (D142, maquette « accueil v2 », planche des huit états):
 * the water around the island says the garden's state before a word is read. A calm lake while
 * the water runs; the earth its plants dry on when the garden thirsts; the bare earth before the
 * first water, for a young garden that waits for it, and for a garden that has died.
 * Presentation only.
 */
export function homeGroundOf(model: HomeReadyModel): GroundKind {
  if (gardenStage(homeGardenOf(model)).water === WATER_FLOWING) return 'lake';
  // A young garden has no plant, so nothing withers: it waits on the bare earth of day one
  // (D115), as the mockup's « jeune jardin à sec » does. A garden that had its water and lost it
  // keeps the earth its plants dry on.
  return model.layout === 'thirsty' && !isYoungGarden(model) ? 'dry' : 'bare';
}

/**
 * How the garden rests (owner, 5 December 2026): the whole island, upright, until the first bed
 * is laid (the first tree, which comes before it since D116, is shown on the whole island); the
 * close garden of D90 from the first finished bed.
 */
export function homeFramingOf(model: HomeReadyModel): StageFraming {
  return homeFramingFor(model.hizb.completed);
}

/**
 * Whether the home garden is drawn with the first garden's own art, the one whose beds are where
 * the gold plan draws them. The route always gives what `useGardenArt` gives: the art in the app
 * for the first garden; for another level, nothing while it comes (D162: no stand-in), then that
 * level's own. No art given at all (tests, the render tool) is the first garden too. Reading « no art given » alone as the first garden took the plan away from every real
 * garden as soon as its first page was read (D117).
 */
export function isFirstGardenArt(
  gardenArt: { readonly art: GardenArt | null; readonly tint?: GardenSceneTint | null } | undefined,
): boolean {
  return (
    gardenArt === undefined || (gardenArt.art === LEVEL_1_ART && (gardenArt.tint ?? null) === null)
  );
}

/**
 * The traces of the gold plan to draw (`earthPlanShown`), or null for none. The plan stays on
 * what has not grown yet and goes when the thing is there; the basin's circles go when the drop
 * of the first page lands (`shownRead`: the pages of the hizb shown, which wait for the drop).
 *
 * - A garden that grows: its plan, trace by trace.
 * - A young garden left without reading: its plan too, which tells again what comes. A garden
 *   that fades has none: gold is a promise, and it is not the moment.
 * - A garden of another level (`isLevelOne` false): the plan of day one only, as before: its beds
 *   are not where the first garden's are.
 */
export function homePlanOf(
  model: HomeReadyModel,
  shownRead: number | null,
  isLevelOne: boolean,
): readonly boolean[] | null {
  const { completed } = model.hizb;
  const isThirsty = model.layout === 'thirsty';
  if (model.layout !== 'growing' && !isThirsty) return null;
  if (isThirsty && !isYoungGarden(model)) return null;
  const hasFirstWater = completed > 0 || (shownRead ?? 0) > 0;
  if (!isLevelOne && hasFirstWater) return null;
  const shown = earthPlanShown({ hizbCompleted: completed, hasFirstWater });
  return shown.includes(true) ? shown : null;
}

/**
 * The ring of light (D90, D111): on what grows; on the basin, where the first drop will fall,
 * on day one and on a young garden that waits for water; nowhere on a garden that fades or that
 * is complete. D90 kept it away from day one: the bare earth then had no living point.
 */
export function homeRingOf(model: HomeReadyModel): {
  readonly shows: boolean;
  readonly place: GrowthRingPlace;
} {
  if (model.layout === 'thirsty') return { shows: isYoungGarden(model), place: 'centre' };
  if (model.layout !== 'growing') return { shows: false, place: 'growth' };
  const hasStarted = model.hizb.completed > 0 || (model.growingPages?.read ?? 0) > 0;
  if (!hasStarted) return { shows: true, place: 'centre' };
  const grows = model.garden.nextElement !== null && model.hizb.inProgress !== null;
  return { shows: grows, place: 'growth' };
}

/**
 * The water of the day: calm in the morning, running from the day's first page, its lights gold
 * once the day's goal is reached, until the next day. `pagesShown`: the day's pages as the dock
 * shows them, which wait for the drop: the water wakes when the drop touches it.
 */
export function waterMoodOf(day: {
  readonly pagesShown: number;
  readonly goalPages: number;
}): WaterMood {
  if (day.pagesShown <= 0) return 'calm';
  return day.goalPages > 0 && day.pagesShown >= day.goalPages ? 'golden' : 'running';
}

/**
 * The model the words of the top read while the drop of the very first page has not landed: the
 * garden as the screen still shows it, a bare earth (« Une terre nue », « Ta première page fait
 * couler l'eau. »). The page is counted while the reader is in front; back home, the line of the
 * day and the count wait for the drop (D90, « la ligne avance »), and so must the title: without
 * this the top said « Hizb 1 : 0 page sur 11 » until the drop (mockup « La première eau », images
 * 1 to 3). Any other garden: the model as it is.
 */
export function beforeFirstDrop(model: HomeReadyModel, shownRead: number | null): HomeReadyModel {
  const pages = model.growingPages;
  const waits =
    model.layout === 'growing' &&
    model.hizb.completed === 0 &&
    pages !== null &&
    pages.read > 0 &&
    shownRead === 0;
  if (!waits) return model;
  return {
    ...model,
    growingPages: { ...pages, read: 0 },
    waterRun: { kind: 'none' },
    // The sign of water of « Premier jour » lights with the drop, as the water does (D115): the
    // day is not watered on the screen until it lands. Any other streak is left as it is.
    streakDays: model.isFirstReadingDay ? 0 : model.streakDays,
  };
}

/** The translations the words of the scene take: the garden's, and the home's line of pages. */
export interface SceneLabelTranslators {
  readonly home: TFunction<'home'>;
  readonly garden: TFunction<'garden'>;
}

/**
 * What VoiceOver says of the home garden, the same words as the screen (D112, D115):
 *
 * - the young garden left without reading: « Jeune jardin, 1 hizb sur 60, l'eau est à sec »;
 * - the first hizb, once the water runs (the drop of the first page has landed): « Jeune jardin,
 *   l'eau avance, 3 pages sur 11 du hizb 1 », the title and the line of pages under it. The
 *   garden module calls this garden a bare earth (no hizb finished), which the picture no longer
 *   is: the basin is full and the water spreads;
 * - the young garden back from a drought, once a page is read (D119): the young garden again, its
 *   water running (« Jardin ranimé » said a revival of a garden that had nothing to wither);
 * - any other garden: as the garden module names it.
 *
 * `shownRead`: the pages of the hizb shown (`useShownPages`), which wait for the drop; null: the
 * model's own.
 */
export function homeSceneLabelOf(
  model: HomeReadyModel,
  shownRead: number | null,
  t: SceneLabelTranslators,
): string {
  if (isYoungDrought(model)) return youngGardenLabel(model.garden, t.garden);
  const shown = beforeFirstDrop(model, shownRead);
  const pages = shown.growingPages;
  const read = shownRead ?? pages?.read ?? 0;
  const isFirstWater =
    shown.layout === 'growing' &&
    shown.hizb.completed === 0 &&
    shown.hizb.inProgress !== null &&
    pages !== null &&
    pages.read > 0 &&
    read > 0;
  if (!isFirstWater) {
    // A young garden back from a drought (D119): the garden module names it `revived`, « Jardin
    // ranimé », but it had no plant, so nothing withered and nothing was revived. It is the young
    // garden, its water running again: « Jeune jardin, 1 hizb sur 60, l'eau coule ».
    if (isYoungGarden(model) && gardenStateName(model.garden) === 'revived') {
      return youngGardenLabel(model.garden, t.garden);
    }
    return gardenSceneLabel(model.garden, t.garden);
  }
  return t.garden('scene.label.firstWater', {
    pages: t.home('growing.ofHizb', {
      pages: t.home('growing.pages', { count: read, total: pages.total }),
      hizb: shown.hizb.inProgress,
    }),
  });
}
