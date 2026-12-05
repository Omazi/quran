/**
 * What the home screen tells its garden since « L'eau d'abord » (D111, mockups validated by the
 * owner on 5 December 2026): how it rests, which traces of the gold plan stay, where the ring of
 * light is, and the water of the day. Presentation only: no rule of the garden lives here, the
 * garden module still says what has grown and whether there is water. Pure: the model in.
 */

import {
  HOME_FRAMING,
  earthPlanShown,
  homeFramingFor,
  type GrowthRingPlace,
  type StageFraming,
  type WaterMood,
} from '@/features/garden';

import type { HomeReadyModel } from './home-model';

/**
 * A young garden: nothing has grown on it yet (before the first finished bed, hizb 3). It has
 * water or waits for it, and nothing in it can fade.
 */
export function isYoungGarden(model: HomeReadyModel): boolean {
  return model.hizb.completed < HOME_FRAMING.closeFromHizb;
}

/**
 * How the garden rests (owner, 5 December 2026): the whole island, upright, while nothing has
 * grown; the close garden of D90 from the first finished bed.
 */
export function homeFramingOf(model: HomeReadyModel): StageFraming {
  return homeFramingFor(model.hizb.completed);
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
  return { ...model, growingPages: { ...pages, read: 0 }, waterRun: { kind: 'none' } };
}
