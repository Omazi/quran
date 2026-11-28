import { Linking } from 'react-native';

import { LicencesScreen } from '@/features/settings';

/** "Mentions et licences", opened from the bottom of the settings. */
export default function LicencesRoute() {
  return (
    <LicencesScreen
      openLink={(url) => {
        void Linking.openURL(url);
      }}
    />
  );
}
