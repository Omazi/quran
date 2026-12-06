import { act, render, renderHook } from '@testing-library/react-native';

import {
  barInkOf,
  tabBarColorSchemeOf,
  useStatusBarStyle,
  useStatusBarStyleOf,
} from '../status-bar-style';
import { onNightSkyColors } from '../tokens';

function Wish({ style }: { style: 'light' | 'dark' | null }) {
  useStatusBarStyle('reader', style);
  return null;
}

describe('the status bar a screen asks for (audit of 27 November 2026, I3)', () => {
  it('is the style of its place while the screen is there, the automatic one after', async () => {
    const { result } = await renderHook(() => useStatusBarStyleOf('reader'));
    expect(result.current).toBe('auto');
    const shown = await render(<Wish style="light" />);
    expect(result.current).toBe('light');
    await shown.rerender(<Wish style="dark" />);
    expect(result.current).toBe('dark');
    await act(() => shown.unmount());
    expect(result.current).toBe('auto');
  });

  it('asks nothing with no style (a screen out of focus)', async () => {
    const { result } = await renderHook(() => useStatusBarStyleOf('reader'));
    await render(<Wish style={null} />);
    expect(result.current).toBe('auto');
  });

  it('is kept apart for each place', async () => {
    const { result } = await renderHook(() => useStatusBarStyleOf('tabs'));
    await render(<Wish style="light" />);
    expect(result.current).toBe('auto');
  });
});

/** A screen of the tab bar: it asks for a style while it is in front, for nothing behind. */
function TabScreen({ style }: { style: 'light' | 'dark' | null }) {
  useStatusBarStyle('tabs', style);
  return null;
}

describe('two screens of the same place (the tabs: the garden and the profile, D117)', () => {
  // The native tab bar mounts every tab at launch (expo-router `NativeTabs`: not lazy), the
  // profile right after the garden. Asking nothing used to erase the place's wish, whoever had
  // made it: the profile, behind, erased the garden's « light », and the time stayed dark on the
  // night sky (simulator photographs of 5 December 2026, and of several versions before).
  it('keeps the wish of the screen in front when another one mounts behind and asks nothing', async () => {
    const { result } = await renderHook(() => useStatusBarStyleOf('tabs'));
    await render(<TabScreen style="light" />);
    expect(result.current).toBe('light');
    await render(<TabScreen style={null} />);
    expect(result.current).toBe('light');
  });

  it('keeps it when the screen behind goes, or stops asking', async () => {
    const { result } = await renderHook(() => useStatusBarStyleOf('tabs'));
    await render(<TabScreen style="light" />);
    const behind = await render(<TabScreen style="dark" />);
    await behind.rerender(<TabScreen style={null} />);
    expect(result.current).toBe('light');
    await act(() => behind.unmount());
    expect(result.current).toBe('light');
  });

  it('follows the screen that comes in front: the last one to ask', async () => {
    const { result } = await renderHook(() => useStatusBarStyleOf('tabs'));
    const garden = await render(<TabScreen style="light" />);
    const profile = await render(<TabScreen style={null} />);
    // The profile tab is chosen: the garden stops asking, the profile asks.
    await garden.rerender(<TabScreen style={null} />);
    await profile.rerender(<TabScreen style="dark" />);
    expect(result.current).toBe('dark');
    // Back to the garden.
    await profile.rerender(<TabScreen style={null} />);
    await garden.rerender(<TabScreen style="light" />);
    expect(result.current).toBe('light');
    await act(() => garden.unmount());
    await act(() => profile.unmount());
    expect(result.current).toBe('auto');
  });
});

describe('the tab bar over the home sky', () => {
  it('is dark under light status bar text, light under dark text, the phone’s otherwise', () => {
    expect(tabBarColorSchemeOf('light')).toBe('dark');
    expect(tabBarColorSchemeOf('dark')).toBe('light');
    expect(tabBarColorSchemeOf('auto')).toBe('inherit');
  });
});

describe('the app configuration', () => {
  it('keeps the status bar to the view controllers, which the screens’ option needs', () => {
    // react-native-screens asserts it, and apps built with the iOS 27 SDK have no other way.
    const appConfig = jest.requireActual<{
      expo: { ios: { infoPlist: Record<string, unknown> } };
    }>('../../../app.json');
    expect(appConfig.expo.ios.infoPlist.UIViewControllerBasedStatusBarAppearance).toBe(true);
  });
});

// Bug 2 of the review of 6 December 2026: over the dark skies of the introduction opened again,
// the green title and back button read at 1.06 to 2.41:1. Like the time and the battery, the bar's
// words follow the sky: light over a dark top, the page's ink elsewhere (liquid-glass.md: words
// on glass are monochrome, lighter over dark content, darker over light).
describe('the ink of a bar over a sky', () => {
  it('is light where the status bar is light, the page ink elsewhere', () => {
    expect(barInkOf('light', '#1D2A23')).toBe(onNightSkyColors.ink);
    expect(barInkOf('auto', '#1D2A23')).toBe('#1D2A23');
    expect(barInkOf('dark', '#F1EADB')).toBe('#F1EADB');
  });
});
