/**
 * When the check may photograph the home screen (D117): at rest, said by the app itself, not
 * after a wait chosen in advance. The simulator's photographs of 5 December 2026 were taken in the
 * middle of moments (the header gone, the camera at the basin, a drop falling), or before the
 * garden was drawn at all.
 */
import { createRestWatch, type GardenRest } from '../rest-watch';

function probes() {
  const state = { home: true, garden: true, held: false };
  /** What happened, in order: the garden asked to put its state on the screen, the word written. */
  const events: string[] = [];
  const garden: GardenRest = {
    isAtRest: () => state.garden,
    settle: () => events.push('settle'),
  };
  let hasHome = true;
  let hasGarden = true;
  const watch = (moment: 'first-water' | 'launch-clouds' | null = null) =>
    createRestWatch({
      home: () => (hasHome ? () => state.home : undefined),
      garden: () => (hasGarden ? garden : undefined),
      moment,
      isHeld: () => state.held,
      write: (line) => events.push(line),
    });
  return {
    state,
    events,
    watch,
    without: (which: 'home' | 'garden') => {
      if (which === 'home') hasHome = false;
      else hasGarden = false;
    },
  };
}

describe('the rest of the home screen', () => {
  it('is told once the screen and its garden are seen at rest twice, and that rest is on the screen', () => {
    const { events, watch } = probes();
    const rest = watch();
    rest.step();
    expect(events).toEqual([]);
    rest.step();
    // The garden first puts what it is on the screen (it waits for its GL), then the word.
    expect(events).toEqual(['settle', 'rest']);
    // Told once.
    rest.step();
    rest.step();
    expect(events).toEqual(['settle', 'rest']);
    expect(rest.isDone()).toBe(true);
  });

  it('is not told during a moment: the camera away, a drop falling, words on glass', () => {
    const { state, events, watch } = probes();
    const rest = watch();
    state.garden = false;
    for (let poll = 0; poll < 10; poll += 1) rest.step();
    expect(events).toEqual([]);
    // The garden is back, the words of the screen are not gone yet.
    state.garden = true;
    state.home = false;
    for (let poll = 0; poll < 10; poll += 1) rest.step();
    expect(events).toEqual([]);
    state.home = true;
    rest.step();
    rest.step();
    expect(events).toEqual(['settle', 'rest']);
  });

  it('starts again when the rest is broken between two looks', () => {
    const { state, events, watch } = probes();
    const rest = watch();
    rest.step();
    state.garden = false;
    rest.step();
    state.garden = true;
    rest.step();
    expect(events).toEqual([]);
    rest.step();
    expect(events).toEqual(['settle', 'rest']);
  });

  it('is never told for a screen that is not there (no home, no garden)', () => {
    const none = probes();
    none.without('garden');
    const rest = none.watch();
    for (let poll = 0; poll < 20; poll += 1) rest.step();
    expect(none.events).toEqual([]);
    const noHome = probes();
    noHome.without('home');
    const other = noHome.watch();
    for (let poll = 0; poll < 20; poll += 1) other.step();
    expect(noHome.events).toEqual([]);
  });
});

describe('a moment held for its photograph', () => {
  it('is told once the garden’s clock stands still and that instant is on the screen', () => {
    const { state, events, watch } = probes();
    const moment = watch('first-water');
    // The moment plays: the garden is not at rest, and « rest » is not what is waited for.
    state.garden = false;
    for (let poll = 0; poll < 5; poll += 1) moment.step();
    expect(events).toEqual([]);
    state.held = true;
    moment.step();
    expect(events).toEqual([]);
    // A garden whose clock stands still draws nothing more by itself: it is asked to draw the
    // instant held and to wait for it (the web export waited for frames that never came).
    moment.step();
    expect(events).toEqual(['settle', 'moment first-water']);
    moment.step();
    expect(events).toEqual(['settle', 'moment first-water']);
  });

  it('names the launch held at its instant the same way (D149): `moment launch-clouds`', () => {
    const { state, events, watch } = probes();
    const launch = watch('launch-clouds');
    launch.step();
    expect(events).toEqual([]);
    state.held = true;
    launch.step();
    launch.step();
    expect(events).toEqual(['settle', 'moment launch-clouds']);
  });

  it('never says « rest » before its moment: the garden at rest before the camera leaves', () => {
    const { events, watch } = probes();
    const moment = watch('first-water');
    for (let poll = 0; poll < 10; poll += 1) moment.step();
    expect(events).toEqual([]);
  });
});

describe('the ground at the photograph (D153, D155)', () => {
  function withGround(
    lines: (string | null)[],
    options: { atRest?: () => boolean; waitingLookSteps?: number; why?: string } = {},
  ) {
    const events: string[] = [];
    const garden: GardenRest = {
      isAtRest: options.atRest ?? (() => true),
      settle: () => events.push('settle'),
      ...(options.why === undefined ? {} : { whyNotAtRest: () => options.why ?? '' }),
    };
    const said = [...lines];
    const watch = createRestWatch({
      home: () => () => true,
      garden: () => garden,
      moment: null,
      isHeld: () => false,
      write: (line) => events.push(line),
      describeGround: () => {
        events.push('look');
        return said.shift() ?? null;
      },
      waitingLookSteps: options.waitingLookSteps,
    });
    return { events, watch };
  }

  it('writes the ground line after the garden is settled, before the word the check waits for', () => {
    const { events, watch } = withGround(['ground in-scene expected=lake']);
    watch.step();
    watch.step();
    expect(events).toEqual(['settle', 'look', 'ground in-scene expected=lake', 'rest']);
  });

  it('never looks again after the word (D155: no second look 8 s later, no redraw)', () => {
    const { events, watch } = withGround(['ground in-scene expected=bare frames=3']);
    for (let poll = 0; poll < 100; poll += 1) watch.step();
    expect(events.filter((event) => event === 'look')).toHaveLength(1);
    expect(events.some((event) => event.startsWith('later'))).toBe(false);
  });

  it('writes no line when the screen has no garden to read', () => {
    const { events, watch } = withGround([null]);
    watch.step();
    watch.step();
    expect(events).toEqual(['settle', 'look', 'rest']);
  });

  it('when the rest is long in coming, writes the ground once all the same, and why it waits', () => {
    // The mature garden had no line on the photographs of ecdfba8a: its word came after the
    // check's 90 s, or never. The line is written before that, with what holds the rest back.
    const { events, watch } = withGround(['ground in-scene expected=lake frames=4'], {
      atRest: () => false,
      waitingLookSteps: 5,
      why: 'ready:yes,loaded:no,revealed:yes,still:yes',
    });
    for (let poll = 0; poll < 4; poll += 1) watch.step();
    expect(events).toEqual([]);
    watch.step();
    expect(events).toEqual([
      'look',
      'ground in-scene expected=lake frames=4 rest=not-yet home=calm' +
        ' garden=moving(ready:yes,loaded:no,revealed:yes,still:yes)',
    ]);
    for (let poll = 0; poll < 20; poll += 1) watch.step();
    expect(events).toHaveLength(2);
  });

  it('still writes the line of the rest when the rest comes after that', () => {
    let atRest = false;
    const { events, watch } = withGround(
      ['ground in-scene expected=lake frames=4', 'ground in-scene expected=lake frames=9'],
      { atRest: () => atRest, waitingLookSteps: 2 },
    );
    watch.step();
    watch.step();
    atRest = true;
    watch.step();
    watch.step();
    expect(events).toEqual([
      'look',
      'ground in-scene expected=lake frames=4 rest=not-yet home=calm garden=moving',
      'settle',
      'look',
      'ground in-scene expected=lake frames=9',
      'rest',
    ]);
  });

  it('counts its wait in time, not in looks: a JS thread held by the GL looks seldom (D166)', () => {
    // On the simulator of ccb6f3b8 a frame of the mature garden waited about 7 s for the GL
    // thread, the JS thread with it: the looks every 250 ms came every few seconds, and the
    // line due after 280 looks never came before the check's 90 s (13 launches without a line).
    let now = 1_000;
    const events: string[] = [];
    const watch = createRestWatch({
      home: () => () => true,
      garden: () => ({ isAtRest: () => false, settle: () => undefined }),
      moment: null,
      isHeld: () => false,
      write: (line) => events.push(line),
      describeGround: () => 'ground in-scene expected=lake frames=2',
      waitingAfterMs: 60_000,
      now: () => now,
    });
    watch.step();
    now += 59_999;
    watch.step();
    expect(events).toEqual([]);
    now += 1;
    watch.step();
    expect(events).toEqual([
      'ground in-scene expected=lake frames=2 rest=not-yet home=calm garden=moving',
    ]);
    now += 60_000;
    watch.step();
    expect(events).toHaveLength(1);
  });

  it('says what is missing when the screen has no garden or no home yet', () => {
    const events: string[] = [];
    const watch = createRestWatch({
      home: () => undefined,
      garden: () => undefined,
      moment: null,
      isHeld: () => false,
      write: (line) => events.push(line),
      describeGround: () => 'never asked',
      waitingLookSteps: 1,
    });
    watch.step();
    expect(events).toEqual(['ground no-garden rest=not-yet home=absent garden=absent']);
  });
});
