import type { LevelStep } from '@/domain/levels';

/**
 * A garden's node on the path of « Mes jardins » (audit A to Z, board `10-mes-jardins`, D109): the
 * gold star of a khatma completed, the water bead of the garden in progress, a small ring for a
 * garden to come.
 */
export type PathNode = 'done' | 'now' | 'ahead';

/**
 * A half of the channel between two nodes, as it is drawn above or below a node: nothing (the two
 * ends of the path), gold between two khatmas completed, gold turning to water on the way to the
 * garden in progress (`.rail i`: gold, then water from 70 %), water when no khatma is completed
 * yet, the empty channel towards the gardens to come.
 */
export type PathLine = 'none' | 'gold' | 'goldToWater' | 'water' | 'track';

export interface PathMark {
  readonly node: PathNode;
  /** The half of the channel from the node before to this one. */
  readonly above: PathLine;
  /** The half of the channel from this node to the next. */
  readonly below: PathLine;
}

function nodeOf(step: LevelStep): PathNode {
  if (step.status === 'completed') return 'done';
  if (step.status === 'current') return 'now';
  return 'ahead';
}

/** The two halves of the channel between a node and the next one. */
function channelBetween(from: PathNode, to: PathNode): { below: PathLine; above: PathLine } {
  if (to === 'done') return { below: 'gold', above: 'gold' };
  if (to === 'now') {
    return from === 'done'
      ? { below: 'gold', above: 'goldToWater' }
      : { below: 'water', above: 'water' };
  }
  return { below: 'track', above: 'track' };
}

/**
 * The marks of the path, one per garden, in the order of the levels: the fil d'eau that links the
 * seven gardens (D88), gold for what is completed, water for what grows. A decoration beside the
 * words of each garden, which say the same thing (accessibility.md › Vision: never colour alone).
 */
export function pathMarksOf(steps: readonly LevelStep[]): PathMark[] {
  if (steps.length === 0) {
    throw new RangeError('The path of the gardens needs at least one garden.');
  }
  const nodes = steps.map(nodeOf);
  return nodes.map((node, index) => {
    const before = nodes[index - 1];
    const after = nodes[index + 1];
    return {
      node,
      above: before === undefined ? 'none' : channelBetween(before, node).above,
      below: after === undefined ? 'none' : channelBetween(node, after).below,
    };
  });
}
