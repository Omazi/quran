/** The entrance's drawing (D149): what is on the screen, and what VoiceOver hears of it (nothing). */
import { render, screen } from '@testing-library/react-native';
import { createElement } from 'react';
import { makeMutable } from 'react-native-reanimated';

import { EntranceOverlay } from '../entrance-overlay';
import { NEVER } from '../entrance-timeline';
import type { LaunchLanding } from '../launch-session';

const LANDING: LaunchLanding = {
  picture: () => createElement('View', { testID: 'still-garden' }),
  pictureRect: { x: -80, y: 250, width: 560, height: 390 },
  basin: { x: 200, y: 430 },
  canals: [{ x: 100, y: 380 }],
  horizonY: 226,
  sky: { top: '#6FA5D5', mid: '#8EB8DC', low: '#A9CAE3', bottom: '#A1C4E1' },
  ground: { far: '#B4D1E6', near: '#6CA1C2', isWater: true },
  night: 0,
};

/** Everything here is hidden from VoiceOver: the queries look at it anyway. */
const HIDDEN = { includeHiddenElements: true };

function clock() {
  return { t: makeMutable(0), readyAt: makeMutable(NEVER), touchAt: makeMutable(NEVER) };
}

async function draw(motion: 'full' | 'reduced' | null, landing: LaunchLanding | null = LANDING) {
  await render(
    <EntranceOverlay
      motion={motion}
      isLeaving={false}
      clock={clock()}
      landing={landing}
      onLayout={() => undefined}
      onTouch={() => undefined}
    />,
  );
}

describe('the entrance overlay', () => {
  it('draws the garden at rest, the clouds, the name and the drop', async () => {
    await draw('full');
    expect(screen.getByTestId('launch-island', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('still-garden', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('launch-clouds', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('launch-name', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('launch-drop', HIDDEN)).toBeTruthy();
  });

  it('is hidden from VoiceOver and silent', async () => {
    await draw('full');
    const overlay = screen.getByTestId('launch-overlay', { includeHiddenElements: true });
    expect(overlay.props.accessibilityElementsHidden).toBe(true);
    expect(overlay.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('is only the flat mist with Reduce Motion, and before it is known', async () => {
    await draw('reduced');
    expect(screen.queryByTestId('launch-name', HIDDEN)).toBeNull();
    await draw(null);
    expect(screen.queryByTestId('launch-clouds', HIDDEN)).toBeNull();
  });

  it('comes down onto the sky alone when no screen said where its garden rests', async () => {
    await draw('full', null);
    expect(screen.queryByTestId('launch-island', HIDDEN)).toBeNull();
    expect(screen.getByTestId('launch-name', HIDDEN)).toBeTruthy();
  });
});
