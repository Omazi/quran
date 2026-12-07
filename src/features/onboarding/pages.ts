/**
 * The pages of the first launch, as data, in the order of the "voix" prototype the owner chose
 * (docs/design/premier-lancement-voix/index.html, `COPY` and `STOPS`): the garden grows over five
 * pages, dries over four, revives, then the voice follows a recitation, a passage is recognised,
 * friends, and the two settings. The owner's decision of 25 November 2026 fixes this order and the
 * prototype's words: the voice page comes before the recognition.
 *
 * The screen reads everything it shows from here: which garden, which caption, which sky, how
 * alive the voice is, how far the camera has turned. Changing a page is done here, not in a
 * component.
 */

/** A garden picture of the story's stage (the prototype's `GS`). */
export type StageGarden =
  | 'g0'
  | 'g8'
  | 'g20'
  | 'g30'
  | 'g40'
  | 'g60'
  | 'd3'
  | 'd6'
  | 'd10'
  | 'd14'
  /** The garden of the chosen goal, a month from now (the personalisation pages). */
  | 'preview';

/**
 * The caption over the garden (`.cap`): a hizb count, days without reading, the revival, or the
 * garden a month from now on the personalisation pages.
 */
export type StageCaption =
  | { readonly kind: 'hizb'; readonly hizb: number }
  /** The complete garden is the first of seven (D81): « Jardin 1 sur 7 ». */
  | { readonly kind: 'garden'; readonly garden: number; readonly total: number }
  | { readonly kind: 'drought'; readonly days: number }
  | { readonly kind: 'revival' }
  | { readonly kind: 'preview' };

/**
 * The skies laid over the warm one, each from 0 to 1 (`bg = [grey, dusk, plain]`): grey drains the
 * warmth during the drought, dusk is the night of the two voice pages, plain the pale paper of
 * friends and settings.
 */
export interface StageSky {
  readonly grey: number;
  readonly dusk: number;
  readonly plain: number;
}

/** What a page holds besides its words: the story, a feature's demonstration, or a setting. */
export type OnboardingPageKind =
  | 'story'
  | 'voice'
  | 'recognition'
  | 'friends'
  | 'memorial'
  | 'phonetics'
  | 'goal'
  | 'reminders'
  | 'setup';

/** The seven gardens of the app, one per khatma (D46): the complete one is the first. */
export const GARDEN_COUNT = 7;

export interface OnboardingPage {
  /** Unique name of the page, also the key of its words. */
  readonly id: string;
  readonly kind: OnboardingPageKind;
  /** Translation keys of the title and its sentence, in the `onboarding` namespace. */
  readonly title: string;
  readonly text: string;
  /** The garden the stage shows on this page, or null when the stage shows something else. */
  readonly garden: StageGarden | null;
  readonly caption: StageCaption | null;
  /** The caption's dot is earth-coloured on the drought pages, water-coloured elsewhere. */
  readonly isDry: boolean;
  readonly sky: StageSky;
  /** How alive the recitation is, 0 (silent and grey) to 1 (`voice`). */
  readonly voice: number;
  /** How far the camera has walked around the garden, in degrees (`TURN`). */
  readonly turn: number;
  /**
   * Where the page stands in the story of the stage (`STORY_PAGES`), in its pages: the stage is
   * drawn at that place while the page rests (story-track.ts).
   */
  readonly storyAt: number;
  /**
   * Where the recited line rests on this page, in pages of the story, when it is not `storyAt`
   * (the short presentation's page 2 rests on the complete garden and reads the line of hizb 20,
   * as the mockup of D113 shows it).
   */
  readonly verseAt?: number;
  /**
   * The page once the person has touched the garden and the water came back (the short
   * presentation's page 3, D113): its own place in the story, its caption and its words.
   */
  readonly revived?: OnboardingPage;
  /**
   * The page's sky among the skies of the day (story-skies.ts, `SHORT_FLOW_SKIES`), for the short
   * presentation; the eleven pages keep `PAGE_SKY_PLACES`.
   */
  readonly skyPlace?: number;
  /** « Me le rappeler » and its switch on the last page (D113; the eleven pages too, D129). */
  readonly asksReminder?: boolean;
}

const WARM: StageSky = { grey: 0, dusk: 0, plain: 0 };
const DUSK: StageSky = { grey: 0, dusk: 1, plain: 0 };
const PLAIN: StageSky = { grey: 0, dusk: 0, plain: 1 };

function page(
  id: string,
  kind: OnboardingPageKind,
  look: Omit<OnboardingPage, 'id' | 'kind' | 'title' | 'text' | 'isDry' | 'storyAt'> & {
    isDry?: boolean;
  },
): OnboardingPage {
  return {
    id,
    kind,
    title: `pages.${id}.title`,
    text: `pages.${id}.text`,
    isDry: look.isDry ?? false,
    storyAt: 0,
    ...look,
  };
}

function grow(id: string, garden: StageGarden, hizb: number, turn: number): OnboardingPage {
  return page(id, 'story', {
    garden,
    caption: hizb === 0 ? null : { kind: 'hizb', hizb },
    sky: WARM,
    voice: 1,
    turn,
  });
}

function dry(
  id: string,
  garden: StageGarden,
  days: number,
  grey: number,
  voice: number,
  turn: number,
): OnboardingPage {
  return page(id, 'story', {
    garden,
    caption: { kind: 'drought', days },
    isDry: true,
    sky: { grey, dusk: 0, plain: 0 },
    voice,
    turn,
  });
}

/**
 * The sixteen pages of the story, in order (the validated "voix" flow). Since the award review
 * (v3, approved by the owner on 28 November 2026) they are no longer the pages one turns: they are
 * the stage's story, which the ten pages of `ONBOARDING_PAGES` walk through.
 */
const SIXTEEN: readonly OnboardingPage[] = [
  grow('bareEarth', 'g0', 0, -5),
  grow('hizb8', 'g8', 8, -3),
  grow('hizb20', 'g20', 20, -1),
  grow('hizb30', 'g30', 30, 1),
  grow('hizb40', 'g40', 40, 3),
  // The complete garden is the first of seven (D81): its caption says so.
  page('hizb60', 'story', {
    garden: 'g60',
    caption: { kind: 'garden', garden: 1, total: GARDEN_COUNT },
    sky: WARM,
    voice: 1,
    turn: 5,
  }),
  // The drought dries the complete garden, as the prototype does; the voice fades with it.
  dry('thirsty', 'd3', 3, 0.4, 0.5, 4),
  dry('wilting', 'd6', 6, 0.65, 0.22, 3),
  dry('dying', 'd10', 10, 0.85, 0.06, 1.5),
  // Straight on the dead page: the revival that follows masks the garden (motion spec §0.7).
  dry('dead', 'd14', 14, 1, 0, 0),
  page('revival', 'story', {
    garden: 'g60',
    caption: { kind: 'revival' },
    sky: WARM,
    voice: 1,
    turn: 0,
  }),
  page('voice', 'voice', { garden: null, caption: null, sky: DUSK, voice: 1, turn: 0 }),
  page('recognition', 'recognition', { garden: null, caption: null, sky: DUSK, voice: 1, turn: 0 }),
  page('friends', 'friends', { garden: null, caption: null, sky: PLAIN, voice: 0, turn: 0 }),
  page('goal', 'goal', {
    garden: 'preview',
    caption: { kind: 'preview' },
    sky: PLAIN,
    voice: 0,
    turn: 0,
  }),
  page('reminders', 'reminders', {
    garden: 'preview',
    caption: { kind: 'preview' },
    sky: PLAIN,
    voice: 0,
    turn: 0,
  }),
];

/** The story of the stage: the sixteen pages, each at its own place (`storyAt`). */
export const STORY_PAGES: readonly OnboardingPage[] = SIXTEEN.map((story, index) => ({
  ...story,
  storyAt: index,
}));

/** A page of the story turned into a page of the flow, with its own words when it merges two. */
function stop(
  storyId: string,
  words: { id?: string; title?: string; text?: string; kind?: OnboardingPageKind } = {},
  storyPages: readonly OnboardingPage[] = STORY_PAGES,
): OnboardingPage {
  const story = storyPages.find((candidate) => candidate.id === storyId);
  if (story === undefined) throw new RangeError(`The story has no page ${storyId}.`);
  return {
    ...story,
    id: words.id ?? story.id,
    kind: words.kind ?? story.kind,
    title: words.title ?? story.title,
    text: words.text ?? story.text,
  };
}

/**
 * The eleven pages one turns (D81, the owner's decisions of 30 November 2026 on the « présentation
 * v2 » mockup, built on the ten of the award review v3 and « Tu lis l'arabe ? », D58): the same
 * story, which now also teaches the seven gardens, the drought in one page, Mémoriser, the week of
 * a group and the reading for a deceased.
 *
 * - The pages that said again what their neighbour said are not stops: while the finger turns the
 *   page, the stage walks through them (hizb 30 and 40 on the way to 60; 3, 6 and 10 days without
 *   reading on the way to 14: the drought is one page and dries by itself as it arrives), and the
 *   caption counts with the scene.
 * - Page 3 shows the complete garden as the first of seven, the six to come far behind it.
 * - Page 8, the friends: two gardens side by side and the group's week. Page 9, new: « Lire pour un
 *   défunt », its own dawn, over the friends' stage.
 * - The goal and the reminder end on one page, with « Créer mon jardin »; the two other reminders
 *   keep their defaults (on) and are in Réglages (onboarding.md › Additional requests: "Postpone
 *   nonessential setup flows"). Still no "Passer" (owner).
 */
export const ONBOARDING_PAGES: readonly OnboardingPage[] = [
  stop('bareEarth'),
  // "Lis, et l'eau coule." over hizb 8, resting at hizb 20; its words join pages 2 and 3.
  stop('hizb20', { id: 'growing', title: 'pages.hizb8.title', text: 'pages.growing.text' }),
  // The walls (30) and the gates (40) rise on the way to the complete garden, the first of seven.
  stop('hizb60', { id: 'gardens', title: 'pages.gardens.title', text: 'pages.gardens.text' }),
  // 3, 6 and 10 days without reading on the way to the dead earth (14): one page (D81).
  stop('dead', { id: 'drought', title: 'pages.drought.title', text: 'pages.drought.text' }),
  stop('revival'),
  // The voice page names Mémoriser in its sentence (D81).
  stop('voice'),
  stop('recognition'),
  stop('friends'),
  // « Lire pour un défunt » (D81): its own dawn, a page over the friends' stage.
  stop('friends', {
    id: 'memorial',
    kind: 'memorial',
    title: 'pages.memorial.title',
    text: 'pages.memorial.text',
  }),
  // « Tu lis l'arabe ? » (D58): the phonetics the reader shows, before the last page.
  stop('friends', {
    id: 'readsArabic',
    kind: 'phonetics',
    title: 'pages.readsArabic.title',
    text: 'pages.readsArabic.text',
  }),
  // The goal and the reminder, and the button, on one page; « Me le rappeler » and its switch as
  // on page 4 of the first launch (D129: one setting, shown the same way everywhere).
  {
    ...stop('goal', {
      id: 'setup',
      kind: 'setup',
      title: 'pages.setup.title',
      text: 'pages.setup.text',
    }),
    asksReminder: true,
  },
];

/** The same list, under the name the settings' language test reads. */
export const ONBOARDING_PAGES_FULL = ONBOARDING_PAGES;

/** The pages of the story the short presentation leaves to the app, where each one serves. */
const LEFT_TO_THE_APP: readonly OnboardingPageKind[] = [
  'voice',
  'recognition',
  'friends',
  'reminders',
];

/**
 * The short track of the stage (D113): the story without the voice, Reconnaître, the friends and
 * the reminders, so that the way from the dead earth to the goal goes through the revival only.
 */
export const SHORT_STORY_PAGES: readonly OnboardingPage[] = SIXTEEN.filter(
  (story) => !LEFT_TO_THE_APP.includes(story.kind),
).map((story, index) => ({ ...story, storyAt: index }));

/** The skies of the four pages, places in `SHORT_FLOW_SKIES` (story-skies.ts). */
const SKY = { dawn: 0, morning: 1, ash: 4, dawnAgain: 5, returnMorning: 6 } as const;

/**
 * The four pages of the first launch (D113, the owner's decisions of 5 December 2026 on the
 * « présentation courte » mockup): « Une terre nue. » as before; « Lis, et l'eau coule. », where
 * the garden grows alone to the end, steps back and the six gardens to come appear (the words of
 * the seven gardens); « Si tu arrêtes de lire, il se dessèche. », where it dries alone, a drop
 * waits, and a touch brings the water back with the revival's words (`revived`); then the goal and
 * « Me le rappeler ». No phrase is rewritten. The eleven pages stay in Réglages › Revoir la
 * présentation (`ONBOARDING_PAGES`).
 */
export const FIRST_LAUNCH_PAGES: readonly OnboardingPage[] = [
  { ...stop('bareEarth', {}, SHORT_STORY_PAGES), skyPlace: SKY.dawn },
  {
    ...stop(
      'hizb60',
      { id: 'gardens', title: 'pages.hizb8.title', text: 'pages.gardens.text' },
      SHORT_STORY_PAGES,
    ),
    // The line of « Lis, et l'eau coule. » on the eleven pages: Al-Fatiha 1:4.
    verseAt: 2,
    skyPlace: SKY.morning,
  },
  {
    ...stop(
      'dead',
      { id: 'drought', title: 'pages.drought.title', text: 'pages.drought.text' },
      SHORT_STORY_PAGES,
    ),
    skyPlace: SKY.ash,
    revived: {
      ...stop('revival', { id: 'drought' }, SHORT_STORY_PAGES),
      skyPlace: SKY.dawnAgain,
    },
  },
  {
    ...stop(
      'goal',
      { id: 'setup', kind: 'setup', title: 'pages.setup.title', text: 'pages.setup.text' },
      SHORT_STORY_PAGES,
    ),
    skyPlace: SKY.returnMorning,
    asksReminder: true,
  },
];

/** A presentation: the pages one turns, and the story of the stage they walk through. */
export interface Introduction {
  readonly pages: readonly OnboardingPage[];
  readonly story: readonly OnboardingPage[];
}

/** The first launch: four pages over the short track (D113). */
export const FIRST_LAUNCH: Introduction = { pages: FIRST_LAUNCH_PAGES, story: SHORT_STORY_PAGES };

/** Réglages › Revoir la présentation: the eleven pages over the story of sixteen, as before. */
export const REPLAY: Introduction = { pages: ONBOARDING_PAGES, story: STORY_PAGES };

/** The presentation a person gets: the four pages at the first launch, the eleven once done. */
export function introductionFor(isReplay: boolean): Introduction {
  return isReplay ? REPLAY : FIRST_LAUNCH;
}

/** The pages as they are shown: page 3 revived once the water came back (D113). */
export function pagesAsShown(
  pages: readonly OnboardingPage[],
  isRevived: boolean,
): readonly OnboardingPage[] {
  if (!isRevived || !pages.some((page) => page.revived !== undefined)) return pages;
  return pages.map((page) => page.revived ?? page);
}

/** The index of the page of a kind, for the pieces of the stage that belong to one page. */
export function pageIndexOf(kind: OnboardingPageKind, pages = STORY_PAGES): number {
  const index = pages.findIndex((candidate) => candidate.kind === kind);
  if (index < 0) throw new RangeError(`The first launch has no page of kind ${kind}.`);
  return index;
}

/**
 * The stage of each growing garden and the stage it grows from: between the two, what the new
 * one adds rises from the ground before the whole picture settles (the prototype's `from`).
 */
export const GROWS_FROM: Readonly<Partial<Record<StageGarden, StageGarden>>> = {
  g8: 'g0',
  g20: 'g8',
  g30: 'g20',
  g40: 'g30',
  g60: 'g40',
};
