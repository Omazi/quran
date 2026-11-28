import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Screen, layout, spacing } from '@/ui';

import { LICENCE_NOTICES } from './licence-notices.generated';

/** Tanzil's terms: its name clearly shown, and a link to its site (assets/data/NOTICE.txt). */
export const TANZIL_URL = 'https://tanzil.net';

/** The smallest touch target (layout.md › Best practices). */
const MIN_TOUCH = 44;

export interface LicencesScreenProps {
  /** Opens an address in the system browser (the route gives `Linking.openURL`). */
  readonly openLink: (url: string) => void;
}

/**
 * "Mentions et licences", at the bottom of the settings (audit of 27 November 2026, L3 and L4):
 * who made the text of the Quran the app shows, with the attribution and the link Tanzil's terms
 * ask for, then every notice of the repository, copied whole by tools/licences/build.mjs (MIT,
 * BSD, Apache-2.0 and OFL ask that their notices go with the app). The notices keep their authors'
 * words, in English; only their headings are translated.
 */
export function LicencesScreen({ openLink }: LicencesScreenProps) {
  const { t } = useTranslation('settings');
  return (
    <Screen background="canvas" scroll testID="licences">
      <View style={styles.content}>
        <AppText>{t('licences.intro')}</AppText>

        <View style={styles.section}>
          <AppText variant="title2">{t('licences.quranTitle')}</AppText>
          <AppText>{t('licences.quranComplex')}</AppText>
          <AppText>{t('licences.quranTanzil')}</AppText>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="tanzil.net"
            hitSlop={spacing.sm}
            onPress={() => openLink(TANZIL_URL)}
            style={styles.link}
            testID="licences-tanzil-link"
          >
            <AppText color="actionTint" variant="headline">
              tanzil.net
            </AppText>
          </Pressable>
          <AppText>{t('licences.quranLayout')}</AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="title2">{t('licences.noticesTitle')}</AppText>
          <AppText color="secondaryLabel">{t('licences.noticesNote')}</AppText>
        </View>

        {LICENCE_NOTICES.map((notice) => (
          <View key={notice.id} style={styles.section} testID={`licence-notice-${notice.id}`}>
            <AppText variant="headline" accessibilityRole="header">
              {t(`licences.notices.${notice.id}`, { defaultValue: notice.title })}
            </AppText>
            <AppText variant="footnote" color="secondaryLabel" selectable>
              {notice.text}
            </AppText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenMargin,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  section: { gap: spacing.sm },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
});
