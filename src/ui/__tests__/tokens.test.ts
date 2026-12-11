import { contrastRatio } from '../test-support/contrast';
import {
  appColors,
  colorRoles,
  deprecatedColorAliases,
  highContrastRoles,
  palette,
  appleTextStyles,
  contrastThresholds,
  designTextStyleNames,
  fallbackSystemColors,
  fontFamily,
  highContrastAppColors,
  iosSystemColorNames,
  layout,
  MINIMUM_FONT_SIZE,
  pieceSizes,
  RADII,
  radius,
  spacing,
  textStyles,
  touchTargets,
  type ColorPair,
  type DesignTextStyleName,
  type TextStyleName,
} from '../tokens';

// The project compiles without Node's type definitions: the two functions needed are typed here.
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

/** The design charter, which this file checks the tokens against. */
const charter = readFileSync(
  resolve(expect.getState().testPath ?? '', '../../../../docs/design/brand-spec.md'),
  'utf8',
);

type Appearance = keyof ColorPair;
/** The two colour tables of the charter since D74: the 51 roles, then their high-contrast values. */
type CharterTable = 'standard' | 'highContrast';
const TABLES: readonly CharterTable[] = ['standard', 'highContrast'];

const APPEARANCES: readonly Appearance[] = ['light', 'dark'];

/** The colour section of the charter. */
const colorSection = charter.slice(
  charter.indexOf('### Couleurs'),
  charter.indexOf('### Typographie'),
);

/** The rows of a colour table: a role in backticks, then its values in backticks. */
function rolesOf(text: string): Record<string, ColorPair> {
  const rows = text.split('\n').filter((line) => line.startsWith('| `'));
  return Object.fromEntries(
    rows.map((row) => {
      const [role = '', ...values] = [...row.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
      return [role, { light: values[0] ?? '', dark: values[1] ?? '' }];
    }),
  );
}

const [standardText = '', highContrastText = ''] = colorSection.split(/^Contraste élevé/m);

describe('colours of the charter (D74)', () => {
  it('writes the 63 roles of the design system (51 of D74, 5 of D88, 2 of D91, 2 of D106, 3 of D146), with the values of the tokens', () => {
    const written = rolesOf(standardText);
    expect(Object.keys(colorRoles)).toHaveLength(63);
    expect(written).toEqual(colorRoles);
  });

  it('writes the high-contrast values of the roles that carry words and actions', () => {
    expect(rolesOf(highContrastText)).toEqual(highContrastRoles);
  });

  it('uses the thresholds of Apple and WCAG AA', () => {
    expect(contrastThresholds).toEqual({ text: 4.5, largeTextAndGraphics: 3 });
  });

  it('points every deprecated name at a role, with its value', () => {
    for (const [name, role] of Object.entries(deprecatedColorAliases)) {
      expect(palette[name as keyof typeof palette]).toEqual(colorRoles[role]);
    }
  });

  it("keeps the first charter's names working: water for the accent, gold for the ornament", () => {
    expect(appColors.accent).toEqual(colorRoles.water);
    expect(appColors.growth).toEqual(colorRoles.ok);
    expect(appColors.ornament).toEqual(colorRoles.goldInk);
    expect(appColors.ornamentLine).toEqual(colorRoles.goldLine);
    expect(highContrastAppColors.accent).toEqual(highContrastRoles.water);
    // The star of the listening rosette keeps the strong water in both appearances (D29).
    expect(appColors.accentStrong).toEqual({ light: '#0A4F59', dark: '#8FE0EA' });
  });

  it.each(APPEARANCES)(
    'keeps the high-contrast values stronger than the standard ones (%s)',
    (appearance) => {
      const paper = colorRoles.paper[appearance];
      for (const [role, pair] of Object.entries(highContrastRoles)) {
        // `action` is a fill: what grows stronger is its white label on it.
        if (role === 'action') continue;
        const standard = colorRoles[role as keyof typeof highContrastRoles][appearance];
        expect(contrastRatio(pair[appearance], paper)).toBeGreaterThan(
          contrastRatio(standard, paper),
        );
      }
      const label = colorRoles.onAction[appearance];
      expect(contrastRatio(label, highContrastRoles.action[appearance])).toBeGreaterThan(
        contrastRatio(label, colorRoles.action[appearance]),
      );
    },
  );
});

describe('system colours', () => {
  it('names a dynamic system colour for every role on iOS, never a value', () => {
    for (const name of Object.values(iosSystemColorNames)) {
      expect(name).toMatch(/^[a-z][A-Za-z]+$/);
    }
  });

  it('gives every system role an equivalent outside iOS', () => {
    expect(Object.keys(fallbackSystemColors).sort()).toEqual(
      Object.keys(iosSystemColorNames).sort(),
    );
  });

  const backgrounds = [
    'background',
    'secondaryBackground',
    'groupedBackground',
    'secondaryGroupedBackground',
  ] as const;
  const fallbackColors = {
    standard: { ...fallbackSystemColors, ...appColors },
    highContrast: { ...fallbackSystemColors, ...appColors, ...highContrastAppColors },
  };

  describe.each(TABLES)('fallback palette, %s values', (contrast) => {
    describe.each(APPEARANCES)('%s', (appearance) => {
      describe.each(backgrounds)('on %s', (background) => {
        const backgroundColor = fallbackSystemColors[background][appearance];

        it.each(['label', 'secondaryLabel', 'accent', 'growth'] as const)(
          '%s is readable as text',
          (role) => {
            const color = fallbackColors[contrast][role][appearance];
            expect(contrastRatio(color, backgroundColor)).toBeGreaterThanOrEqual(
              contrastThresholds.text,
            );
          },
        );

        it.each(['warning', 'destructive'] as const)(
          '%s is visible as a graphic or as bold text',
          (role) => {
            const color = fallbackColors[contrast][role][appearance];
            expect(contrastRatio(color, backgroundColor)).toBeGreaterThanOrEqual(
              contrastThresholds.largeTextAndGraphics,
            );
          },
        );
      });
    });
  });
});

describe('text styles', () => {
  /** How the charter names each style of the design system in its typography table (D74). */
  const CHARTER_NAMES: Record<DesignTextStyleName, string> = {
    hero: 'Hero',
    display: 'Display',
    largeTitle: 'Large Title',
    title1: 'Title 1',
    title2: 'Title 2',
    title3: 'Title 3',
    headline: 'Headline',
    body: 'Body',
    callout: 'Callout',
    subhead: 'Subhead',
    footnote: 'Footnote',
    caption: 'Caption',
    tab: 'Tab',
  };
  const names = designTextStyleNames;

  it('has the thirteen interface styles of the design system (hero since D97)', () => {
    expect(names).toEqual(Object.keys(CHARTER_NAMES));
  });

  it.each(names)('%s has the size and leading of the charter', (name) => {
    const row = new RegExp(`\\| ${CHARTER_NAMES[name]} +\\| (\\d+) / (\\d+)`).exec(charter);
    expect(row).not.toBeNull();
    expect(textStyles[name].fontSize).toBe(Number(row?.[1]));
    expect(textStyles[name].lineHeight).toBe(Number(row?.[2]));
  });

  it('keeps the weights of the design system: semibold titles and labels, medium captions, regular text', () => {
    expect(names.map((name) => [name, textStyles[name].fontWeight])).toEqual([
      ['hero', '600'],
      ['display', '600'],
      ['largeTitle', '600'],
      ['title1', '600'],
      ['title2', '600'],
      ['title3', '600'],
      ['headline', '600'],
      ['body', '400'],
      ['callout', '400'],
      ['subhead', '400'],
      ['footnote', '400'],
      ['caption', '500'],
      ['tab', '500'],
    ]);
  });

  it('sets the hero figure and the four titles in Fraunces, tighter as they grow, the rest in the system font', () => {
    const titles = ['hero', 'display', 'largeTitle', 'title1', 'title2'] as const;
    for (const name of titles) expect(textStyles[name].fontFamily).toBe(fontFamily.display);
    expect(titles.map((name) => textStyles[name].letterSpacing)).toEqual([
      -1.6, -0.88, -0.68, -0.45, -0.22,
    ]);
    for (const name of names.filter((name) => !(titles as readonly string[]).includes(name))) {
      expect(textStyles[name]).not.toHaveProperty('fontFamily');
      expect(textStyles[name]).not.toHaveProperty('letterSpacing');
    }
  });

  it("sets « Prêt quand tu l'es » (the display title of listening) in Fraunces", () => {
    expect(textStyles.displayTitle).toEqual(textStyles.display);
    expect(textStyles.displayTitle.fontFamily).toBe(fontFamily.display);
  });

  it('keeps every deprecated name pointing at a style of the twelve, emphasis aside', () => {
    const designs = names.map((name) => textStyles[name]);
    const deprecated = (Object.keys(textStyles) as TextStyleName[]).filter(
      (name) => !(names as readonly string[]).includes(name),
    );
    expect(deprecated).toEqual([
      'displayTitle',
      'figure',
      'pillTitle',
      'subheadEmphasized',
      'footnoteEmphasized',
      'calloutEmphasized',
      'memorialName',
      'cellNumber',
    ]);
    // `pillTitle` alone keeps its old value until the reader's pill is rebuilt.
    for (const name of deprecated.filter((name) => name !== 'pillTitle')) {
      const style = textStyles[name];
      expect(
        designs.some(
          (design) => design.fontSize === style.fontSize && design.lineHeight === style.lineHeight,
        ),
      ).toBe(true);
    }
  });

  it('never goes below the smallest legible size', () => {
    expect(MINIMUM_FONT_SIZE).toBe(11);
    for (const name of Object.keys(textStyles) as TextStyleName[]) {
      expect(textStyles[name].fontSize).toBeGreaterThanOrEqual(MINIMUM_FONT_SIZE);
    }
  });

  it("maps every style to Apple's Dynamic Type style nearest in size", () => {
    expect(appleTextStyles).toEqual({
      hero: 'largeTitle',
      display: 'largeTitle',
      largeTitle: 'largeTitle',
      title1: 'title1',
      title2: 'title2',
      title3: 'title3',
      headline: 'headline',
      body: 'body',
      callout: 'callout',
      subhead: 'subheadline',
      footnote: 'footnote',
      caption: 'caption1',
      tab: 'caption2',
      displayTitle: 'largeTitle',
      figure: 'title3',
      pillTitle: 'callout',
      subheadEmphasized: 'subheadline',
      footnoteEmphasized: 'footnote',
      calloutEmphasized: 'callout',
      memorialName: 'largeTitle',
      cellNumber: 'title3',
    });
  });
});

describe('spacing, shapes and targets', () => {
  it('steps by 4 on the 8-point grid of the design system', () => {
    expect(spacing).toEqual({
      none: 0,
      s1: 4,
      s2: 8,
      s3: 12,
      s4: 16,
      s5: 20,
      s6: 24,
      s8: 32,
      s12: 48,
      xs: 4,
      sm: 8,
      md: 16,
      lg: 24,
      xl: 32,
      xxl: 48,
    });
  });

  it('has four radii, every old name pointing at one of them', () => {
    expect(RADII).toEqual([12, 20, 28, 999]);
    for (const value of Object.values(radius)) expect(RADII).toContain(value);
  });

  it('keeps one screen margin of 20 points and 12 between controls', () => {
    expect(layout.screenMargin).toBe(20);
    expect(layout.tabTitle.inset).toBe(20);
    expect(layout.controlGap).toBe(12);
  });

  it('has one main button 54 points high, a compact one and a round one at 44', () => {
    expect(pieceSizes.actionHeight).toBe(54);
    expect(pieceSizes.actionCompactHeight).toBe(44);
    expect(pieceSizes.roundButton).toBe(44);
    expect(pieceSizes.fieldHeight).toBe(52);
  });

  it('asks for 44-point targets on iOS and 48 on Android', () => {
    expect(touchTargets).toEqual({ ios: 44, android: 48, default: 44 });
    expect(layout.touchTarget).toBe(44);
  });
});
