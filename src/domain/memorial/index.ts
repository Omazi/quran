/**
 * Public API of the memorial khatma module ("Lire pour un défunt", D59): relatives share the 60
 * hizb of a khatma read for a person who has died, a garden grows with the pages and never fades.
 * Pure functions: the day, the mushaf's hizb ranges and the reader are handed in. Everything else
 * in this folder is private. Mockup: docs/design/lire-pour-un-defunt (branch work/defunt-mockup).
 */
export { MEMORIAL_CONFIG } from './config';
export { MemorialRefusalError, type MemorialRefusal } from './errors';
export {
  createMemorialKhatma,
  isShareDone,
  joinMemorialKhatma,
  normalizeMemorialName,
  recordMemorialPage,
  takeHizb,
  takeJuz,
  type MemorialPageRead,
  type NewMemorialKhatma,
} from './memorial';
export {
  completionOf,
  hizbCellsOf,
  juzCellsOf,
  memorialGardenStep,
  memorialProgressOf,
  myPartsOf,
  readersWhoReadOn,
} from './progress';
export {
  MEMORIAL_STORAGE_VERSION,
  parseMemorialKhatmas,
  serializeMemorialKhatmas,
} from './storage';
export type {
  HizbCell,
  HizbRanges,
  HizbShare,
  JuzCell,
  MemorialCompletion,
  MemorialKhatma,
  MemorialProgress,
  MemorialReader,
  MyPart,
  PartCell,
  PartStatus,
  ReaderId,
} from './types';
