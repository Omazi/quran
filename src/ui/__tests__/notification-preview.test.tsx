/**
 * The notification drawn as iOS shows it (D100). Audit A to Z, defect 71 (D110): its title was
 * cut on one line (« Chaque lettre lue, dix has… »); it wraps, like its body, and loses no word.
 */
import { render, screen } from '@testing-library/react-native';

import { NotificationPreview } from '../components/notification-preview';

const TITLE = 'Chaque lettre lue, dix hasanat';

describe('NotificationPreview', () => {
  it('wraps a long title instead of cutting it, and is one element for VoiceOver', async () => {
    await render(
      <NotificationPreview
        title={TITLE}
        body="Ton jardin t’attend : 5 pages ce soir."
        time="20:30"
        accessibilityPrefix="Aperçu de la notification"
        testID="preview"
      />,
    );
    const title = screen.getByText(TITLE, { includeHiddenElements: true });
    expect(title.props.numberOfLines).toBeUndefined();
    expect(screen.getByTestId('preview').props.accessibilityLabel).toBe(
      `Aperçu de la notification. ${TITLE}. Ton jardin t’attend : 5 pages ce soir. 20:30`,
    );
  });
});
