import { foregroundStyle } from '@expo/ui/swift-ui/modifiers';

import { useColors } from '../../use-colors';
import { useGroupedListAppearance } from '../grouped-list-scope';

/** The system's own label levels, which adapt to their context (labels.md › Best practices). */
const SECONDARY = foregroundStyle({ type: 'hierarchical', style: 'secondary' });
const TERTIARY = foregroundStyle({ type: 'hierarchical', style: 'tertiary' });

export interface ListInk {
  /** A group's title, a value, a second line under a label. */
  readonly secondary: ReturnType<typeof foregroundStyle>;
  /** The note under a group. */
  readonly note: ReturnType<typeof foregroundStyle>;
  /** A glyph that says nothing on its own: the disclosure chevron. */
  readonly faint: ReturnType<typeof foregroundStyle>;
}

/**
 * The inks of the words around the rows of a list. In the system appearance, the system's own
 * levels. In the garden appearance, on the app's warm paper, the app's three levels (D106): the
 * system's grey is made for its white and grey grounds and falls to 3.3:1 on the paper, and it is
 * cold beside a warm ink (couleurs.md, « Gris du système dans Réglages »; SKILLS.md, deviation).
 */
export function useListInk(): ListInk {
  const colors = useColors();
  if (useGroupedListAppearance() !== 'garden') {
    return { secondary: SECONDARY, note: SECONDARY, faint: TERTIARY };
  }
  return {
    secondary: foregroundStyle(colors.ink2),
    note: foregroundStyle(colors.ink3),
    faint: foregroundStyle(colors.inkFaint),
  };
}
