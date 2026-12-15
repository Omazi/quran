import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Progression } from '@/domain/levels';
import { GardenPortrait, SkyLights, type PortraitThirst } from '@/features/garden';
import { GardenWaiting, useGardenArt } from '@/features/gardens';
import type { SkyChrome } from '@/features/home';
import { publishHandle } from '@/features/screen-check/handles';
import {
  AppearanceScope,
  AppText,
  GlassRoundButton,
  layout,
  profileShapes,
  ScrollEdgeVeil,
  SkyGradient,
  spacing,
  StarMark,
  useColorValues,
  useSafeInsets,
} from '@/ui';

import { PROFILE_PULL_ROOM_STEPS, PROFILE_SYMBOLS } from './config';
import { useProfileHeadSky } from './use-profile-head-sky';

/** What the garden's portrait shows now: the garden in progress, or the evening of a day held. */
export interface PortraitView {
  readonly hizbDone: number;
  readonly pagesInHizb: number;
  readonly glow: readonly string[];
  readonly focus: string | null;
  /**
   * The thirst of the garden now (D142, decision D139 point D133-2): today's portrait shows it,
   * as the home does. A past evening of the band has none: it is shown as it was.
   */
  readonly thirst?: PortraitThirst | null;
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
  // D162: nothing in its place while it comes; its 3D model first, its pictures after.
  const garden = useGardenArt(progression?.styleId ?? null);
  const { art, status: artStatus } = garden;
  // For the check's photograph: the garden's own art is there (or will not come). Until then the
  // first garden stands in for a level garden. In the app people have, publishing keeps nothing.
  const hasOwnArt = useRef(false);
  useEffect(() => {
    hasOwnArt.current = artStatus !== 'loading';
  }, [artStatus]);
  useEffect(() => publishHandle('profile-art-rest', () => hasOwnArt.current), []);
  // A dark sky melts into the page over 150 points (D106); by day the gradient's last stop is the page.
  const isDark = chrome.appearance === 'dark';
  // The gradient starts above the head, by the status bar and the room of the scroll's bounce.
  const skyTop = -(insets.top + spacing.xxl * PROFILE_PULL_ROOM_STEPS);
  // D137: the light's place and the veil behind the words, from the head as it is laid out.
  const headSky = useProfileHeadSky(chrome, canvas, skyTop, progression !== null);
  return (
    <View style={styles.hero} testID="profile-sky" onLayout={headSky.onHeadLayout}>
      <SkyGradient
        top={sky.top}
        mid={sky.mid}
        low={sky.low}
        bottom={isDark ? sky.low : canvas}
        fadeInto={isDark ? canvas : undefined}
        style={{ top: skyTop }}
        testID="profile-sky-gradient"
      />
      {/* The air the sun and the moon spread: their wide halo and their light, where the home's
          rule puts them — at the trailing end, beside the level line or under it, never on the
          words (D137). Until the words are laid out, none: they never show where they would not
          stay. The veil may darken this air without harm; the astre itself comes over it (D142). */}
      {headSky.centre === undefined ? null : (
        <SkyLights sky={sky} centre={headSky.centre} layer="glow" testID="profile-sky-lights" />
      )}
      {/* The home's scroll edge veil behind the words, as thick as the sky of the hour and the
          light beside them need for the words to read (accessibility.md › Vision; D137). */}
      {headSky.veil === null ? null : (
        <ScrollEdgeVeil
          appearance={chrome.appearance}
          opacity={headSky.veil.opacity}
          tone={headSky.veil.tone}
          style={[styles.veil, { top: headSky.veil.top, height: headSky.veil.height }]}
          testID="profile-sky-veil"
        />
      )}
      {/* The astre itself, over the veil (D142): the sun's own disc, the moon's crescent. Under
          the veil of a dark appearance the sun was a grey glow and not a sun. Only the body goes
          over: it is smaller than the room the words are kept clear of (D137), so it touches no
          word and the veil's contrast is the one it was worked out for. */}
      {headSky.centre === undefined ? null : (
        <SkyLights sky={sky} centre={headSky.centre} layer="body" testID="profile-sky-astre" />
      )}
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
        <View style={styles.who} onLayout={headSky.onWordsLayout} testID="profile-who">
          <AppText
            variant="largeTitle"
            color="heading"
            accessibilityRole="header"
            onLayout={headSky.onNameLayout}
            style={styles.hug}
            testID="profile-name"
          >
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
              onLayout={headSky.onLevelLayout}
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
      {progression === null ? null : art === null ? (
        <View
          style={[styles.portrait, { width, height: width * profileShapes.portraitHeightShare }]}
        >
          <GardenWaiting
            state={garden.status === 'unavailable' ? 'unavailable' : 'loading'}
            onRetry={garden.status === 'unavailable' ? garden.retry : undefined}
            testID="profile-portrait-waiting"
          />
        </View>
      ) : (
        <GardenPortrait
          variant={progression.styleId}
          hizbDone={portrait.hizbDone}
          pagesInHizb={portrait.pagesInHizb}
          glow={portrait.glow}
          focus={portrait.focus}
          thirst={portrait.thirst ?? null}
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
  // The name and the level are as wide as their words, so the light's place can be measured.
  hug: { alignSelf: 'flex-start' },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    columnGap: spacing.sm,
    flexWrap: 'wrap',
  },
  veil: { position: 'absolute', start: 0, end: 0 },
});
