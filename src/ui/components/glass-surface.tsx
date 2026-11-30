import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radius as radii, type GlassTone } from '../tokens';
import { useElevation } from '../use-colors';
import { GlassBackdrop } from './glass-backdrop';

export interface GlassSurfaceProps extends Pick<ViewProps, 'accessible' | 'accessibilityLabel'> {
  /** The appearance of the glass and of what is on it: the night values over a night sky. */
  appearance: 'light' | 'dark';
  /**
   * `capsule`: a chip over the sky; `panel`: the panel at the bottom of the home garden; `sheet`:
   * the panel of the account flow (docs/design/compte, corners of 38).
   */
  /** `dock`: the shorter panel of the home garden (v3, `.hm-panel`: radius 32). */
  /** `callout`: the label pinned to the growing plant (home design B: radius 12). */
  /** `card`: a card over a sky (the first launch's group week and shared khatma: radius `m`). */
  shape: 'capsule' | 'panel' | 'dock' | 'sheet' | 'callout' | 'card';
  /**
   * The opacity of the tint where the app draws the glass itself, chosen for the contrast of the
   * words on it over the sky of the hour (`glassVeilMinimum`).
   */
  veil: number;
  /**
   * `sky` (default): the glass of `appearance`. `night`: over the night sky; `deep`: over the deep
   * water (ui-award `.glass.night`, `.glass.deep`; D88). Both are dark, whatever the phone's
   * appearance: give them `appearance="dark"` and dark words.
   */
  tone?: GlassTone;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * A piece that floats over the home garden, on glass (maquette-wow, validated 27 November 2026;
 * liquid-glass.md › Where the material belongs: the functional layer over content). The glass is
 * the system's where it exists (`GlassBackdrop`), the app's elsewhere; the lit rim along its top
 * and the soft shadow that lifts it are the app's everywhere (ui-award `.glass`, D88). It never
 * takes the touches
 * of what is under it, and adds no hit area: its children keep their own 44-point targets.
 */
export function GlassSurface({
  appearance,
  shape,
  veil,
  tone = 'sky',
  children,
  style,
  testID,
  ...accessibility
}: GlassSurfaceProps) {
  const shadow = useElevation(GLASS_SHADOW[tone]);
  const cornerRadius =
    shape === 'panel'
      ? radii.glassPanel
      : shape === 'dock'
        ? radii.homeDock
        : shape === 'sheet'
          ? radii.accountPanel
          : shape === 'callout'
            ? radii.homeCallout
            : shape === 'card'
              ? radii.m
              : radii.full;
  return (
    <View
      style={[styles.surface, { borderRadius: cornerRadius, boxShadow: shadow }, style]}
      testID={testID}
      {...accessibility}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <GlassBackdrop appearance={appearance} radius={cornerRadius} veil={veil} tone={tone} />
      </View>
      {children}
    </View>
  );
}

/** The shadow under each glass (`elevation`). */
export const GLASS_SHADOW = { sky: 'glass', night: 'glassNight', deep: 'glassDeep' } as const;

const styles = StyleSheet.create({
  surface: { position: 'relative' },
});
