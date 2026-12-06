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
import { useEffect, useRef } from 'react';
import { create } from 'zustand';

import { onNightSkyColors } from './tokens';

/** The screens of the root stack whose status bar follows what they draw. */
export type StatusBarSurface = 'tabs' | 'reader' | 'onboarding' | 'celebration';
/** `light` text over a dark background, `dark` over a light one, `auto` with the phone. */
export type StatusBarStyle = 'light' | 'dark' | 'auto';
/** The colour scheme of the tab bar (react-native-screens, `TabsHost` › `colorScheme`). */
export type TabBarColorScheme = 'light' | 'dark' | 'inherit';

/** What one screen asks for its place; the last screen to ask is the last of the list. */
interface Wish {
  /** Who asks: one mounted `useStatusBarStyle`. */
  readonly owner: number;
  readonly style: 'light' | 'dark';
}
type Wishes = Partial<Record<StatusBarSurface, readonly Wish[]>>;

const useWishes = create<{ wishes: Wishes }>(() => ({ wishes: {} }));
let nextOwner = 1;

/**
 * Each screen has its own wish (D117). The tabs are one place for several screens, all mounted at
 * launch by the native tab bar (the garden, then the profile): while one case was shared, the
 * profile, behind, asked for nothing and so erased the garden's « light »; the time and the
 * battery stayed dark on the night sky in the app people have, though each screen alone was
 * right. Asking nothing now only takes back one's own wish; the place follows the last screen
 * that asked, which is the one that came in front.
 */
function setWish(surface: StatusBarSurface, owner: number, style: 'light' | 'dark' | null): void {
  useWishes.setState(({ wishes }) => {
    const asked = wishes[surface] ?? [];
    const own = asked.find((wish) => wish.owner === owner);
    if (style === null && own === undefined) return { wishes };
    if (style !== null && own?.style === style) return { wishes };
    const others = asked.filter((wish) => wish.owner !== owner);
    const next = style === null ? others : [...others, { owner, style }];
    if (next.length > 0) return { wishes: { ...wishes, [surface]: next } };
    const { [surface]: _left, ...rest } = wishes;
    return { wishes: rest };
  });
}

function styleOf(wishes: Wishes, surface: StatusBarSurface): StatusBarStyle {
  const asked = wishes[surface];
  return asked?.[asked.length - 1]?.style ?? 'auto';
}

/**
 * The style of the status bar while this screen is there; null asks nothing (the screen is not in
 * front, the phone decides, or another screen of the same place does). Pure state: no navigation
 * needed, so screens stay testable alone.
 */
export function useStatusBarStyle(surface: StatusBarSurface, style: 'light' | 'dark' | null): void {
  const owner = useRef(0);
  useEffect(() => {
    if (owner.current === 0) {
      owner.current = nextOwner;
      nextOwner += 1;
    }
    const self = owner.current;
    setWish(surface, self, style);
    return () => setWish(surface, self, null);
  }, [surface, style]);
}

/** The style the screens at `surface` asked for, for its `statusBarStyle` option. */
export function useStatusBarStyleOf(surface: StatusBarSurface): StatusBarStyle {
  return useWishes((state) => styleOf(state.wishes, surface));
}

/** The same, read once outside React (tests). */
export function currentStatusBarStyle(surface: StatusBarSurface): StatusBarStyle {
  return styleOf(useWishes.getState().wishes, surface);
}

/** The tab bar matches the status bar: dark under light text (a night sky), light under dark. */
export function tabBarColorSchemeOf(style: StatusBarStyle): TabBarColorScheme {
  if (style === 'light') return 'dark';
  if (style === 'dark') return 'light';
  return 'inherit';
}

/**
 * The ink of the words and symbols of a bar laid over a sky (the introduction opened again from
 * the settings): light where the status bar is light, over a dark top; the page's own `ink`
 * elsewhere. Monochrome, like the system's words on glass (liquid-glass.md: darker over light
 * content, lighter over dark), never the app's green, which fell to 1.06:1 on the dawn.
 */
export function barInkOf(style: StatusBarStyle, pageInk: string): string {
  return style === 'light' ? onNightSkyColors.ink : pageInk;
}
