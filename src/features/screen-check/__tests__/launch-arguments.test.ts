/**
 * The check's launch arguments are read from the phone's launch on iOS, and from the page's
 * address in a browser (D117): the same seeds, hours and screens can then be photographed from
 * the web export of the check's build, without a Mac.
 */

type Arguments = typeof import('../launch-arguments');

function load(
  os: string,
  settings: Record<string, unknown>,
  search?: string,
): Pick<Arguments, 'readLaunchArgument'> {
  const hadLocation = 'location' in globalThis;
  const before = (globalThis as { location?: unknown }).location;
  if (search === undefined) delete (globalThis as { location?: unknown }).location;
  else (globalThis as { location?: unknown }).location = { search };
  try {
    let module: Arguments | undefined;
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({
        Platform: { OS: os },
        Settings: { get: (key: string) => settings[key] },
      }));
      module = jest.requireActual<Arguments>('../launch-arguments');
    });
    const read = module!.readLaunchArgument;
    // Read while the address is still the test's.
    const values = Object.fromEntries(
      ['screenCheckGo', 'screenCheckSeed', 'screenCheckHour', 'other'].map((name) => [
        name,
        read(name),
      ]),
    );
    return { readLaunchArgument: (name: string) => values[name] };
  } finally {
    if (hadLocation) (globalThis as { location?: unknown }).location = before;
    else delete (globalThis as { location?: unknown }).location;
  }
}

describe('readLaunchArgument', () => {
  it('reads the launch arguments of the phone on iOS', () => {
    const { readLaunchArgument } = load('ios', { screenCheckGo: 'garden', screenCheckHour: 10 });
    expect(readLaunchArgument('screenCheckGo')).toBe('garden');
    expect(readLaunchArgument('screenCheckHour')).toBe(10);
    expect(readLaunchArgument('screenCheckSeed')).toBeUndefined();
  });

  it("reads the page's address in a browser, under the same names", () => {
    const { readLaunchArgument } = load(
      'web',
      { screenCheckGo: 'quran' },
      '?screenCheckGo=garden&screenCheckSeed=young-left&screenCheckHour=22%3A30',
    );
    expect(readLaunchArgument('screenCheckGo')).toBe('garden');
    expect(readLaunchArgument('screenCheckSeed')).toBe('young-left');
    expect(readLaunchArgument('screenCheckHour')).toBe('22:30');
    expect(readLaunchArgument('other')).toBeUndefined();
  });

  it('reads nothing in a browser without an address, nor on Android', () => {
    expect(load('web', {}).readLaunchArgument('screenCheckGo')).toBeUndefined();
    expect(
      load('android', { screenCheckGo: 'garden' }, '?screenCheckGo=garden').readLaunchArgument(
        'screenCheckGo',
      ),
    ).toBeUndefined();
  });
});
