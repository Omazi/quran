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

describe('the ground at the photograph (D153)', () => {
  function withGround(lines: (string | null)[]) {
    const events: string[] = [];
    const garden: GardenRest = { isAtRest: () => true, settle: () => events.push('settle') };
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
      laterLookSteps: 3,
    });
    return { events, watch };
  }

  it('writes the ground line after the garden is settled, before the word the check waits for', () => {
    const { events, watch } = withGround(['ground seen expected=lake']);
    watch.step();
    watch.step();
    expect(events).toEqual(['settle', 'look', 'ground seen expected=lake', 'rest']);
    // A ground that was seen is not looked at again.
    for (let poll = 0; poll < 10; poll += 1) watch.step();
    expect(events).toHaveLength(4);
  });

  it('looks once more a little later when the ground was not seen, to tell whether it comes', () => {
    const { events, watch } = withGround([
      'ground missing-on-screen expected=bare frames=3',
      'ground seen expected=bare frames=6',
    ]);
    watch.step();
    watch.step();
    expect(events.slice(-1)).toEqual(['rest']);
    watch.step();
    watch.step();
    expect(events.slice(-1)).toEqual(['rest']);
    watch.step();
    expect(events.slice(-2)).toEqual(['look', 'later ground seen expected=bare frames=6']);
    for (let poll = 0; poll < 10; poll += 1) watch.step();
    expect(events.filter((event) => event === 'look')).toHaveLength(2);
  });

  it('writes no line when the screen has no garden to read', () => {
    const { events, watch } = withGround([null]);
    watch.step();
    watch.step();
    expect(events).toEqual(['settle', 'look', 'rest']);
  });
});
