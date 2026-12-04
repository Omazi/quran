/**
 * The one palette of the app (tokens `palette`, D39): every text on every surface it is drawn on,
 * one value per role, and the plain values for what cannot take a dynamic colour.
 */
import { renderHook, waitFor } from '@testing-library/react-native';
import { DynamicColorIOS } from 'react-native';

import { contrastRatio } from '../test-support/contrast';
import { resetDeviceConditions, setDeviceConditions } from '../test-support/environment';
import { appColors, contrastThresholds, palette, type PaletteRole } from '../tokens';
import { useColors, useColorValues } from '../use-colors';

afterEach(resetDeviceConditions);

const APPEARANCES = ['light', 'dark'] as const;

type Role = PaletteRole | keyof typeof appColors;

function valueOf(role: Role, appearance: 'light' | 'dark'): string {
  return role in palette
    ? palette[role as PaletteRole][appearance]
    : appColors[role as keyof typeof appColors][appearance];
}

/** Every text of the tabs, the reader and the voice-following view, on its surfaces. */
const TEXT_ON_SURFACE: readonly (readonly [Role, Role])[] = [
  ['heading', 'canvas'],
  ['heading', 'skyTop'],
  ['heading', 'surface'],
  ['muted', 'canvas'],
  ['muted', 'skyTop'],
  ['muted', 'surface'],
  ['muted', 'field'],
  ['muted', 'surfaceInset'],
  ['actionTint', 'surface'],
  ['actionTint', 'canvas'],
  ['actionTint', 'actionTonal'],
  ['onAction', 'action'],
  ['onContrastButton', 'contrastButton'],
  ['destructiveText', 'surface'],
  ['water', 'surface'],
  ['ink', 'pageGround'],
  ['ink', 'canvas'],
  ['ink', 'surface'],
  ['ink', 'surfaceInset'],
  ['inkSecondary', 'pageGround'],
  ['inkSecondary', 'canvas'],
  ['inkSecondary', 'surface'],
  ['inkSecondary', 'surfaceInset'],
  ['accent', 'canvas'],
  ['accent', 'surface'],
  ['ornament', 'surface'],
  ['ornament', 'surfaceInset'],
  ['heading', 'surface'],
  ['followRereadInk', 'followRereadBack'],
  ['onFollowBar', 'followBarStart'],
  ['onFollowBarSecondary', 'followBarStart'],
  ['onFollowBarSecondary', 'followBarEnd'],
  // The bar turns dark red while a word waits (D91): its words, and the word in gold.
  ['onFollowBar', 'followMissBar'],
  ['onFollowBar', 'followMissBarDeep'],
  ['goldLight', 'followMissBar'],
  // The account flow, on its glass panel (its opaque value: the glass with Reduce Transparency).
  ['heading', 'glassOpaque'],
  ['muted', 'glassOpaque'],
  ['actionTint', 'glassOpaque'],
  ['accountError', 'glassOpaque'],
  ['accountError', 'glassVeil'],
  ['onGoogleButton', 'googleButton'],
  // "Comprendre ce passage" (D56): the sheet and its choices.
  ['ink', 'understandSheet'],
  ['inkSecondary', 'understandSheet'],
  ['ornament', 'understandSheet'],
  ['actionTint', 'understandSheet'],
  ['ink', 'understandChoice'],
  ['inkSecondary', 'understandChoice'],
];

describe('the palette', () => {
  it.each(APPEARANCES)('keeps every text at 4.5:1 or more on its surface (%s)', (appearance) => {
    const failures = TEXT_ON_SURFACE.filter(
      ([text, surface]) =>
        contrastRatio(valueOf(text, appearance), valueOf(surface, appearance)) <
        contrastThresholds.text,
    ).map(([text, surface]) => `${text} on ${surface}`);
    expect(failures).toEqual([]);
  });

  it.each(APPEARANCES)('keeps the symbol on the listening bar at 3:1 (%s)', (appearance) => {
    expect(
      contrastRatio(valueOf('onFollowBar', appearance), valueOf('followBarEnd', appearance)),
    ).toBeGreaterThanOrEqual(contrastThresholds.largeTextAndGraphics);
  });

  it('takes the values of the design system of the redesign (D74)', () => {
    expect(palette.skyTop.light).toBe('#FBE3C6');
    expect(palette.canvas.light).toBe('#F4F0E6');
    expect(palette.pageGround).toEqual(palette.canvas);
    expect(palette.action.light).toBe('#1F5C45');
    expect(palette.actionTonal.light).toBe('#E2ECE5');
    expect(palette.waterFill.light).toBe('#3FA7B5');
    expect(palette.avatar2.light).toBe('#256F80');
    expect(palette.surfaceInset.light).toBe(appColors.paper.light);
  });

  it('has one forest green for every filled button, by day and at night', () => {
    // The capsule, the reader's microphone and the system's prominent button share `action`.
    expect(palette.action).toEqual({ light: '#1F5C45', dark: '#2E7A5B' });
    expect(palette.onAction).toEqual({ light: '#FFFFFF', dark: '#FFFFFF' });
  });

  it.each(APPEARANCES)('sets the cards apart from the grounds (%s)', (appearance) => {
    expect(palette.surface[appearance]).not.toBe(palette.canvas[appearance]);
    expect(palette.surface[appearance]).not.toBe(palette.pageGround[appearance]);
  });
});

/**
 * The values of the colour audit (D106; /home/claude/gen/audit-az/couleurs.md, validated by the
 * owner on 4 December 2026): one warm black at night, a third readable level of words, a faint
 * level for glyphs alone, gold that reads on a sky, five tints of friends taken from the garden.
 */
describe('the colours of the audit (D106)', () => {
  it('takes the values of the audit, by day and at night', () => {
    expect({
      canvas: palette.canvas,
      paper: palette.paper,
      card: palette.card,
      inset: palette.inset,
      ink2: palette.ink2,
      ink3: palette.ink3,
      inkFaint: palette.inkFaint,
      actionInk: palette.actionInk,
      actionTonal: palette.actionTonal,
      goldOnSky: palette.goldOnSky,
    }).toEqual({
      canvas: { light: '#F4F0E6', dark: '#171512' },
      paper: { light: '#FBF7EC', dark: '#1D1A16' },
      card: { light: '#FFFDF8', dark: '#24211C' },
      inset: { light: '#EBE5D5', dark: '#2E2A24' },
      ink2: { light: '#4B5650', dark: '#B5AEA0' },
      ink3: { light: '#626B65', dark: '#9A9386' },
      inkFaint: { light: '#8C948F', dark: '#6F695F' },
      actionInk: { light: '#1F5C45', dark: '#86D2AC' },
      actionTonal: { light: '#E2ECE5', dark: '#1F382D' },
      goldOnSky: { light: '#6E4A12', dark: '#F6E2B8' },
    });
  });

  it('gives friends the five tints of the garden: leaf, water, clay, fig, dusk', () => {
    expect(
      [palette.avatar1, palette.avatar2, palette.avatar3, palette.avatar4, palette.avatar5].map(
        (pair) => pair.light,
      ),
    ).toEqual(['#2F6F56', '#256F80', '#9A5A1E', '#7A4A6B', '#4B5A8A']);
  });

  /** Every word level on the grounds the audit measured it on. */
  const WORDS_ON_GROUNDS: readonly (readonly [PaletteRole, PaletteRole])[] = [
    ['ink2', 'canvas'],
    ['ink2', 'paper'],
    ['ink2', 'card'],
    ['ink2', 'inset'],
    ['ink3', 'canvas'],
    ['ink3', 'paper'],
    ['ink3', 'card'],
    ['actionInk', 'canvas'],
    ['actionInk', 'card'],
    ['actionInk', 'actionTonal'],
  ];

  it.each(APPEARANCES)(
    'keeps the secondary words and the notes at 4.5:1 or more (%s)',
    (appearance) => {
      const failures = WORDS_ON_GROUNDS.filter(
        ([text, ground]) =>
          contrastRatio(valueOf(text, appearance), valueOf(ground, appearance)) <
          contrastThresholds.text,
      ).map(([text, ground]) => `${text} on ${ground}`);
      expect(failures).toEqual([]);
    },
  );

  it('keeps gold words at 4.5:1 on the low sunset sky (#FACF97, the khatma and the dead garden)', () => {
    expect(contrastRatio(palette.goldOnSky.light, '#FACF97')).toBeGreaterThanOrEqual(
      contrastThresholds.text,
    );
  });

  it.each(APPEARANCES)(
    'keeps white initials at 4.5:1 on every friend colour (%s)',
    (appearance) => {
      for (const role of ['avatar1', 'avatar2', 'avatar3', 'avatar4', 'avatar5'] as const) {
        expect(
          contrastRatio(palette.onAction[appearance], palette[role][appearance]),
        ).toBeGreaterThanOrEqual(contrastThresholds.text);
      }
    },
  );

  it.each(APPEARANCES)(
    'keeps a switch that is on, in the green of the app, at 3:1 on its card (%s)',
    (appearance) => {
      expect(
        contrastRatio(palette.action[appearance], palette.card[appearance]),
      ).toBeGreaterThanOrEqual(contrastThresholds.largeTextAndGraphics);
    },
  );

  it.each(APPEARANCES)('keeps the three word levels apart (%s)', (appearance) => {
    const ground = palette.card[appearance];
    const [ink, ink2, ink3, faint] = (['ink', 'ink2', 'ink3', 'inkFaint'] as const).map((role) =>
      contrastRatio(palette[role][appearance], ground),
    );
    expect(ink).toBeGreaterThan(ink2 ?? 0);
    expect(ink2).toBeGreaterThan(ink3 ?? 0);
    expect(ink3).toBeGreaterThan(faint ?? 0);
  });

  it('has one warm black at night: the page, the paper, the card and the field share a hue', () => {
    const hueOf = (hex: string): number => {
      const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
      // Warm: red over green over blue, for each of the four grounds.
      return Math.sign((r ?? 0) - (g ?? 0)) + Math.sign((g ?? 0) - (b ?? 0));
    };
    for (const role of ['canvas', 'paper', 'card', 'inset'] as const) {
      expect(hueOf(palette[role].dark)).toBe(2);
    }
  });
});

describe('useColorValues', () => {
  it.each(APPEARANCES)('gives the plain values of the device appearance (%s)', async (scheme) => {
    setDeviceConditions({ scheme });
    const { result } = await renderHook(() => useColorValues());
    expect(result.current.surface).toBe(palette.surface[scheme]);
    expect(result.current.goldDeep).toBe(palette.goldDeep[scheme]);
    expect(result.current.ink).toBe(appColors.ink[scheme]);
  });

  it('gives the high-contrast value where the palette has one', async () => {
    setDeviceConditions({ os: 'android', scheme: 'light', highContrast: true });
    const { result } = await renderHook(() => useColorValues());
    await waitFor(() => {
      expect(result.current.muted).not.toBe(palette.muted.light);
    });
  });
});

describe('useColors on iOS', () => {
  it('gives every palette role as a dynamic colour', async () => {
    setDeviceConditions({ os: 'ios' });
    const { result } = await renderHook(() => useColors());
    expect(result.current.frameOuter).toEqual(DynamicColorIOS(palette.frameOuter));
  });
});
