/**
 * The young garden: the first hizb are the ground (the channels, the paving), and nothing is
 * planted before the first bed (hizb 3). A garden without a plant can go without reading and
 * still has nothing to wither: the rule of the domain is unchanged (its water does run dry), but
 * the screen does not tell it as a drought (owner's decision of 5 December 2026, D112, from his
 * iPhone capture: « 4 jours sans eau », « Ton jardin a soif », a grey sky, and nothing grown).
 * Pure: the garden the garden module computed in, a fact out.
 */

import type { TFunction } from 'i18next';

import { GARDEN_CATALOG, type GardenElementKind, type GardenState } from '@/domain/garden';
import { GARDEN_STEP_COUNT } from '@/features/garden';

import type { HomeReadyModel } from './home-model';

/** The elements that are the ground, not a plant: nothing in them can wither. */
const GROUNDWORK: ReadonlySet<GardenElementKind> = new Set(['channels', 'paving']);

/**
 * The first hizb whose element is a plant: read from the catalogue, so that the day the order of
 * the first elements changes (B1, not decided) this follows. The kinds that are not trees are the
 * same in every variant.
 */
export const FIRST_PLANT_HIZB: number = (() => {
  const first = GARDEN_CATALOG.find((element) => !GROUNDWORK.has(element.kind));
  if (first === undefined) throw new RangeError('The garden catalogue has no plant.');
  return first.hizb;
})();

/** Whether the garden has a plant: a finished hizb whose element is one. */
export function hasPlant(garden: GardenState): boolean {
  return garden.hizbCompleted >= FIRST_PLANT_HIZB;
}

/**
 * The garden shows a drought (the thirsty layout) though it has no plant yet: told as a wait,
 * « L'eau t'attend », in the sky of the hour, with no count of days.
 */
export function isYoungDrought(model: HomeReadyModel): boolean {
  return model.layout === 'thirsty' && !hasPlant(model.garden);
}

/** The sky greys with a garden that withers: only a drought that has a plant to wither. */
export function skyIsGrey(model: HomeReadyModel): boolean {
  return model.layout === 'thirsty' && hasPlant(model.garden);
}

/**
 * What VoiceOver says of the young garden's scene: « Jeune jardin, 1 hizb sur 60, l'eau est à
 * sec ». The water is told as it is (the channels are dry: the rule does not change), but with no
 * thirst and no count of days, as the words on the screen (D112).
 */
export function youngGardenLabel(garden: GardenState, t: TFunction<'garden'>): string {
  return t('scene.label.young', {
    hizb: garden.hizbCompleted,
    total: GARDEN_STEP_COUNT,
    water: t(`water.clause.${garden.water}`),
  });
}
