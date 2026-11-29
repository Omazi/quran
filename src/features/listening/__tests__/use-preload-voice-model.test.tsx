/**
 * No voice model load outside a screen from which the person listens, and only while it is in
 * front (D57). The system tab bar mounts its four tabs together (expo-router 58, NativeTabs on
 * iOS renders every tab's content at once): the Quran tab's preload ran 1.5 s after the HOME
 * appeared, ~290 MB of Whisper (D52) under the living garden (iPhone 13 closure of 29 November
 * 2026: "nav /" then "voice model: loading" 2.2 s later, the Quran tab never opened).
 */
import { act, renderHook } from '@testing-library/react-native';

import { noteNative } from '@/features/diagnostics';

import { forgetVoiceModelPreload, usePreloadVoiceModel } from '../use-preload-voice-model';

jest.mock('@/features/diagnostics', () => ({ noteNative: jest.fn() }));

/** Longer than the delay after which a screen that preloads asks for the model (1.5 s). */
const LONGER_THAN_THE_PRELOAD_DELAY_MS = 1800;

/** Each test starts a fresh session: the hook asks once per session (a module-level flag). */
function loadHook() {
  forgetVoiceModelPreload();
  return usePreloadVoiceModel;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('usePreloadVoiceModel', () => {
  it('never loads the model while its screen is mounted but not in front (a tab behind)', async () => {
    const usePreload = loadHook();
    const preload = jest.fn(() => Promise.resolve());
    await renderHook(() => usePreload(false, preload));
    await act(async () => {
      jest.advanceTimersByTime(LONGER_THAN_THE_PRELOAD_DELAY_MS * 10);
    });
    expect(preload).not.toHaveBeenCalled();
  });

  it('loads it 1.5 s after its screen comes in front, once', async () => {
    const usePreload = loadHook();
    const preload = jest.fn(() => Promise.resolve());
    const { rerender } = await renderHook(
      ({ isFocused }: { isFocused: boolean }) => usePreload(isFocused, preload),
      { initialProps: { isFocused: false } },
    );
    await rerender({ isFocused: true });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(preload).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(LONGER_THAN_THE_PRELOAD_DELAY_MS);
    });
    expect(preload).toHaveBeenCalledTimes(1);
    await rerender({ isFocused: false });
    await rerender({ isFocused: true });
    await act(async () => {
      jest.advanceTimersByTime(LONGER_THAN_THE_PRELOAD_DELAY_MS);
    });
    expect(preload).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['ready', 'voice model: preload ready'],
    ['failed', 'voice model: preload failed'],
  ] as const)(
    'says in the journal how the preload ended (%s), not “ready or failed” (D64)',
    async (outcome, line) => {
      (noteNative as jest.Mock).mockClear();
      const usePreload = loadHook();
      const preload = jest.fn(() => Promise.resolve(outcome));
      await renderHook(() => usePreload(true, preload));
      await act(async () => {
        jest.advanceTimersByTime(LONGER_THAN_THE_PRELOAD_DELAY_MS);
      });
      expect((noteNative as jest.Mock).mock.calls.map(([label]) => label)).toEqual([
        'voice model: preload asked',
        line,
      ]);
    },
  );

  it('does not load it when the screen is left before the delay', async () => {
    const usePreload = loadHook();
    const preload = jest.fn(() => Promise.resolve());
    const { rerender } = await renderHook(
      ({ isFocused }: { isFocused: boolean }) => usePreload(isFocused, preload),
      { initialProps: { isFocused: true } },
    );
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    await rerender({ isFocused: false });
    await act(async () => {
      jest.advanceTimersByTime(LONGER_THAN_THE_PRELOAD_DELAY_MS);
    });
    expect(preload).not.toHaveBeenCalled();
  });
});

describe('the routes that may preload', () => {
  it('only the Quran tab asks for a preload, and it passes whether it is in front', () => {
    // Read as text: every route of src/app that calls the hook must give it the screen's focus.
    const fs = jest.requireActual<{
      readdirSync: (
        dir: string,
        options: { withFileTypes: true },
      ) => { name: string; isDirectory: () => boolean }[];
      readFileSync: (file: string, encoding: 'utf8') => string;
    }>('node:fs');
    const path = jest.requireActual<{
      join: (...parts: string[]) => string;
      resolve: (...parts: string[]) => string;
      relative: (from: string, to: string) => string;
    }>('node:path');
    const appDir = path.resolve(expect.getState().testPath ?? '', '../../../../app');
    const callers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx?$/.test(entry.name)) {
          const text = fs.readFileSync(full, 'utf8');
          if (/usePreloadVoiceModel\(/.test(text)) {
            callers.push(path.relative(appDir, full));
            expect(text).toMatch(/usePreloadVoiceModel\(\s*isFocused\s*\)/);
            expect(text).toMatch(/useIsFocused\(\)/);
          }
        }
      }
    };
    walk(appDir);
    expect(callers).toEqual([path.join('(tabs)', 'quran.tsx')]);
  });
});
