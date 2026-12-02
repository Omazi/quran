/**
 * The Swift files of the widget extension that come from the app (D80): its colours from the
 * design tokens (src/ui/tokens.ts), the names both sides agree on (config.ts), and the few words
 * the widget must show before the app has ever written a snapshot (the `widgets` locale files).
 * Written by `npm run widgets:build`, checked by `__tests__/generated-files.test.ts`: a token or a
 * text changed here and not there fails the tests. No colour and no text is typed in Swift.
 */
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { resources } from '@/i18n/resources';
import { skyKeyframes } from '@/ui/sky-tokens';
import { appColors, palette, storySkies } from '@/ui/tokens';

import {
  WIDGET_APP_GROUP,
  WIDGET_FOLDER,
  WIDGET_KINDS,
  WIDGET_PICTURE_FOLDER,
  WIDGET_SNAPSHOT_FILE,
  WIDGET_SNAPSHOT_SCHEMA,
  VERSE_MAX_WORDS,
} from './config';

interface Pair {
  readonly light: string;
  readonly dark: string;
}

/**
 * Each colour the widget uses, by its role in the widget, and the token it is. Over a sky the
 * words are dark by day and light at night: the day value of a token over a day sky, its night
 * value over a night sky (mockup board.css, `.w` and `.w.night`).
 */
export const WIDGET_COLOURS: Readonly<
  Record<string, { readonly token: string; readonly pair: Pair }>
> = {
  ink: { token: 'palette.heading', pair: palette.heading },
  inkSecondary: { token: 'palette.muted', pair: palette.muted },
  skyInkSecondaryDay: { token: 'palette.earth', pair: palette.earth },
  paper: { token: 'appColors.paper', pair: appColors.paper },
  ornament: { token: 'appColors.ornament', pair: appColors.ornament },
  ornamentLine: { token: 'appColors.ornamentLine', pair: appColors.ornamentLine },
  action: { token: 'palette.action', pair: palette.action },
  onAction: { token: 'palette.onAction', pair: palette.onAction },
  water: { token: 'palette.water', pair: palette.water },
  waterFill: { token: 'palette.waterFill', pair: palette.waterFill },
  waterHighlight: { token: 'palette.waterHighlight', pair: palette.waterHighlight },
  waterTrack: { token: 'palette.waterTrack', pair: palette.waterTrack },
  drought: { token: 'palette.drought', pair: palette.drought },
  planGold: { token: 'palette.planGold', pair: palette.planGold },
};

function keyframe(hour: number) {
  const frame = skyKeyframes.find((candidate) => candidate.hour === hour);
  if (frame === undefined) throw new RangeError(`No sky keyframe at ${hour}`);
  return { top: frame.top, mid: frame.mid, low: frame.low, bottom: frame.low };
}

/**
 * The drought's skies (storySkies: `thirst`, `ash`), and the skies of noon and of the night
 * (skyKeyframes at 12:30 and 0:00) for the widget before any snapshot: top, middle, low, bottom.
 */
export const WIDGET_SKIES = {
  thirst: storySkies.thirst,
  ash: storySkies.ash,
  fallback: { light: keyframe(12.5), dark: keyframe(0) },
} as const;

/** The words the widget shows without a snapshot: the gallery, the empty state, the verse. */
export const NATIVE_STRING_KEYS = [
  'gallery.gardenName',
  'gallery.gardenDescription',
  'gallery.verseName',
  'gallery.verseDescription',
  'empty.title',
  'empty.text',
  'verse.kicker',
] as const;

const HEX = /^#([0-9A-Fa-f]{6})$/;
const RGBA = /^rgba\(\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3}),\s*(0|1|0?\.\d+)\s*\)$/;

/** A colour of the tokens as Swift reads it: `0xRRGGBB` and its opacity (#rrggbb, or red-green-blue with an alpha). */
function swiftColour(value: string): { readonly hex: string; readonly opacity: number } {
  const plain = HEX.exec(value);
  if (plain !== null) return { hex: `0x${plain[1]!.toUpperCase()}`, opacity: 1 };
  const translucent = RGBA.exec(value);
  if (translucent !== null) {
    const [red, green, blue] = [translucent[1], translucent[2], translucent[3]].map(Number);
    if ([red, green, blue].every((channel) => channel !== undefined && channel <= 255)) {
      const digits = [red!, green!, blue!]
        .map((channel) => channel.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      return { hex: `0x${digits}`, opacity: Number(translucent[4]) };
    }
  }
  throw new RangeError(
    `A widget colour must be #rrggbb, or red-green-blue with an alpha, got ${value}`,
  );
}

function hex(value: string): string {
  const colour = swiftColour(value);
  if (colour.opacity !== 1) throw new RangeError(`A sky stop must be opaque, got ${value}`);
  return colour.hex;
}

/** A pair of the tokens written as the widget's `Tone` (targets/widgets/Tone.swift). */
export function swiftTone(pair: { readonly light: string; readonly dark: string }): string {
  const light = swiftColour(pair.light);
  const dark = swiftColour(pair.dark);
  return `Tone(light: ${light.hex}, dark: ${dark.hex}, lightOpacity: ${light.opacity}, darkOpacity: ${dark.opacity})`;
}

function swiftString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}

const HEADER = (what: string) =>
  `// ${what}\n// Generated from the app by \`npm run widgets:build\` (src/features/widgets/swift-sources.ts):\n// do not edit by hand. A test checks that it matches the app.\n`;

/** targets/widgets/Generated.swift */
export function generatedSwiftSource(): string {
  const colours = Object.entries(WIDGET_COLOURS)
    .map(
      ([role, { token, pair }]) =>
        `    /// tokens › ${token}\n    static let ${role} = ${swiftTone(pair)}`,
    )
    .join('\n');
  const skies = Object.entries(WIDGET_SKIES)
    .map(([name, sky]) => {
      const stops = (look: 'light' | 'dark') =>
        [sky[look].top, sky[look].mid, sky[look].low, sky[look].bottom].map(hex).join(', ');
      return `    /// tokens › ${name === 'fallback' ? 'skyKeyframes 12:30 and 0:00' : `storySkies.${name}`}\n    static let ${name} = SkyStops(light: [${stops('light')}], dark: [${stops('dark')}])`;
    })
    .join('\n');
  const strings = SUPPORTED_LANGUAGES.map((language) => {
    const widgets = resources[language].widgets as Record<string, Record<string, string>>;
    const entries: string[] = [];
    for (const key of NATIVE_STRING_KEYS) {
      const [group, name] = key.split('.') as [string, string];
      for (const variant of [name, `${name}_female`]) {
        const value = widgets[group]?.[variant];
        if (value !== undefined)
          entries.push(`            ${swiftString(`${group}.${variant}`)}: ${swiftString(value)},`);
      }
    }
    return `        ${swiftString(language)}: [\n${entries.join('\n')}\n        ],`;
  }).join('\n');
  return `${HEADER('The names, colours and words the widgets share with the app (D80).')}
import SwiftUI

enum Shared {
    static let appGroup = ${swiftString(WIDGET_APP_GROUP)}
    static let folder = ${swiftString(WIDGET_FOLDER)}
    static let snapshotFile = ${swiftString(WIDGET_SNAPSHOT_FILE)}
    static let pictureFolder = ${swiftString(WIDGET_PICTURE_FOLDER)}
    static let snapshotSchema = ${WIDGET_SNAPSHOT_SCHEMA}
    static let gardenKind = ${swiftString(WIDGET_KINDS.garden)}
    static let verseKind = ${swiftString(WIDGET_KINDS.verse)}
    static let verseMaxWordsSmall = ${VERSE_MAX_WORDS.small}
    static let verseMaxWordsMedium = ${VERSE_MAX_WORDS.medium}
}

enum Palette {
${colours}
}

enum Skies {
${skies}
}

enum NativeStrings {
    static let table: [String: [String: String]] = [
${strings}
    ]
}
`;
}
