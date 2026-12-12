import * as Font from 'expo-font';
import { useEffect, useState } from 'react';

import type { ReaderScript } from '@/store';
import { fontFamily, simpleScriptFont } from '@/ui';
// The index exports the names of these styles only; listening reads its tokens the same way.
import { quranTextStyles } from '@/ui/tokens';

import { useQuranFont, type QuranFontStatus } from './use-quran-font';

/** The font of the simple (imla'i) script (D41), by its token. */
export const SIMPLE_SCRIPT_FONT_FAMILY = fontFamily.quranSimple;

/**
 * The font of the end-of-verse mark, in both scripts: Amiri Quran draws its ornament around the
 * number (audit A à Z, défaut 26: the simple script had ornate brackets, the Uthmani a circle).
 * Amiri Quran is loaded at launch (`appFonts`), so the simple script never waits for it.
 */
export const VERSE_MARK_FONT_FAMILY = fontFamily.quran;

/** The text style of each script in the scroll, at the default text size. */
export type ScriptTextStyle = (typeof quranTextStyles)['mushafPage' | 'mushafPageSimple'];

/**
 * The text of a sheet of the mushaf (D148, « la page reliée »): the Uthmani text in Amiri Quran at
 * 19.5 points on a 49-point line (`quranTextStyles.mushafPage`), the proportion of a printed
 * mushaf between the rules of its frame; the simple script in its own token, in the same
 * proportion to it as before (`mushafPageSimple`). Both follow the Title 1 ramp of Dynamic Type
 * (D53) and the reader's « Aa ».
 */
export function scriptTextStyle(script: ReaderScript): ScriptTextStyle {
  return script === 'uthmani' ? quranTextStyles.mushafPage : quranTextStyles.mushafPageSimple;
}

function useSimpleScriptFont(isWanted: boolean): QuranFontStatus {
  const [status, setStatus] = useState<QuranFontStatus>(() =>
    Font.isLoaded(SIMPLE_SCRIPT_FONT_FAMILY) ? 'ready' : 'loading',
  );
  useEffect(() => {
    if (!isWanted || status !== 'loading') return;
    let isCurrent = true;
    Font.loadAsync(simpleScriptFont).then(
      () => {
        if (isCurrent) setStatus(Font.isLoaded(SIMPLE_SCRIPT_FONT_FAMILY) ? 'ready' : 'failed');
      },
      (error: unknown) => {
        console.error('The font of the simple script could not be loaded.', error);
        if (isCurrent) setStatus('failed');
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [isWanted, status]);
  return status;
}

/**
 * Whether the font of the script shown can be used. The Quran text is never drawn in another font
 * (spec, "Exigence absolue"): the screen waits for it, and says so if it cannot be loaded.
 */
export function useScriptFont(script: ReaderScript): QuranFontStatus {
  const uthmani = useQuranFont();
  const simple = useSimpleScriptFont(script === 'imlaei');
  return script === 'uthmani' ? uthmani : simple;
}
