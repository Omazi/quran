import { Pressable, StyleSheet, View, type LayoutRectangle } from 'react-native';

import type { UserId } from '@/domain/social';
import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  Avatar,
  GlassSurface,
  Icon,
  isolateName,
  layout,
  pieceSizes,
  spacing,
  stateOpacity,
} from '@/ui';

import { HOME_SYMBOLS } from './config';
import type { NeighbourDetail, NeighbourGardens } from './neighbours';

/** At most this many faces on the line (the mockup's three). */
const FACES = 3;

export interface FriendsChipProps {
  neighbours: NeighbourGardens;
  onOpenFriend: (userId: UserId) => void;
  /** The glass of the sky of the hour: its appearance and the opacity of its tint (`useSkyChrome`). */
  glass: { readonly appearance: 'light' | 'dark'; readonly veil: number };
  /** Where the line lies in its parent: the home sun stands beside it (`homeSkyBodyCentre`). */
  onLayout?: (frame: LayoutRectangle) => void;
}

/** Whether the line is shown: once there are friends to show. */
export function hasFriendLine(neighbours: NeighbourGardens): boolean {
  return neighbours.status === 'ready' && neighbours.gardens.length > 0;
}

/**
 * The line of the close ones under the title (rapport ui-complet 4.1): their faces, the first
 * one's name, then their news with its unit, « Mostapha · hizb 43 · 21 j de suite », and a chevron.
 * Since the audit A à Z (défaut 20, maquette 01-accueil.jpg validated on 4 December 2026) it lies in
 * a pill of glass again: as a bare line of text on the sky nobody saw that it could be touched. The
 * glass floats over the garden and leads somewhere (liquid-glass.md › Where the material belongs:
 * the functional layer), the chevron says where (lists-and-tables.md › Best practices). Its words
 * are a size below the person's own progress (ux-writing › clarity). The whole row is one
 * 44-point button around the 36-point pill (buttons.md › Best practices), with a pressed state.
 * Shown only once there are friends to show; signed out or alone, the Proches tab says how to add
 * one. The faces only decorate the names VoiceOver reads.
 */
export function FriendsChip({ neighbours, onOpenFriend, glass, onLayout }: FriendsChipProps) {
  const { t } = useGenderedTranslation('home');
  if (!hasFriendLine(neighbours) || neighbours.status !== 'ready') return null;
  const gardens = neighbours.gardens;
  const first = gardens[0];
  if (first === undefined) return null;
  const names = gardens
    .slice(0, FACES)
    .map((garden) => garden.name)
    .join(', ');
  const news = detailText(first.detail, t);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('friendsChip.label', { names })}. ${first.name}, ${news}`}
      accessibilityHint={t('friendsChip.hint', { name: first.name })}
      onPress={() => onOpenFriend(first.userId)}
      onLayout={onLayout === undefined ? undefined : (event) => onLayout(event.nativeEvent.layout)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID="home-friends-chip"
    >
      <GlassSurface
        appearance={glass.appearance}
        shape="capsule"
        veil={glass.veil}
        style={styles.pill}
        testID="home-friends-chip-glass"
      >
        <View style={styles.faces}>
          {gardens.slice(0, FACES).map((garden, index) => (
            <View key={garden.userId} style={index > 0 ? styles.overlap : null}>
              <Avatar
                content={garden.initial === null ? { initial: '·' } : { initial: garden.initial }}
                color={garden.colorIndex}
                size="small"
              />
            </View>
          ))}
        </View>
        <AppText
          variant="footnote"
          color="heading"
          numberOfLines={2}
          style={styles.text}
          testID="home-friends-chip-text"
        >
          <AppText variant="footnote" emphasized color="heading">
            {isolateName(first.name)}
          </AppText>
          {` · ${news}`}
        </AppText>
        <Icon symbol={HOME_SYMBOLS.chevron} textStyle="footnote" color="heading" />
      </GlassSurface>
    </Pressable>
  );
}

function detailText(
  detail: NeighbourDetail,
  t: ReturnType<typeof useGenderedTranslation>['t'],
): string {
  switch (detail.kind) {
    case 'watered':
    case 'rested':
    case 'thirsty':
      return t(`neighbours.${detail.kind}`, { hizb: detail.hizb, count: detail.days });
    case 'dry':
    case 'new':
      return t(`neighbours.${detail.kind}`, { hizb: detail.hizb });
    case 'complete':
    case 'hidden':
      return t(`neighbours.${detail.kind}`);
  }
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    minHeight: layout.touchTarget,
    justifyContent: 'center',
  },
  // The mockup's `.friends`: 5 before the faces, 10 after the chevron, 8 between.
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: pieceSizes.friendsPill,
    paddingStart: spacing.xs + spacing.xs / 4,
    paddingEnd: spacing.sm + spacing.xs / 2,
    paddingVertical: spacing.xs / 2,
  },
  pressed: { opacity: stateOpacity.pressed },
  faces: { flexDirection: 'row' },
  overlap: { marginStart: -spacing.sm },
  text: { flexShrink: 1 },
});
