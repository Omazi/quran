import { useCallback, useMemo, useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent, type LayoutRectangle } from 'react-native';

import type { ScreenBox, SkyChrome } from '@/features/home';
import { getWritingDirection } from '@/ui';

import {
  profileHeadVeil,
  profileSkyBodyCentre,
  type ProfileHeadLayout,
  type ProfileHeadVeil,
} from './profile-sky';

export interface ProfileHeadSky {
  onHeadLayout: (event: LayoutChangeEvent) => void;
  onWordsLayout: (event: LayoutChangeEvent) => void;
  onNameLayout: (event: LayoutChangeEvent) => void;
  onLevelLayout: (event: LayoutChangeEvent) => void;
  /** Where the sun or the moon stands; undefined until the words are measured. */
  centre: { x: number; y: number } | undefined;
  /** The veil behind the words; null until they are measured. */
  veil: ProfileHeadVeil | null;
}

/**
 * The head's sky, from its measured layout (D137): the light's place by the home's rule, and the
 * veil that keeps the words readable. `skyTop`: where the head's gradient starts, above the head.
 * `page`: the device's page colour, which the gradient ends on. Nothing until the head, its words
 * and its name are laid out: the light never shows where it would not stay (as on the home).
 */
export function useProfileHeadSky(
  chrome: SkyChrome,
  page: string,
  skyTop: number,
  hasLevel: boolean,
): ProfileHeadSky {
  const { width: viewWidth } = useWindowDimensions();
  const [headHeight, setHeadHeight] = useState<number | null>(null);
  const [words, setWords] = useState<LayoutRectangle | null>(null);
  const [name, setName] = useState<LayoutRectangle | null>(null);
  const [level, setLevel] = useState<LayoutRectangle | null>(null);
  const onHeadLayout = useCallback(
    (event: LayoutChangeEvent) => setHeadHeight(event.nativeEvent.layout.height),
    [],
  );
  const onWordsLayout = useCallback(
    (event: LayoutChangeEvent) => setWords(event.nativeEvent.layout),
    [],
  );
  const onNameLayout = useCallback(
    (event: LayoutChangeEvent) => setName(event.nativeEvent.layout),
    [],
  );
  const onLevelLayout = useCallback(
    (event: LayoutChangeEvent) => setLevel(event.nativeEvent.layout),
    [],
  );
  const layout = useMemo<ProfileHeadLayout | null>(() => {
    if (headHeight === null || words === null || name === null) return null;
    if (hasLevel && level === null) return null;
    // The name and the level are laid out in the words' box; the head's points are wanted.
    const inHead = (box: LayoutRectangle): ScreenBox => ({
      left: words.x + box.x,
      right: words.x + box.x + box.width,
      top: words.y + box.y,
      bottom: words.y + box.y + box.height,
    });
    return {
      viewWidth,
      isRightToLeft: getWritingDirection() === 'rtl',
      skyTop,
      skyHeight: headHeight - skyTop,
      name: inHead(name),
      level: hasLevel && level !== null ? inHead(level) : null,
    };
  }, [headHeight, words, name, level, hasLevel, viewWidth, skyTop]);
  const centre = useMemo(
    () => (layout === null ? undefined : profileSkyBodyCentre(layout)),
    [layout],
  );
  const veil = useMemo(
    () =>
      layout === null || centre === undefined
        ? null
        : profileHeadVeil(chrome, page, layout, centre),
    [chrome, page, layout, centre],
  );
  return { onHeadLayout, onWordsLayout, onNameLayout, onLevelLayout, centre, veil };
}
