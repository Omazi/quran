import {
  applyColorScheme,
  createAppearanceStore,
  parseAppearanceChoice,
  APPEARANCE_KEY,
} from '../appearance';

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: jest.fn(async (key: string) => values.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      values.delete(key);
    }),
  };
}

describe('the « Apparence » setting (ui-award settings.jpg, D95)', () => {
  it('reads only the three choices, and anything else as the phone’s', () => {
    expect(parseAppearanceChoice('light')).toBe('light');
    expect(parseAppearanceChoice('dark')).toBe('dark');
    expect(parseAppearanceChoice('device')).toBe('device');
    expect(parseAppearanceChoice(null)).toBe('device');
    expect(parseAppearanceChoice('sepia')).toBe('device');
  });

  it('follows the phone until the person chooses', async () => {
    const apply = jest.fn();
    const store = createAppearanceStore(memoryStorage(), apply);
    await store.load();
    expect(store.get()).toBe('device');
    expect(apply).toHaveBeenLastCalledWith('unspecified');
  });

  it('applies the choice kept on the phone when the app starts', async () => {
    const apply = jest.fn();
    const store = createAppearanceStore(memoryStorage({ [APPEARANCE_KEY]: 'dark' }), apply);
    await store.load();
    expect(store.get()).toBe('dark');
    expect(apply).toHaveBeenLastCalledWith('dark');
  });

  it('applies a new choice at once, keeps it, and tells the screens', async () => {
    const apply = jest.fn();
    const storage = memoryStorage();
    const store = createAppearanceStore(storage, apply);
    const listener = jest.fn();
    store.subscribe(listener);
    store.set('light');
    expect(apply).toHaveBeenLastCalledWith('light');
    expect(store.get()).toBe('light');
    expect(listener).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(storage.values.get(APPEARANCE_KEY)).toBe('light');
    store.set('device');
    expect(apply).toHaveBeenLastCalledWith('unspecified');
  });

  it('still applies the choice when the phone cannot keep it', async () => {
    const apply = jest.fn();
    const store = createAppearanceStore(
      {
        getItem: async () => {
          throw new Error('unreadable');
        },
        setItem: async () => {
          throw new Error('full');
        },
        removeItem: async () => undefined,
      },
      apply,
    );
    await store.load();
    expect(store.get()).toBe('device');
    store.set('dark');
    expect(apply).toHaveBeenLastCalledWith('dark');
  });

  it('tells the system where it can be told, and starts anyway where it cannot (the web)', () => {
    const setColorScheme = jest.fn();
    applyColorScheme({ setColorScheme }, 'dark');
    expect(setColorScheme).toHaveBeenCalledWith('dark');
    // react-native-web has no `setColorScheme`: the web export then stuck on its first screen.
    expect(() => applyColorScheme({}, 'dark')).not.toThrow();
  });
});
