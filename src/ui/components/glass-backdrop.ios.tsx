import { Host, RoundedRectangle } from '@expo/ui/swift-ui';
import { foregroundStyle } from '@expo/ui/swift-ui/modifiers';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { StyleSheet, View } from 'react-native';

import { useHighContrast, useReducedTransparency } from '../device-settings';
import type { GlassBackdropProps } from './glass-backdrop-types';
import { GlassRim, useGlassLook } from './glass-rim';

/**
 * Whether the system's Liquid Glass can be drawn: iOS 26 and later, with the API present (some
 * iOS 26 betas lacked it and crashed: expo-glass-effect, Known issues).
 */
function systemGlassIsAvailable(): boolean {
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
}

/**
 * The glass on iOS. From iOS 26, the system's Liquid Glass, regular variant (liquid-glass.md ›
 * Which variant: text on it), in the appearance of the sky (dark over the night sky and the deep
 * water, D88); it handles Reduce Transparency and Increase Contrast by itself, and takes the colour
 * of what is under it (liquid-glass.md › Color on glass: "no inherent color"), so the night's and
 * the deep's glass need no tint. Only the lit line along its top is the app's (ui-award `.glass`,
 * deviation of D88), and it steps aside under Increase Contrast, where the system strengthens its
 * own edge (liquid-glass.md › Review checklist, 5). Before iOS 26, the system's blur material
 * (SwiftUI `.regularMaterial` through Expo UI) under the app's rim. Opaque with Reduce
 * Transparency.
 */
export function GlassBackdrop({ appearance, radius, tone = 'sky' }: GlassBackdropProps) {
  const look = useGlassLook(appearance, tone);
  const isReduced = useReducedTransparency();
  const isHighContrast = useHighContrast();
  const scheme = tone === 'sky' ? appearance : 'dark';
  const shape = { borderRadius: radius };
  if (systemGlassIsAvailable()) {
    return (
      <>
        <GlassView
          glassEffectStyle="regular"
          colorScheme={scheme}
          style={[StyleSheet.absoluteFill, shape]}
        />
        {isHighContrast ? null : (
          <GlassRim appearance={scheme} radius={radius} tone={tone} isTopOnly />
        )}
      </>
    );
  }
  if (isReduced) {
    return <View style={[StyleSheet.absoluteFill, shape, { backgroundColor: look.opaque }]} />;
  }
  return (
    <>
      <Host style={[StyleSheet.absoluteFill, shape]} colorScheme={scheme}>
        <RoundedRectangle
          cornerRadius={Math.min(radius, MAX_SWIFTUI_RADIUS)}
          modifiers={[foregroundStyle({ type: 'material', material: 'regular' })]}
        />
      </Host>
      <GlassRim appearance={scheme} radius={radius} tone={tone} />
    </>
  );
}

/** A capsule's radius (999) is clamped by SwiftUI anyway; a finite one keeps the shape exact. */
const MAX_SWIFTUI_RADIUS = 200;
