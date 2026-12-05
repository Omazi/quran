/**
 * The first tree of the garden, read from the catalogue: the tests that watch a tree grow take it
 * from here, so that they follow the order of the first elements (hizb 2 since D116, hizb 5
 * before).
 */
import { GARDEN_CATALOG, isTreeKind } from '@/domain/garden';

const firstTree = GARDEN_CATALOG.find((element) => isTreeKind(element.kind));
if (firstTree === undefined) throw new Error('The catalogue has no tree.');

/** The hizb whose element is the first tree. */
export const FIRST_TREE_HIZB = firstTree.hizb;
/** The elements a garden counts while its first tree grows: every element before it. */
export const BEFORE_FIRST_TREE = FIRST_TREE_HIZB - 1;
