/**
 * The first drop of the first day (D150): the entrance's drop of light (D149), not a symbol — the
 * lit tear and its trail falling into the basin, then its flash and its two rings.
 */
import { render, screen } from '@testing-library/react-native';

import { LightDrop } from '../light-drop';

// `mock` prefix: what the entrance's shared pieces were given.
const mockGiven: Record<string, unknown> = {};
jest.mock('@/features/launch', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const stub = (name: string) =>
    function Stub(props: object) {
      mockGiven[name] = props;
      return <View testID={`entrance-${name}`} />;
    };
  return { DropPicture: stub('drop'), TrailPicture: stub('trail'), SplashRings: stub('splash') };
});

describe('the first drop of the first day', () => {
  it('is drawn with the entrance’s own drop, trail and splash', async () => {
    await render(
      <LightDrop
        from={{ x: 196, y: 80 }}
        to={{ x: 196, y: 430 }}
        fallMs={700}
        width={393}
        height={852}
      />,
    );
    expect(screen.getByTestId('first-day-drop')).toBeTruthy();
    expect(screen.getByTestId('entrance-drop')).toBeTruthy();
    expect(screen.getByTestId('entrance-trail')).toBeTruthy();
    expect(screen.getByTestId('entrance-splash')).toBeTruthy();
    expect(mockGiven.splash).toMatchObject({ basin: { x: 196, y: 430 }, width: 393 });
    // Not the outlined symbol of the reader's drop any more.
    expect(screen.queryByTestId('reader-drop')).toBeNull();
  });
});
