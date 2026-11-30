import { StyleSheet, View } from 'react-native';

import { glassTones, layout, type GlassTone } from '../tokens';
import { useColorValues } from '../use-colors';

/** `#rrggbb` at an opacity, as `rgba()`. */
export function veilColor(hex: string, alpha: number): string {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16);
  return `rgba(${channel(1)}, ${channel(3)}, ${channel(5)}, ${Math.min(1, Math.max(0, alpha))})`;
}

/** The colours of a glass: its roles for the sky's glass, its own for the night's and the deep's. */
export function useGlassLook(appearance: 'light' | 'dark', tone: GlassTone = 'sky') {
  const colors = useColorValues(appearance);
  if (tone !== 'sky') return glassTones[tone];
  return {
    veil: colors.glassVeil,
    veilLeast: 0,
    opaque: colors.glassOpaque,
    rim: colors.glassRim,
    edge: colors.glassEdge,
    highlight: colors.glassHighlight,
    ink: colors.glassInk,
    ink2: colors.glassInk2,
    well: colors.glassWell,
  };
}

export interface GlassRimProps {
  appearance: 'light' | 'dark';
  radius: number;
  /** `sky` (default), `night` or `deep` (ui-award `.glass.night`, `.glass.deep`). */
  tone?: GlassTone;
  /**
   * Only the lit line along the top, without the faint edge all around nor the light that falls
   * inside: on the system's Liquid Glass, which draws its own edge and its own light (D88).
   */
  isTopOnly?: boolean;
}

/**
 * The lit rim of the glass (ui-award `.glass`: `inset 0 1px 0.5px var(--glass-rim)` and
 * `inset 0 9px 14px -9px`): a bright line along the top where the light falls, a faint edge all
 * around, and the light inside fading down from the top. A decoration: no touches, nothing heard.
 */
export function GlassRim({ appearance, radius, tone = 'sky', isTopOnly = false }: GlassRimProps) {
  const look = useGlassLook(appearance, tone);
  return (
    <>
      {isTopOnly ? null : (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.edge,
            {
              borderRadius: radius,
              borderColor: look.edge,
              backgroundImage: `linear-gradient(180deg, ${look.highlight} 0%, ${veilColor('#ffffff', 0)} 42%)`,
            },
          ]}
        />
      )}
      <View
        pointerEvents="none"
        testID="glass-lit-rim"
        style={[
          StyleSheet.absoluteFill,
          styles.top,
          { borderRadius: radius, borderTopColor: look.rim },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  edge: { borderWidth: layout.outlineWidth },
  top: { borderTopWidth: layout.litRimWidth },
});
