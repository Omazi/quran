import { Image, type ImageContentFit } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import { notePictureMounted } from '../intro-pictures';

/**
 * A garden picture of the introduction (intro-pictures.ts): decorative, drawn at once (no
 * transition), kept in expo-image's memory cache while the introduction lasts (the onboarding
 * screen empties it when it goes), and counted for the session journal while it is mounted (D66).
 */
export function IntroPicture({
  asset,
  contentFit = 'fill',
}: {
  asset: number;
  contentFit?: ImageContentFit;
}) {
  useEffect(() => notePictureMounted(asset), [asset]);
  return (
    <Image
      source={asset}
      style={StyleSheet.absoluteFill}
      contentFit={contentFit}
      accessible={false}
      cachePolicy="memory"
      transition={null}
    />
  );
}
