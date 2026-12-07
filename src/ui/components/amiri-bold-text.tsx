import { useMemo, type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { amiriBoldRoomStyle } from '../ink-centre';
import { fontFamily } from '../tokens';

export interface AmiriBoldTextProps extends Omit<TextProps, 'style' | 'children'> {
  /** Size in points, as the token gives it (or already multiplied, with `allowFontScaling={false}`). */
  fontSize: number;
  /** The line of the mockup; left out, the font's own line (1.758 em). */
  lineHeight?: number;
  /** Colour, alignment, margins, a transform: everything but the font and its line. */
  style?: StyleProp<TextStyle>;
  children: ReactNode;
}

/**
 * The one way the app sets a text in Amiri Bold (`fontFamily.quranTitle`, D123): a surah's name in
 * gold, a reciter's name, a dua. Its line keeps the mockup's height; the frame takes the room the
 * furthest ink of these texts needs above the first line and under the last one
 * (`amiriBoldRoomStyle`), and gives it back as a negative margin, so nothing around it moves. On
 * iOS a line shorter than the font loses the top of the font's box, and a text view draws nothing
 * outside its frame: without this room, the hamza of « الأنفال » or the madda of « آل عمران » were
 * cut (simulator, 6 December 2026). Typography skill, Rule 2: the system gives tall scripts their
 * leading; here the mockup's leading stays and the letters get their room. On iOS, where such a
 * line puts the letters higher than the web, they move down to the mockup's place (D127). The room
 * follows the person's text size (`fontScale`), unless the text does not
 * (`allowFontScaling={false}`). The four Arabic titles of `AppText` get the same room and place
 * (`useAmiriBoldRoom`). It reads right to left and is heard in Arabic.
 */
export function AmiriBoldText({
  fontSize,
  lineHeight,
  style,
  children,
  allowFontScaling,
  ...textProps
}: AmiriBoldTextProps) {
  const roomStyle = useAmiriBoldRoom(fontSize, lineHeight, allowFontScaling !== false, style);
  return (
    <Text
      accessibilityLanguage="ar"
      allowFontScaling={allowFontScaling}
      {...textProps}
      style={[
        styles.text,
        { fontFamily: fontFamily.quranTitle, fontSize, lineHeight },
        style,
        roomStyle,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { writingDirection: 'rtl' },
});

/**
 * The style that gives a text in Amiri Bold the room of its ink (`amiriBoldRoomStyle`), added to
 * the margins and paddings the caller gives, which are kept. `scales`: the text follows the
 * person's text size, and its room with it. Used by `AmiriBoldText` and by the Arabic titles of
 * `AppText` (D125); `lineHeight` undefined is the font's own line. On iOS a text on a line shorter
 * than the font also moves down to where the mockup (the web) puts it (D127): the one place where
 * that happens for every text in Amiri Bold.
 */
export function useAmiriBoldRoom(
  fontSize: number,
  lineHeight: number | undefined,
  scales: boolean,
  style?: StyleProp<TextStyle>,
): Pick<TextStyle, 'paddingTop' | 'paddingBottom' | 'marginTop' | 'marginBottom'> {
  const { fontScale } = useWindowDimensions();
  const scale = scales ? fontScale : 1;
  const room = useMemo(
    () => amiriBoldRoomStyle(fontSize, lineHeight, scale, Platform.OS),
    [fontSize, lineHeight, scale],
  );
  const own = StyleSheet.flatten(style) ?? {};
  return {
    paddingTop: Number(own.paddingTop ?? own.paddingVertical ?? own.padding ?? 0) + room.paddingTop,
    paddingBottom:
      Number(own.paddingBottom ?? own.paddingVertical ?? own.padding ?? 0) + room.paddingBottom,
    marginTop: Number(own.marginTop ?? own.marginVertical ?? own.margin ?? 0) + room.marginTop,
    marginBottom:
      Number(own.marginBottom ?? own.marginVertical ?? own.margin ?? 0) + room.marginBottom,
  };
}
