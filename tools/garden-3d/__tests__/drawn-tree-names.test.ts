/**
 * The name of a tree is the name of the tree that is drawn (D118). The app says « Un grenadier
 * pousse » from the species of the catalogue; the 3D garden draws, for the element `tree-n`, the
 * model of the role `tree.<species>` of its layout (tools/garden-3d/source/layout.json, baked into
 * assets/models/garden/level-1). Both must stay the same, for every person and every khatma: until
 * D118 the catalogue started its cycle of species at a different tree for five people out of six
 * (D9), and named a date palm under a pomegranate tree.
 */
import {
  GARDEN_CATALOG,
  GARDEN_THEME_IDS,
  catalogForVariant,
  gardenVariant,
  isTreeKind,
} from '@/domain/garden';

interface Layout {
  catalogue: { hizb: number; id: string; kind: string }[];
  items: { element: string | null; role: string }[];
}

// The project compiles without Node's type definitions: the two functions needed are typed here.
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

const layout = JSON.parse(
  readFileSync(resolve(expect.getState().testPath ?? '', '../../source/layout.json'), 'utf8'),
) as Layout;

/** The species the garden of level 1 draws for each tree: the role of its item, by element. */
function drawnSpecies(): Map<string, string> {
  const drawn = new Map<string, string>();
  for (const item of layout.items) {
    if (item.element === null || !item.element.startsWith('tree-')) continue;
    expect(item.role).toMatch(/^tree\./);
    expect(drawn.has(item.element)).toBe(false);
    drawn.set(item.element, item.role.slice('tree.'.length));
  }
  return drawn;
}

const trees = (catalog: readonly { id: string; kind: string }[]) =>
  catalog.filter((element) => isTreeKind(element.kind as never));

describe('the level-1 garden draws the species the catalogue names', () => {
  it('has the same 60 steps, in the same order, as the catalogue of the app', () => {
    expect(layout.catalogue.map(({ hizb, id, kind }) => ({ hizb, id, kind }))).toEqual(
      GARDEN_CATALOG.map(({ hizb, id, kind }) => ({ hizb, id, kind })),
    );
  });

  it('draws each of the 30 trees with the model of its own species', () => {
    const drawn = drawnSpecies();
    expect(drawn.size).toBe(30);
    expect([...drawn.entries()]).toEqual(trees(GARDEN_CATALOG).map((tree) => [tree.id, tree.kind]));
  });

  it('starts with a pomegranate tree: « Un grenadier pousse » at the first tree', () => {
    expect(trees(GARDEN_CATALOG)[0]).toMatchObject({ hizb: 2, id: 'tree-1', kind: 'pomegranate' });
    expect(drawnSpecies().get('tree-1')).toBe('pomegranate');
  });
});

describe('every person and every khatma is told the tree that is drawn', () => {
  // The seeds of one person go through every shift the catalogue used to have (`seed % 6`).
  const SEEDS = [0, 1, 2, 3, 4, 5, 6, 31, 12345, 4_294_967_295, 9_007_199_254_740_991];
  const CYCLES = [1, 2, 3, 4, 5, 6, 7, 12];

  it.each(SEEDS)('with the user seed %i, in all the khatmas', (seed) => {
    const drawn = drawnSpecies();
    for (const cycle of CYCLES) {
      const named = trees(catalogForVariant(gardenVariant(cycle, seed)));
      expect(named.map((tree) => [tree.id, tree.kind])).toEqual([...drawn.entries()]);
    }
  });

  it('does so with all the themes, whatever the variant', () => {
    expect(GARDEN_THEME_IDS.length).toBeGreaterThan(1);
    for (const seed of SEEDS) {
      for (const cycle of CYCLES) {
        expect(catalogForVariant(gardenVariant(cycle, seed))).toEqual(GARDEN_CATALOG);
      }
    }
  });
});
