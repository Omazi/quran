/**
 * The one door to the preview of the garden's portrait (`dev-preview/`), for the web photographs
 * next to the mockup. Open in development (`__DEV__`) and in a build made with
 * `EXPO_PUBLIC_STATE_PREVIEW=1` (as src/features/home/state-preview.ts): the condition stays
 * written next to the `require`, so that a published bundle loses the whole branch.
 */
type Preview = typeof import('./dev-preview/portrait-preview');

export const portraitPreview: Preview | null =
  __DEV__ || process.env.EXPO_PUBLIC_STATE_PREVIEW === '1'
    ? // A conditional `require` is the only form the bundler can leave out; it has no type of its own.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./dev-preview/portrait-preview') as Preview)
    : null;
