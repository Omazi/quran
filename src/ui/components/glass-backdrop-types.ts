import type { GlassTone } from '../tokens';

/** What the glass under a piece floating over a scene is drawn from. */
export interface GlassBackdropProps {
  /** The appearance of the glass: night values over a night sky, whatever the device's. */
  appearance: 'light' | 'dark';
  /** The corner radius of the piece. */
  radius: number;
  /** The opacity of the tint where the app draws the glass itself (`glassVeilMinimum`). */
  veil: number;
  /**
   * `sky` (default): the glass of the appearance. `night`: over the night sky; `deep`: over the
   * deep water, where the app listens (ui-award `.glass.night`, `.glass.deep`; D88).
   */
  tone?: GlassTone;
}
