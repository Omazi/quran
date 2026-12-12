import type { ReactNode, Ref } from 'react';
import {
  Text,
  useWindowDimensions,
  type HostInstance,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { getWritingDirection } from '../direction';
import {
  appleTextStyles,
  arabicTitleStyle,
  emphasisWeight,
  fixedSizeTextStyles,
  textStyles,
  type glassTones,
  type ArabicTitleStyleName,
  type TextColorRole,
  type TextStyleName,
} from '../tokens';
import { useColors } from '../use-colors';
import { useAmiriBoldRoom } from './amiri-bold-text';

/** Alignment relative to the writing direction: `start` is the right edge in Arabic. */
export type TextAlignment = 'start' | 'center' | 'end';

/**
 * Text size follows the person's setting and cannot be switched off or capped from a feature
 * (typography.md › Supporting Dynamic Type), hence the omitted props.
 */
export interface AppTextProps extends Omit<
  TextProps,
  'allowFontScaling' | 'dynamicTypeRamp' | 'maxFontSizeMultiplier' | 'style'
> {
  /** One of the design system's text styles (D74). Defaults to body. */
  variant?: TextStyleName;
  /**
   * The style at semibold, for a short phrase that leads ("Arrosage du jour"): the design
   * system's `.em`, not another style. Defaults to false.
   */
  emphasized?: boolean;
  /**
   * A colour role meant for text. Defaults to the primary label colour. Backgrounds, separators,
   * fills, `paper` and `warning` are refused: orange colours an icon, never a word.
   */
  color?: TextColorRole;
  /**
   * The ink of a glass tone (`glassTones.night.ink`), for words on the night's or the deep
   * water's glass, which is dark whatever the appearance (D88). Takes the place of `color`.
   */
  toneInk?: (typeof glassTones)[keyof typeof glassTones]['ink'];
  /** Defaults to `start`, which follows the writing direction. */
  align?: TextAlignment;
  /** Layout only (flex, margins). Font, size, colour and alignment always come from the props. */
  style?: StyleProp<TextStyle>;
  /** The text on the screen: to put VoiceOver's focus on it (the home's title, D149). */
  ref?: Ref<HostInstance>;
}

/** San Francisco, the platform font, unless the text style names the system serif. */
const SYSTEM_FONT = { fontFamily: undefined };

/**
 * The title styles are headings for screen readers (voiceover.md › Navigation). On iOS their lines
 * break so that no word is left alone on the last one (`lineBreakStrategyIOS` 'push-out',
 * `NSLineBreakStrategyPushOut`, D127): « An orange tree is / growing » on the simulator.
 */
const HEADING_VARIANTS: ReadonlySet<TextStyleName> = new Set([
  'display',
  'largeTitle',
  'displayTitle',
  'memorialName',
  'title1',
  'title2',
]);

const ARABIC_LETTER = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/** Whether a text may be tracked: never in Arabic, whose letters join (typography.md › Specifications › Tracking values). */
function canTrack(children: ReactNode): boolean {
  if (getWritingDirection() === 'rtl') return false;
  return !(typeof children === 'string' && ARABIC_LETTER.test(children));
}

/** The words of `children` when it is plain text (strings and numbers); null otherwise. */
function plainTextOf(children: ReactNode): string | null {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (!Array.isArray(children)) return null;
  const parts = children.map(plainTextOf);
  return parts.every((part) => part !== null) ? parts.join('') : null;
}

/**
 * Whether a title is set in Amiri (D106): when it has Arabic letters. A Latin name (« Omar ») or
 * figures (« ≈ 331,060 ») keep the title's Latin font in the Arabic interface, as Fraunces draws
 * them; Amiri's Latin letters looked like another font and cut the top of the « O » (review of
 * 6 December 2026, bug 4). A title made of other elements follows the interface, as before.
 */
function isArabicTitle(children: ReactNode): boolean {
  const text = plainTextOf(children);
  if (text === null) return getWritingDirection() === 'rtl';
  return ARABIC_LETTER.test(text);
}

/** The Arabic title of each title style, its deprecated names included (D106). */
const ARABIC_TITLE_OF: Partial<Record<TextStyleName, ArabicTitleStyleName>> = {
  display: 'display',
  displayTitle: 'display',
  memorialName: 'display',
  largeTitle: 'largeTitle',
  title1: 'title1',
  title2: 'title2',
};

/**
 * The text component of the interface: one variant per text style of the design system.
 * Not for Quran text, which keeps its own fonts and is rendered as the data layer provides it.
 */
export function AppText({
  variant = 'body',
  emphasized = false,
  color = 'label',
  toneInk,
  align = 'start',
  accessibilityRole,
  style,
  children,
  ...rest
}: AppTextProps) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  // Arabic (the right-to-left interface, or Arabic words) is never tracked, and its titles take
  // Amiri Bold, one step larger (D106).
  const isArabic = !canTrack(children);
  const arabicTitle = ARABIC_TITLE_OF[variant];
  // The mockup's line; the font's own line at the accessibility sizes (D127).
  const arabicToken =
    arabicTitle !== undefined && isArabicTitle(children)
      ? arabicTitleStyle(arabicTitle, fontScale)
      : null;
  const token = arabicToken ?? textStyles[variant];
  const isFixed = fixedSizeTextStyles.has(variant);
  // An Arabic title gets the room of its ink above and below, given back as a margin: two signs
  // stacked on an alif (« أُرسل ») rise above the font's box (D125). On iOS it also moves down to
  // where the mockup puts it, which a line shorter than the font does not do by itself (D127).
  const room = useAmiriBoldRoom(token.fontSize, token.lineHeight, !isFixed, style);
  return (
    <Text
      accessibilityRole={
        accessibilityRole ?? (HEADING_VARIANTS.has(variant) ? 'header' : undefined)
      }
      lineBreakStrategyIOS={HEADING_VARIANTS.has(variant) ? 'push-out' : undefined}
      {...rest}
      dynamicTypeRamp={appleTextStyles[variant]}
      // A tab label does not grow: the system's Large Content Viewer shows it instead.
      allowFontScaling={!isFixed}
      style={[
        style,
        SYSTEM_FONT,
        token,
        isArabic ? NO_TRACKING : null,
        emphasized ? { fontWeight: emphasisWeight } : null,
        { color: toneInk ?? colors[color], textAlign: align },
        arabicToken === null ? null : room,
      ]}
    >
      {children}
    </Text>
  );
}

const NO_TRACKING = { letterSpacing: 0 };
