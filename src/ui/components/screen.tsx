import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import type { ColorRole } from '../tokens';
import { useColors, useColorValues } from '../use-colors';
import { EdgeVeil } from './edge-veil';

/**
 * `background` for an ordinary screen, `groupedBackground` when the screen shows a grouped list
 * (color.md › Mobile), `paper` for the mushaf page only; `canvas`, the ground of the validated
 * mockups under the cards of a tab, and `pageGround`, their warm ground around the mushaf page
 * (deviation 80).
 */
export type ScreenBackground = Extract<
  ColorRole,
  'background' | 'groupedBackground' | 'paper' | 'canvas' | 'pageGround'
>;

export interface ScreenProps {
  children: ReactNode;
  background?: ScreenBackground;
  /**
   * Safe-area edges to keep clear (layout.md › Guides and safe areas). Defaults to all four, or
   * to the two sides on iOS when the screen scrolls.
   */
  edges?: readonly Edge[];
  /**
   * Lets the content scroll vertically, so that it stays reachable at the largest text sizes
   * (layout.md › Adaptability). On iOS the content then passes under the bars, which keep their
   * material and scroll edge effect, and rests clear of them (layout.md › Visual hierarchy).
   * Leave it off when the content scrolls by itself, as a grouped list does.
   */
  scroll?: boolean;
  /**
   * The content is a grouped list, which scrolls by itself. On iOS it passes under the bars and
   * insets itself for them, as a scroll view does: the screen then keeps clear of the sides only.
   * With the top and bottom edges as well, the bars were counted twice (a band above the first
   * group, the last note cut above the home indicator).
   */
  hasScrollingList?: boolean;
  /**
   * The screen is a tab, under the floating tab bar: a veil of its own ground lies over its foot,
   * so that what scrolls dies out before it passes under the glass (D106, `EdgeVeil`).
   */
  isUnderTabBar?: boolean;
  testID?: string;
}

const ALL_EDGES: readonly Edge[] = ['top', 'right', 'bottom', 'left'];
const SIDE_EDGES: readonly Edge[] = ['right', 'left'];

/** Root of every screen: the system background and the safe areas. */
export function Screen({
  children,
  background = 'background',
  edges,
  scroll = false,
  hasScrollingList = false,
  isUnderTabBar = false,
  testID,
}: ScreenProps) {
  const colors = useColors();
  // A gradient takes a plain colour, not the system's dynamic one: the app's grounds have one.
  const values = useColorValues();
  const groundValue = background in values ? values[background as keyof typeof values] : undefined;
  const backgroundColor = colors[background];
  // Only iOS can inset a scroll view for the bars by itself; elsewhere the safe area does it.
  const scrollsUnderBars = (scroll || hasScrollingList) && Platform.OS === 'ios';
  return (
    <SafeAreaView
      edges={edges ?? (scrollsUnderBars ? SIDE_EDGES : ALL_EDGES)}
      style={[styles.screen, { backgroundColor }]}
      testID={testID}
    >
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.scrollContent}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
      {isUnderTabBar && groundValue !== undefined ? (
        <EdgeVeil bar="tabBar" color={groundValue} testID={`${testID ?? 'screen'}-tab-veil`} />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { flexGrow: 1 },
});
