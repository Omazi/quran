/**
 * The snapshot the app leaves for « Mon jardin » (D80, recommandation.md sections 4 to 6): today
 * and the 21 days that follow, as the garden will be if nothing more is read, every text already
 * written in the person's language, and the sky of each hour. The widget only reads it: **no rule
 * of the garden is written again in Swift**. Every number comes from the app's tested modules: the
 * home model for today (`buildHomeModel`), the garden module's forecast for the days after
 * (`forecastGardenWithoutReading`), the khatm module for the streak (`getStreak`).
 *
 * Pure: the same input gives the same snapshot. Nothing here reads a clock, a file or a setting.
 */
import { forecastGardenWithoutReading, hasPlant, type GardenState } from '@/domain/garden';
import { getStreak } from '@/domain/khatm';
import { addDays, type LocalDate } from '@/domain/shared/local-date';
import type { Gender } from '@/domain/shared/gender';
import type { GeoPosition } from '@/domain/sun';
import {
  baseName,
  firstWaterPage,
  gardenStage,
  groundShownOf,
  hasStage,
  skyForAppearance,
  skyHourAt,
  skyStateAt,
  waterName,
  type GardenImageNames,
} from '@/features/garden';
import {
  buildHomeModel,
  gardenSourceOf,
  resumePlaceOf,
  type HomeModelInput,
  type HomeReadyModel,
} from '@/features/home';
import type { AppLanguage } from '@/i18n';

import { WIDGET_FORECAST_DAYS, WIDGET_SKY_HOURS, WIDGET_SNAPSHOT_SCHEMA } from './config';
import { homeLink, readerLink } from './widget-links';

/**
 * What a day of the garden is, for the widget: the layouts of the mockup (renders/30 to 34).
 * `start` nothing read yet (« Premier jour »), `growing` the garden in progress, `done` the goal
 * of the day reached, `dry` a drought (thirsty, wilting or dying), `dead` the dead earth,
 * `paused` a pause (illness, travel): the garden as it is, without a count of dry days.
 */
export type WidgetDayKind = 'start' | 'growing' | 'done' | 'dry' | 'dead' | 'paused';

/** Which sky the day is drawn under by day: the hour's, or the pale sky of a drought (mockup). */
export type WidgetDaySky = 'hour' | 'thirst' | 'ash';

/** The words of a day, already in the person's language (the widget writes none of them). */
export interface WidgetDayTexts {
  /** The line at the top: « 26 jours de suite », « Premier jour », « 3 jours sans eau », « En pause ». */
  readonly top: string;
  /** « 3 pages sur 5 ». */
  readonly pages: string;
  /** Beside the gauge: the pages, or « Objectif atteint ». */
  readonly gauge: string;
  /** Above the pages in the medium size: « Aujourd’hui », « Objectif atteint » or the drought. */
  readonly caption: string;
  /** « Aujourd’hui ». */
  readonly today: string;
  /** Where the button leads: « Yusuf, page 245 ». */
  readonly resume: string;
  /** The button: « Lire », « Continuer », « Lire une page », « Commencer ». */
  readonly action: string;
  /** « Hizb 25 sur 60 ». */
  readonly hizb: string;
  /** The large size's line: what grows (« Un olivier pousse »), or the first page's promise. */
  readonly note: string;
  /** The Lock Screen rectangle's second line. */
  readonly lockDetail: string;
  /** The Lock Screen circle, under the number: « sur 5 ». */
  readonly ofGoal: string;
  /** StandBy: the big count and its unit, « 26 jours » / « de suite ». */
  readonly standbyCount: string;
  readonly standbyUnit: string;
  /** StandBy, beside the big number of pages: « pages sur 5 ». */
  readonly standbyPages: string;
  /** What VoiceOver says of the whole widget. */
  readonly label: string;
}

export interface WidgetGardenDay {
  readonly date: LocalDate;
  readonly kind: WidgetDayKind;
  readonly pagesRead: number;
  readonly goalPages: number;
  /** The name of a picture of `WidgetSnapshot.pictures`, or null when the set lacks it. */
  readonly picture: string | null;
  /** The garden has no hizb yet: the mockup draws its plan in gold over the bare earth. */
  readonly isBare: boolean;
  readonly sky: WidgetDaySky;
  /** The reader on the page to resume. */
  readonly readLink: string;
  readonly text: WidgetDayTexts;
}

/**
 * One picture the widget shows: the garden's dry picture, and the water drawn over it (the app's
 * scene lays them the same way, `garden-picture.ts`). The widget lays the second over the first.
 */
export interface WidgetPicture {
  /** What a day names it by: the art, then the water's name or the base's (`level-1-h25-f0-w2`). */
  readonly name: string;
  /** The garden art's own names (`h25-f0`, `h25-f0-w2`). */
  readonly base: string;
  readonly water: string | null;
  /** The files in the App Group's picture folder. */
  readonly baseFile: string;
  readonly waterFile: string | null;
}

/** Three colours of a sky's gradient, top to bottom (`#rrggbb`). */
export interface WidgetSkyColours {
  readonly top: string;
  readonly mid: string;
  readonly low: string;
  /** Whether light words go over it (the sky counts as night). */
  readonly night: boolean;
}

/** The sky at the start of an hour, in the light and the dark appearance (D51, `skyStateAt`). */
export interface WidgetSkySample {
  /** Seconds since 1970 UTC. */
  readonly at: number;
  readonly light: WidgetSkyColours;
  readonly dark: WidgetSkyColours;
  /** How visible the stars are, 0 to 1; how much night it is, 0 to 1 (the garden's night filter). */
  readonly stars: number;
  readonly night: number;
}

export interface WidgetSnapshot {
  readonly schema: typeof WIDGET_SNAPSHOT_SCHEMA;
  /** When the app wrote it (ISO 8601). */
  readonly writtenAt: string;
  /** The app's language: the widget writes in its direction (Arabic from right to left). */
  readonly language: AppLanguage;
  readonly gender: Gender | null;
  readonly homeLink: string;
  readonly pictures: readonly WidgetPicture[];
  /** Today first, then each day after, in order. */
  readonly days: readonly WidgetGardenDay[];
  readonly sky: readonly WidgetSkySample[];
}

/** A translation, namespace and key: `t('widgets', 'garden.firstDay')`. */
export type WidgetTranslate = (
  namespace: 'widgets' | 'home' | 'garden',
  key: string,
  options?: Record<string, unknown>,
) => string;

export interface WidgetSnapshotInput {
  /** What the home screen is built from: the journal, the settings, today, the hizb ranges. */
  readonly home: HomeModelInput;
  /** The moment of writing: the sky starts at its hour. */
  readonly now: Date;
  /** Where the sun is read (the phone's time zone's place, D51). */
  readonly place: GeoPosition;
  readonly language: AppLanguage;
  readonly gender: Gender | null;
  readonly translate: WidgetTranslate;
  /**
   * The person's garden art: its key (`level-1`), the pictures it has, and whether it has the
   * picture of the first water after so many pages (D111; absent: none).
   */
  readonly art: {
    readonly key: string;
    readonly images: GardenImageNames;
    readonly hasFirstWater?: (pages: number) => boolean;
  };
}

/**
 * The name the picture of the first water after `pages` pages has in a snapshot, in the water's
 * place (`WidgetPicture.water`): the widget lays it over the bare earth as it lays any water.
 */
export function firstWaterPictureName(pages: number): string {
  return `first-water-p${String(pages).padStart(2, '0')}`;
}

/** The pages of a first-water picture's name, or null for any other name. */
export function firstWaterPagesOf(name: string): number | null {
  const match = /^first-water-p(\d\d)$/.exec(name);
  return match === null ? null : Number(match[1]);
}

const HOUR_MS = 3_600_000;

interface DayFacts {
  readonly kind: WidgetDayKind;
  readonly state: GardenState;
  readonly pagesRead: number;
  readonly streakDays: number;
  /**
   * A garden with no plant in a drought (D115): told as the home tells it, the young garden
   * waiting for water (« L'eau t'attend »), its ground whole, under the sky of the hour.
   */
  readonly isWaiting: boolean;
}

/**
 * The garden is in a drought on that day: thirsty, wilting, dying or dead. A drought is told by
 * its days without water: a garden still marked by an old drought but read yesterday shows its
 * streak, like the home screen (`waterRunOf`).
 */
function isDrought(state: GardenState, streakDays: number): boolean {
  const isDry = streakDays === 0 && state.missedDaysInARow > 0 && state.daysSinceLastWatered !== 0;
  return isDry && state.phase !== 'bare' && state.phase !== 'thriving';
}

/** The facts of a day from the garden's state, the goal and the streak. */
function factsOf(
  state: GardenState,
  goalReached: boolean,
  streakDays: number,
  hasStarted: boolean,
  pagesRead: number,
): DayFacts {
  const of = (kind: WidgetDayKind, isWaiting = false): DayFacts => ({
    kind,
    state,
    pagesRead,
    streakDays,
    isWaiting,
  });
  if (goalReached) return of('done');
  if (state.isPausedToday) return of('paused');
  if (isDrought(state, streakDays)) {
    // Nothing grew, so nothing can wither nor die (owner, 5 December 2026): the home's young
    // garden, never the drought's count nor the dead earth. The garden module's rule is unchanged.
    if (!hasPlant(state.hizbCompleted)) return of('growing', true);
    return of(state.phase === 'dead' ? 'dead' : 'dry');
  }
  return of(hasStarted ? 'growing' : 'start');
}

function upperFirst(text: string, language: AppLanguage): string {
  return text.length === 0 ? text : text[0]!.toLocaleUpperCase(language) + text.slice(1);
}

/** The pictures of a garden state, when the art has them. */
function pictureOf(state: GardenState, art: WidgetSnapshotInput['art']): WidgetPicture | null {
  const stage = gardenStage(state);
  if (!hasStage(stage, art.images)) return null;
  const base = baseName(stage);
  const water = waterName(stage);
  // The first water (D111): what the pages of the first hizb draw over the bare earth.
  const pages = water === null ? firstWaterPage(state) : null;
  if (pages !== null && art.hasFirstWater?.(pages) === true) {
    const name = firstWaterPictureName(pages);
    return {
      name: `${art.key}-${name}`,
      base,
      water: name,
      baseFile: `${art.key}-base-${base}.webp`,
      waterFile: `${art.key}-${name}.webp`,
    };
  }
  return {
    name: `${art.key}-${water ?? base}`,
    base,
    water,
    baseFile: `${art.key}-base-${base}.webp`,
    waterFile: water === null ? null : `${art.key}-water-${water}.webp`,
  };
}

function textsOf(
  facts: DayFacts,
  goalPages: number,
  model: HomeReadyModel,
  input: WidgetSnapshotInput,
): WidgetDayTexts {
  const { translate: t, gender, language } = input;
  const context = gender ?? undefined;
  const { kind, state, pagesRead, streakDays, isWaiting } = facts;
  const pages = t('home', 'today.pages', { count: pagesRead, goal: goalPages });
  const goalReached = t('widgets', 'garden.goalReached');
  const drought = t('home', 'progress.stillLabel', { count: state.missedDaysInARow });
  const streak = t('widgets', 'garden.streak', { count: streakDays });
  const hizb = t('home', 'growing.lineAlone', {
    hizb: model.hizb.inProgress ?? model.hizb.total,
    total: model.hizb.total,
  });
  const today = t('home', 'today.label');
  const isDry = kind === 'dry' || kind === 'dead';
  const top =
    kind === 'start'
      ? t('widgets', 'garden.firstDay')
      : kind === 'paused'
        ? t('widgets', 'garden.paused')
        : isDry
          ? drought
          : streakDays > 0
            ? streak
            : hizb;
  const gauge = kind === 'done' ? goalReached : pages;
  const growing = state.nextElement?.element.kind;
  const note =
    kind === 'start'
      ? t('widgets', 'garden.firstPage')
      : isWaiting
        ? t('home', 'waiting.title', { context })
        : growing === undefined
          ? ''
          : upperFirst(t('garden', `growing.${growing}`, { defaultValue: '' }), language);
  const resumePage = model.reading.nextPage;
  // The home's own words, whatever the day: « Commencer page 1 » until a page is read, then
  // « Reprendre page N », in a drought and once the goal is reached too (owner, 4 December 2026).
  const action = t('home', model.reading.hasStarted ? 'actions.resume' : 'actions.start', {
    context,
    page: resumePage,
  });
  const counted = isDry || streakDays > 0;
  return {
    top,
    pages,
    gauge,
    caption: kind === 'done' ? goalReached : isDry ? drought : today,
    today,
    resume: t('widgets', 'garden.resume', {
      surah: resumePlaceOf(resumePage, language).name,
      page: resumePage,
    }),
    action,
    hizb,
    note,
    lockDetail: isDry ? pages : kind === 'start' ? t('widgets', 'garden.firstDay') : top,
    ofGoal: t('home', 'today.ofGoal', { goal: goalPages }),
    standbyCount: counted
      ? t('widgets', 'standby.days', { count: isDry ? state.missedDaysInARow : streakDays })
      : top,
    standbyUnit: counted ? t('widgets', isDry ? 'standby.withoutWater' : 'standby.inARow') : '',
    standbyPages: t('widgets', 'standby.pagesOf', { count: pagesRead, goal: goalPages }),
    label: t('widgets', 'garden.label', {
      today: t('home', 'today.value', { pages: gauge }),
      line: top,
    }),
  };
}

function skyOfDay(kind: WidgetDayKind): WidgetDaySky {
  if (kind === 'dead') return 'ash';
  return kind === 'dry' ? 'thirst' : 'hour';
}

/** The sky at the start of each hour, from the hour of `now`, for `hours` hours. */
export function skySamples(now: Date, place: GeoPosition, hours: number): WidgetSkySample[] {
  const first = Math.floor(now.getTime() / HOUR_MS) * HOUR_MS;
  return Array.from({ length: hours }, (_, index) => {
    const instant = first + index * HOUR_MS;
    const sky = skyStateAt(skyHourAt(instant, place));
    const dark = skyForAppearance(sky, 'dark');
    return {
      at: instant / 1000,
      light: { top: sky.top, mid: sky.mid, low: sky.low, night: sky.theme === 'night' },
      dark: { top: dark.top, mid: dark.mid, low: dark.low, night: dark.theme === 'night' },
      stars: Math.round(sky.stars * 100) / 100,
      night: Math.round(sky.night * 100) / 100,
    };
  });
}

/**
 * The snapshot of « Mon jardin ». Throws what the home model throws on a damaged journal: the app
 * then leaves the last good snapshot in place (`use-widget-sync.ts`).
 */
export function buildWidgetSnapshot(input: WidgetSnapshotInput): WidgetSnapshot {
  const { home, art } = input;
  const model = buildHomeModel(home);
  const { gardenInput } = gardenSourceOf(home);
  const goalPages = home.settings.dailyGoalPages;
  const readLink = readerLink(model.reading.nextPage);
  const hasStarted = model.reading.hasStarted;

  const facts: DayFacts[] = [
    factsOf(
      model.garden,
      model.today.goalReached,
      model.streakDays,
      hasStarted,
      model.today.pagesRead,
    ),
    ...forecastGardenWithoutReading(gardenInput, WIDGET_FORECAST_DAYS).map(({ date, state }) =>
      factsOf(state, false, getStreak(home.journal, date, home.settings.pauses), hasStarted, 0),
    ),
  ];

  const pictures = new Map<string, WidgetPicture>();
  const days = facts.map((day, index): WidgetGardenDay => {
    const picture = pictureOf(day.isWaiting ? groundShownOf(day.state) : day.state, art);
    if (picture !== null) pictures.set(picture.name, picture);
    return {
      date: addDays(home.today, index),
      kind: day.kind,
      pagesRead: day.pagesRead,
      goalPages,
      picture: picture?.name ?? null,
      isBare: day.state.phase === 'bare',
      sky: skyOfDay(day.kind),
      readLink,
      text: textsOf(day, goalPages, model, input),
    };
  });

  return {
    schema: WIDGET_SNAPSHOT_SCHEMA,
    writtenAt: input.now.toISOString(),
    language: input.language,
    gender: input.gender,
    homeLink: homeLink(),
    pictures: [...pictures.values()],
    days,
    sky: skySamples(input.now, input.place, WIDGET_SKY_HOURS),
  };
}
