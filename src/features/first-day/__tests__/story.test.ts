import {
  FIRST_DAY_STORY,
  advanceStory,
  hizbAtShare,
  shareOfHizb,
  startStory,
  storyScene,
  type StoryState,
} from '../story';

const walk = (state: StoryState, ...events: Parameters<typeof advanceStory>[1][]) =>
  events.reduce((now, event) => advanceStory(now, event), state);

describe('the first day told by the home itself (D150)', () => {
  it('opens on the bare earth at dawn, where the gold ring says where to touch', () => {
    const scene = storyScene(startStory());
    expect(startStory().phase).toBe('earth');
    expect(scene.garden).toEqual({ hizbCompleted: 0, daysWithoutReading: 0 });
    expect(scene.ground).toBe('bare');
    expect(scene.ring).toBe('centre');
    expect(scene.sky).toEqual({ kind: 'dawn' });
    expect(scene.words).toEqual({ title: 'pages.bareEarth.title', text: 'pages.bareEarth.text' });
    expect(scene.hint).toBe('touchEarth');
    expect(scene.line).toEqual({ kind: 'day' });
    expect(scene.thread).toBe('line');
    expect(scene.canSkip).toBe(true);
  });

  it('lets a drop fall on a touch, then the water fills the channels and floods the plain', () => {
    const drop = walk(startStory(), { type: 'touchEarth' });
    expect(drop.phase).toBe('drop');
    expect(storyScene(drop).hint).toBeNull();
    const water = walk(drop, { type: 'dropLanded' });
    expect(water.phase).toBe('water');
    expect(storyScene(water).words.title).toBe('pages.hizb8.title');
    expect(storyScene(water).words.text).toBeNull();
    const flood = walk(water, { type: 'waterFilled' });
    expect(storyScene(flood).ground).toBe('lake');
    expect(storyScene(flood).groundSpreads).toBe(true);
    expect(storyScene(flood).sky).toEqual({ kind: 'sunrise' });
    const lake = walk(flood, { type: 'flooded' });
    expect(lake.phase).toBe('lake');
    expect(storyScene(lake)).toMatchObject({
      garden: { hizbCompleted: 1, daysWithoutReading: 0 },
      hint: 'holdThread',
      thread: 'knob',
      sky: { kind: 'day' },
      words: { title: 'pages.hizb8.title', text: 'firstDay.waterText' },
    });
  });

  it('ignores a second touch while the drop falls', () => {
    const drop = walk(startStory(), { type: 'touchEarth' });
    expect(advanceStory(drop, { type: 'touchEarth' })).toBe(drop);
  });

  it('grows the garden hizb by hizb while the finger stays on the thread', () => {
    const lake = walk(
      startStory(),
      { type: 'touchEarth' },
      { type: 'dropLanded' },
      { type: 'waterFilled' },
      { type: 'flooded' },
    );
    const growing = walk(lake, { type: 'holdThread', hizb: 3 }, { type: 'moveThread', hizb: 40 });
    expect(growing.phase).toBe('growing');
    expect(storyScene(growing)).toMatchObject({
      garden: { hizbCompleted: 40, daysWithoutReading: 0 },
      line: { kind: 'hizb', hizb: 40 },
      words: { title: 'pages.hizb20.title', text: 'pages.hizb20.text' },
      hint: null,
      ground: 'lake',
    });
  });

  it('keeps the hizb between 1 and 60', () => {
    const lake = walk(startStory(), { type: 'skipToThread' });
    expect(walk(lake, { type: 'holdThread', hizb: 0 }).hizb).toBe(1);
    expect(walk(lake, { type: 'holdThread', hizb: 75 }).hizb).toBe(60);
  });

  it('dries the garden day after day once the finger leaves the thread, and greys the sky', () => {
    const released = walk(
      startStory(),
      { type: 'skipToThread' },
      { type: 'holdThread', hizb: 40 },
      { type: 'releaseThread' },
    );
    expect(released.phase).toBe('drying');
    const days = Array.from(
      { length: FIRST_DAY_STORY.droughtDays },
      () => ({ type: 'dayPassed' }) as const,
    );
    const dried = walk(released, ...days);
    expect(dried.days).toBe(FIRST_DAY_STORY.droughtDays);
    expect(dried.hasDried).toBe(true);
    expect(storyScene(dried)).toMatchObject({
      garden: { hizbCompleted: 40, daysWithoutReading: FIRST_DAY_STORY.droughtDays },
      line: { kind: 'drought', days: FIRST_DAY_STORY.droughtDays },
      words: { title: 'pages.drought.title', text: 'pages.revival.title' },
      sky: { kind: 'drought', share: 1 },
    });
    // No day more: the drought stops where the garden is bare and still whole.
    expect(advanceStory(dried, { type: 'dayPassed' })).toBe(dried);
  });

  it('brings the water back when the finger comes back to the thread', () => {
    const drying = walk(
      startStory(),
      { type: 'skipToThread' },
      { type: 'holdThread', hizb: 20 },
      { type: 'releaseThread' },
      { type: 'dayPassed' },
      { type: 'dayPassed' },
    );
    const back = advanceStory(drying, { type: 'holdThread', hizb: 21 });
    expect(back).toMatchObject({ phase: 'growing', hizb: 21, days: 0 });
  });

  it('comes back to day one for the goal, after the drought or when asked', () => {
    const goal = walk(startStory(), { type: 'skipToThread' }, { type: 'continue' });
    expect(goal.phase).toBe('goal');
    expect(storyScene(goal)).toMatchObject({
      garden: { hizbCompleted: 0, daysWithoutReading: 0 },
      ground: 'bare',
      sky: { kind: 'now' },
      sheet: true,
      canSkip: false,
      thread: 'none',
    });
  });

  it('skips to the goal from any moment, never out of the introduction', () => {
    for (const state of [
      startStory(),
      walk(startStory(), { type: 'touchEarth' }),
      walk(startStory(), { type: 'skipToThread' }, { type: 'holdThread', hizb: 9 }),
    ]) {
      expect(advanceStory(state, { type: 'skip' }).phase).toBe('goal');
    }
    const goal = walk(startStory(), { type: 'skip' });
    expect(advanceStory(goal, { type: 'skip' })).toBe(goal);
  });

  it('leaves once the garden is created, and is done when the sheet is down', () => {
    const leaving = walk(startStory(), { type: 'skip' }, { type: 'finish' });
    expect(leaving.phase).toBe('leaving');
    expect(storyScene(leaving).sheet).toBe(false);
    expect(advanceStory(leaving, { type: 'left' }).phase).toBe('done');
  });

  it('comes close to the island for the earth, the water and time, back to the home’s framing for the goal (the mockup)', () => {
    expect(storyScene(startStory()).framing).toBe('story');
    expect(storyScene(startStory('lake')).framing).toBe('story');
    expect(storyScene(startStory('dried')).framing).toBe('story');
    expect(storyScene(startStory('goal')).framing).toBe('island');
  });

  it('can be opened at any of its resting moments (the iOS check)', () => {
    expect(startStory('lake').phase).toBe('lake');
    expect(startStory('growing')).toMatchObject({ phase: 'growing', hizb: 40 });
    expect(startStory('dried')).toMatchObject({
      phase: 'drying',
      hizb: 40,
      days: FIRST_DAY_STORY.droughtDays,
      hasDried: true,
    });
    expect(startStory('goal').phase).toBe('goal');
  });
});

describe('the drought the story stops at (D150)', () => {
  it('is the deepest one where every element is still there, bare: the mockup’s picture', () => {
    const { gardenStage, previewGardenState } =
      jest.requireActual<typeof import('@/features/garden')>('@/features/garden');
    const at = (days: number) =>
      gardenStage(previewGardenState({ hizbCompleted: 40, daysWithoutReading: days }));
    expect(at(FIRST_DAY_STORY.droughtDays)).toMatchObject({ count: 40, foliage: 3, water: 0 });
    expect(at(FIRST_DAY_STORY.droughtDays + 1).count).toBeLessThan(40);
  });
});

describe('the thread of time', () => {
  it('reads hizb 1 at its start and 60 at its end', () => {
    expect(hizbAtShare(0)).toBe(1);
    expect(hizbAtShare(1)).toBe(60);
    expect(hizbAtShare(0.5)).toBe(31);
    expect(hizbAtShare(-0.2)).toBe(1);
    expect(hizbAtShare(1.3)).toBe(60);
  });

  it('places each hizb where the finger reads it', () => {
    for (const hizb of [1, 2, 30, 59, 60]) expect(hizbAtShare(shareOfHizb(hizb))).toBe(hizb);
  });
});
