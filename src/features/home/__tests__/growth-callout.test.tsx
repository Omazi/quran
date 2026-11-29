import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { layout } from '@/ui';
import { touchTargetHeight } from '@/ui/test-support/environment';

import type { CalloutContent } from '../callout-content';
import type { CalloutBounds } from '../callout-placement';
import { GrowthCallout, useCalloutPlacement } from '../growth-callout';

const BOUNDS: CalloutBounds = { left: 16, right: 377, top: 160, bottom: 690 };
const LAYOUT = { nativeEvent: { layout: { x: 0, y: 0, width: 190, height: 48 } } } as never;
const centre = { x: 196, y: 420, isInFront: true };

function measuredPlacement(anchorKind: CalloutContent['anchor'] = 'growth') {
  const hook = renderHook(() => useCalloutPlacement(anchorKind, BOUNDS));
  return hook;
}

describe('useCalloutPlacement: the callout stays on its plant while the garden turns', () => {
  it('pins the box under the plant once the garden says where it stands', async () => {
    const { result } = await measuredPlacement();
    await act(() => result.current.onBoxLayout(LAYOUT));
    await act(() =>
      result.current.onAnchors({ growth: { x: 260, y: 480, isInFront: true }, centre }),
    );
    const { geometry } = result.current;
    expect(geometry.boxX.get()).toBe(165);
    expect(geometry.boxY.get()).toBe(512);
    expect(geometry.lineX.get()).toBe(260);
    expect(geometry.pinned.get()).toBe(1);
    expect(result.current.isShown).toBe(true);
  });

  it('follows each new place at once, with no easing (pinned, it moves with the garden 1:1)', async () => {
    const { result } = await measuredPlacement();
    await act(() => result.current.onBoxLayout(LAYOUT));
    await act(() =>
      result.current.onAnchors({ growth: { x: 260, y: 480, isInFront: true }, centre }),
    );
    await act(() =>
      result.current.onAnchors({ growth: { x: 200, y: 400, isInFront: true }, centre }),
    );
    expect(result.current.geometry.lineX.get()).toBe(200);
    expect(result.current.geometry.boxY.get()).toBe(432);
  });

  it('fades and leaves VoiceOver when the plant goes behind the header or off the screen', async () => {
    const { result } = await measuredPlacement();
    await act(() => result.current.onBoxLayout(LAYOUT));
    await act(() =>
      result.current.onAnchors({ growth: { x: 200, y: 100, isInFront: true }, centre }),
    );
    expect(result.current.isShown).toBe(false);
    await act(() =>
      result.current.onAnchors({ growth: { x: 200, y: 400, isInFront: true }, centre }),
    );
    expect(result.current.isShown).toBe(true);
  });

  it('pins to the fountain when nothing grows', async () => {
    const { result } = await measuredPlacement('centre');
    await act(() => result.current.onBoxLayout(LAYOUT));
    await act(() =>
      result.current.onAnchors({ growth: { x: 260, y: 480, isInFront: true }, centre }),
    );
    expect(result.current.geometry.lineX.get()).toBe(centre.x);
  });

  it('a drought hides the plant: the callout of « … t’attend » pins to the fountain', async () => {
    const { result } = await measuredPlacement('growth');
    await act(() => result.current.onBoxLayout(LAYOUT));
    await act(() => result.current.onAnchors({ growth: null, centre }));
    expect(result.current.geometry.lineX.get()).toBe(centre.x);
    expect(result.current.geometry.pinned.get()).toBe(1);
    expect(result.current.isShown).toBe(true);
  });

  it('rests above the actions, with no leader, when the garden stays a picture', async () => {
    const { result } = await measuredPlacement();
    await act(() => result.current.onBoxLayout(LAYOUT));
    await act(() => result.current.onAnchors(null));
    expect(result.current.geometry.pinned.get()).toBe(0);
    expect(result.current.geometry.boxY.get()).toBe(BOUNDS.bottom - 48);
    expect(result.current.isShown).toBe(true);
  });
});

const GROWING: CalloutContent = {
  title: 'Un palmier-dattier pousse',
  detail: 'Hizb 25 : 3 pages sur 10',
  note: null,
  accessibilityLabel: 'Un palmier-dattier pousse, Hizb 25 : 3 pages sur 10',
  anchor: 'growth',
  opensGrowth: true,
  testID: 'home-growing',
  itemKey: 'tree-25:date-palm',
};

function Callout({
  content,
  onLook,
  isMotionReduced = false,
}: {
  content: CalloutContent;
  onLook: () => void;
  isMotionReduced?: boolean;
}) {
  const placement = useCalloutPlacement(content.anchor, BOUNDS);
  const chrome = useSharedValue(1);
  return (
    <GrowthCallout
      content={content}
      placement={placement}
      appearance="light"
      veil={0.62}
      maxWidth={260}
      chrome={chrome}
      isMotionReduced={isMotionReduced}
      onLookAtGrowth={onLook}
    />
  );
}

describe('GrowthCallout: a button labelled with its words, that shows the plant', () => {
  it('is a button named by its text, with the card’s hint, large enough to touch', async () => {
    await showLanguage('fr');
    const onLook = jest.fn();
    await render(<Callout content={GROWING} onLook={onLook} />);
    const button = screen.getByRole('button', { name: GROWING.accessibilityLabel });
    expect(button).toHaveProp('accessibilityHint', 'Montre l’endroit dans le jardin');
    expect(touchTargetHeight(button)).toBeGreaterThanOrEqual(layout.touchTarget);
    await fireEvent.press(button);
    expect(onLook).toHaveBeenCalledTimes(1);
  });

  it('is plain text when nothing grows: there is no plant to show', async () => {
    await showLanguage('fr');
    await render(
      <Callout
        content={{
          ...GROWING,
          title: '60 hizb sur 60',
          detail: null,
          accessibilityLabel: '60 hizb sur 60',
          anchor: 'centre',
          opensGrowth: false,
          testID: 'home-hizb-count',
          itemKey: 'none',
        }}
        onLook={jest.fn()}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('home-hizb-count')).toHaveProp(
      'accessibilityLabel',
      '60 hizb sur 60',
    );
  });

  it('cuts each line after two at large sizes, VoiceOver keeping the whole text', async () => {
    await showLanguage('fr');
    await render(<Callout content={GROWING} onLook={jest.fn()} />);
    expect(screen.getByText(GROWING.title)).toHaveProp('numberOfLines', 2);
    expect(screen.getByText(GROWING.detail ?? '')).toHaveProp('numberOfLines', 2);
  });

  it('lays its places out from the left in Arabic too: it points at the garden, not mirrored', async () => {
    await showLanguage('ar');
    await render(<Callout content={GROWING} onLook={jest.fn()} />);
    expect(screen.getByTestId('home-callout')).toHaveStyle({ direction: 'ltr' });
  });
});
