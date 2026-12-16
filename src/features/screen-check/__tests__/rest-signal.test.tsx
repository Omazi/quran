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

describe('the line written while the home is long in coming (D155, D166)', () => {
  it('is written within 60 s of the launch, well before the check stops waiting at 90 s', async () => {
    await render(<ScreenCheckRestSignal launch={launch()} />);
    publishHandle('home-rest', () => true);
    publishHandle('home-garden-rest', {
      isAtRest: () => false,
      settle: () => undefined,
      diagnose: () => ({
        expected: 'lake',
        scene: null,
        framesWithGround: 0,
        glErrors: [],
        shaderErrors: [],
      }),
    });
    await act(async () => jest.advanceTimersByTime(59_000));
    expect(lines().some((line) => line.includes('rest=not-yet'))).toBe(false);
    await act(async () => jest.advanceTimersByTime(1_500));
    expect(lines()).toEqual(
      expect.arrayContaining([expect.stringMatching(/^ground no-gl expected=lake .*rest=not-yet/)]),
    );
  });
});

describe('the ground of the home garden at each photograph (D153, D164)', () => {
  /** A fresh copy of the module, loaded for its side effect, as the launch `arguments` read. */
  function handleOf(args: Record<string, unknown>): GroundCheckRequest | undefined {
    let request: GroundCheckRequest | undefined;
    jest.isolateModules(() => {
      jest.doMock('../launch-arguments', () => ({
        readLaunchArgument: (name: string) => args[name],
        canReadLaunch: () => true,
      }));
      /* eslint-disable @typescript-eslint/no-require-imports -- a fresh copy of the module, loaded for its side effect */
      require('../rest-signal');
      const handles = require('../handles') as typeof import('../handles');
      /* eslint-enable @typescript-eslint/no-require-imports */
      request = handles.getHandle<GroundCheckRequest>(GROUND_CHECK_HANDLE);
    });
    jest.dontMock('../launch-arguments');
    return request;
  }

  it('opens the ground handle with nothing to hold: the home draws as the app does', () => {
    const request = handleOf({ screenCheckGo: 'garden' });
    expect(request).toBeDefined();
    expect(request?.holdsFirstFrame).toBeUndefined();
  });

  it('holds the first frame of the GL context only for the hair’s guard (-screenCheckHairGuard 1)', () => {
    const request = handleOf({ screenCheckGo: 'garden', screenCheckHairGuard: '1' });
    expect(request?.holdsFirstFrame).toBeInstanceOf(Function);
    // Another value is not the guard.
    expect(
      handleOf({ screenCheckGo: 'garden', screenCheckHairGuard: '0' })?.holdsFirstFrame,
    ).toBeUndefined();
  });

  it('adds what the guard held to the ground line of its launch only (D166)', () => {
    const garden = {
      isAtRest: () => true,
      settle: () => undefined,
      diagnose: () => ({
        expected: 'lake' as const,
        scene: null,
        framesWithGround: 0,
        glErrors: [],
        shaderErrors: [],
      }),
    };
    const lineOf = (args: Record<string, unknown>, held: boolean) => {
      let line: string | null = null;
      jest.isolateModules(() => {
        jest.doMock('../launch-arguments', () => ({
          readLaunchArgument: (name: string) => args[name],
          canReadLaunch: () => true,
        }));
        /* eslint-disable @typescript-eslint/no-require-imports -- a fresh copy of the module, loaded for its side effect */
        const signal = require('../rest-signal') as typeof import('../rest-signal');
        const handles = require('../handles') as typeof import('../handles');
        /* eslint-enable @typescript-eslint/no-require-imports */
        const hold = handles.getHandle<GroundCheckRequest>(GROUND_CHECK_HANDLE)?.holdsFirstFrame;
        if (held && hold !== undefined) {
          const context = {};
          hold(context, 'stage');
          jest.advanceTimersByTime(6000);
          hold(context, 'stage');
        }
        line = signal.describeGround(garden);
      });
      jest.dontMock('../launch-arguments');
      return line as string | null;
    };
    const guarded = lineOf({ screenCheckGo: 'garden', screenCheckHairGuard: '1' }, true);
    expect(guarded).toMatch(/^ground no-gl expected=lake .* guard-held=\d+ms guard-contexts=1$/);
    expect(guarded).toMatch(/guard-held=(5\d{3}|6000)ms/);
    expect(lineOf({ screenCheckGo: 'garden' }, false)).not.toContain('guard');
  });

  it('does not hold when the launch arguments cannot be read', () => {
    jest.isolateModules(() => {
      jest.doMock('../launch-arguments', () => ({
        readLaunchArgument: () => {
          throw new Error('no native settings');
        },
        canReadLaunch: () => false,
      }));
      /* eslint-disable @typescript-eslint/no-require-imports -- a fresh copy of the module, loaded for its side effect */
      require('../rest-signal');
      const handles = require('../handles') as typeof import('../handles');
      /* eslint-enable @typescript-eslint/no-require-imports */
      expect(
        handles.getHandle<GroundCheckRequest>(GROUND_CHECK_HANDLE)?.holdsFirstFrame,
      ).toBeUndefined();
    });
    jest.dontMock('../launch-arguments');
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
