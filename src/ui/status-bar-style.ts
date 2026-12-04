/**
 * The status bar over screens that draw their own sky or paper (audit of 27 November 2026, I3).
 *
 * Why not the `StatusBar` component of expo-status-bar: on iOS the status bar belongs to the view
 * controllers (the Info.plist of the Expo template sets `UIViewControllerBasedStatusBarAppearance`
 * to YES, and apps built with the iOS 27 SDK cannot do otherwise). React Native's `StatusBar`
 * only records a style that the root view controller would give, but react-native-screens answers
 * for the root (`childViewControllerForStatusBarStyle`): the topmost screen of the stack decides,
 * from its `statusBarStyle` option, and without one it follows the phone. So the time and the
 * battery stayed dark over the night sky when the phone was in light mode.
 *
 * So a screen says here which style it needs (`useStatusBarStyle`), and the layout that owns the
 * screen passes it as the `statusBarStyle` option of that screen (`src/app/_layout.tsx`). The tab
 * bar over the home sky follows the same wish (`tabBarColorSchemeOf`, `src/app/(tabs)/_layout.tsx`).
 * Kept in memory only, never stored.
 */
import { useEffect } from 'react';
import { create } from 'zustand';

/** The screens of the root stack whose status bar follows what they draw. */
export type StatusBarSurface = 'tabs' | 'reader' | 'onboarding' | 'celebration';
/** `light` text over a dark background, `dark` over a light one, `auto` with the phone. */
export type StatusBarStyle = 'light' | 'dark' | 'auto';
/** The colour scheme of the tab bar (react-native-screens, `TabsHost` › `colorScheme`). */
export type TabBarColorScheme = 'light' | 'dark' | 'inherit';

type Wishes = Partial<Record<StatusBarSurface, 'light' | 'dark'>>;

const useWishes = create<{ wishes: Wishes }>(() => ({ wishes: {} }));

function setWish(surface: StatusBarSurface, style: 'light' | 'dark' | null): void {
  useWishes.setState(({ wishes }) => {
    if (style === null) {
      if (wishes[surface] === undefined) return { wishes };
      const { [surface]: _left, ...rest } = wishes;
      return { wishes: rest };
    }
    return wishes[surface] === style ? { wishes } : { wishes: { ...wishes, [surface]: style } };
  });
}

/**
 * The style of the status bar while this screen is there; null asks nothing (the screen is not in
 * front, the phone decides). Pure state: no navigation needed, so screens stay testable alone.
 */
export function useStatusBarStyle(surface: StatusBarSurface, style: 'light' | 'dark' | null): void {
  useEffect(() => {
    setWish(surface, style);
    return () => setWish(surface, null);
  }, [surface, style]);
}

/** The style the screen at `surface` asked for, for its `statusBarStyle` option. */
export function useStatusBarStyleOf(surface: StatusBarSurface): StatusBarStyle {
  return useWishes((state) => state.wishes[surface] ?? 'auto');
}

/** The same, read once outside React (tests). */
export function currentStatusBarStyle(surface: StatusBarSurface): StatusBarStyle {
  return useWishes.getState().wishes[surface] ?? 'auto';
}

/** The tab bar matches the status bar: dark under light text (a night sky), light under dark. */
export function tabBarColorSchemeOf(style: StatusBarStyle): TabBarColorScheme {
  if (style === 'light') return 'dark';
  if (style === 'dark') return 'light';
  return 'inherit';
}
