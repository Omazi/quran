/**
 * The one piece for loading, empty, offline and error (D88, ui-award planche 11): never a dead end,
 * its gestures the app's capsules (D87), stacked when the text is large.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ContentState } from '..';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '../test-support/environment';
import { layout, pieceSizes } from '../tokens';

afterEach(resetDeviceConditions);

describe('ContentState', () => {
  it('says what is missing, what to do, and offers it as two capsules side by side', async () => {
    setDeviceConditions({ os: 'ios' });
    const onQr = jest.fn();
    await render(
      <ContentState
        kind="empty"
        symbol={{ ios: 'person.2', android: 'group' }}
        title="Tu n’as pas encore de proches"
        text="Ajoute quelqu’un avec ton code, ou en scannant le sien."
        primary={{ label: 'Mon QR code', onPress: onQr, testID: 'qr' }}
        secondary={{ label: 'Scanner', onPress: jest.fn(), testID: 'scan' }}
        testID="state"
      />,
    );
    expect(screen.getByRole('header', { name: 'Tu n’as pas encore de proches' })).toBeOnTheScreen();
    expect(
      screen.getByText('Ajoute quelqu’un avec ton code, ou en scannant le sien.'),
    ).toBeOnTheScreen();
    const qr = screen.getByRole('button', { name: 'Mon QR code' });
    // The app's capsule (54 points), never a system button alone in its host (D87).
    expect(
      styleOf(screen.getByTestId('qr')).minHeight ?? styleOf(screen.getByTestId('qr')).height,
    ).toBe(pieceSizes.actionHeight);
    fireEvent.press(qr);
    expect(onQr).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Scanner' })).toBeOnTheScreen();
    expect(styleOf(screen.getByTestId('state-actions')).flexDirection).toBe('row');
  });

  it('stacks its capsules when the text is large', async () => {
    setDeviceConditions({ os: 'ios', fontScale: layout.sideBySideMaxFontScale + 0.1 });
    await render(
      <ContentState
        kind="error"
        title="Impossible de charger"
        text="Réessaie dans un instant."
        primary={{ label: 'Réessayer', onPress: jest.fn() }}
        secondary={{ label: 'Fermer', onPress: jest.fn() }}
        testID="state"
      />,
    );
    const row = screen.getByTestId('state-actions');
    expect(styleOf(row).flexDirection).toBe('column');
    expect(screen.getByTestId('state-symbol')).toBeOnTheScreen();
  });

  it('gives offline its own symbol when none is given', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <ContentState
        kind="offline"
        title="Hors ligne"
        text="Tes pages sont gardées ici."
        testID="off"
      />,
    );
    expect(screen.getByTestId('off-symbol')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the system activity indicator while the content comes, named for VoiceOver', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<ContentState kind="loading" accessibilityLabel="Chargement de tes proches" />);
    // An ActivityIndicator: the role is set, the test renderer does not count it as accessible.
    expect(screen.getByLabelText('Chargement de tes proches')).toBeOnTheScreen();
  });
});
