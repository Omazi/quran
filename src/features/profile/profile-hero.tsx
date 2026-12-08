import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Progression } from '@/domain/levels';
import { GardenPortrait, SkyLights } from '@/features/garden';
import { useGardenArt } from '@/features/gardens';
import type { SkyChrome } from '@/features/home';
import {
  AppearanceScope,
  AppText,
  GlassRoundButton,
  layout,
  profileShapes,
  SkyGradient,
  spacing,
  StarMark,
  useColorValues,
  useSafeInsets,
} from '@/ui';

import { PROFILE_PULL_ROOM_STEPS, PROFILE_SYMBOLS } from './config';

/** What the garden's portrait shows now: the garden in progress, or the evening of a day held. */
export interface PortraitView {
  readonly hizbDone: number;
  readonly pagesInHizb: number;
  readonly glow: readonly string[];
  readonly focus: string | null;
}

export interface ProfileHeroProps {
  /** The sky of the hour, as the home garden has it (the real sun, D51). */
  chrome: SkyChrome;
  /** The account's name, or « Profil ». */
  name: string;
  progression: Progression | null;
  portrait: PortraitView;
  /** False while the tab is not in front: the portrait lets its GL context go (D133). */
  isActive: boolean;
  onOpenSettings: () => void;
}

/**
 * The head of the profile (D134, maquette « La semaine au jardin »): the sky of the hour fading
 * into the paper; the round glass settings button at the top trailing edge (toolbars.md › Phone;
 * settings.md › General settings: rarely changed, one button away; liquid-glass.md › Where the
 * material belongs: a control floating over the content); the person's name in the title face
 * (the screen's title, voiceover.md › Use titles and headings), the level on one line with the
 * gold star of the badges; then the garden in its portrait (contract with the « portrait »
 * agent), a picture VoiceOver skips: the words under it say what it shows.
 */
export function ProfileHero({
  chrome,
  name,
  progression,
  portrait,
  isActive,
  onOpenSettings,
}: ProfileHeroProps) {
  const { t } = useTranslation('settings');
  const { t: tGardens } = useTranslation('gardens');
  const { canvas } = useColorValues();
  const insets = useSafeInsets();
  const { width } = useWindowDimensions();
  const { sky } = chrome;
  // The garden of the level: its own art once its pack is on the device (D46), level 1 until then.
  const { art } = useGardenArt(progression?.styleId ?? null);
  // A dark sky melts into the page over 150 points (D106); by day the gradient's last stop is the page.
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
      {/* The sun's soft light by day, the crescent at night, as on the home and a friend's garden. */}
      <SkyLights sky={sky} testID="profile-sky-lights" />
      <View style={styles.bar}>
        <GlassRoundButton
          symbol={PROFILE_SYMBOLS.settings}
          label={t('title')}
          tone={isDark ? 'night' : 'sky'}
          onPress={onOpenSettings}
          testID="profile-settings"
        />
      </View>
      {/* The words on the sky take its ink: light on a night sky (D121, point 2). */}
      <AppearanceScope appearance={chrome.appearance}>
        <View style={styles.who}>
          <AppText variant="largeTitle" color="heading" accessibilityRole="header">
            {name}
          </AppText>
          {progression === null ? null : (
            <View
              accessible
              accessibilityLabel={tGardens('level.chipLabel', {
                level: progression.level,
                garden: tGardens(`styles.${progression.styleId}`),
              })}
              style={styles.level}
              testID="profile-level"
            >
              <StarMark size={spacing.s4} variant="seal" />
              <AppText variant="subheadEmphasized" color="ink">
                {tGardens('level.value', { level: progression.level })}
              </AppText>
              <AppText variant="subhead" color="ink2">
                {tGardens(`styles.${progression.styleId}`)}
              </AppText>
            </View>
          )}
        </View>
      </AppearanceScope>
      {progression === null ? null : (
        <GardenPortrait
          variant={progression.styleId}
          hizbDone={portrait.hizbDone}
          pagesInHizb={portrait.pagesInHizb}
          glow={portrait.glow}
          focus={portrait.focus}
          art={art}
          isActive={isActive}
          style={[styles.portrait, { width, height: width * profileShapes.portraitHeightShare }]}
          testID="profile-portrait"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: spacing.sm },
  bar: { position: 'absolute', top: spacing.sm, end: layout.screenMargin, zIndex: 1 },
  who: {
    paddingStart: layout.screenMargin,
    paddingEnd: layout.screenMargin + profileShapes.nameEndRoom,
    paddingTop: profileShapes.nameTop,
    rowGap: spacing.xs,
  },
  portrait: { marginTop: -profileShapes.portraitRise },
  level: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm, flexWrap: 'wrap' },
});
