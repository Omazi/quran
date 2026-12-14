/**
 * What the iOS check can ask of the app to photograph a screen (docs/BUILD.md, "Contrôle des
 * écrans"). Everything here is pure and takes `enabled`: the build flag is read in one place
 * (`door.ts`), and with it off every function answers "nothing asked".
 */

import { quranStructure } from '@/data/quran';
import type { ReadingHistoryName } from '@/features/home/dev-preview/reading-histories';

/** The screens the check can open, named by a word: no address travels through a launch argument. */
export const CHECK_SCREENS = [
  'onboarding',
  // D150: the first day told by the home, held at one of its resting moments (`-screenCheckPage`).
  'first-day',
  'garden',
  'quran',
  'reader',
  'listening',
  'friends',
  'friend',
  'profile',
  'settings',
  'gardens',
  'khatma',
  // D123: the names in Amiri Bold of « Écouter » (states made of fakes: `listeningPreview`).
  'reciters',
  'player',
  'reader-listening',
  // D148: where two sheets of the bound mushaf meet (the last verse of the page at the reading line).
  'reader-junction',
  // D125: the listening screen when the speech model does not load (simulated engine).
  'listening-failed',
] as const;

export type CheckScreen = (typeof CHECK_SCREENS)[number];

export const CHECK_SCRIPTS = ['uthmani', 'imlaei'] as const;
export type CheckScript = (typeof CHECK_SCRIPTS)[number];

/** The friend whose garden page the check opens: a person of the demonstration. */
export const CHECK_FRIEND_ID = 'demo-mustapha';

/** The khatma whose celebration the check opens: the first, completed in the gardens history. */
export const CHECK_CELEBRATED_KHATMA = 1;

/** The page of the reader the check opens when none is asked: an ordinary page of Al-Baqara. */
export const CHECK_READER_PAGE = 3;

/**
 * The seeds of the young garden (D111, « L'eau d'abord »; D116, the first tree): the word of
 * `-screenCheckSeed`, and the made-up history it fills the app with (`reading-histories.ts`).
 * tools/ci/screens.py names them.
 */
export const CHECK_YOUNG_SEEDS: Readonly<Record<string, ReadingHistoryName>> = Object.freeze({
  'day-one': 'bare-earth',
  'first-page': 'first-page',
  'six-pages': 'six-pages',
  'first-hizb': 'first-hizb-done',
  'young-left': 'young-left',
  'young-dry': 'young-dry',
  'tree-growing': 'first-tree-growing',
  'first-tree': 'first-tree',
});

/**
 * The other made-up histories the check can ask for by a word, which are not the young garden's
 * (D142): the day's goal reached, « Objectif atteint ». Same mechanism, their own list, so that
 * the eight states of « L'eau d'abord » stay the eight states.
 */
export const CHECK_DAY_SEEDS: Readonly<Record<string, ReadingHistoryName>> = Object.freeze({
  goal: 'goal-reached',
});

/** Every word that names a made-up history to fill the app with. */
export const CHECK_HISTORY_SEEDS: Readonly<Record<string, ReadingHistoryName>> = Object.freeze({
  ...CHECK_YOUNG_SEEDS,
  ...CHECK_DAY_SEEDS,
});

/**
 * The moments the check can ask to see happen (D117): the made-up history is then left as if its
 * moment had not been seen yet, so that the app plays it; the check holds it at its heart for the
 * photograph (`rest-signal.ts`). Every other seed shows its state at rest.
 */
export const CHECK_MOMENT_SEEDS: Readonly<
  Record<string, { readonly history: ReadingHistoryName; readonly moment: CheckMoment }>
> = Object.freeze({
  /** « La première eau »: back from the very first page, the basin fills (D111). */
  'first-water': { history: 'first-page', moment: 'first-water' },
});

export type CheckMoment = 'first-water';

/**
 * The entrance « On descend dans le jardin » held at an instant for its photograph (D149), over
 * the demonstration's garden: the seed names the instant (`entrance-timeline.ts`,
 * `CHECK_INSTANTS_MS`): the name written in the mist, the clouds opening on the island, the drop
 * touching the fountain as the home's words arrive. The app writes `moment launch-…` once that
 * instant is on the screen.
 */
export const CHECK_LAUNCH_SEEDS = Object.freeze({
  'launch-name': 'name',
  'launch-clouds': 'clouds',
  'launch-arrival': 'arrival',
} as const);

export type CheckLaunchMoment = keyof typeof CHECK_LAUNCH_SEEDS;
export type CheckLaunchInstant = (typeof CHECK_LAUNCH_SEEDS)[CheckLaunchMoment];

function isLaunchMoment(seed: string | null): seed is CheckLaunchMoment {
  return seed !== null && Object.prototype.hasOwnProperty.call(CHECK_LAUNCH_SEEDS, seed);
}

/** What a launch of the check asks for. */
export interface CheckLaunch {
  readonly screen: CheckScreen;
  /** The introduction's page (1 to the number of pages) or the reader's page; null if unasked. */
  readonly page: number | null;
  readonly script: CheckScript | null;
  /** True: fill the app with the made-up reading history and the demonstration friends first. */
  readonly seedsDemo: boolean;
  /**
   * True (`-screenCheckSeed gardens`): the made-up history is one completed khatma and the next
   * one under way, for the level, the badges and the celebration (D46). Implies `seedsDemo`.
   */
  readonly seedsGardens: boolean;
  /**
   * True (`-screenCheckSeed drought`): the made-up history is the demonstration's garden left
   * without reading until it is dying, for the picture of the dry garden (the water gone, the
   * broadleaves bare, the pines brown: garden v2, D60). Implies `seedsDemo`.
   */
  readonly seedsDrought: boolean;
  /**
   * The made-up history of the young garden to fill the app with (`-screenCheckSeed day-one`,
   * `first-page`, `six-pages`, `first-hizb`, `young-left`, `young-dry`, `tree-growing`,
   * `first-tree`: `CHECK_YOUNG_SEEDS`), for the pictures
   * of « L'eau d'abord » (D111); null for the other seeds. Implies `seedsDemo`.
   */
  readonly seedHistory: ReadingHistoryName | null;
  /**
   * The moment to see happen (`-screenCheckSeed first-water`: `CHECK_MOMENT_SEEDS`), held for the
   * photograph; null for a state at rest. Its history is in `seedHistory`.
   */
  readonly moment?: CheckMoment | null;
  /** The launch held at an instant for its photograph (`CHECK_LAUNCH_SEEDS`); absent otherwise. */
  readonly launchMoment?: CheckLaunchMoment | null;
  /**
   * An exact instant of the launch, in milliseconds (`-screenCheckLaunchAt 800`), in place of the
   * seed's: for the web export's pictures of the motion. Only with a launch seed.
   */
  readonly launchAtMs?: number | null;
  /**
   * True: the app swipes through the introduction by itself, then opens the demonstration friend's
   * page and works its garden (auto-run.tsx). Off unless the argument says 1.
   */
  readonly autoSwipe: boolean;
  /**
   * True: the app plays the recordings of its `voice-proof` folder to the real speech engine and
   * writes what it recognised (voice-proof.tsx). Off unless the argument says 1.
   */
  readonly voiceProof: boolean;
  /**
   * True when the launch names a variant of the ground (`-screenCheckGroundVariant`, D155, any
   * value): it is there to photograph what the GL draws alone, so the home does not keep its flat
   * ground under its 3D (D159). Absent otherwise.
   */
  readonly glGroundAlone?: boolean;
  /**
   * True (`-screenCheckSeed week`, D134): the demonstration's history, with today the last Sunday,
   * so that the profile's week is filled from Monday whatever day the check runs. Absent otherwise.
   */
  readonly endsWeek?: boolean;
}

/** The seed of the profile's week (D134): the demonstration, its week ending on the last Sunday. */
export const CHECK_WEEK_SEED = 'week';

/** The names of the launch arguments, `-screenCheckGo garden` and so on. */
export const CHECK_ARGUMENTS = {
  screen: 'screenCheckGo',
  page: 'screenCheckPage',
  script: 'screenCheckScript',
  seed: 'screenCheckSeed',
  autoSwipe: 'screenCheckAutoSwipe',
  voiceProof: 'screenCheckVoiceProof',
  hour: 'screenCheckHour',
  launchAt: 'screenCheckLaunchAt',
  /**
   * D155: how the frames of the home garden are composed, for the experiment on the missing
   * ground (`garden3d/ground-experiment.ts`, read by the rest signal); `normal` when unasked.
   */
  groundVariant: 'screenCheckGroundVariant',
} as const;

/** The longest instant of the launch that can be held: past its end there is nothing to see. */
const LAUNCH_AT_MAX_MS = 3000;

function firstText(raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value === 'number' && Number.isInteger(value)) return String(value);
  return typeof value === 'string' ? value : null;
}

/**
 * A page asked by an address or an argument (`?page=3`): a whole number from 1 to `count`, or
 * null. With the check off the parameter is ignored, whatever it holds.
 */
export function parseCheckPage(raw: unknown, enabled: boolean, count: number): number | null {
  if (!enabled) return null;
  const text = firstText(raw);
  if (text === null || !/^[0-9]{1,4}$/.test(text)) return null;
  const page = Number(text);
  return page >= 1 && page <= count ? page : null;
}

/**
 * The launch the check asked for, read through `read` (one launch argument by name). Null when
 * the check is off, when nothing is asked, or when the screen asked for is not one the check knows.
 */
export function parseCheckLaunch(
  read: (argument: string) => unknown,
  enabled: boolean,
): CheckLaunch | null {
  if (!enabled) return null;
  const screen = firstText(read(CHECK_ARGUMENTS.screen));
  if (screen === null || !(CHECK_SCREENS as readonly string[]).includes(screen)) return null;
  const script = firstText(read(CHECK_ARGUMENTS.script));
  const seed = firstText(read(CHECK_ARGUMENTS.seed));
  const played = seed === null ? null : (CHECK_MOMENT_SEEDS[seed] ?? null);
  const story = seed === null ? null : (CHECK_HISTORY_SEEDS[seed] ?? played?.history ?? null);
  return {
    screen: screen as CheckScreen,
    // The upper bound is the reader's (604); the introduction narrows it again where it is used.
    page: parseCheckPage(read(CHECK_ARGUMENTS.page), true, 604),
    script: (CHECK_SCRIPTS as readonly (string | null)[]).includes(script)
      ? (script as CheckScript)
      : null,
    seedsDemo:
      seed === 'demo' ||
      // The entrance held over the first day (D150) comes down onto a first launch: nothing filled.
      (isLaunchMoment(seed) && screen !== 'first-day') ||
      seed === CHECK_WEEK_SEED ||
      seed === 'gardens' ||
      seed === 'drought' ||
      story !== null,
    seedsGardens: seed === 'gardens',
    seedsDrought: seed === 'drought',
    seedHistory: story,
    moment: played?.moment ?? null,
    autoSwipe: firstText(read(CHECK_ARGUMENTS.autoSwipe)) === '1',
    voiceProof: firstText(read(CHECK_ARGUMENTS.voiceProof)) === '1',
    ...(seed === CHECK_WEEK_SEED ? { endsWeek: true } : {}),
    ...(isAsked(firstText(read(CHECK_ARGUMENTS.groundVariant))) ? { glGroundAlone: true } : {}),
    ...(isLaunchMoment(seed)
      ? { launchMoment: seed, launchAtMs: parseLaunchAt(read(CHECK_ARGUMENTS.launchAt)) }
      : {}),
  };
}

function isAsked(text: string | null): boolean {
  return text !== null && text !== '';
}

function parseLaunchAt(raw: unknown): number | null {
  const text = firstText(raw);
  if (text === null || !/^[0-9]{1,4}$/.test(text)) return null;
  const ms = Number(text);
  return ms <= LAUNCH_AT_MAX_MS ? ms : null;
}

/**
 * The instant the launch is to be held at for the check (a named instant, or milliseconds), or
 * null: the launch is not shown.
 */
export function launchInstantAsked(launch: CheckLaunch | null): CheckLaunchInstant | number | null {
  const moment = launch?.launchMoment ?? null;
  if (moment === null) return null;
  return launch?.launchAtMs ?? CHECK_LAUNCH_SEEDS[moment];
}

/**
 * The day of the profile's canal the check holds (`-screenCheckGo profile -screenCheckPage 2`:
 * the second day, Tuesday), as the finger would: its index, or null.
 */
export function profileDayAsked({ screen, page }: CheckLaunch): number | null {
  return screen === 'profile' && page !== null ? page - 1 : null;
}

/**
 * The resting moments of the first day told by the home (D150), in order: `-screenCheckPage 1` is
 * the bare earth, 2 the lake and its thread, 3 the garden grown to hizb 40, 4 the drought's
 * fourteen days, 5 the goal's sheet. The names are `StoryRest` (src/features/first-day/story.ts).
 */
export const FIRST_DAY_CHECK_RESTS = ['earth', 'lake', 'growing', 'dried', 'goal'] as const;
export type FirstDayCheckRest = (typeof FIRST_DAY_CHECK_RESTS)[number];

/** `?introAt=growing`: the moment the home's first day opens at; null with the check off. */
export function parseCheckFirstDay(raw: unknown, enabled: boolean): FirstDayCheckRest | null {
  const text = enabled ? firstText(raw) : null;
  return (FIRST_DAY_CHECK_RESTS as readonly (string | null)[]).includes(text)
    ? (text as FirstDayCheckRest)
    : null;
}

export function checkAddress({ screen, page }: CheckLaunch): string {
  switch (screen) {
    case 'onboarding':
      return page === null ? '/onboarding' : `/onboarding?page=${page}`;
    case 'first-day':
      return `/(tabs)?introAt=${FIRST_DAY_CHECK_RESTS[(page ?? 1) - 1] ?? FIRST_DAY_CHECK_RESTS[0]}`;
    case 'garden':
      return '/(tabs)';
    case 'quran':
      return '/(tabs)/quran';
    case 'reader':
      return `/reader/${page ?? CHECK_READER_PAGE}`;
    case 'listening':
      return '/listening';
    case 'friends':
      return '/(tabs)/friends';
    case 'friend':
      return `/(tabs)/friends/${CHECK_FRIEND_ID}`;
    case 'profile':
      return '/(tabs)/profile';
    case 'settings':
      return '/settings';
    case 'gardens':
      return '/my-gardens';
    case 'khatma':
      return `/khatma-complete?khatm=${CHECK_CELEBRATED_KHATMA}`;
    case 'reciters':
      return '/listen?view=reciters&preview=idle';
    case 'player':
      return '/listen?view=player&preview=play';
    case 'reader-listening':
      return `/reader/${page ?? CHECK_READER_PAGE}?listen=play`;
    case 'listening-failed':
      return '/listening?scenario=model-failed';
    case 'reader-junction': {
      const shown = page ?? CHECK_READER_PAGE;
      const last = quranStructure.lastVerseOfPage(shown);
      return `/reader/${shown}?verse=${last.surah}:${last.verse}`;
    }
  }
}

/**
 * Whether the check opens the listening screen as the app's own button does (D125): its
 * presentation already seen, the screen marked as opened in the app, so that it starts by itself
 * and the simulated engine fails. A link never starts it (docs/SECURITY.md); the check's build is
 * the app here, and its engine is the simulation, which opens no microphone.
 */
export function startsListening({ screen }: CheckLaunch): boolean {
  return screen === 'listening-failed';
}

/**
 * The page the Quran tab is to resume (`-screenCheckGo quran -screenCheckPage 128`, D123): its
 * card then names that page's surah, « Al-An’am » and « الأنعام » in gold. Null for any other
 * screen, or when no page is asked: the history's own page stays.
 */
export function resumePageAsked({ screen, page }: CheckLaunch): number | null {
  return screen === 'quran' ? page : null;
}

/** Whether the screen sits over the tabs (pushed), so the tabs are put behind it first. */
export function isPushedOverTabs({ screen }: CheckLaunch): boolean {
  return (
    screen === 'reader' ||
    screen === 'listening' ||
    screen === 'friend' ||
    screen === 'settings' ||
    screen === 'gardens' ||
    screen === 'khatma' ||
    screen === 'reciters' ||
    screen === 'player' ||
    screen === 'reader-listening' ||
    screen === 'reader-junction' ||
    screen === 'listening-failed'
  );
}

/**
 * The hour the check pins the app's sky and the reader's paper to (`-screenCheckHour 10` or
 * `10:30`): minutes since local midnight, or null when unasked, malformed or the check is off.
 * Without it the photographs follow the hour of the machine that took them, which at night on
 * the CI makes every picture a night picture.
 */
export function parseCheckHour(raw: unknown, enabled: boolean): number | null {
  if (!enabled) return null;
  const text = firstText(raw);
  const match = text === null ? null : /^([01]?[0-9]|2[0-3])(?::([0-5][0-9]))?$/.exec(text);
  if (match === null) return null;
  return Number(match[1]) * 60 + Number(match[2] ?? 0);
}

/** A clock that tells today's date at a fixed time of day: the day runs, the hour stands still. */
export function pinnedClock(minutesOfDay: number, now: () => Date = () => new Date()) {
  return (): Date => {
    const moment = new Date(now());
    moment.setHours(Math.floor(minutesOfDay / 60), minutesOfDay % 60, 0, 0);
    return moment;
  };
}

const DAYS_IN_WEEK = 7;

/**
 * A clock that tells the last Sunday (today on a Sunday) at the hour asked, or at the hour it is:
 * the end of a week filled from its Monday (`-screenCheckSeed week`, D134).
 */
export function weekEndingClock(minutesOfDay: number | null, now: () => Date = () => new Date()) {
  return (): Date => {
    const moment = new Date(now());
    // getDay: 0 on a Sunday.
    moment.setDate(moment.getDate() - (moment.getDay() % DAYS_IN_WEEK));
    if (minutesOfDay !== null)
      moment.setHours(Math.floor(minutesOfDay / 60), minutesOfDay % 60, 0, 0);
    return moment;
  };
}
