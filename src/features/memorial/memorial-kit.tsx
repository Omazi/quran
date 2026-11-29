import { Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { MEMORIAL_CONFIG } from '@/domain/memorial';
import type { Gender } from '@/domain/shared/gender';
import {
  GardenView3D,
  mixHex,
  previewGardenState,
  SkyLights,
  type StageRoom,
} from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import {
  AppearanceScope,
  AppText,
  ArabicDisplayText,
  Avatar,
  GlassSurface,
  glassVeilMinimum,
  Icon,
  layout,
  memorialShapes,
  SkyGradient,
  spacing,
  useColorValues,
  type IconTextStyle,
} from '@/ui';

import type { MemorialPerson } from './memorial-model';
import type { MemorialSky } from './memorial-sky';

/** The foot of the sky, a quarter of the way back to its middle, as the home sky (`living-home`). */
const SKY_FOOT = 0.25;

/** The emblem of the khatma: the mockup's « goutte », an SF Symbol (deviation of D59). */
export const EMBLEM_SYMBOL = { ios: 'drop', android: 'water_drop' } as const;

export function Emblem({ textStyle = 'title2' }: { textStyle?: IconTextStyle }) {
  return <Icon symbol={EMBLEM_SYMBOL} textStyle={textStyle} color="ornament" />;
}

/**
 * The system's navigation bar over the sky, transparent, with its back button alone
 * (toolbars.md › Navigation): the chevron in the colour of the words of the sky's appearance.
 */
export function MemorialBar({ appearance }: { appearance: 'light' | 'dark' }) {
  const colors = useColorValues(appearance);
  return (
    <Stack.Screen
      options={{
        headerShown: true,
        headerTransparent: true,
        title: '',
        headerTintColor: colors.heading,
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false,
        statusBarStyle: appearance === 'dark' ? 'light' : 'dark',
      }}
    />
  );
}

export interface MemorialSceneProps {
  sky: MemorialSky;
  /** The memorial garden's step (8 to 60); null: no garden on this screen. */
  gardenStep: number | null;
  /** Where the garden may stand, between the header and the card (points from the top). */
  room?: StageRoom | null;
  /**
   * A veil of the glass's tint over the garden, for a screen of choices laid on it (the mockup's
   * `veil: .95` of « Choisis ta part »): 0 for none.
   */
  veil?: number;
  children: ReactNode;
  testID?: string;
}

/**
 * The page of a memorial screen: the soft sky of the hour (dawn, night or dusk), the garden that
 * never fades in 3D, and the words in the appearance of the sky. The garden is content: no glass
 * on it (liquid-glass.md › Where the material belongs).
 */
export function MemorialScene({
  sky,
  gardenStep,
  room = null,
  veil = 0,
  children,
  testID,
}: MemorialSceneProps) {
  const colors = useColorValues(sky.appearance);
  return (
    <View style={styles.screen} testID={testID}>
      <SkyGradient
        top={sky.colors.top}
        mid={sky.colors.mid}
        low={sky.colors.low}
        bottom={mixHex(sky.colors.low, sky.colors.mid, SKY_FOOT)}
      />
      {/* The moon and the stars at night, the sun's glow at dawn and dusk: the home's own lights. */}
      <SkyLights sky={sky.gardenSky} testID="memorial-sky-lights" />
      {gardenStep === null ? null : (
        <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="memorial-garden">
          <GardenView3D
            state={previewGardenState({ hizbCompleted: gardenStep, readsToday: true })}
            hintPlacement="none"
            living={{ sky: sky.gardenSky, life: sky.life, room }}
            testID="memorial-garden-3d"
          />
        </View>
      )}
      {veil > 0 ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassVeil, opacity: veil }]}
        />
      ) : null}
      <AppearanceScope appearance={sky.appearance}>{children}</AppearanceScope>
    </View>
  );
}

/** The glass card at the bottom of a memorial screen (`.glass.thick.card`, corners of 38). */
export function MemorialCard({
  appearance,
  children,
  onLayout,
  testID,
}: {
  appearance: 'light' | 'dark';
  children: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
  testID?: string;
}) {
  return (
    <View style={styles.cardRoom} onLayout={onLayout}>
      <GlassSurface
        appearance={appearance}
        shape="sheet"
        veil={glassVeilMinimum.memorialCard[appearance]}
        style={styles.card}
        testID={testID}
      >
        {children}
      </GlassSurface>
    </View>
  );
}

/** The blessing after the name, agreed with the deceased person's gender. */
export function Blessing({ gender, align }: { gender: Gender; align: 'start' | 'center' }) {
  const { t } = useGenderedTranslation('memorial');
  return (
    <ArabicDisplayText text={t('rahma', { context: gender })} variant="blessing" align={align} />
  );
}

/** The faces of who read today and the first one's news (`.glass` chip of the khatma screen). */
export function TodayChip({
  people,
  appearance,
}: {
  people: readonly MemorialPerson[];
  appearance: 'light' | 'dark';
}) {
  const { t } = useGenderedTranslation('memorial');
  const first = people[0];
  if (first === undefined) return null;
  const shown = people.slice(0, 3);
  return (
    <View
      style={styles.chipRoom}
      accessible
      accessibilityLabel={t('khatma.todayLabel', { names: people.map((p) => p.name).join(', ') })}
      testID="memorial-today"
    >
      <GlassSurface
        appearance={appearance}
        shape="capsule"
        veil={glassVeilMinimum.memorialChip[appearance]}
        style={styles.chip}
      >
        <View style={styles.faces}>
          {shown.map((person, index) => (
            <View key={person.id} style={index > 0 ? styles.overlap : null}>
              <Avatar
                content={{ initial: person.initial }}
                color={person.avatar.color}
                size="small"
              />
            </View>
          ))}
        </View>
        <AppText variant="subhead" color="heading" style={styles.chipText}>
          {t('khatma.today', { name: first.name })}
        </AppText>
      </GlassSurface>
    </View>
  );
}

/**
 * The small label over a group (the mockup's `.gh`: « En mémoire », « Du Coran »): Footnote
 * emphasized, muted, a heading for VoiceOver (voiceover.md › Navigation).
 */
export function GroupLabel({ title }: { title: string }) {
  return (
    <AppText
      variant="footnoteEmphasized"
      color="muted"
      accessibilityRole="header"
      style={styles.group}
    >
      {title}
    </AppText>
  );
}

/** Tracks the room the garden may take: below the header, above the card. */
export function useGardenRoom(): {
  room: StageRoom | null;
  onHeaderLayout: (event: LayoutChangeEvent) => void;
  onCardLayout: (event: LayoutChangeEvent) => void;
} {
  const [top, setTop] = useState<number | null>(null);
  const [bottom, setBottom] = useState<number | null>(null);
  return {
    room: top === null || bottom === null || bottom <= top ? null : { top, bottom },
    onHeaderLayout: (event) => {
      const { y, height } = event.nativeEvent.layout;
      setTop(y + height);
    },
    onCardLayout: (event) => setBottom(event.nativeEvent.layout.y),
  };
}

/** The garden's step a khatma is born with, for the screens before any page. */
export const FIRST_GARDEN_STEP = MEMORIAL_CONFIG.gardenFirstStep;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  cardRoom: {
    paddingHorizontal: memorialShapes.cardInset,
    paddingBottom: memorialShapes.cardInset,
  },
  card: { padding: memorialShapes.cardPadding },
  chipRoom: { alignSelf: 'flex-start', maxWidth: '100%' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: layout.touchTarget,
    paddingStart: spacing.xs + spacing.xs / 2,
    paddingEnd: spacing.md,
  },
  faces: { flexDirection: 'row' },
  overlap: { marginStart: -spacing.sm },
  chipText: { flexShrink: 1 },
  group: { marginHorizontal: spacing.xs },
});
