/**
 * The app tells the iOS check when its home screen can be photographed (D117): one line in a
 * text file of the app's folder, which the check waits for (tools/ci/wait-screen.py).
 */
import { act, render } from '@testing-library/react-native';

import { GROUND_CHECK_HANDLE, type GroundCheckRequest } from '@/features/garden';

import { closeHandles, getHandle, openHandles, publishHandle } from '../handles';
import type { CheckLaunch } from '../parse';
import { CHECK_MOMENT_HOLD_MS, STATE_FILE, ScreenCheckRestSignal } from '../rest-signal';

const mockWritten: { name: string; text: string; append: boolean }[] = [];
jest.mock('expo-file-system', () => {
  class File {
    exists = true;
    name: string;
    constructor(_folder: string, name: string) {
      this.name = name;
    }
    create() {
      mockWritten.push({ name: this.name, text: '', append: false });
    }
    delete() {}
    writeSync(text: string, options?: { append?: boolean }) {
      mockWritten.push({ name: this.name, text, append: options?.append === true });
    }
  }
  return { File, Paths: { document: 'file:///documents' } };
});

const launch = (moment: CheckLaunch['moment'] = null): CheckLaunch => ({
  screen: 'garden',
  page: null,
  script: null,
  seedsDemo: true,
  seedsGardens: false,
  seedsDrought: false,
  seedHistory: 'first-page',
  moment,
  autoSwipe: false,
  voiceProof: false,
});

const lines = () =>
  mockWritten
    .filter((write) => write.name === STATE_FILE && write.append)
    .map((write) => write.text);

beforeEach(() => {
  jest.useFakeTimers();
  mockWritten.length = 0;
  // As the check's build does when it loads.
  openHandles();
});
afterEach(() => {
  jest.useRealTimers();
  closeHandles();
});

/** The home screen and its garden, as they publish themselves. */
function publishHome(state: { calm: boolean; rest: boolean; settled: number }) {
  publishHandle('home-rest', () => state.calm);
  publishHandle('home-garden-rest', {
    isAtRest: () => state.rest,
    settle: () => {
      state.settled += 1;
    },
  });
}

describe('ScreenCheckRestSignal', () => {
  it('starts the file again at each launch, then writes « rest » once the screen is at rest', async () => {
    await render(<ScreenCheckRestSignal launch={launch()} />);
    expect(lines()).toEqual([expect.stringMatching(/^launch\n$/)]);
    const state = { calm: true, rest: false, settled: 0 };
    publishHome(state);
    await act(async () => jest.advanceTimersByTime(2000));
    expect(lines()).toHaveLength(1);
    state.rest = true;
    await act(async () => jest.advanceTimersByTime(600));
    expect(lines()).toHaveLength(2);
    expect(lines()[1]).toMatch(/^rest \d+ ms\n$/);
    // The garden was asked to put its rest on the screen before the word.
    expect(state.settled).toBe(1);
    // Said once.
    await act(async () => jest.advanceTimersByTime(5000));
    expect(lines()).toHaveLength(2);
  });

  // The profile (D134) draws a garden too and prepares its figures: its pictures of 8 December
  // 2026, taken after a number of seconds, showed the wheel and the still picture standing in.
  it('on the profile, waits for the profile, its garden’s art and its portrait, not for the home', async () => {
    await render(<ScreenCheckRestSignal launch={{ ...launch(), screen: 'profile' }} />);
    // The home under the tabs may be at rest: it is not the screen photographed.
    publishHome({ calm: true, rest: true, settled: 0 });
    await act(async () => jest.advanceTimersByTime(2000));
    expect(lines()).toHaveLength(1);
    const state = { calm: false, art: false, rest: true, settled: 0 };
    publishHandle('profile-rest', () => state.calm);
    publishHandle('profile-art-rest', () => state.art);
    publishHandle('garden-portrait-rest', {
      isAtRest: () => state.rest,
      settle: () => {
        state.settled += 1;
      },
    });
    await act(async () => jest.advanceTimersByTime(2000));
    expect(lines()).toHaveLength(1);
    state.calm = true;
    // A level garden's own art is still on its way (its placeholder is what is drawn): not yet.
    await act(async () => jest.advanceTimersByTime(2000));
    expect(lines()).toHaveLength(1);
    state.art = true;
    await act(async () => jest.advanceTimersByTime(600));
    expect(lines()[1]).toMatch(/^rest \d+ ms\n$/);
    expect(state.settled).toBe(1);
  });

  it('gives the home garden no clock of its own unless a moment is asked', async () => {
    await render(<ScreenCheckRestSignal launch={launch()} />);
    expect(getHandle('garden-check')).toBeUndefined();
  });

  it('holds the garden’s clock a little after the moment asked starts, and says « moment »', async () => {
    await render(<ScreenCheckRestSignal launch={launch('first-water')} />);
    const check = getHandle<{
      frames: { now: () => number };
      onMoment: (moment: string) => void;
    }>('garden-check');
    expect(check).toBeDefined();
    const state = { calm: false, rest: false, settled: 0 };
    publishHome(state);
    const start = check!.frames.now();
    // Another growth is not the moment asked: the clock runs on.
    check!.onMoment('page');
    await act(async () => jest.advanceTimersByTime(3000));
    expect(check!.frames.now() - start).toBeGreaterThanOrEqual(3000);
    expect(lines()).toHaveLength(1);
    // The first water: held at its heart.
    const grewAt = check!.frames.now();
    check!.onMoment('first-water');
    await act(async () => jest.advanceTimersByTime(4000));
    expect(check!.frames.now() - grewAt).toBe(CHECK_MOMENT_HOLD_MS['first-water']);
    expect(lines()[1]).toMatch(/^moment first-water \d+ ms\n$/);
    expect(state.settled).toBe(1);
  });
});

describe('the ground of the home garden at each photograph (D153, D155)', () => {
  it('opens the ground handle with the check’s own frames, the app’s way unless a variant is asked', () => {
    jest.isolateModules(() => {
      /* eslint-disable @typescript-eslint/no-require-imports -- a fresh copy of the module, loaded for its side effect */
      require('../rest-signal');
      const handles = require('../handles') as typeof import('../handles');
      /* eslint-enable @typescript-eslint/no-require-imports */
      const request = handles.getHandle<GroundCheckRequest>(GROUND_CHECK_HANDLE);
      expect(request?.frames?.variant).toBe('normal');
      expect(request?.frames?.glSteps()).toEqual({ watched: 0, errors: [] });
    });
  });
});

describe('the record of the first frames of the home garden (D157)', () => {
  it('writes the frames line as it changes, without waiting for the rest, and never twice the same', async () => {
    let line: string | null = null;
    const frames = { framesLine: () => line, eventsLine: () => null };
    publishHandle(GROUND_CHECK_HANDLE, { frames } as unknown as GroundCheckRequest);
    await render(<ScreenCheckRestSignal launch={launch()} />);
    await act(async () => jest.advanceTimersByTime(1000));
    expect(lines()).toHaveLength(1);
    line = 'frames variant=normal ctx=1 t0=40.1 n=1 reflect=1 t=0.0';
    await act(async () => jest.advanceTimersByTime(300));
    line = 'frames variant=normal ctx=1 t0=40.1 n=2 reflect=11 t=0.0,6.1';
    await act(async () => jest.advanceTimersByTime(3000));
    expect(lines().slice(1)).toEqual([
      expect.stringMatching(/^frames variant=normal ctx=1 t0=40\.1 n=1 reflect=1 t=0\.0 \d+ ms\n$/),
      expect.stringMatching(
        /^frames variant=normal ctx=1 t0=40\.1 n=2 reflect=11 t=0\.0,6\.1 \d+ ms\n$/,
      ),
    ]);
    // The garden at rest: « rest » comes all the same, after them.
    publishHome({ calm: true, rest: true, settled: 0 });
    await act(async () => jest.advanceTimersByTime(600));
    expect(lines()[3]).toMatch(/^rest \d+ ms\n$/);
  });
});

describe('the journal of what the home told its garden (D158)', () => {
  it('writes the events line as it changes, beside the frames line, never twice the same', async () => {
    let events: string | null = null;
    const frames = {
      framesLine: () => 'frames variant=settled-first ctx=1 t0=40.1 n=1 reflect=1 t=5.0',
      eventsLine: () => events,
    };
    publishHandle(GROUND_CHECK_HANDLE, { frames } as unknown as GroundCheckRequest);
    await render(<ScreenCheckRestSignal launch={launch()} />);
    await act(async () => jest.advanceTimersByTime(300));
    events = 'events variant=settled-first n=2 e=ground:lake@12.0,ctx@40.1';
    await act(async () => jest.advanceTimersByTime(300));
    events = 'events variant=settled-first n=3 e=ground:lake@12.0,ctx@40.1,hold@40.1';
    await act(async () => jest.advanceTimersByTime(3000));
    expect(lines().slice(1)).toEqual([
      expect.stringMatching(/^frames variant=settled-first .* \d+ ms\n$/),
      expect.stringMatching(
        /^events variant=settled-first n=2 e=ground:lake@12\.0,ctx@40\.1 \d+ ms\n$/,
      ),
      expect.stringMatching(/^events variant=settled-first n=3 e=.*,hold@40\.1 \d+ ms\n$/),
    ]);
  });
});

/** A friend's page and its garden, as they publish themselves (D162), over the home behind. */
function publishFriend(state: { own: boolean; rest: boolean; turns: number[] }) {
  publishHome({ calm: true, rest: true, settled: 0 });
  publishHandle('friend-rest', () => state.own);
  publishHandle('friend-garden-state', { describe: () => 'friend-garden level=3 art=model' });
  publishHandle('friend-garden-rest', {
    isAtRest: () => state.rest,
    settle: () => undefined,
    turnBy: (angle: number) => {
      state.turns.push(angle);
      state.rest = false;
    },
  });
}

describe("ScreenCheckRestSignal on a friend's page (D162)", () => {
  const friend = (page: number | null): CheckLaunch => ({ ...launch(), screen: 'friend', page });

  it('waits for the friend’s own garden, not for the home behind the page', async () => {
    await render(<ScreenCheckRestSignal launch={friend(null)} />);
    const state = { own: false, rest: true, turns: [] as number[] };
    publishFriend(state);
    await act(async () => jest.advanceTimersByTime(5000));
    expect(lines().some((line) => line.startsWith('rest'))).toBe(false);
    state.own = true;
    await act(async () => jest.advanceTimersByTime(1000));
    expect(lines()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^friend-garden level=3 art=model/),
        expect.stringMatching(/^rest /),
      ]),
    );
    expect(state.turns).toEqual([]);
  });

  it('turns the garden once at rest for the second picture, then waits for it to rest again', async () => {
    await render(<ScreenCheckRestSignal launch={friend(2)} />);
    const state = { own: true, rest: true, turns: [] as number[] };
    publishFriend(state);
    await act(async () => jest.advanceTimersByTime(2000));
    expect(state.turns).toEqual([Math.PI / 4]);
    expect(lines().some((line) => line.startsWith('rest'))).toBe(false);
    state.rest = true;
    await act(async () => jest.advanceTimersByTime(1000));
    expect(lines().filter((line) => line.startsWith('rest'))).toHaveLength(1);
    expect(state.turns).toHaveLength(1);
  });

  it('says what the page waited for when its garden is long in coming', async () => {
    await render(<ScreenCheckRestSignal launch={friend(null)} />);
    publishHome({ calm: true, rest: true, settled: 0 });
    publishHandle('friend-rest', () => false);
    publishHandle('friend-garden-state', {
      describe: () => 'friend-garden level=3 art=loading',
    });
    await act(async () => jest.advanceTimersByTime(75_000));
    expect(lines()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^friend-garden level=3 art=loading rest=not-yet/),
      ]),
    );
  });
});
