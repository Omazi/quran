/**
 * When the check may photograph the home screen (D117): at rest, said by the app itself, not
 * after a wait chosen in advance. The simulator's photographs of 5 December 2026 were taken in the
 * middle of moments (the header gone, the camera at the basin, a drop falling), or before the
 * garden was drawn at all.
 */
import { createRestWatch, type GardenRest } from '../rest-watch';

function probes() {
  const state = { home: true, garden: true, frames: 10, looping: true, held: false };
  const garden: GardenRest = {
    isAtRest: () => state.garden,
    framesDrawn: () => state.frames,
    isLooping: () => state.looping,
  };
  const lines: string[] = [];
  let hasHome = true;
  let hasGarden = true;
  const watch = (moment: 'first-water' | null = null) =>
    createRestWatch({
      home: () => (hasHome ? () => state.home : undefined),
      garden: () => (hasGarden ? garden : undefined),
      moment,
      isHeld: () => state.held,
      write: (line) => lines.push(line),
    });
  return {
    state,
    lines,
    watch,
    without: (which: 'home' | 'garden') => {
      if (which === 'home') hasHome = false;
      else hasGarden = false;
    },
  };
}

describe('the rest of the home screen', () => {
  it('is told once the screen and its garden are at rest and that rest is on the screen', () => {
    const { state, lines, watch } = probes();
    const rest = watch();
    rest.step();
    expect(lines).toEqual([]);
    // Two frames drawn since: the first of them is on the screen for sure.
    state.frames += 1;
    rest.step();
    expect(lines).toEqual([]);
    state.frames += 1;
    rest.step();
    expect(lines).toEqual(['rest']);
    // Told once.
    state.frames += 5;
    rest.step();
    expect(lines).toEqual(['rest']);
    expect(rest.isDone()).toBe(true);
  });

  it('is not told during a moment: the camera away, a drop falling, words on glass', () => {
    const { state, lines, watch } = probes();
    const rest = watch();
    state.garden = false;
    for (let poll = 0; poll < 10; poll += 1) {
      state.frames += 3;
      rest.step();
    }
    expect(lines).toEqual([]);
    // The garden is back, the words of the screen are not gone yet.
    state.garden = true;
    state.home = false;
    for (let poll = 0; poll < 10; poll += 1) {
      state.frames += 3;
      rest.step();
    }
    expect(lines).toEqual([]);
    state.home = true;
    rest.step();
    state.frames += 2;
    rest.step();
    expect(lines).toEqual(['rest']);
  });

  it('starts again when the rest is broken before it is on the screen', () => {
    const { state, lines, watch } = probes();
    const rest = watch();
    rest.step();
    state.frames += 1;
    state.garden = false;
    rest.step();
    state.garden = true;
    state.frames += 1;
    rest.step();
    expect(lines).toEqual([]);
    state.frames += 2;
    rest.step();
    expect(lines).toEqual(['rest']);
  });

  it('is told for a garden that draws only on change (Reduce Motion): rest seen twice', () => {
    const { state, lines, watch } = probes();
    state.looping = false;
    const rest = watch();
    rest.step();
    expect(lines).toEqual([]);
    rest.step();
    expect(lines).toEqual(['rest']);
  });

  it('is never told for a screen that is not there (no home, no garden)', () => {
    const none = probes();
    none.without('garden');
    const rest = none.watch();
    for (let poll = 0; poll < 20; poll += 1) rest.step();
    expect(none.lines).toEqual([]);
    const noHome = probes();
    noHome.without('home');
    const other = noHome.watch();
    for (let poll = 0; poll < 20; poll += 1) other.step();
    expect(noHome.lines).toEqual([]);
  });
});

describe('a moment held for its photograph', () => {
  it('is told once the garden’s clock stands still and that instant is on the screen', () => {
    const { state, lines, watch } = probes();
    const moment = watch('first-water');
    // The moment plays: the garden is not at rest, and « rest » is not what is waited for.
    state.garden = false;
    for (let poll = 0; poll < 5; poll += 1) {
      state.frames += 3;
      moment.step();
    }
    expect(lines).toEqual([]);
    state.held = true;
    moment.step();
    expect(lines).toEqual([]);
    state.frames += 1;
    moment.step();
    expect(lines).toEqual([]);
    state.frames += 1;
    moment.step();
    expect(lines).toEqual(['moment first-water']);
    moment.step();
    expect(lines).toEqual(['moment first-water']);
  });

  it('never says « rest » before its moment: the garden at rest before the camera leaves', () => {
    const { state, lines, watch } = probes();
    const moment = watch('first-water');
    for (let poll = 0; poll < 10; poll += 1) {
      state.frames += 3;
      moment.step();
    }
    expect(lines).toEqual([]);
  });
});
