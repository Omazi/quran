import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeMutable } from 'react-native-reanimated';

import {
  ActionButton,
  Avatar,
  Card,
  ProgressThread,
  GradientBackdrop,
  Pill,
  ProgressRing,
  SectionHeader,
  AppText,
} from '..';
import { threadLengthOf } from '../components/progress-thread';
import { contrastRatio } from '../test-support/contrast';
import { onUiRuntime } from '../test-support/ui-runtime';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
  touchTargetHeight,
  withDescendants,
} from '../test-support/environment';
import {
  appColors,
  backdropGradients,
  contrastThresholds,
  palette,
  highContrastPalette,
  layout,
} from '../tokens';

const DROP = { ios: 'drop.fill', android: 'water_drop' } as const;

afterEach(resetDeviceConditions);

describe('the palette of the validated mockups', () => {
  type Pair = keyof typeof palette;
  /** Each word colour, on every surface the home screen sets it on. */
  const TEXT_ON: readonly (readonly [Pair, readonly Pair[]])[] = [
    ['heading', ['canvas', 'surface']],
    ['muted', ['canvas', 'surface', 'surfaceInset']],
    ['water', ['surface']],
    ['actionTint', ['canvas', 'surface', 'actionTonal']],
    ['onAction', ['action']],
    ['thirst', ['thirstSurface']],
    ['thirstSecondary', ['thirstSurface']],
    ['earth', ['surface']],
    ['earthSecondary', ['surface']],
  ];

  it.each(['light', 'dark'] as const)('keeps every word at 4.5:1 or more (%s)', (appearance) => {
    const failures = TEXT_ON.flatMap(([text, surfaces]) =>
      surfaces
        .map((surface) => ({
          text,
          surface,
          ratio: contrastRatio(palette[text][appearance], palette[surface][appearance]),
        }))
        .filter(({ ratio }) => ratio < contrastThresholds.text),
    );
    expect(failures).toEqual([]);
  });

  /** The words set on each gradient: the header everywhere, the water where it can flow. */
  const ON_GRADIENT: Readonly<
    Record<keyof typeof backdropGradients, readonly (keyof typeof palette)[]>
  > = {
    growing: ['dateLabel', 'heading', 'water', 'drought', 'muted'],
    thirsty: ['dateLabel', 'heading', 'drought', 'earthSecondary'],
    dead: ['dateLabel', 'heading', 'earth', 'earthSecondary'],
    complete: ['heading', 'muted'],
    // The first launch: words over the deep green of the listening page, and over the friends' page.
    listening: ['onAction', 'onActionSecondary'],
    // The tail of the deep water's curtain carries no words: it only passes over the sky.
    duskTail: [],
    // The reader's page carries the Quran in `ink` and its marks in `ornament` (charter colours,
    // not the palette's): their contrast is checked on both ends of the page below.
    readerPage: [],
    // The light the reader's page holds and the shade at its edges (D146): laid over the page,
    // they carry no word of their own; what they do to the Quran's contrast is measured on the
    // rendered page (`docs/DECISIONS.md`, D146), not here.
    readerPageGlow: [],
    readerPageEdge: [],
    // « Lire pour un défunt »: the presentation's words, from where the dawn is solid (40 %).
    memorialFade: ['heading', 'muted', 'memorialSoftInk'],
    memorialCard: ['heading', 'memorialSoftInk'],
    // A khatma completed (D91) keeps the light appearance by night too: checked on its own below.
    khatmaGold: [],
    // A friend's card of sky (D94): its words take its own appearance (D109), checked below.
    friendWatered: [],
    friendThirsty: [],
  };
  /** The completed khatma writes its words under the garden: the lower half of its gradient. */
  const FIRST_STOP_UNDER_TEXT: Readonly<Record<keyof typeof backdropGradients, number>> = {
    growing: 0,
    thirsty: 0,
    dead: 0,
    complete: 0.5,
    // The words of the listening page begin under the scene, from the middle of the screen.
    listening: 0.42,
    duskTail: 0,
    readerPage: 0,
    readerPageGlow: 0,
    readerPageEdge: 0,
    memorialFade: 0.4,
    memorialCard: 0,
    khatmaGold: 0.5,
    friendWatered: 0,
    friendThirsty: 0,
  };

  it('keeps the words of a friend’s card readable on its sky, by day and on the evening sky (D94, D109)', () => {
    const failures = (['friendWatered', 'friendThirsty'] as const).flatMap((name) =>
      (['light', 'dark'] as const).flatMap((appearance) =>
        backdropGradients[name][appearance].flatMap(([offset, color]) =>
          contrastRatio(palette.heading[appearance], color) < contrastThresholds.text
            ? [`${name} ${appearance} at ${offset}`]
            : [],
        ),
      ),
    );
    expect(failures).toEqual([]);
  });

  it('keeps the words of a completed khatma readable on its golden sky, under the badge (D91)', () => {
    const failures = backdropGradients.khatmaGold.light
      .filter(([offset]) => offset >= FIRST_STOP_UNDER_TEXT.khatmaGold)
      .flatMap(([offset, color]) =>
        (['heading', 'ink'] as const)
          .filter((text) => contrastRatio(palette[text].light, color) < contrastThresholds.text)
          .map((text) => `${text} at ${offset}`),
      );
    expect(failures).toEqual([]);
  });

  it.each(['light', 'dark'] as const)(
    'keeps the words on the gradients readable at every stop (%s)',
    (appearance) => {
      const failures = (Object.keys(ON_GRADIENT) as (keyof typeof ON_GRADIENT)[]).flatMap((name) =>
        backdropGradients[name][appearance]
          .filter(([offset]) => offset >= FIRST_STOP_UNDER_TEXT[name])
          .flatMap(([offset, color]) =>
            ON_GRADIENT[name]
              .filter(
                (text) => contrastRatio(palette[text][appearance], color) < contrastThresholds.text,
              )
              .map((text) => `${text} on ${name} at ${offset}`),
          ),
      );
      expect(failures).toEqual([]);
    },
  );

  it.each(['light', 'dark'] as const)(
    'keeps the Quran, its marks and the page numbers readable on the reader’s page (%s)',
    (appearance) => {
      const failures = backdropGradients.readerPage[appearance].flatMap(([offset, color]) =>
        (['ink', 'ornament', 'inkSecondary'] as const)
          .filter(
            (text) => contrastRatio(appColors[text][appearance], color) < contrastThresholds.text,
          )
          .map((text) => `${text} at ${offset}`),
      );
      expect(failures).toEqual([]);
    },
  );

  it('stands out more with Increase Contrast than without', () => {
    const roles = Object.keys(highContrastPalette) as (keyof typeof highContrastPalette)[];
    for (const role of roles) {
      for (const appearance of ['light', 'dark'] as const) {
        const surface = role === 'action' ? palette.onAction : palette.surface;
        const standard = contrastRatio(palette[role][appearance], surface[appearance]);
        const high = contrastRatio(highContrastPalette[role][appearance], surface[appearance]);
        expect(high).toBeGreaterThan(standard);
      }
    }
  });
});

describe('ActionButton', () => {
  it('is a button named by its label, at least 44 points tall, that calls back', async () => {
    const onPress = jest.fn();
    await render(<ActionButton label="Lire et arroser" symbol={DROP} onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Lire et arroser' });
    expect(touchTargetHeight(button)).toBeGreaterThanOrEqual(layout.touchTarget);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('fills the main action with the forest green, the quiet one with pale green', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <>
        <ActionButton label="Nouvelle khatma" onPress={jest.fn()} testID="filled" />
        <ActionButton label="Partager" variant="tonal" onPress={jest.fn()} testID="tonal" />
      </>,
    );
    expect(styleOf(screen.getByTestId('filled')).backgroundColor).toBe(palette.action.light);
    expect(styleOf(screen.getByTestId('tonal')).backgroundColor).toBe(palette.actionTonal.light);
    expect(styleOf(screen.getByText('Nouvelle khatma')).color).toBe(palette.onAction.light);
  });

  it('refuses a button of a symbol alone without a name for VoiceOver', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(render(<ActionButton symbol={DROP} onPress={jest.fn()} />)).rejects.toThrow(
      TypeError,
    );
  });
});

describe('ProgressRing', () => {
  it('is one progress element, heard by its words', async () => {
    await render(
      <ProgressRing
        progress={5 / 8}
        size="large"
        tone="water"
        accessibilityLabel="Arrosage du jour"
        accessibilityValue="5 pages sur 8"
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Arrosage du jour' })).toHaveAccessibilityValue({
      text: '5 pages sur 8',
    });
  });

  it.each([-0.1, 1.2, Number.NaN])('refuses a progress of %p', async (progress) => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      render(
        <ProgressRing
          progress={progress}
          size="small"
          tone="growth"
          accessibilityLabel="Hizb 25"
          accessibilityValue="?"
        />,
      ),
    ).rejects.toThrow(RangeError);
  });
});

describe('ProgressThread for a long count (the 60 hizb of a garden)', () => {
  it('draws the 60 hizb as one thread of water without notches, heard as "24 hizb sur 60"', async () => {
    await render(
      <ProgressThread
        value={{ kind: 'counted', reached: 24, total: 60 }}
        accessibilityLabel="Hizb terminés"
        accessibilityValue="24 hizb sur 60"
        testID="hizb"
      />,
    );
    // More notches than `gaugeMostSteps` would be closer than a finger can tell: none.
    expect(screen.queryByTestId('hizb-notch-0')).toBeNull();
    expect(styleOf(screen.getByTestId('hizb-water')).width).toBe('40%');
    expect(screen.getByRole('progressbar', { name: 'Hizb terminés' })).toHaveAccessibilityValue({
      min: 0,
      max: 60,
      now: 24,
      text: '24 hizb sur 60',
    });
  });

  it('fills from the leading side, so it mirrors in Arabic by itself', async () => {
    setDeviceConditions({ os: 'android', rightToLeft: true });
    await render(
      <ProgressThread
        value={{ kind: 'counted', reached: 3, total: 60 }}
        accessibilityLabel="a"
        accessibilityValue="b"
      />,
    );
    expect(directionDependentStyles(screen.container)).toEqual([]);
  });

  it.each([
    [0, 0],
    [60, -1],
    [60, 2.5],
  ])('refuses %p steps with %p reached', async (total, reached) => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      render(
        <ProgressThread
          value={{ kind: 'counted', reached, total }}
          accessibilityLabel="a"
          accessibilityValue="b"
        />,
      ),
    ).rejects.toThrow(RangeError);
  });
});

describe('ProgressThread that moves on (« la ligne avance », D90)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('starts where it is; the words and VoiceOver take the new value at once', async () => {
    const thread = (reached: number) => (
      <ProgressThread
        value={{ kind: 'counted', reached, total: 5 }}
        animatesChange
        accessibilityLabel="Aujourd’hui"
        accessibilityValue={`${reached} pages sur 5`}
        testID="day"
      />
    );
    await render(thread(3));
    expect(styleOf(screen.getByTestId('day-water')).width).toBe('60%');
    await screen.rerender(thread(4));
    // The words and VoiceOver have the new value at once; the water follows.
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 4, max: 5 });
    // The frames of the spring run on the UI runtime: not observable under Jest (the length
    // itself is checked on the UI runtime below).
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByTestId('day-water')).toBeOnTheScreen();
  });

  it('draws a value behind the one heard for a moment: VoiceOver hears the state', async () => {
    await render(
      <ProgressThread
        value={{ kind: 'counted', reached: 4, total: 5 }}
        drawnValue={{ kind: 'counted', reached: 3, total: 5 }}
        accessibilityLabel="Aujourd’hui"
        accessibilityValue="4 pages sur 5"
        testID="day"
      />,
    );
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({
      now: 4,
      text: '4 pages sur 5',
    });
    expect(styleOf(screen.getByTestId('day-water')).width).toBe('60%');
  });

  it('works out the water’s length on the UI runtime as the device does (D71)', () => {
    const lengthOf = onUiRuntime(threadLengthOf);
    expect(lengthOf(0.6)).toBe('60%');
    expect(lengthOf(1.4)).toBe('100%');
    expect(lengthOf(-1)).toBe('0%');
  });
});

describe('ProgressThread that follows the finger (the presentation’s line of water, D98)', () => {
  it('draws the share the gesture gives, frame by frame; VoiceOver hears the page it rests on', async () => {
    // Under the finger, 40 % of the way from page 5 to page 6.
    const share = makeMutable(5.4 / 11);
    await render(
      <ProgressThread
        value={{ kind: 'counted', reached: 5, total: 11 }}
        followedShare={share}
        weight="thin"
        accessibilityLabel="Pages"
        accessibilityValue="Page 5 sur 11"
        testID="pager"
      />,
    );
    expect(styleOf(screen.getByTestId('pager-water')).width).toBe(`${(5.4 / 11) * 100}%`);
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 5, max: 11 });
    // Ten notches between the eleven pages: each page is a step of the line.
    expect(screen.getByTestId('pager-notch-9')).toBeOnTheScreen();
    expect(screen.queryByTestId('pager-notch-10')).toBeNull();
  });
});

describe('Pill, Avatar, Card, SectionHeader, GradientBackdrop', () => {
  it('a pill is one element, named by what its number means', async () => {
    await render(
      <Pill symbol={DROP} symbolColor="water" label="12" accessibilityLabel="12 jours de suite" />,
    );
    expect(screen.getByLabelText('12 jours de suite')).toBeOnTheScreen();
  });

  it('an avatar decorates a name: screen readers skip it', async () => {
    await render(<Avatar content={{ initial: 'I' }} color={0} size="small" testID="avatar" />);
    expect(screen.getByTestId('avatar', { includeHiddenElements: true })).toHaveProp(
      'accessibilityElementsHidden',
      true,
    );
  });

  it('a card that is a button is named, 44 points tall at least', async () => {
    const onPress = jest.fn();
    await render(
      <Card onPress={onPress} accessibilityLabel="Imane, 38 hizb">
        <AppText>Imane</AppText>
      </Card>,
    );
    const card = screen.getByRole('button', { name: 'Imane, 38 hizb' });
    expect(touchTargetHeight(card)).toBeGreaterThanOrEqual(layout.touchTarget);
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a section header is a heading with its link as a button', async () => {
    const onPress = jest.fn();
    await render(
      <SectionHeader title="Jardins voisins" action={{ label: 'Tout voir', onPress }} />,
    );
    expect(screen.getByRole('header', { name: 'Jardins voisins' })).toBeOnTheScreen();
    const link = screen.getByRole('button', { name: 'Tout voir' });
    expect(touchTargetHeight(link)).toBeGreaterThanOrEqual(layout.touchTarget);
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a gradient is a background: hidden from screen readers, touches go through', async () => {
    await render(<GradientBackdrop name="growing" extendUp={100} />);
    const all = withDescendants(screen.container);
    expect(all.some((element) => element.props.pointerEvents === 'none')).toBe(true);
    expect(screen.queryAllByRole('image')).toHaveLength(0);
  });
});
