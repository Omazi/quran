import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { pieceSizes, radius, spacing } from '../tokens';
import { useColors } from '../use-colors';
import { GlassSurface } from './glass-surface';

export interface GlassSheetPanelProps {
  /** The appearance of the glass and its words: the night values over a night sky. */
  appearance: 'light' | 'dark';
  /** The opacity of the tint where the app draws the glass itself. */
  veil: number;
  /**
   * Runs up to under the status bar (the keyboard is up, or the step needs the room; mockup
   * `.panel.full`). Otherwise the panel sits at the bottom and takes the height of its content.
   */
  isTall: boolean;
  /** Shows the grabber at the top (a step the person can leave by swiping down). */
  hasGrabber?: boolean;
  children: ReactNode;
  testID?: string;
}

/**
 * The one surface of the account flow (docs/design/compte, "Mise en page"): a big glass panel set
 * at the bottom over the garden, 8 points from the edges, corners of 38. It belongs to the
 * functional layer, over the content (liquid-glass.md › Where the material belongs), as a sheet
 * does; the glass is the system's where it exists (`GlassSurface`), opaque with Reduce
 * Transparency. The garden stays visible above it: the account protects that garden.
 */
export function GlassSheetPanel({
  appearance,
  veil,
  isTall,
  hasGrabber = false,
  children,
  testID,
}: GlassSheetPanelProps) {
  const colors = useColors();
  return (
    <GlassSurface
      appearance={appearance}
      shape="sheet"
      veil={veil}
      style={[styles.panel, isTall ? styles.tall : null]}
      testID={testID}
    >
      {hasGrabber ? (
        <View
          style={[styles.grabber, { backgroundColor: colors.dotEmpty }]}
          accessible={false}
          importantForAccessibility="no"
        />
      ) : null}
      <View style={[styles.content, isTall ? styles.tallContent : null]}>{children}</View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  panel: { marginHorizontal: pieceSizes.accountPanelMargin, flexShrink: 1 },
  tall: { flex: 1 },
  grabber: {
    alignSelf: 'center',
    width: pieceSizes.grabberWidth,
    height: pieceSizes.grabberHeight,
    borderRadius: radius.full,
    marginTop: spacing.sm,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  tallContent: { flex: 1 },
});
