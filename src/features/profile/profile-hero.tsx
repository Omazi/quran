import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { GardenState } from '@/domain/garden';
import type { Progression } from '@/domain/levels';
import { currentGardenOf, GardenThumb } from '@/features/gardens';
import type { SkyChrome } from '@/features/home';
import {
  GlassRoundButton,
  SkyGradient,
  pieceSizes,
  spacing,
  layout,
  useColorValues,
  useSafeInsets,
} from '@/ui';

import { PROFILE_PULL_ROOM_STEPS, PROFILE_SYMBOLS } from './config';

export interface ProfileHeroProps {
  /** The sky of the hour, as the home garden has it (the real sun, D51). */
  chrome: SkyChrome;
  progression: Progression | null;
  garden: GardenState | null;
  onOpenSettings: () => void;
}

/**
 * The top of the profile (ui-award `profile.jpg`, step 6): the person's garden under the sky of the
 * hour, as on the home screen but whole and quieter, the sky fading into the paper below it. The
 * settings are the round glass button at the top, at the end of the line (toolbars.md › Phone:
 * the actions at the top trailing edge; settings.md › General settings: rarely changed, one
 * button away). The picture is described by the words under it (the name and the level), so
 * VoiceOver skips it.
 */
export function ProfileHero({ chrome, progression, garden, onOpenSettings }: ProfileHeroProps) {
  const { t } = useTranslation('settings');
  const { canvas } = useColorValues();
  const insets = useSafeInsets();
  const { sky } = chrome;
  // A dark sky melts into the page over 150 points (D106; couleurs.md): its last stop stays the
  // low sky, and the fade does the rest. By day the gradient's own last stop is the page.
  const isDark = chrome.appearance === 'dark';
  return (
    <View style={styles.hero} testID="profile-sky">
      <SkyGradient
        top={sky.top}
        mid={sky.mid}
        low={sky.low}
        bottom={isDark ? sky.low : canvas}
        fadeInto={isDark ? canvas : undefined}
        style={{ top: -(insets.top + spacing.xxl * PROFILE_PULL_ROOM_STEPS) }}
        testID="profile-sky-gradient"
      />
      <View style={styles.bar}>
        <GlassRoundButton
          symbol={PROFILE_SYMBOLS.settings}
          label={t('title')}
          tone={chrome.appearance === 'dark' ? 'night' : 'sky'}
          onPress={onOpenSettings}
          testID="profile-settings"
        />
      </View>
      {progression === null ? null : (
        <GardenThumb
          styleId={progression.styleId}
          state={currentGardenOf(progression, garden)}
          style={styles.garden}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: spacing.sm },
  bar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: layout.screenMargin,
  },
  // The garden whole, as wide as the cards of « Mes jardins » show the one in progress.
  garden: {
    alignSelf: 'center',
    width: pieceSizes.gardenCard.current,
    marginTop: -spacing.lg,
  },
});
