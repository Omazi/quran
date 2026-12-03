/** The address of the listening sheet (D103): closed with its flag, open for a photograph. */
import { render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import ListenRoute from '../../../app/listen';
import { replaceRecitationController } from '../shared-controller';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  Redirect: ({ href }: { href: string }) => {
    const { Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
    return <MockText testID="redirect">{href}</MockText>;
  },
}));

beforeEach(async () => {
  await showLanguage('fr');
});

afterEach(async () => {
  replaceRecitationController(null);
  await resetDeviceConditions();
});

describe('the address /listen', () => {
  it('goes home while the flag `recitations` is closed', async () => {
    mockParams = { view: 'player' };
    await render(<ListenRoute />);
    expect(screen.getByTestId('redirect')).toHaveTextContent('/');
  });

  it('shows a session made of fakes for a photograph (development and preview builds)', async () => {
    mockParams = { view: 'player', preview: 'play' };
    await render(<ListenRoute />);
    expect(screen.getByTestId('player-where')).toHaveTextContent('Yusuf, verset 80 sur 111');
  });
});
