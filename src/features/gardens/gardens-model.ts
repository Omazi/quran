import type { GardenState } from '@/domain/garden';
import { HIZB_COUNT, PAGE_COUNT } from '@/domain/quran';
import type { LocalDate } from '@/domain/shared/local-date';
import {
  badgeShelf,
  levelOfCompletedKhatmas,
  levelOfKhatma,
  styleOfLevel,
  type CompletedKhatma,
  type GardenStyleId,
  type Progression,
} from '@/domain/levels';
import { groundShownOf, previewGardenState } from '@/features/garden';

/** One place of a badge shelf, as the screen draws it: the person's own, or a friend's. */
export type BadgeView =
  | {
      readonly kind: 'earned';
      readonly khatm: number;
      readonly styleId: GardenStyleId;
      readonly completedOn: LocalDate;
    }
  | {
      readonly kind: 'in-progress';
      readonly level: number;
      readonly styleId: GardenStyleId;
      /** Null when a friend hides their garden: their badges are shown, not their hizb. */
      readonly hizbCompleted: number | null;
    }
  | { readonly kind: 'locked'; readonly level: number };

/** The person's own shelf: badges, the garden in progress, the next level as a surprise. */
export function ownShelf(progression: Progression): readonly BadgeView[] {
  return badgeShelf(progression).map((item): BadgeView => {
    switch (item.kind) {
      case 'earned':
        return {
          kind: 'earned',
          khatm: item.badge.khatm,
          styleId: item.badge.styleId,
          completedOn: item.badge.completedOn,
        };
      case 'in-progress':
        return {
          kind: 'in-progress',
          level: item.level,
          styleId: item.styleId,
          hizbCompleted: item.hizbCompleted,
        };
      case 'locked':
        return item;
    }
  });
}

/** A badge a friend published: the khatma and the day (docs/specs/social.md, rule 5). */
export interface PublishedBadge {
  readonly khatmNumber: number;
  readonly completedOn: LocalDate;
}

export interface FriendShelf {
  readonly level: number;
  readonly styleId: GardenStyleId;
  readonly items: readonly BadgeView[];
}

/**
 * A friend's level and shelf from the badges they share: the level after their completed khatmas,
 * the same rule as for the person (`levelOfCompletedKhatmas`). No locked level: what comes next in
 * someone else's path is not this page's to tell.
 */
export function friendShelf(
  badges: readonly PublishedBadge[],
  hizbCompleted: number | null,
): FriendShelf {
  const level = levelOfCompletedKhatmas(badges.length);
  const styleId = styleOfLevel(level);
  const earned = [...badges]
    .sort((first, second) => first.khatmNumber - second.khatmNumber)
    .map((badge): BadgeView => ({
      kind: 'earned',
      khatm: badge.khatmNumber,
      styleId: styleOfLevel(levelOfKhatma(badge.khatmNumber)),
      completedOn: badge.completedOn,
    }));
  return {
    level,
    styleId,
    items: [...earned, { kind: 'in-progress', level, styleId, hizbCompleted }],
  };
}

/** What the celebration of a completed khatma shows. */
export interface Celebration {
  readonly khatm: number;
  readonly styleId: GardenStyleId;
  readonly completedOn: LocalDate;
  readonly hizb: number;
  readonly pages: number;
  readonly days: number;
  /** The garden the next khatma grows: the next level's, or the last style grown anew. */
  readonly next: {
    readonly level: number;
    readonly styleId: GardenStyleId;
    readonly isSameStyle: boolean;
  };
}

export function celebrationOf(khatma: CompletedKhatma): Celebration {
  const nextLevel = levelOfKhatma(khatma.khatm + 1);
  const nextStyle = styleOfLevel(nextLevel);
  return {
    khatm: khatma.khatm,
    styleId: khatma.styleId,
    completedOn: khatma.completedOn,
    hizb: HIZB_COUNT,
    pages: PAGE_COUNT,
    days: khatma.daysTaken,
    next: { level: nextLevel, styleId: nextStyle, isSameStyle: nextStyle === khatma.styleId },
  };
}

// Opening the garden of a badge ----------------------------------------------------------------

/** Which garden of a shelf to open: the garden of a completed khatma, or the one in progress. */
export type GardenViewBadge =
  { readonly kind: 'khatma'; readonly khatm: number } | { readonly kind: 'current' };

/** What the garden viewer shows: the garden, as it is to be seen, and what to say of it. */
export type GardenView =
  | {
      readonly kind: 'khatma';
      readonly khatm: number;
      readonly styleId: GardenStyleId;
      readonly completedOn: LocalDate;
      readonly state: GardenState;
    }
  | {
      readonly kind: 'current';
      readonly styleId: GardenStyleId;
      /** Null when the person does not share their hizb. */
      readonly hizbCompleted: number | null;
      /** False for the person's own new garden before its first page (D20): it says so. */
      readonly hasStarted: boolean;
      readonly state: GardenState;
    };

/** A completed khatma's garden, as it was finished: whole (D9, D46). */
const FINISHED_GARDEN = previewGardenState({ hizbCompleted: HIZB_COUNT });
/** A garden whose first page is still to come (D20). */
const BARE_GARDEN = previewGardenState({ hizbCompleted: 0 });

/**
 * The garden the person grows now, as it is (owner, 28 November 2026: « toujours afficher le
 * jardin actuel de la personne, pas le compléter »). Right after a khatma, the live garden is still
 * the finished one (D20): the garden in progress is then the new one, on its bare earth, until its
 * first page. The same rule for the profile's card, « Mes jardins » and the garden viewer.
 */
export function currentGardenOf(progression: Progression, garden: GardenState | null): GardenState {
  const showsLiveGarden = progression.hasStarted || progression.currentKhatm === 1;
  // A young garden left without water keeps its ground whole, as on the home (D115).
  return showsLiveGarden && garden !== null ? groundShownOf(garden) : BARE_GARDEN;
}

/** The garden a badge of the person's own shelf opens; null when there is none to open. */
export function ownGardenView(
  progression: Progression,
  garden: GardenState | null,
  badge: GardenViewBadge,
): GardenView | null {
  if (badge.kind === 'current') {
    return {
      kind: 'current',
      styleId: progression.styleId,
      hizbCompleted: progression.hizbCompleted,
      hasStarted: progression.hasStarted,
      state: currentGardenOf(progression, garden),
    };
  }
  const khatma = progression.completed.find((done) => done.khatm === badge.khatm);
  if (khatma === undefined) return null;
  return {
    kind: 'khatma',
    khatm: khatma.khatm,
    styleId: khatma.styleId,
    completedOn: khatma.completedOn,
    state: FINISHED_GARDEN,
  };
}

/**
 * The garden a badge of a friend's shelf opens: a completed khatma whole, the garden in progress as
 * they published it now (`garden`, the one their page shows). Null when they hide their garden, or
 * for a khatma they did not publish: nothing is ever made up in its place.
 */
export function friendGardenView(
  badges: readonly PublishedBadge[],
  garden: GardenState | null,
  hizbCompleted: number | null,
  badge: GardenViewBadge,
): GardenView | null {
  const shelf = friendShelf(badges, hizbCompleted);
  if (badge.kind === 'current') {
    if (garden === null) return null;
    return {
      kind: 'current',
      styleId: shelf.styleId,
      hizbCompleted,
      hasStarted: true,
      state: garden,
    };
  }
  const item = shelf.items.find((view) => view.kind === 'earned' && view.khatm === badge.khatm);
  if (item?.kind !== 'earned') return null;
  return {
    kind: 'khatma',
    khatm: item.khatm,
    styleId: item.styleId,
    completedOn: item.completedOn,
    state: FINISHED_GARDEN,
  };
}

/**
 * The garden a place of the shelf opens, or null: a level to come has none yet, and a friend who
 * hides their garden has none to show.
 */
export function badgeOfShelfItem(item: BadgeView): GardenViewBadge | null {
  if (item.kind === 'earned') return { kind: 'khatma', khatm: item.khatm };
  if (item.kind === 'in-progress' && item.hizbCompleted !== null) return { kind: 'current' };
  return null;
}

const CURRENT_PARAM = 'current';
const KHATMA_PARAM = /^khatma-([1-9]\d*)$/;

/** The badge as it goes in an address: `current`, or `khatma-3`. */
export function badgeParam(badge: GardenViewBadge): string {
  return badge.kind === 'current' ? CURRENT_PARAM : `khatma-${badge.khatm}`;
}

/** The badge an address names, or null for anything else. */
export function parseBadgeParam(value: string | undefined): GardenViewBadge | null {
  if (value === CURRENT_PARAM) return { kind: 'current' };
  const match = value === undefined ? null : KHATMA_PARAM.exec(value);
  return match === null ? null : { kind: 'khatma', khatm: Number(match[1]) };
}
