import Constants from 'expo-constants';

/**
 * The feature flag `verseSheet` of app.json (`expo.extra.features`): true only when it is a real
 * `true`. Off on 3 December 2026 (D99): the texts of the sheet are not in the app yet, and nothing
 * unfinished is shown. Even on, the reader offers the sheet only in a language that has at least
 * one text (`canOpenVerseSheet`).
 */
export function readVerseSheetFlag(extra: unknown): boolean {
  if (typeof extra !== 'object' || extra === null) return false;
  const { features } = extra as { features?: unknown };
  if (typeof features !== 'object' || features === null) return false;
  return (features as { verseSheet?: unknown }).verseSheet === true;
}

/** The flag of this build. */
export function isVerseSheetFlagOn(): boolean {
  return readVerseSheetFlag(Constants.expoConfig?.extra);
}
