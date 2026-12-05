/**
 * The short track of the stage (D113): four pages, the garden grows alone on page 2, dries alone
 * on page 3, the water comes back at a touch or on the way to the goal, and the stage never walks
 * through the voice, Reconnaître or the friends.
 */
import { STORY_MOTION } from '../config';
import { FIRST_LAUNCH_PAGES, SHORT_STORY_PAGES, STORY_PAGES, pagesAsShown } from '../pages';
import {
  chooseGoal,
  gardenScene,
  hurryScene,
  momentStart,
  sceneAt,
  stepScene,
  walkSeconds,
  type SceneState,
} from '../story-clock';
import {
  gardenLayerLook,
  gardenPlaceOf,
  gardenPresence,
  isNameOnNight,
  nightLook,
  storyMarks,
  threadLook,
} from '../story-math';
import {
  PAGE_SKIES,
  SHORT_FLOW_SKIES,
  daySkyPlaces,
  skyIndexIn,
  skyIndexOfPage,
} from '../story-skies';
import { storyStops } from '../story-track';

const FRAME = 1 / 60;
const SHORT = storyMarks(SHORT_STORY_PAGES);
const LONG = storyMarks(STORY_PAGES);
const STOPS = storyStops(FIRST_LAUNCH_PAGES);
const REVIVED_STOPS = storyStops(pagesAsShown(FIRST_LAUNCH_PAGES, true));
const GARDENS = SHORT_STORY_PAGES.map((page) => page.garden);
const PREVIEW = { lift: -200, goalScale: 0.7, remindersScale: 0.6 };

/** Plays the scene frame by frame towards a page; gives the seconds it took. */
function play(from: SceneState, page: number, stops: readonly number[], jumps = false) {
  const goal = stops[page] ?? 0;
  let now = chooseGoal(from, goal, momentStart(stops, page, from.value), SHORT, from.value, jumps);
  let frames = 0;
  const seen: number[] = [now.value];
  while ((now.value !== goal || now.veil < 1) && frames < 900) {
    now = stepScene(now, goal, SHORT, FRAME);
    seen.push(now.value);
    frames += 1;
  }
  return { now, seconds: frames * FRAME, seen };
}

describe('page 2: the garden grows alone, to the end', () => {
  it('takes 2.2 s from the bare earth to the complete garden (the mockup’s growth)', () => {
    expect(walkSeconds(0, SHORT.complete, SHORT)).toBeCloseTo(STORY_MOTION.growAloneS);
    expect(STORY_MOTION.growAloneS).toBe(2.2);
    const { seconds, seen } = play(sceneAt(0), 1, STOPS);
    expect(seconds).toBeGreaterThan(2.1);
    expect(seconds).toBeLessThan(2.4);
    // Every state of the growth is played, hizb 8, 20, 30 and 40 on the way: the caption counts.
    for (const stage of [1, 2, 3, 4]) {
      expect(seen.some((value) => Math.abs(value - stage) < 0.05)).toBe(true);
    }
  });

  it('keeps the pace of the eleven pages on the long story', () => {
    expect(walkSeconds(2, 5, LONG)).toBeCloseTo(1.25);
    expect(walkSeconds(9, 10, LONG)).toBe(STORY_MOTION.momentRevivalS);
  });

  it('jumps to the end of the growth at a touch: what is left in a quarter of a second', () => {
    const begun = play(sceneAt(0), 1, STOPS);
    expect(begun.now.value).toBe(5);
    let now = chooseGoal(sceneAt(0), 5, 0, SHORT);
    for (let frame = 0; frame < 30; frame += 1) now = stepScene(now, 5, SHORT, FRAME);
    expect(now.value).toBeLessThan(2);
    now = hurryScene(now, 5);
    let frames = 0;
    while (now.value !== 5 && frames < 300) {
      now = stepScene(now, 5, SHORT, FRAME);
      frames += 1;
    }
    expect(frames * FRAME).toBeLessThan(STORY_MOTION.momentHurryS + 2 * STORY_MOTION.momentRampS);
  });

  it('does nothing to a scene at rest', () => {
    const rest = sceneAt(5);
    expect(hurryScene(rest, 5)).toBe(rest);
  });
});

describe('page 3: the drought, then the water at a touch', () => {
  it('dries alone in 1.4 s, as the drought page of today', () => {
    expect(walkSeconds(5, 9, SHORT)).toBeCloseTo(1.4);
  });

  it('brings the water back in under a second at the touch (the mockup proposes 0.9 s)', () => {
    const seconds = walkSeconds(SHORT.dead, SHORT.revival, SHORT);
    expect(seconds).toBeGreaterThanOrEqual(STORY_MOTION.momentRevivalShortS);
    expect(seconds).toBeLessThan(1);
    const { now } = play(sceneAt(SHORT.dead), 2, REVIVED_STOPS);
    expect(now.value).toBe(SHORT.revival);
  });

  it('brings the water back on the way to the goal when nobody touched', () => {
    const { seen, now } = play(sceneAt(SHORT.dead), 3, REVIVED_STOPS);
    expect(now.value).toBe(SHORT.goal);
    // It walks through the revival, never jumps over it.
    expect(seen.some((value) => value > SHORT.dead && value < SHORT.revival)).toBe(true);
  });

  it('with Reduce Motion, sets the final state at once behind a fade', () => {
    const { now, seen, seconds } = play(sceneAt(0), 1, STOPS, true);
    expect(now.value).toBe(5);
    // No state between bare earth and the complete garden is ever drawn.
    expect(seen.filter((value) => value > 0 && value < 5)).toEqual([]);
    expect(seconds).toBeLessThan(STORY_MOTION.sceneFadeOutS + STORY_MOTION.sceneFadeInS + 0.1);
  });
});

describe('the garden stays on screen from the revival to the goal', () => {
  it('is whole all the way (the long story hides it for the voice pages)', () => {
    for (let position = 0; position <= SHORT.goal; position += 0.25) {
      expect(gardenPresence(position, SHORT)).toBe(1);
    }
    expect(gardenPresence(11.5, LONG)).toBe(0);
  });

  it('goes from its place on the story to its place above the goal’s sheet', () => {
    expect(gardenPlaceOf(SHORT.revival, SHORT, PREVIEW)).toEqual({ translateY: 0, scale: 1 });
    expect(gardenPlaceOf(SHORT.goal, SHORT, PREVIEW)).toEqual({
      translateY: PREVIEW.lift,
      scale: PREVIEW.goalScale,
    });
    // The long story as before.
    expect(gardenPlaceOf(LONG.goal, LONG, PREVIEW)).toEqual({
      translateY: PREVIEW.lift,
      scale: PREVIEW.goalScale,
    });
    expect(gardenPlaceOf(LONG.reminders, LONG, PREVIEW)).toEqual({
      translateY: PREVIEW.lift,
      scale: PREVIEW.remindersScale,
    });
    expect(gardenPlaceOf(LONG.voice, LONG, PREVIEW)).toEqual({
      translateY: STORY_MOTION.featureLift,
      scale: STORY_MOTION.featureScale,
    });
  });

  it('shows the complete garden, then the garden of a month, as the scene walks to the goal', () => {
    expect(gardenScene(10.5, 11, SHORT)).toBe(10.5);
    expect(gardenScene(12, 11, SHORT)).toBe(SHORT.goal);
    const half = gardenLayerLook('preview', GARDENS, 10.75, 26, false);
    expect(half.opacity).toBe(1);
    expect(gardenLayerLook('g60', GARDENS, 11, 26, false).opacity).toBe(0);
  });

  it('has no night of the voice pages, and lets the thread under the garden go', () => {
    for (let position = 0; position <= SHORT.goal; position += 0.25) {
      expect(nightLook(position, SHORT).visible).toBe(false);
      expect(isNameOnNight(position, SHORT)).toBe(false);
    }
    expect(isNameOnNight(11, LONG)).toBe(true);
    expect(threadLook(SHORT.revival, SHORT, false).opacity).toBe(1);
    expect(threadLook(SHORT.revival + 0.5, SHORT, false).opacity).toBeLessThan(0.5);
    expect(threadLook(SHORT.goal, SHORT, false)).toEqual({
      inBar: 0,
      inRing: 0,
      shrink: 1,
      opacity: 0,
    });
  });
});

describe('the skies of the four pages (D113)', () => {
  it('dawn, morning, the ash of the drought, then the morning of the goal', () => {
    const places = daySkyPlaces(FIRST_LAUNCH_PAGES);
    expect(places.map((place) => SHORT_FLOW_SKIES[place])).toEqual([
      'dawn',
      'morning',
      'ash',
      'morning',
    ]);
    // The water back: the dawn again, as page 5 of the eleven.
    const revived = daySkyPlaces(pagesAsShown(FIRST_LAUNCH_PAGES, true));
    expect(SHORT_FLOW_SKIES[revived[2] ?? -1]).toBe('dawnAgain');
    // The goal's morning comes after the dawn again: from the ash, the crossfade goes through the
    // dawn again (the water coming back), never back through the afternoon or the thirst.
    expect(revived[3]).toBeGreaterThan(revived[2] ?? 0);
    expect(skyIndexIn(3, places)).toBe(6);
    expect(skyIndexIn(9, places)).toBe(6);
  });

  it('keeps the skies of the eleven pages', () => {
    expect(daySkyPlaces(STORY_PAGES.slice(0, 0))).toEqual([0, 1, 2, 4, 5]);
    expect(skyIndexOfPage(3)).toBe(4);
    expect(SHORT_FLOW_SKIES.slice(0, PAGE_SKIES.length)).toEqual(PAGE_SKIES);
  });
});
