/**
 * The one door to the example texts of the sheet of a verse (`dev-preview/`), for the web
 * photographs while the real texts are not in the app (D99). Open in development (`__DEV__`) and
 * in a build made with `EXPO_PUBLIC_STATE_PREVIEW=1` (as src/features/home/state-preview.ts): the
 * condition stays written next to the `require`, so that a published bundle loses the whole branch.
 * Even open, it is used only when the address asks for it (`preview=sample`).
 */
type Preview = typeof import('./dev-preview/sample-commentary');

export const verseSheetPreview: Preview | null =
  __DEV__ || process.env.EXPO_PUBLIC_STATE_PREVIEW === '1'
    ? // A conditional `require` is the only form the bundler can leave out; it has no type of its own.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./dev-preview/sample-commentary') as Preview)
    : null;
