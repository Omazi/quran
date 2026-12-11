/**
 * The page of the reader holds its light (D146, validated mockup `lecteur-v2`, planche 1): a wide
 * warm halo over the reading line and a hair of shade at the edges, so the paper stops being flat
 * and the word recited can lie *in* a light. And the water thread of the margin falls quiet on
 * the mushaf's page — the same water at 46 %, without its glow — while it keeps its full colour
 * everywhere else in the app.
 */
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { createThreadStore, ThreadStoreContext } from '@/features/reader/thread-store';
import { PageThreadView } from '@/features/reader/page-thread-view';
import { backdropGradients, palette, readerShapes } from '@/ui/tokens';

const styleOfTestId = (testID: string) =>
  StyleSheet.flatten(
    screen.getByTestId(testID, { includeHiddenElements: true }).props.style,
  ) as Record<string, unknown>;

describe('the light the page holds', () => {
  it('writes the halo and the shade of the mockup, in both appearances', () => {
    for (const appearance of ['light', 'dark'] as const) {
      const glow = backdropGradients.readerPageGlow[appearance];
      const edge = backdropGradients.readerPageEdge[appearance];
      // Three stops for the halo (its heart, its middle, its edge), two for the shade.
      expect(glow).toHaveLength(3);
      expect(edge).toHaveLength(2);
      // The shade is nothing until past the middle of the screen: a hair at the edges only.
      expect(edge[0]![0]).toBeGreaterThanOrEqual(0.5);
    }
    // Wide and high up, over the reading line; the shade a wider ellipse, lower.
    expect(readerShapes.pageGlow).toEqual({
      radii: { x: 1.18, y: 0.44 },
      centre: { x: 0.5, y: 0.27 },
    });
    expect(readerShapes.pageEdgeShade.radii.x).toBeGreaterThan(readerShapes.pageGlow.radii.x);
  });
});

describe('the water thread on the mushaf’s page', () => {
  const store = createThreadStore(() => ({ kind: 'filling', share: 0.4 }));

  it('takes the quiet water and no glow at all', async () => {
    await render(
      <ThreadStoreContext.Provider value={store}>
        <PageThreadView page={3} />
      </ThreadStoreContext.Provider>,
    );
    const track = styleOfTestId('page-thread-3');
    const fill = styleOfTestId('page-thread-3-fill');
    const bead = styleOfTestId('page-thread-3-bead');
    expect(track.backgroundColor).toBe(palette.threadTrackOnPage.light);
    expect(fill.backgroundColor).toBe(palette.threadOnPage.light);
    expect(bead.backgroundColor).toBe(palette.threadOnPage.light);
    // No glow and no gradient beside the Quran (D146): the thread informs, it does not call out.
    expect(fill.boxShadow).toBeUndefined();
    expect(fill.backgroundImage).toBeUndefined();
    expect(bead.boxShadow).toBeUndefined();
  });

  it('keeps the full water for the rest of the app', () => {
    expect(palette.waterFill.light).not.toBe(palette.threadOnPage.light);
  });
});
