/** The names of the level-1 pictures shipped with the app, without loading any image. */
import type { GardenImageNames } from '@/features/garden';

import { listNames, repoPath } from './node-files';

const names = (folder: string) =>
  new Set(
    listNames(repoPath('assets/images/garden/level-1', folder)).map((file) =>
      file.replace(/\.webp$/, ''),
    ),
  );

export const SHIPPED_GARDEN_IMAGES_FOR_TESTS: GardenImageNames = {
  base: names('base'),
  water: names('water'),
};
