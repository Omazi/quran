/**
 * D122, point 10: on the home screen without a streak pill (a young garden left, a drought), the
 * date sat 12 points higher than with the pill: its row may wrap (the pill goes under the date at
 * large text), and a row that may wrap lays its lines at the top of its 44 points (`alignContent`),
 * whatever `alignItems` says. The date keeps its place with or without the pill (mockup
 * `jeune-sec-fr.jpg`).
 */
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { parseLocalDate } from '@/domain/shared/local-date';

import { HomeHeader } from '../home-header';

const TODAY = parseLocalDate('2026-12-06');

/** The style of the row that holds the date (the parent of the date's box). */
function dateRowStyle(): ViewStyle {
  const date = screen.getByTestId('home-sky-line');
  let node = date.parent;
  // Up to the row: the first view whose style lays its children in a row.
  while (node !== null) {
    const style = StyleSheet.flatten(node.props.style) as ViewStyle | undefined;
    if (style?.flexDirection === 'row') return style;
    node = node.parent;
  }
  throw new Error('No row around the date');
}

describe('the date of the home keeps its place without the pill (D122)', () => {
  it.each([
    ['without the pill', null],
    ['with the pill', { kind: 'days', days: 4 } as const],
  ])('centres the date in its 44-point row %s', async (_label, streak) => {
    await showLanguage('fr');
    await render(
      <HomeHeader
        today={TODAY}
        streak={streak}
        title="Un oranger pousse"
        glass={{ appearance: 'light', veil: 0.3 }}
      />,
    );
    const row = dateRowStyle();
    expect(row.flexWrap).toBe('wrap');
    expect(row.alignItems).toBe('center');
    // A row that may wrap centres its lines with `alignContent`, not `alignItems`.
    expect(row.alignContent).toBe('center');
  });
});
