import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { getWritingDirection } from '../direction';
import {
  appleTextStyles,
  arabicTitleStyles,
  emphasisWeight,
  fixedSizeTextStyles,
  textStyles,
  type glassTones,
  type ArabicTitleStyleName,
  type TextColorRole,
  type TextStyleName,
} from '../tokens';
import { useColors } from '../use-colors';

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
}

/** San Francisco, the platform font, unless the text style names the system serif. */
const SYSTEM_FONT = { fontFamily: undefined };

/** The title styles are headings for screen readers (voiceover.md › Navigation). */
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
  // Arabic (the right-to-left interface, or Arabic words) is never tracked, and its titles take
  // Amiri Bold, one step larger (D106).
  const isArabic = !canTrack(children);
  const arabicTitle = ARABIC_TITLE_OF[variant];
  const token =
    isArabic && arabicTitle !== undefined ? arabicTitleStyles[arabicTitle] : textStyles[variant];
  const isFixed = fixedSizeTextStyles.has(variant);
  return (
    <Text
      accessibilityRole={
        accessibilityRole ?? (HEADING_VARIANTS.has(variant) ? 'header' : undefined)
      }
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
      ]}
    >
      {children}
    </Text>
  );
}

const NO_TRACKING = { letterSpacing: 0 };
