/**
 * The pinned hour exists only in the check's build, when the launch asks for it: on iOS, or in the
 * page's address of its web export.
 */

function load(flag: string | undefined, hour: string | undefined, os = 'ios', search?: string) {
  const before = process.env.EXPO_PUBLIC_SCREEN_CHECK;
  if (flag === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
  else process.env.EXPO_PUBLIC_SCREEN_CHECK = flag;
  const hadLocation = 'location' in globalThis;
  const location = (globalThis as { location?: unknown }).location;
  if (search !== undefined) (globalThis as { location?: unknown }).location = { search };
  try {
    let module: typeof import('../pinned-clock') | undefined;
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({
        Platform: { OS: os },
        Settings: { get: (key: string) => (key === 'screenCheckHour' ? hour : undefined) },
      }));
      module = jest.requireActual<typeof import('../pinned-clock')>('../pinned-clock');
    });
    return module!.screenCheckClock;
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
    else process.env.EXPO_PUBLIC_SCREEN_CHECK = before;
    if (hadLocation) (globalThis as { location?: unknown }).location = location;
    else delete (globalThis as { location?: unknown }).location;
  }
}

describe('screenCheckClock', () => {
  it('is the real clock (null) unless the check build is asked an hour', () => {
    expect(load(undefined, '10')).toBeNull();
    expect(load('0', '10')).toBeNull();
    expect(load('1', undefined)).toBeNull();
    expect(load('1', 'noon')).toBeNull();
    expect(load('1', '10', 'android')).toBeNull();
  });

  it('tells the asked hour in the check build', () => {
    const clock = load('1', '10');
    expect(clock).not.toBeNull();
    const moment = clock!();
    expect([moment.getHours(), moment.getMinutes()]).toEqual([10, 0]);
    const night = load('1', '22:15')!();
    expect([night.getHours(), night.getMinutes()]).toEqual([22, 15]);
  });

  it("tells the hour asked in the page's address, in the web export of the check build (D117)", () => {
    const clock = load('1', undefined, 'web', '?screenCheckHour=22');
    expect(clock).not.toBeNull();
    expect(clock!().getHours()).toBe(22);
    expect(load(undefined, undefined, 'web', '?screenCheckHour=22')).toBeNull();
  });
});

/** The module of the check's clocks, loaded with these launch arguments of an iPhone. */
function loadWith(flag: string | undefined, values: Record<string, string>) {
  const before = process.env.EXPO_PUBLIC_SCREEN_CHECK;
  if (flag === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
  else process.env.EXPO_PUBLIC_SCREEN_CHECK = flag;
  try {
    let module: typeof import('../pinned-clock') | undefined;
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({
        Platform: { OS: 'ios' },
        Settings: { get: (key: string) => values[key] },
      }));
      module = jest.requireActual<typeof import('../pinned-clock')>('../pinned-clock');
    });
    return module!;
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_SCREEN_CHECK;
    else process.env.EXPO_PUBLIC_SCREEN_CHECK = before;
  }
}

describe('screenCheckWeekClock and screenCheckHeldDay (D134)', () => {
  const week = { screenCheckGo: 'profile', screenCheckSeed: 'week', screenCheckHour: '10' };

  it('tell a Sunday at the hour asked, only in the check build asked for the week', () => {
    const clock = loadWith('1', week).screenCheckWeekClock;
    expect(clock).not.toBeNull();
    expect(clock!().getDay()).toBe(0);
    expect(clock!().getHours()).toBe(10);
    expect(loadWith(undefined, week).screenCheckWeekClock).toBeNull();
    expect(loadWith('1', { ...week, screenCheckSeed: 'demo' }).screenCheckWeekClock).toBeNull();
  });

  it('hold the day asked on the profile, nothing otherwise', () => {
    expect(loadWith('1', { ...week, screenCheckPage: '2' }).screenCheckHeldDay).toBe(1);
    expect(loadWith('1', week).screenCheckHeldDay).toBeNull();
    expect(loadWith(undefined, { ...week, screenCheckPage: '2' }).screenCheckHeldDay).toBeNull();
  });
});
