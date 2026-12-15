import { CHECK_INSTANTS_MS } from '@/features/launch/entrance-timeline';

import {
  CHECK_ARGUMENTS,
  CHECK_FRIEND_ID,
  CHECK_LAUNCH_SEEDS,
  launchInstantAsked,
  checkAddress,
  isPushedOverTabs,
  resumePageAsked,
  startsListening,
  parseCheckHour,
  parseCheckLaunch,
  parseCheckPage,
  parseCheckFirstDay,
  FIRST_DAY_CHECK_RESTS,
  pinnedClock,
  profileDayAsked,
  weekEndingClock,
  type CheckLaunch,
} from '../parse';

const reading = (values: Record<string, unknown>) => (argument: string) => values[argument];

describe('parseCheckPage', () => {
  it('ignores the parameter when the check is off, whatever it holds', () => {
    expect(parseCheckPage('3', false, 16)).toBeNull();
    expect(parseCheckPage(['3'], false, 16)).toBeNull();
  });

  it('reads a whole page from 1 to the count when the check is on', () => {
    expect(parseCheckPage('1', true, 16)).toBe(1);
    expect(parseCheckPage('16', true, 16)).toBe(16);
    expect(parseCheckPage(['5', '6'], true, 16)).toBe(5);
    expect(parseCheckPage(7, true, 16)).toBe(7);
  });

  it.each(['0', '17', '-1', '2.5', '1e1', ' 3', '', 'abc', undefined, null, {}, 2.5])(
    'refuses %p',
    (raw) => {
      expect(parseCheckPage(raw, true, 16)).toBeNull();
    },
  );
});

describe('parseCheckLaunch', () => {
  const asked = reading({
    screenCheckGo: 'reader',
    screenCheckPage: '9',
    screenCheckScript: 'imlaei',
    screenCheckSeed: 'demo',
    screenCheckAutoSwipe: '1',
    screenCheckVoiceProof: '1',
  });

  it('is off by default: nothing is asked when the flag is off', () => {
    expect(parseCheckLaunch(asked, false)).toBeNull();
  });

  it('reads what the launch asked when the flag is on', () => {
    expect(parseCheckLaunch(asked, true)).toEqual({
      screen: 'reader',
      page: 9,
      script: 'imlaei',
      seedsDemo: true,
      seedsGardens: false,
      seedsDrought: false,
      seedHistory: null,
      moment: null,
      autoSwipe: true,
      voiceProof: true,
    });
  });

  it('plays the voice proof only when asked with 1, and never by default', () => {
    const proof = (value?: string) =>
      parseCheckLaunch(reading({ screenCheckGo: 'quran', screenCheckVoiceProof: value }), true)
        ?.voiceProof;
    expect(proof(undefined)).toBe(false);
    expect(proof('true')).toBe(false);
    expect(proof('1')).toBe(true);
  });

  it('swipes by itself only when asked with 1, and never by default', () => {
    const swipe = (value?: string) =>
      parseCheckLaunch(reading({ screenCheckGo: 'onboarding', screenCheckAutoSwipe: value }), true)
        ?.autoSwipe;
    expect(swipe(undefined)).toBe(false);
    expect(swipe('0')).toBe(false);
    expect(swipe('yes')).toBe(false);
    expect(swipe('1')).toBe(true);
    expect(parseCheckLaunch(reading({ screenCheckAutoSwipe: '1' }), true)).toBeNull();
    expect(parseCheckLaunch(asked, false)).toBeNull();
  });

  it('says the hair’s guard is asked when the launch says so, and only then (D159, D164)', () => {
    const asked = (guard?: unknown) =>
      parseCheckLaunch(reading({ screenCheckGo: 'garden', screenCheckHairGuard: guard }), true);
    // The guard launch: the GL draws the ground alone, its first frame held (D161's case).
    expect(asked('1')).toMatchObject({ hairGuard: true });
    expect(asked(['1'])).toMatchObject({ hairGuard: true });
    // Not asked: the launch of every other photograph keeps the app's own way.
    expect(asked(undefined)?.hairGuard).toBeUndefined();
    expect(asked('')?.hairGuard).toBeUndefined();
    expect(asked('0')?.hairGuard).toBeUndefined();
    expect(parseCheckLaunch(reading({ screenCheckHairGuard: '1' }), true)).toBeNull();
    expect(
      parseCheckLaunch(reading({ screenCheckGo: 'garden', screenCheckHairGuard: '1' }), false),
    ).toBeNull();
  });

  it('no longer reads the trials’ launch argument (D164)', () => {
    const launch = parseCheckLaunch(
      reading({ screenCheckGo: 'garden', screenCheckGroundVariant: 'settled-first' }),
      true,
    );
    expect(launch).not.toHaveProperty('glGroundAlone');
    expect(launch?.hairGuard).toBeUndefined();
    expect(CHECK_ARGUMENTS).not.toHaveProperty('groundVariant');
    expect(CHECK_ARGUMENTS.hairGuard).toBe('screenCheckHairGuard');
  });

  it('asks nothing when no screen, or an unknown one, is named', () => {
    expect(parseCheckLaunch(reading({}), true)).toBeNull();
    expect(parseCheckLaunch(reading({ screenCheckGo: '/etc/passwd' }), true)).toBeNull();
    expect(parseCheckLaunch(reading({ screenCheckGo: 'toString' }), true)).toBeNull();
  });

  it('drops a script, a page or a seed that is not one of the known values', () => {
    expect(
      parseCheckLaunch(
        reading({
          screenCheckGo: 'garden',
          screenCheckScript: 'comic',
          screenCheckPage: '9999',
          screenCheckSeed: 'yes',
        }),
        true,
      ),
    ).toEqual({
      screen: 'garden',
      page: null,
      script: null,
      seedsDemo: false,
      seedsGardens: false,
      seedsDrought: false,
      seedHistory: null,
      moment: null,
      autoSwipe: false,
      voiceProof: false,
    });
  });

  it('holds the entrance over the first day without filling the app (D149 × D150)', () => {
    const launch = parseCheckLaunch(
      reading({
        screenCheckGo: 'first-day',
        screenCheckSeed: 'launch-arrival',
        screenCheckLaunchAt: '900',
      }),
      true,
    );
    expect(launch).toMatchObject({
      screen: 'first-day',
      seedsDemo: false,
      launchMoment: 'launch-arrival',
      launchAtMs: 900,
    });
    expect(launch === null ? null : checkAddress(launch)).toBe('/(tabs)?introAt=earth');
  });

  it('opens the first day told by the home at one of its resting moments (D150)', () => {
    const launch = parseCheckLaunch(
      reading({ screenCheckGo: 'first-day', screenCheckPage: '4' }),
      true,
    );
    expect(launch).toMatchObject({ screen: 'first-day', seedsDemo: false, page: 4 });
    expect(launch === null ? null : checkAddress(launch)).toBe('/(tabs)?introAt=dried');
    expect(FIRST_DAY_CHECK_RESTS).toEqual(['earth', 'lake', 'growing', 'dried', 'goal']);
    expect(parseCheckFirstDay('growing', true)).toBe('growing');
    expect(parseCheckFirstDay('growing', false)).toBeNull();
    expect(parseCheckFirstDay('drop', true)).toBeNull();
    if (launch !== null) expect(isPushedOverTabs(launch)).toBe(false);
  });

  it('fills the app with the gardens history when asked with gardens (D46)', () => {
    const launch = parseCheckLaunch(
      reading({ screenCheckGo: 'profile', screenCheckSeed: 'gardens' }),
      true,
    );
    expect(launch).toMatchObject({ seedsDemo: true, seedsGardens: true, seedsDrought: false });
  });

  it('fills the app with the dying garden when asked with drought (garden v2)', () => {
    const launch = parseCheckLaunch(
      reading({ screenCheckGo: 'garden', screenCheckSeed: 'drought' }),
      true,
    );
    expect(launch).toMatchObject({ seedsDemo: true, seedsGardens: false, seedsDrought: true });
  });
});

describe('the histories of the young garden (D111)', () => {
  it.each([
    ['day-one', 'bare-earth'],
    ['first-page', 'first-page'],
    ['six-pages', 'six-pages'],
    ['first-hizb', 'first-hizb-done'],
    ['young-left', 'young-left'],
    ['young-dry', 'young-dry'],
    // The first tree, growing then standing (D116).
    ['tree-growing', 'first-tree-growing'],
    ['first-tree', 'first-tree'],
  ] as const)('fills the app with it when asked with %s', (seed, history) => {
    const launch = parseCheckLaunch(
      reading({ screenCheckGo: 'garden', screenCheckSeed: seed }),
      true,
    );
    expect(launch).toMatchObject({
      seedsDemo: true,
      seedsGardens: false,
      seedsDrought: false,
      seedHistory: history,
    });
  });

  it('fills the app with the first page and leaves its moment to see with first-water (D117)', () => {
    const launch = parseCheckLaunch(
      reading({ screenCheckGo: 'garden', screenCheckSeed: 'first-water' }),
      true,
    );
    expect(launch).toMatchObject({
      seedsDemo: true,
      seedHistory: 'first-page',
      moment: 'first-water',
    });
  });

  it('asks for none with the other seeds, nor with a word it does not know', () => {
    for (const seed of ['demo', 'gardens', 'drought', 'anything', undefined]) {
      const launch = parseCheckLaunch(
        reading({ screenCheckGo: 'garden', screenCheckSeed: seed }),
        true,
      );
      expect(launch?.seedHistory).toBeNull();
    }
    expect(
      parseCheckLaunch(reading({ screenCheckGo: 'garden', screenCheckSeed: 'anything' }), true)
        ?.seedsDemo,
    ).toBe(false);
  });
});

describe('the pictures of the launch (D140)', () => {
  it.each([
    ['launch-name', 'name'],
    ['launch-clouds', 'clouds'],
    ['launch-arrival', 'arrival'],
  ] as const)(
    'holds the launch at an instant with %s, over the demonstration’s garden',
    (seed, instant) => {
      const launch = parseCheckLaunch(
        reading({ screenCheckGo: 'garden', screenCheckSeed: seed }),
        true,
      );
      expect(launch).toMatchObject({ seedsDemo: true, seedHistory: null, launchMoment: seed });
      expect(launchInstantAsked(launch)).toBe(instant);
    },
  );

  it('holds it at an exact instant when asked in milliseconds, for the web export (`screenCheckLaunchAt`)', () => {
    const at = (value: unknown) =>
      launchInstantAsked(
        parseCheckLaunch(
          reading({
            screenCheckGo: 'garden',
            screenCheckSeed: 'launch-clouds',
            screenCheckLaunchAt: value,
          }),
          true,
        ),
      );
    expect(at('800')).toBe(800);
    expect(at(1350)).toBe(1350);
    expect(at('0')).toBe(0);
    for (const refused of ['-1', '4000', '1.5', 'soon']) expect(at(refused)).toBe('clouds');
    // Without a launch seed, an instant alone asks nothing.
    expect(
      launchInstantAsked(
        parseCheckLaunch(reading({ screenCheckGo: 'garden', screenCheckLaunchAt: '800' }), true),
      ),
    ).toBeNull();
  });

  it('names only instants the launch knows how to hold', () => {
    expect(Object.values(CHECK_LAUNCH_SEEDS).sort()).toEqual(Object.keys(CHECK_INSTANTS_MS).sort());
  });

  it('holds nothing for any other seed, nor with the check off', () => {
    for (const seed of ['demo', 'first-water', 'launch', 'launch-anything', undefined]) {
      const launch = parseCheckLaunch(
        reading({ screenCheckGo: 'garden', screenCheckSeed: seed }),
        true,
      );
      expect(launchInstantAsked(launch)).toBeNull();
    }
    expect(launchInstantAsked(null)).toBeNull();
    expect(
      parseCheckLaunch(
        reading({ screenCheckGo: 'garden', screenCheckSeed: 'launch-clouds' }),
        false,
      ),
    ).toBeNull();
  });
});

describe('checkAddress and isPushedOverTabs', () => {
  const launch = (screen: CheckLaunch['screen'], page: number | null = null): CheckLaunch => ({
    screen,
    page,
    script: null,
    seedsDemo: false,
    seedsGardens: false,
    seedsDrought: false,
    seedHistory: null,
    autoSwipe: false,
    voiceProof: false,
  });

  it('gives an address inside the app for every screen', () => {
    expect(checkAddress(launch('onboarding', 4))).toBe('/onboarding?page=4');
    expect(checkAddress(launch('onboarding'))).toBe('/onboarding');
    expect(checkAddress(launch('garden'))).toBe('/(tabs)');
    expect(checkAddress(launch('quran'))).toBe('/(tabs)/quran');
    expect(checkAddress(launch('reader'))).toBe('/reader/3');
    expect(checkAddress(launch('reader', 50))).toBe('/reader/50');
    expect(checkAddress(launch('listening'))).toBe('/listening');
    expect(checkAddress(launch('friends'))).toBe('/(tabs)/friends');
    expect(checkAddress(launch('friend'))).toBe(`/(tabs)/friends/${CHECK_FRIEND_ID}`);
    expect(checkAddress(launch('profile'))).toBe('/(tabs)/profile');
    expect(checkAddress(launch('settings'))).toBe('/settings');
    expect(checkAddress(launch('gardens'))).toBe('/my-gardens');
    expect(checkAddress(launch('khatma'))).toBe('/khatma-complete?khatm=1');
    // D123: the screens of « Écouter », in the states made of fakes of the check's build.
    expect(checkAddress(launch('reciters'))).toBe('/listen?view=reciters&preview=idle');
    expect(checkAddress(launch('player'))).toBe('/listen?view=player&preview=play');
    expect(checkAddress(launch('reader-listening', 128))).toBe('/reader/128?listen=play');
    expect(checkAddress(launch('reader-listening'))).toBe('/reader/3?listen=play');
    // D125: the listening screen when the speech model does not load (simulated engine).
    expect(checkAddress(launch('listening-failed'))).toBe('/listening?scenario=model-failed');
    // D148: where two sheets of the mushaf meet, the last verse of the page at the reading line.
    expect(checkAddress(launch('reader-junction'))).toBe('/reader/3?verse=2:16');
    expect(checkAddress(launch('reader-junction', 293))).toBe('/reader/293?verse=18:4');
  });

  it('opens the Quran tab on the page asked as the one to resume, and only that tab (D123)', () => {
    expect(resumePageAsked(launch('quran', 128))).toBe(128);
    expect(resumePageAsked(launch('quran'))).toBeNull();
    expect(resumePageAsked(launch('reader', 128))).toBeNull();
    expect(resumePageAsked(launch('garden', 128))).toBeNull();
  });

  it('starts the listening by itself only for the screen of its failure (D125)', () => {
    expect(startsListening(launch('listening-failed'))).toBe(true);
    expect(startsListening(launch('listening'))).toBe(false);
    expect(startsListening(launch('quran'))).toBe(false);
  });

  it('puts the tabs behind the screens that are pushed over them', () => {
    expect(isPushedOverTabs(launch('reader'))).toBe(true);
    expect(isPushedOverTabs(launch('friend'))).toBe(true);
    expect(isPushedOverTabs(launch('gardens'))).toBe(true);
    expect(isPushedOverTabs(launch('khatma'))).toBe(true);
    expect(isPushedOverTabs(launch('reciters'))).toBe(true);
    expect(isPushedOverTabs(launch('player'))).toBe(true);
    expect(isPushedOverTabs(launch('reader-listening'))).toBe(true);
    expect(isPushedOverTabs(launch('listening-failed'))).toBe(true);
    expect(isPushedOverTabs(launch('reader-junction'))).toBe(true);
    expect(isPushedOverTabs(launch('garden'))).toBe(false);
    expect(isPushedOverTabs(launch('onboarding'))).toBe(false);
  });
});

describe('parseCheckHour', () => {
  it('reads an hour, or an hour and minutes, as minutes since midnight', () => {
    expect(parseCheckHour('10', true)).toBe(600);
    expect(parseCheckHour('0', true)).toBe(0);
    expect(parseCheckHour('07', true)).toBe(420);
    expect(parseCheckHour('22:30', true)).toBe(1350);
    expect(parseCheckHour(['10'], true)).toBe(600);
    expect(parseCheckHour(10, true)).toBe(600);
  });

  it('asks nothing when the check is off, whatever is given', () => {
    expect(parseCheckHour('10', false)).toBeNull();
  });

  it.each(['24', '-1', '10:60', '10:5', '1e1', ' 10', '', 'noon', undefined, null, {}, 10.5])(
    'refuses %p',
    (raw) => {
      expect(parseCheckHour(raw, true)).toBeNull();
    },
  );
});

describe('pinnedClock', () => {
  it('keeps the real day and pins the time of day', () => {
    const now = () => new Date(2026, 10, 27, 20, 36, 51, 123);
    const moment = pinnedClock(600, now)();
    expect([moment.getFullYear(), moment.getMonth(), moment.getDate()]).toEqual([2026, 10, 27]);
    expect([moment.getHours(), moment.getMinutes(), moment.getSeconds()]).toEqual([10, 0, 0]);
  });

  it('does not touch the instant it was given', () => {
    const instant = new Date(2026, 10, 27, 20, 36);
    pinnedClock(600, () => instant)();
    expect(instant.getHours()).toBe(20);
  });
});

describe('the week of the profile, always filled (D134)', () => {
  it('fills the app with the demonstration and ends its week on a Sunday: `-screenCheckSeed week`', () => {
    const launch = parseCheckLaunch(
      reading({ screenCheckGo: 'profile', screenCheckSeed: 'week' }),
      true,
    );
    expect(launch).toMatchObject({ screen: 'profile', seedsDemo: true, endsWeek: true });
    expect(
      parseCheckLaunch(reading({ screenCheckGo: 'profile', screenCheckSeed: 'demo' }), true),
    ).not.toHaveProperty('endsWeek');
  });

  it('tells the last Sunday, today included, at the hour asked or the hour it is', () => {
    // Monday 7 December 2026 at 8:20: the Sunday before, 6 December.
    const monday = () => new Date(2026, 11, 7, 8, 20);
    const sunday = weekEndingClock(600, monday)();
    expect([sunday.getFullYear(), sunday.getMonth(), sunday.getDate()]).toEqual([2026, 11, 6]);
    expect([sunday.getHours(), sunday.getMinutes()]).toEqual([10, 0]);
    // A Sunday is its own week's end; without an hour, the hour it is.
    const onSunday = weekEndingClock(null, () => new Date(2026, 11, 13, 21, 5))();
    expect([onSunday.getDate(), onSunday.getHours(), onSunday.getMinutes()]).toEqual([13, 21, 5]);
    // Saturday 12 December: Sunday 6 December.
    expect(weekEndingClock(600, () => new Date(2026, 11, 12, 23, 0))().getDate()).toBe(6);
  });

  it('holds a day of the canal on the profile: `-screenCheckPage 2` is Tuesday', () => {
    const profile = parseCheckLaunch(
      reading({ screenCheckGo: 'profile', screenCheckSeed: 'week', screenCheckPage: '2' }),
      true,
    );
    expect(profile === null ? null : profileDayAsked(profile)).toBe(1);
    const reader = parseCheckLaunch(
      reading({ screenCheckGo: 'reader', screenCheckPage: '2' }),
      true,
    );
    expect(reader === null ? null : profileDayAsked(reader)).toBeNull();
  });
});
