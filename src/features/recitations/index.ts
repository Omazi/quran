/**
 * « Écouter » in the reader (D103, docs/specs/recitations.md): the choice of a reciter, the
 * listening bar, the player, « Répéter pour mémoriser », the downloads and the lock screen, on the
 * heart of D102 (src/domain/audio, src/data/audio). Behind the flag `recitations`.
 */
export { isRecitationsEnabled } from '@/data/audio';
export { ListenSheetScreen, type ListenSheetScreenProps } from './listen-sheet-screen';
export { isListenView, listenHref, type ListenView } from './listen-href';
export { listeningPreview } from './listening-preview';
export {
  isSessionActive,
  type RecitationController,
  type RecitationSnapshot,
} from './recitation-controller';
export {
  recitationController,
  replaceRecitationController,
  useRecitationSnapshot,
} from './shared-controller';
export {
  useReaderRecitation,
  type ReaderRecitation,
  type ReaderRecitationInput,
} from './use-reader-recitation';
