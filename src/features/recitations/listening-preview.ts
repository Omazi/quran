/**
 * The one door to the states of « Écouter » for the photographs (`dev-preview/`), as the verse
 * sheet's (D99): open in development (`__DEV__`) and in a build made with
 * `EXPO_PUBLIC_STATE_PREVIEW=1`; the condition stays next to the `require`, so that a published
 * bundle loses the whole branch. Even open, it is used only when the address asks for it.
 */
type Preview = typeof import('./dev-preview/sample-listening');

export const listeningPreview: Preview | null =
  __DEV__ || process.env.EXPO_PUBLIC_STATE_PREVIEW === '1'
    ? // A conditional `require` is the only form the bundler can leave out; it has no type of its own.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./dev-preview/sample-listening') as Preview)
    : null;
