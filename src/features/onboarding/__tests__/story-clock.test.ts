/**
 * The clock of the stage's story (owner, 28 November 2026: an ordinary flick to the next page
 * played the garden's growth in the 200 ms of the swipe). The scene walks at its own pace once a
 * page is chosen, never with the finger; only light things follow the finger.
 */
import { STORY_MOTION } from '../config';
import { ONBOARDING_PAGES, STORY_PAGES } from '../pages';
import { layersOfSpan } from '../stage/garden-stage';
import { pageFade, pageSlide } from '../paging';
import {
  chooseGoal,
  copyTrail,
  gardenScene,
  momentSeconds,
  momentStart,
  paceFor,
  parallaxShift,
  sceneAt,
  sceneSpan,
  stepScene,
  stepVerse,
  stepWalk,
  verseLineAt,
  type Moving,
  type SceneState,
  type VerseLines,
  type VerseState,
} from '../story-clock';
import { gardenLayerLook, gardenLook, litWords, softSpring, storyMarks } from '../story-math';
import { storyPositionAt, storyStops } from '../story-track';

const FRAME = 1 / 60;
const MARKS = storyMarks(STORY_PAGES);
const STOPS = storyStops(ONBOARDING_PAGES);
const GARDENS = STORY_PAGES.map((page) => page.garden);

/** Walks from a place to a target frame by frame; gives every frame and the seconds it took. */
function walk(from: number, to: number, start: Moving = { value: from, velocity: 0 }) {
  const crosses = to > from && from < MARKS.revival && to > MARKS.dead;
  const pace = paceFor(to - start.value, momentSeconds(to - start.value, crosses), start.velocity);
  const frames: Moving[] = [start];
  let now = start;
  while (now.value !== to && frames.length < 600) {
    now = stepWalk(now, to, pace, FRAME);
    frames.push(now);
  }
  return { frames, seconds: (frames.length - 1) * FRAME, pace };
}

describe('the scene walks at its own pace, whatever the speed of the swipe', () => {
  it('takes about a second to the next page: 0.95 s for one page of the story, 1.25 s for three', () => {
    expect(momentSeconds(1, false)).toBeCloseTo(0.95);
    expect(momentSeconds(2, false)).toBeCloseTo(1.1);
    expect(momentSeconds(3, false)).toBeCloseTo(1.25);
    // The owner's range for an ordinary flick: about 0.8 to 1.2 s, never the 200 ms of the swipe.
    for (let page = 1; page < STOPS.length; page += 1) {
      const from = STOPS[page - 1] ?? 0;
      const to = STOPS[page] ?? 0;
      // Two pages on the same state of the story (friends, then « Tu lis l’arabe ? »): no walk.
      if (to === from) continue;
      const { seconds } = walk(from, to);
      expect(seconds).toBeGreaterThan(0.8);
      expect(seconds).toBeLessThan(1.45);
    }
  });

  it('gives the returning water its time: 1.3 s at least', () => {
    expect(momentSeconds(1, true)).toBe(STORY_MOTION.momentRevivalS);
    expect(walk(MARKS.dead, MARKS.revival).seconds).toBeGreaterThan(1.2);
  });

  it('never takes more than 1.6 s, however far the page chosen is', () => {
    expect(momentSeconds(9, false)).toBe(STORY_MOTION.momentMaxS);
    expect(walk(0, 9).seconds).toBeLessThan(1.75);
  });

  it('walks the same way when the pages were flicked or dragged slowly: it has no input but time', () => {
    // `stepWalk` takes where the scene is, its target, its pace and the time: no finger, no speed
    // of the pager. Two walks to the same page are the same walk.
    const a = walk(2, 5);
    const b = walk(2, 5);
    expect(a.frames).toEqual(b.frames);
  });

  it('arrives exactly, and stays', () => {
    const { frames, pace } = walk(0, 2);
    const last = frames[frames.length - 1] as Moving;
    expect(last).toEqual({ value: 2, velocity: 0 });
    expect(stepWalk(last, 2, pace, FRAME)).toEqual({ value: 2, velocity: 0 });
  });

  it('starts and ends gently: no jump of place, no jump of speed', () => {
    const { frames, pace } = walk(2, 5);
    const mostPerFrame = pace.cruise * FRAME * 1.001;
    for (let k = 1; k < frames.length; k += 1) {
      const moved = (frames[k] as Moving).value - (frames[k - 1] as Moving).value;
      expect(moved).toBeGreaterThanOrEqual(0);
      expect(moved).toBeLessThanOrEqual(mostPerFrame);
      const sped = Math.abs((frames[k] as Moving).velocity - (frames[k - 1] as Moving).velocity);
      // The speed changes by `accel × dt` at most, but for the last step that lands on the page.
      if (k < frames.length - 1) expect(sped).toBeLessThanOrEqual(pace.accel * FRAME * 1.001);
    }
    // A tenth of a second in, the garden has barely begun: the page that slides in is seen first.
    expect((frames[6] as Moving).value - 2).toBeLessThan(0.12);
  });

  it('is never ahead of time: the first stage of a growth takes at least 300 ms', () => {
    // An ordinary flick used to grow two stages in 200 ms. Now the first stage (hizb 8) is not
    // whole before 300 ms, whatever the finger did.
    const { frames } = walk(0, 2);
    const reachedOne = frames.findIndex((frame) => frame.value >= 1);
    expect(reachedOne * FRAME).toBeGreaterThan(0.3);
  });
});

describe('a new page chosen on the way takes the scene from where it is (interruptible)', () => {
  it('goes on to the further page without stopping or jumping', () => {
    const first = walk(0, 2);
    const caught = first.frames[20] as Moving;
    expect(caught.value).toBeGreaterThan(0);
    expect(caught.value).toBeLessThan(2);
    const second = walk(caught.value, 5, caught);
    const next = second.frames[1] as Moving;
    // The frame after the new choice: the scene moved on by what its speed gives, no more.
    expect(next.value - caught.value).toBeGreaterThan(0);
    expect(next.value - caught.value).toBeLessThan(second.pace.cruise * FRAME * 1.5);
    expect(Math.abs(next.velocity - caught.velocity)).toBeLessThanOrEqual(
      second.pace.accel * FRAME * 1.001,
    );
    expect((second.frames[second.frames.length - 1] as Moving).value).toBe(5);
  });

  it('turns back smoothly when the person goes back mid-growth: it slows, then returns', () => {
    const first = walk(2, 5);
    const caught = first.frames[30] as Moving;
    const back = walk(caught.value, 2, caught);
    // It still moves forwards for a few frames (its speed is shed, not cut), then comes back.
    expect((back.frames[1] as Moving).velocity).toBeGreaterThan(0);
    expect((back.frames[1] as Moving).velocity).toBeLessThan(caught.velocity);
    const furthest = Math.max(...back.frames.map((frame) => frame.value));
    expect(furthest - caught.value).toBeLessThan(0.35);
    for (let k = 1; k < back.frames.length; k += 1) {
      const moved = Math.abs(
        (back.frames[k] as Moving).value - (back.frames[k - 1] as Moving).value,
      );
      expect(moved).toBeLessThan(0.08);
    }
    expect((back.frames[back.frames.length - 1] as Moving).value).toBe(2);
  });
});

describe('pages flicked past are not played: only the page one stops on has its moment', () => {
  /** The scene from a state, towards the page chosen, for some frames. */
  function play(from: SceneState, page: number, frames: number, was = from.value): SceneState[] {
    const goal = STOPS[page] ?? 0;
    let now = chooseGoal(from, goal, momentStart(STOPS, page, from.value), MARKS, was);
    const states = [now];
    for (let k = 0; k < frames; k += 1) {
      now = stepScene(now, goal, MARKS, FRAME);
      states.push(now);
    }
    return states;
  }
  const last = (states: SceneState[]) => states[states.length - 1] as SceneState;

  it('an ordinary flick walks: the scene is on the state the page starts from, nothing fades', () => {
    expect(momentStart(STOPS, 2, STOPS[1] ?? 0)).toBe(STOPS[1]);
    const states = play(sceneAt(STOPS[1] ?? 0), 2, 90);
    for (const state of states) expect(state.veil).toBe(1);
    expect(last(states).value).toBe(STOPS[2]);
  });

  it('a page turned while the one before still plays: that moment is finished in a quarter of a second, then the new one plays at its pace', () => {
    // 600 ms into « Lis, et l’eau coule », the first stage is up and the second on its way.
    const growing = last(play(sceneAt(STOPS[0] ?? 0), 1, 36));
    expect(growing.value).toBeGreaterThan(1);
    const on = play(growing, 2, 110, STOPS[1]);
    for (const state of on) expect(state.veil).toBe(1);
    // What was left of the first page's moment (0.87 page) is done within 0.3 s, without a jump.
    const finished = on.findIndex((state) => state.value >= (STOPS[1] ?? 0));
    expect(finished * FRAME).toBeLessThan(0.3);
    for (let k = 1; k < on.length; k += 1) {
      const moved = (on[k] as SceneState).value - (on[k - 1] as SceneState).value;
      expect(moved).toBeGreaterThanOrEqual(0);
      expect(moved).toBeLessThan(0.09);
    }
    // Then the walls, the gates and the trees at their own pace: about 1.25 s for the three.
    const arrived = on.findIndex((state) => state.value === STOPS[2]);
    expect((arrived - finished) * FRAME).toBeGreaterThan(1);
    expect((arrived - finished) * FRAME).toBeLessThan(1.45);
    expect(last(on)).toMatchObject({ value: STOPS[2], velocity: 0 });
  });

  it('three flicks in a row: the walls and the gates are never shown, the page reached only dries', () => {
    // The bare earth, then a flick every 250 ms: hizb 20, the complete garden, the drying one.
    const first = play(sceneAt(STOPS[0] ?? 0), 1, 15);
    const second = play(last(first), 2, 15, STOPS[1]);
    const third = play(last(second), 3, 120, STOPS[2]);
    // The second flick found the first page's moment barely begun: the scene is set on hizb 20,
    // out of sight, instead of running through its growth.
    expect(last(first).value).toBeLessThan(0.5);
    expect(second.some((state) => state.veil === 0 && state.value === STOPS[1])).toBe(true);
    // The third finds it there, barely moved: it is set on the complete garden the same way.
    const set = third.find((state) => state.veil === 0) as SceneState;
    expect(set).toMatchObject({ value: STOPS[2], velocity: 0 });
    // Whatever shows on the way is the beginning of a page's own moment, fading out, or the
    // drying: never the garden growing through the pages flicked past.
    for (const state of [...first, ...second, ...third]) {
      if (state.veil <= 0.05) continue;
      const begun = state.value <= 0.8 || (state.value >= 2 && state.value <= 2.8);
      const drying = state.value >= (STOPS[2] ?? 0) - 1e-9;
      expect(begun || drying).toBe(true);
    }
    // Out in 160 ms at most, back in 220 ms, then the drying at its own pace: four pages of the
    // story since the drought is one page (D81), 0.8 + 4 × 0.15 = 1.4 s.
    const out = third.findIndex((state) => state.veil === 0);
    expect(out * FRAME).toBeLessThan(0.18);
    const back = third.findIndex((state, k) => k > out && state.veil === 1);
    expect((back - out) * FRAME).toBeCloseTo(STORY_MOTION.sceneFadeInS, 1);
    expect(last(third)).toMatchObject({ value: STOPS[3], velocity: 0, veil: 1 });
    const arrived = third.findIndex((state) => state.value === STOPS[3]);
    expect((arrived - out) * FRAME).toBeGreaterThan(1.2);
    expect((arrived - out) * FRAME).toBeLessThan(1.6);
  });

  it('never changes what shows in one frame: the veil moves by a frame’s share, the scene by a step', () => {
    let now = last(play(sceneAt(STOPS[0] ?? 0), 1, 15));
    const states = play(now, 2, 120);
    for (let k = 1; k < states.length; k += 1) {
      const a = states[k - 1] as SceneState;
      const b = states[k] as SceneState;
      expect(Math.abs(b.veil - a.veil)).toBeLessThanOrEqual(
        FRAME / STORY_MOTION.sceneFadeOutS + 1e-9,
      );
      // The scene only changes place by more than a step while nothing of it shows.
      if (Math.abs(b.value - a.value) > 0.1) expect(b.veil).toBe(0);
    }
    now = last(states);
    expect(now.value).toBe(STOPS[2]);
  });

  it('going back several pages: set on the page after, then that page’s moment backwards', () => {
    // From the revival back to the complete garden: set on the drying garden, which greens again.
    const states = play(sceneAt(STOPS[5] ?? 0), 2, 130);
    expect(momentStart(STOPS, 2, STOPS[5] ?? 0)).toBe(STOPS[3]);
    const set = states.find((state) => state.veil === 0) as SceneState;
    expect(set.value).toBe(STOPS[3]);
    expect(last(states)).toMatchObject({ value: STOPS[2], veil: 1 });
  });

  it('a flick back while the scene fades out cancels the jump: it comes back and walks', () => {
    const fading = last(play(sceneAt(STOPS[0] ?? 0), 2, 5));
    expect(Number.isNaN(fading.jumpTo)).toBe(false);
    expect(fading.veil).toBeLessThan(1);
    const back = play(fading, 0, 60);
    expect(Number.isNaN((back[0] as SceneState).jumpTo)).toBe(true);
    expect(last(back)).toMatchObject({ value: STOPS[0], veil: 1 });
    for (let k = 1; k < back.length; k += 1) {
      expect((back[k] as SceneState).veil).toBeGreaterThanOrEqual((back[k - 1] as SceneState).veil);
    }
  });
});

describe('under the finger the world only hints: the growth is not read from the scroll offset', () => {
  it('the garden’s pictures are drawn at the scene, the same wherever the finger is', () => {
    // The page is dragged from « Lis, et l’eau coule » (hizb 20) half-way to the complete garden:
    // the scene has not moved, so the walls have not begun to rise.
    const scene = STOPS[1] ?? 0;
    for (const pager of [1, 1.25, 1.5, 1.75, 1.99]) {
      const linked = storyPositionAt(pager, STOPS);
      const shown = gardenScene(scene, linked, MARKS);
      expect(shown).toBe(scene);
      expect(gardenLayerLook('rise:g30', GARDENS, shown, 26, false).opacity).toBe(0);
      expect(gardenLayerLook('g20', GARDENS, shown, 26, false).opacity).toBe(1);
    }
  });

  it('the garden’s camera, its presence and its drift are interpolated from the scroll offset', () => {
    const preview = { lift: -60, goalScale: 0.7, remindersScale: 0.6 };
    const turns = [1, 1.25, 1.5, 1.75, 2].map(
      (pager) => gardenLook(storyPositionAt(pager, STOPS), STORY_PAGES, MARKS, preview, false).turn,
    );
    // The camera walks from −1° to 5° with the finger, continuously.
    expect(turns[0]).toBeCloseTo(-1);
    expect(turns[4]).toBeCloseTo(5);
    for (let k = 1; k < turns.length; k += 1) {
      expect(turns[k] as number).toBeGreaterThan(turns[k - 1] as number);
    }
    // The garden leaves with the page of the revival, under the finger.
    const leaving = [4, 4.2, 4.4, 4.6].map(
      (pager) =>
        gardenLook(storyPositionAt(pager, STOPS), STORY_PAGES, MARKS, preview, false).opacity,
    );
    expect(leaving[0]).toBe(1);
    expect(leaving[3]).toBe(0);
    expect(leaving[1] as number).toBeLessThan(1);
    expect(leaving[2] as number).toBeLessThan(leaving[1] as number);
  });

  it('the layers part as the page turns: the sky least, the garden more, the line more still', () => {
    const at = (depth: number) => parallaxShift(1.2, depth, 390, false, false);
    const sky = at(STORY_MOTION.skyDepth);
    const garden = at(STORY_MOTION.gardenDepth);
    const line = at(STORY_MOTION.lineDepth);
    // Towards the left, as the page goes, and less than the page itself (0.2 × 390 = 78 points).
    expect(sky).toBeLessThan(0);
    expect(garden).toBeLessThan(sky);
    expect(line).toBeLessThan(garden);
    expect(line).toBeGreaterThan(-78);
  });

  it('the parallax is a function of the scroll offset alone: still on every page, continuous between', () => {
    for (const page of [0, 1, 2, 5, 9]) {
      expect(parallaxShift(page, STORY_MOTION.gardenDepth, 390, false, false)).toBeCloseTo(0);
    }
    expect(parallaxShift(1.5, STORY_MOTION.gardenDepth, 390, false, false)).toBeCloseTo(0);
    // Under a finger that starts, the garden takes `gardenDepth` of its travel.
    const started = parallaxShift(1.01, STORY_MOTION.gardenDepth, 390, false, false);
    expect(started / (0.01 * 390)).toBeCloseTo(-STORY_MOTION.gardenDepth, 2);
    let before = parallaxShift(1, STORY_MOTION.gardenDepth, 390, false, false);
    for (let pager = 1; pager <= 3.0001; pager += 0.01) {
      const now = parallaxShift(pager, STORY_MOTION.gardenDepth, 390, false, false);
      expect(Math.abs(now - before)).toBeLessThan(0.5);
      before = now;
    }
    // Mirrored in right to left, and none with "reduce motion".
    expect(parallaxShift(1.2, 0.1, 390, true, false)).toBeCloseTo(
      -parallaxShift(1.2, 0.1, 390, false, false),
    );
    expect(parallaxShift(1.2, 0.1, 390, false, true)).toBe(0);
  });

  it('the words slide with the page, one for one, the sentence trailing the title', () => {
    // The pager moves the page by the whole width; a demonstration slides the same way.
    expect(pageSlide(1.25, 2, 390, false, false).translateX).toBeCloseTo(0.75 * 390);
    expect(pageSlide(2, 2, 390, false, false)).toEqual({ translateX: 0, opacity: 1 });
    const title = copyTrail(1.25, 2, STORY_MOTION.titleTrail, 390, false, false);
    const text = copyTrail(1.25, 2, STORY_MOTION.textTrail, 390, false, false);
    expect(title).toBeGreaterThan(0);
    expect(text).toBeGreaterThan(title);
    expect(copyTrail(2, 2, STORY_MOTION.textTrail, 390, false, false)).toBe(0);
    expect(copyTrail(1.25, 2, STORY_MOTION.textTrail, 390, true, false)).toBeCloseTo(-text);
  });

  it('with "reduce motion": nothing slides, the words of two pages are never read together', () => {
    expect(copyTrail(1.25, 2, STORY_MOTION.textTrail, 390, false, true)).toBe(0);
    expect(pageSlide(1.25, 2, 390, false, true).translateX).toBe(0);
    for (let pager = 1; pager <= 2.0001; pager += 0.05) {
      const leaving = pageFade(pager, 1, true);
      const coming = pageFade(pager, 2, true);
      expect(Math.min(leaving, coming)).toBe(0);
    }
    expect(pageFade(1, 1, true)).toBe(1);
    expect(pageFade(1.25, 1, true)).toBeCloseTo(0.5);
  });
});

describe('the garden’s pictures: held while the garden is away, mounted for the walk only', () => {
  it('stays on the revival past it, and is the garden of the goal from the friends page on', () => {
    expect(gardenScene(10.6, 10.6, MARKS)).toBe(MARKS.revival);
    expect(gardenScene(11, 12.2, MARKS)).toBe(MARKS.revival);
    expect(gardenScene(12.4, MARKS.friends, MARKS)).toBe(MARKS.goal);
    expect(gardenScene(14, 14, MARKS)).toBe(MARKS.goal);
  });

  it('mounts the page’s garden and its neighbours at rest, the gardens of the walk while the scene walks', () => {
    expect(sceneSpan(2, 2, MARKS)).toEqual([1, 3]);
    expect(sceneSpan(0, 0, MARKS)).toEqual([0, 1]);
    expect(sceneSpan(2, 5, MARKS)).toEqual([2, 5]);
    expect(sceneSpan(3.4, 5, MARKS)).toEqual([3, 5]);
    expect(sceneSpan(4.2, 2, MARKS)).toEqual([2, 5]);
    // Past the revival there is nothing more of the story to mount.
    expect(sceneSpan(10.5, 11, MARKS)).toEqual([9, 10]);
  });

  it('mounts fewer pictures at rest than the two pages around that were kept before', () => {
    // At rest on « Lis, et l’eau coule »: three gardens and what two of them add, where the
    // pages 0 to 4 of the story (five gardens, four additions) used to stay mounted.
    const [from, to] = sceneSpan(2, 2, MARKS);
    expect([...layersOfSpan(GARDENS, from, to)].sort()).toEqual(
      ['g20', 'g30', 'g8', 'rise:g20', 'rise:g30'].sort(),
    );
    // On its way to the complete garden: the four gardens of the walk, and the dead garden's
    // return needs the revival's own layer and no rising picture.
    expect([...layersOfSpan(GARDENS, 2, 5)].sort()).toEqual(
      ['g20', 'g30', 'g40', 'g60', 'rise:g30', 'rise:g40', 'rise:g60'].sort(),
    );
    expect([...layersOfSpan(GARDENS, 9, 10)].sort()).toEqual(['d14', 'g60', 'revival'].sort());
  });

  it('what a stage adds comes out of the ground with a soft spring: 4 % past, then back', () => {
    expect(softSpring(0, STORY_MOTION.riseBack)).toBeCloseTo(0);
    expect(softSpring(1, STORY_MOTION.riseBack)).toBeCloseTo(1);
    let highest = 0;
    for (let t = 0; t <= 1; t += 0.01) {
      highest = Math.max(highest, softSpring(t, STORY_MOTION.riseBack));
    }
    expect(highest).toBeGreaterThan(1.02);
    expect(highest).toBeLessThan(1.05);
  });
});

describe('the recited line is read on its clock', () => {
  // Al-Fatiha's lines under the garden: its seven verses, the seventh cut in two.
  const LINES: VerseLines = [
    [0, 4],
    [4, 4],
    [8, 2],
    [10, 3],
    [13, 4],
    [17, 3],
    [20, 4],
    [24, 5],
  ];
  const TOTAL = 29;

  function read(from: VerseState, targetLit: number, seconds: number): VerseState[] {
    const states = [from];
    let now = from;
    for (let t = 0; t < seconds; t += FRAME) {
      now = stepVerse(now, targetLit, LINES, FRAME);
      states.push(now);
    }
    return states;
  }

  it('rests each page on its line: the basmala, then «مَٰلِكِ يَوۡمِ ٱلدِّينِ», then the last line', () => {
    expect(verseLineAt(litWords(STOPS[0] ?? 0, TOTAL), LINES)).toBe(0);
    expect(verseLineAt(litWords(STOPS[1] ?? 0, TOTAL), LINES)).toBe(3);
    expect(verseLineAt(litWords(STOPS[2] ?? 0, TOTAL), LINES)).toBe(7);
  });

  it('changes line while no line is visible, then lights the words at the pace of a recitation', () => {
    const states = read({ lit: 0, line: 0, shown: 1 }, 11.5, 1.2);
    // The basmala leaves in 160 ms; the lines in between are never shown.
    const lines = [...new Set(states.map((state) => state.line))];
    expect(lines).toEqual([0, 3]);
    const change = states.findIndex((state) => state.line === 3);
    expect(change * FRAME).toBeCloseTo(STORY_MOTION.verseLineOutS, 1);
    expect((states[change - 1] as VerseState).shown).toBeLessThan(0.12);
    expect((states[change] as VerseState).shown).toBe(0);
    // Read from its first word: one word and a half in about 0.4 s, not in a frame.
    expect((states[change] as VerseState).lit).toBe(10);
    const read15 = states.findIndex((state) => state.lit === 11.5);
    expect((read15 - change) * FRAME).toBeGreaterThan(0.45);
    expect((read15 - change) * FRAME).toBeLessThan(0.7);
    const last = states[states.length - 1] as VerseState;
    expect(last).toEqual({ lit: 11.5, line: 3, shown: 1 });
  });

  it('never moves the count of lit words by more than a recitation’s pace on a visible line', () => {
    const states = read({ lit: 11.5, line: 3, shown: 1 }, 29, 2.2);
    for (let k = 1; k < states.length; k += 1) {
      const now = states[k] as VerseState;
      const before = states[k - 1] as VerseState;
      if (now.shown > 0 && before.shown > 0) {
        expect(Math.abs(now.lit - before.lit)).toBeLessThanOrEqual(
          STORY_MOTION.verseWordsPerS * FRAME + 1e-9,
        );
      }
    }
    expect(states[states.length - 1]).toEqual({ lit: 29, line: 7, shown: 1 });
  });

  it('comes back to the earlier line as it rests, and handles a new page mid-reading', () => {
    const back = read({ lit: 29, line: 7, shown: 1 }, 11.5, 0.6);
    expect(back[back.length - 1]).toEqual({ lit: 11.5, line: 3, shown: 1 });
    // Flicked on while the line was coming: it leaves from how visible it was, without a jump.
    const coming = read({ lit: 0, line: 0, shown: 1 }, 11.5, 0.3);
    const caught = coming[coming.length - 1] as VerseState;
    const on = read(caught, 29, 0.05);
    expect(Math.abs((on[1] as VerseState).shown - caught.shown)).toBeLessThan(0.12);
  });
});

describe('the paging spring lands decisively, a hair past its page at most', () => {
  /** A release half a page away at the fastest speed the pager hands over (ω × distance). */
  function settle(distance: number, speedShare: number) {
    const { mass, stiffness, damping } = STORY_MOTION.pagingSettle;
    const omega = Math.sqrt(stiffness / mass);
    let x = -distance;
    let v = speedShare * omega * distance;
    let past = 0;
    let within95 = Number.NaN;
    let rested = 0;
    const dt = 1 / 2000;
    for (let t = 0; t < 1.2; t += dt) {
      v += ((-stiffness * x - damping * v) / mass) * dt;
      x += v * dt;
      past = Math.max(past, x);
      if (Number.isNaN(within95) && Math.abs(x) < 0.05 * distance) within95 = t;
      if (Math.abs(x) * 390 > 0.8) rested = t;
    }
    return { pastPoints: past * 390, within95, rested };
  }

  it('is slightly underdamped: a damping ratio of 0.9, a response of 0.4 s', () => {
    const { mass, stiffness, damping } = STORY_MOTION.pagingSettle;
    const omega = Math.sqrt(stiffness / mass);
    expect((2 * Math.PI) / omega).toBeCloseTo(0.4, 2);
    expect(damping / (2 * Math.sqrt(stiffness * mass))).toBeCloseTo(0.9, 2);
  });

  it('after a flick: 95 % of the way within 160 ms, at rest within 0.45 s, 2 points past at most', () => {
    const flick = settle(0.5, 1);
    expect(flick.within95).toBeLessThan(0.16);
    expect(flick.rested).toBeLessThan(0.45);
    expect(flick.pastPoints).toBeGreaterThan(0);
    expect(flick.pastPoints).toBeLessThan(2.5);
  });

  it('after a slow drag let go: no visible overshoot, at rest within 0.45 s', () => {
    const slow = settle(0.8, 0);
    expect(slow.pastPoints).toBeLessThan(0.6);
    expect(slow.rested).toBeLessThan(0.45);
  });
});

describe('the stage’s clocks go on whatever renders', () => {
  // Node's own file reader, typed here: the project has no Node types.
  const { readFileSync } = jest.requireActual<{
    readFileSync: (path: string, encoding: 'utf8') => string;
  }>('node:fs');
  const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>(
    'node:path',
  );
  const source = (file: string) =>
    readFileSync(resolve(expect.getState().testPath ?? '', '../..', file), 'utf8');

  it.each(['use-stage-engine.ts', 'use-story-clock.ts'])(
    '%s counts its own time: a frame callback’s time since its first frame starts again at every render',
    (file) => {
      // Reanimated registers a frame callback again each time its function changes, which is at
      // every render of the stage, and counts `timeSinceFirstFrame` from that registration: read
      // as the stage's clock, it played the first page's arrival again at every page turned (the
      // garden fading in from nothing). The clocks add up `timeSincePreviousFrame` themselves.
      const code = source(file).replace(/\/\/.*$/gm, '');
      expect(code).not.toMatch(/frame\.timeSinceFirstFrame|timeSinceFirstFrame\s*[,}]/);
      expect(code).toMatch(/timeSincePreviousFrame/);
    },
  );
});
