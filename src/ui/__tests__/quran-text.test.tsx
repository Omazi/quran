/**
 * QuranText cut to one line (« Reprendre », D120): the line starts with its first word at the
 * right edge and is cut at its end, on the left, where the card fades it, on every platform and in
 * every interface direction.
 *
 * The bug (TestFlight 20261206.291): on an iPhone the first letter of 12:79 was cut (« ال » for
 * « قال »). The line was a single text that clipped itself: iOS lays out a line wider than its box
 * from the box's left edge, so the start of an Arabic line went out on the right; the web keeps the
 * start edge of a right-to-left line, so the web was right. The line now never overflows its own
 * text box: the text is measured at its whole width (a row that scrolls, as a horizontal
 * ScrollView, gives its child its natural width) and the row lays it out from its right edge,
 * clipping what goes past the left. Only the simulator's capture proves the drawing; this pins the
 * layout that makes it.
 */

import { render, screen } from '@testing-library/react-native';
import { QuranText } from '../components/quran-text';
import {
  APPEARANCES_AND_DIRECTIONS,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
} from '../test-support/environment';

const LINE = [
  { text: 'قَالَ' },
  { text: 'مَعَاذَ' },
  { text: 'ٱللَّهِ' },
  { text: '٧٩', isVerseMark: true },
];

afterEach(resetDeviceConditions);

function lineAndFrame() {
  const text = screen.getByTestId('line');
  const frame = text.parent;
  if (frame === null) throw new Error('The line has no frame.');
  return { text, frame };
}

describe('a Quran line cut to one line', () => {
  it.each(APPEARANCES_AND_DIRECTIONS)(
    'on an iPhone, starts at the right edge and is cut on the left (%o)',
    async (conditions) => {
      setDeviceConditions({ os: 'ios', ...conditions });
      await render(
        <QuranText
          runs={LINE}
          variant="openingWords"
          align="start"
          numberOfLines={1}
          testID="line"
        />,
      );
      const { text, frame } = lineAndFrame();
      const frameStyle = styleOf(frame);
      // A row laid out from the right in every interface: its start is the right edge.
      expect(frameStyle.direction).toBe('rtl');
      expect(frameStyle.flexDirection).toBe('row');
      expect(frameStyle.justifyContent ?? 'flex-start').toBe('flex-start');
      // A scrolling row measures its child at its whole width and clips it (Yoga, as a horizontal
      // ScrollView); the person cannot scroll it: a View has no scrolling of its own.
      expect(frameStyle.overflow).toBe('scroll');
      // The text keeps its whole width: it never shrinks to the card, so it never clips itself.
      const textStyle = styleOf(text);
      expect(textStyle.flexShrink ?? 0).toBe(0);
      expect(textStyle.width).toBeUndefined();
      expect(textStyle.maxWidth).toBeUndefined();
      expect(text.props.numberOfLines).toBe(1);
    },
  );

  it('on the web, keeps the line in the card, cut by the browser at the end of the line', async () => {
    setDeviceConditions({ os: 'web' });
    await render(
      <QuranText
        runs={LINE}
        variant="openingWords"
        align="start"
        numberOfLines={1}
        testID="line"
      />,
    );
    const { text, frame } = lineAndFrame();
    // No scroll bar in a browser: the row clips; the text clips itself from its start edge (CSS).
    expect(styleOf(frame).overflow).toBe('hidden');
    expect(styleOf(frame).direction).toBe('rtl');
    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.ellipsizeMode).toBe('clip');
  });

  it('keeps every word of the data, in order', async () => {
    await render(
      <QuranText
        runs={LINE}
        variant="openingWords"
        align="start"
        numberOfLines={1}
        testID="line"
      />,
    );
    expect(screen.getByTestId('line').props.accessibilityLabel).toBe('قَالَ مَعَاذَ ٱللَّهِ ٧٩');
  });
});

describe('a Quran text that wraps', () => {
  it('is not put in a row: it wraps in the width of its parent', async () => {
    setDeviceConditions({ os: 'ios' });
    await render(<QuranText runs={LINE} variant="openingWords" align="start" testID="line" />);
    const { frame } = lineAndFrame();
    expect(styleOf(frame).flexDirection).toBeUndefined();
    expect(styleOf(frame).overflow).toBeUndefined();
  });
});
