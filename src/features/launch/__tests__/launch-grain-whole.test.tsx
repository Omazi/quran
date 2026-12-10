/**
 * D141 — the grain of « la page enluminée » while the gold settles.
 *
 * The page's grain must be whole wherever the paper shows, at every instant, whatever the gold's
 * progress: what hides the gold not yet settled hides a quarter of the page, and the grain must
 * never be part of what it hides. Two ways of losing it are guarded here:
 *
 *  - the grain painted from something the phone has to decode (an image), so that it is not whole
 *    at the first frames;
 *  - anything that paints paper (the cover of the gold above all) painted over the grain, so that
 *    the paper reads flat where the gold has not arrived.
 */
import { render, screen } from '@testing-library/react-native';
import { makeMutable } from 'react-native-reanimated';

import { launchPage } from '@/ui';

import { LaunchOverlay, type LaunchOverlayProps } from '../launch-overlay';
import { CHECK_INSTANTS_MS, NEVER, launchPlan } from '../launch-timeline';

const hidden = { includeHiddenElements: true } as const;
const G = launchPage.grain;

/** The colour as react-native-svg keeps it once rendered: opaque, alpha first. */
const painted = (hex: string) => (0xff000000 + Number.parseInt(hex.slice(1), 16)) >>> 0;

type Node = {
  readonly type: string;
  readonly props: Record<string, unknown>;
  readonly children: readonly Node[] | null;
};

function props(t: number): LaunchOverlayProps {
  return {
    plan: launchPlan('full'),
    isLeaving: false,
    clock: { t: makeMutable(t), readyAt: makeMutable(0), touchAt: makeMutable(NEVER) },
    onLayout: jest.fn(),
    onTouch: jest.fn(),
  };
}

/** Every node of the page, in the order they are painted. */
function painting(): Node[] {
  const out: Node[] = [];
  const walk = (node: Node) => {
    out.push(node);
    for (const child of node.children ?? []) walk(child);
  };
  walk(screen.toJSON() as unknown as Node);
  return out;
}

const fill = (node: Node) => (node.props.fill as { payload?: number } | null)?.payload;
const stroke = (node: Node) => (node.props.stroke as { payload?: number } | null)?.payload;

/** Where a layer starts and ends in the painting order. */
function layer(nodes: Node[], testID: string): { from: number; to: number; nodes: Node[] } {
  const from = nodes.findIndex((node) => node.props.testID === testID);
  expect(from).toBeGreaterThanOrEqual(0);
  const inside: Node[] = [];
  const walk = (node: Node) => {
    inside.push(node);
    for (const child of node.children ?? []) walk(child);
  };
  walk(nodes[from] as Node);
  return { from, to: from + inside.length, nodes: inside };
}

/** While the gold settles (0.05 → 0.45 s), and once it is settled. */
const SETTLING = [60, 150, 250, CHECK_INSTANTS_MS.gold, 440] as const;

describe('the grain of the page, while the gold settles (D141)', () => {
  it.each([...SETTLING, CHECK_INSTANTS_MS.page])(
    'spreads over the whole page at %i ms, never over a part of it',
    async (t) => {
      await render(<LaunchOverlay {...props(t)} />);
      const grain = layer(painting(), 'launch-grain');
      const painted_ = grain.nodes.filter((node) => node.type === 'RNSVGPath');
      expect(painted_).toHaveLength(1);
      const page = painted_[0] as Node;
      const { width, height } = (
        screen.getByTestId('launch-grain', hidden) as unknown as {
          props: { width: number; height: number };
        }
      ).props;
      // The whole screen, with only the water's opening cut out of it.
      expect(page.props.d).toBe(`M0,0H${width}V${height}H0Z`);
    },
  );

  it.each(SETTLING)(
    'is as strong as the paper’s own light at %i ms: the gold’s progress does not weaken it',
    async (t) => {
      await render(<LaunchOverlay {...props(t)} />);
      const nodes = painting();
      const grain = layer(nodes, 'launch-grain').nodes.find(
        (node) => node.type === 'RNSVGPath',
      ) as Node;
      // The paper's lit path: the last full-page path painted before the grain.
      const lit = nodes
        .slice(0, nodes.indexOf(grain))
        .filter((node) => node.type === 'RNSVGPath' && typeof node.props.fillOpacity === 'number')
        .pop() as Node;
      const light = lit.props.fillOpacity as number;
      expect(light).toBeGreaterThan(0);
      expect(grain.props.fillOpacity as number).toBeCloseTo(light * G.fibreOpacity.light, 10);
    },
  );

  it.each(SETTLING)('keeps what hides the gold not yet settled under it at %i ms', async (t) => {
    await render(<LaunchOverlay {...props(t)} />);
    const nodes = painting();
    const cover = layer(nodes, 'launch-gold-cover');
    const grain = layer(nodes, 'launch-grain');
    expect(cover.to).toBeLessThanOrEqual(grain.from);
  });

  it.each(SETTLING)('lets nothing paint paper over it at %i ms', async (t) => {
    await render(<LaunchOverlay {...props(t)} />);
    const nodes = painting();
    const grain = layer(nodes, 'launch-grain');
    const paper = painted(launchPage.paper.light);
    for (const node of nodes.slice(grain.to)) {
      expect(fill(node)).not.toBe(paper);
      // The edge of the water gives the paper back in strokes; it has no width before the drop.
      if (stroke(node) === paper) expect(node.props.strokeWidth).toBe(0);
    }
  });

  it('draws the grain, never decodes it: its fibres are there at the first frame', async () => {
    await render(<LaunchOverlay {...props(SETTLING[0])} />);
    const nodes = painting();
    const grain = layer(nodes, 'launch-grain');
    expect(grain.nodes.filter((node) => node.type === 'RNSVGPattern')).toHaveLength(1);
    expect(grain.nodes.filter((node) => node.type === 'RNSVGLine')).toHaveLength(G.fibreCount);
    expect(nodes.filter((node) => node.type.includes('Image'))).toHaveLength(0);
  });
});
