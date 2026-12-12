/**
 * The door is shut unless the build sets `EXPO_PUBLIC_SCREEN_CHECK=1`: the modules are loaded
 * after the variable is set, as the bundler reads it.
 */

import { ONBOARDING_PAGES } from '@/features/onboarding';

import { FIRST_DAY_CHECK_RESTS } from '../parse';

const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');
/** The repository's root: tests run from it. */
const ROOT = resolve('.');

function loadDoor(flag: string | undefined, autoSwipe?: string, voiceProof?: string) {
  const before = process.env.EXPO_PUBLIC_SCREEN_CHECK;
  if (flag === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
  else process.env.EXPO_PUBLIC_SCREEN_CHECK = flag;
  try {
    let door: typeof import('../door') | undefined;
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({
        Platform: { OS: 'ios' },
        Settings: {
          get: (key: string) =>
            key === 'screenCheckGo'
              ? 'onboarding'
              : key === 'screenCheckAutoSwipe'
                ? autoSwipe
                : key === 'screenCheckVoiceProof'
                  ? voiceProof
                  : undefined,
        },
      }));
      jest.doMock('../launcher', () => ({ ScreenCheckLauncher: () => null }));
      jest.doMock('../auto-run', () => ({
        pagerDriver: () => null,
        ScreenCheckAutoRun: () => null,
      }));
      jest.doMock('../voice-proof', () => ({ ScreenCheckVoiceProof: () => null }));
      jest.doMock('../rest-signal', () => ({ ScreenCheckRestSignal: () => null }));
      door = jest.requireActual('../door');
    });
    return door as typeof import('../door');
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
    else process.env.EXPO_PUBLIC_SCREEN_CHECK = before;
  }
}

/** The door as a browser loads it: no launch argument, the page's address instead. */
function loadWebDoor(flag: string | undefined, search: string) {
  const before = process.env.EXPO_PUBLIC_SCREEN_CHECK;
  if (flag === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
  else process.env.EXPO_PUBLIC_SCREEN_CHECK = flag;
  const hadLocation = 'location' in globalThis;
  const location = (globalThis as { location?: unknown }).location;
  (globalThis as { location?: unknown }).location = { search };
  try {
    let door: typeof import('../door') | undefined;
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({
        Platform: { OS: 'web' },
        Settings: { get: () => undefined },
      }));
      jest.doMock('../launcher', () => ({ ScreenCheckLauncher: () => null }));
      jest.doMock('../auto-run', () => ({
        pagerDriver: () => null,
        ScreenCheckAutoRun: () => null,
      }));
      jest.doMock('../voice-proof', () => ({ ScreenCheckVoiceProof: () => null }));
      jest.doMock('../rest-signal', () => ({ ScreenCheckRestSignal: () => null }));
      door = jest.requireActual('../door');
    });
    return door as typeof import('../door');
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
    else process.env.EXPO_PUBLIC_SCREEN_CHECK = before;
    if (hadLocation) (globalThis as { location?: unknown }).location = location;
    else delete (globalThis as { location?: unknown }).location;
  }
}

describe.each([undefined, '', '0', 'true', 'yes'])('with EXPO_PUBLIC_SCREEN_CHECK=%p', (flag) => {
  it('has no launcher, no launch to show, and ignores the page parameter', () => {
    const door = loadDoor(flag);
    expect(door.ScreenCheckLauncher).toBeNull();
    expect(door.screenCheckLaunch).toBeNull();
    expect(door.screenCheckPage('3', 16)).toBeNull();
  });

  it('never swipes by itself, even when the launch argument is there', () => {
    const door = loadDoor(flag, '1');
    expect(door.screenCheckPagerDriver).toBeNull();
    expect(door.ScreenCheckAutoRun).toBeNull();
  });

  it('never plays the voice proof, even when the launch argument is there', () => {
    expect(loadDoor(flag, undefined, '1').ScreenCheckVoiceProof).toBeNull();
  });

  it('never tells when a screen is at rest: nothing of the check is in the app', () => {
    expect(loadDoor(flag).ScreenCheckRestSignal).toBeNull();
  });
});

describe('with EXPO_PUBLIC_SCREEN_CHECK=1', () => {
  it('has the launcher, reads the launch arguments and honours the page parameter', () => {
    const door = loadDoor('1');
    expect(door.ScreenCheckLauncher).not.toBeNull();
    expect(door.screenCheckLaunch).toMatchObject({ screen: 'onboarding' });
    expect(door.screenCheckPage('3', 16)).toBe(3);
    expect(door.screenCheckPage('17', 16)).toBeNull();
  });

  it('has no automatic swipe unless the launch argument asks for it', () => {
    const door = loadDoor('1');
    expect(door.screenCheckPagerDriver).toBeNull();
    expect(door.ScreenCheckAutoRun).toBeNull();
  });

  it('has the automatic swipe and its run when the launch asks with -screenCheckAutoSwipe 1', () => {
    const door = loadDoor('1', '1');
    expect(door.screenCheckPagerDriver).not.toBeNull();
    expect(door.ScreenCheckAutoRun).not.toBeNull();
  });

  it('plays the voice proof only when the launch asks with -screenCheckVoiceProof 1', () => {
    expect(loadDoor('1').ScreenCheckVoiceProof).toBeNull();
    expect(loadDoor('1', undefined, '1').ScreenCheckVoiceProof).not.toBeNull();
  });

  it('tells when the screen asked is at rest, for the photograph (D117)', () => {
    expect(loadDoor('1').ScreenCheckRestSignal).not.toBeNull();
  });

  it("reads the launch from the page's address in a browser, with the same words (D117)", () => {
    const door = loadWebDoor('1', '?screenCheckGo=garden&screenCheckSeed=young-left');
    expect(door.screenCheckLaunch).toMatchObject({ screen: 'garden', seedHistory: 'young-left' });
    expect(loadWebDoor('1', '').screenCheckLaunch).toBeNull();
  });

  it('reads no address without the flag', () => {
    expect(loadWebDoor(undefined, '?screenCheckGo=garden').screenCheckLaunch).toBeNull();
  });
});

describe('the list of pictures of the iOS check', () => {
  it('counts the moments of the first day (D150) and the eleven pages of the replay (D113) as the app does', () => {
    const list = readFileSync(resolve(ROOT, 'tools/ci/screens.py'), 'utf8');
    const moments = [...list.matchAll(/^ {4}\((\d), "[a-z]+",/gm)].map((match) => Number(match[1]));
    const replay = /^REPLAY_PAGES = (\d+)$/m.exec(list)?.[1];
    expect(moments).toEqual(FIRST_DAY_CHECK_RESTS.map((_, index) => index + 1));
    expect(Number(replay)).toBe(ONBOARDING_PAGES.length);
  });
});

describe('the builds that are published', () => {
  it('never set the flag', () => {
    for (const file of [
      '.github/workflows/testflight.yml',
      '.github/workflows/testflight-build.yml',
    ]) {
      expect(readFileSync(resolve(ROOT, file), 'utf8')).not.toMatch(/EXPO_PUBLIC_SCREEN_CHECK/);
    }
  });
});
