import { Pressable, StyleSheet, View } from 'react-native';

import type { UserId } from '@/domain/social';
import { useGenderedTranslation } from '@/features/gender';
import { AppText, Avatar, Icon, isolateName, layout, spacing, stateOpacity } from '@/ui';

import { HOME_SYMBOLS } from './config';
import type { NeighbourDetail, NeighbourGardens } from './neighbours';

/** At most this many faces on the line (the mockup's three). */
const FACES = 3;

export interface FriendsChipProps {
  neighbours: NeighbourGardens;
  onOpenFriend: (userId: UserId) => void;
}

/**
 * The line of the close ones under the title (rapport ui-complet 4.1, approved by the owner on
 * 29 November 2026): their faces, the first one's name, then their news with its unit, « Mostapha
 * · 42 hizb · 21 j de suite », and a chevron, on the sky itself. It is no longer a glass capsule:
 * a line of the page that leads somewhere, as a row's chevron says (lists-and-tables.md › Best
 * practices), while the glass is kept for what floats and acts (liquid-glass.md › Where the
 * material belongs: use it sparingly). Its words are a size below the person's own progress
 * (ux-writing › clarity: whose number this is, said first). The whole line is one 44-point button
 * (buttons.md › Best practices). Shown only once there are friends to show; signed out or alone,
 * the Proches tab says how to add one. The faces only decorate the names VoiceOver reads.
 */
export function FriendsChip({ neighbours, onOpenFriend }: FriendsChipProps) {
  const { t } = useGenderedTranslation('home');
  if (neighbours.status !== 'ready' || neighbours.gardens.length === 0) return null;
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
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
      testID="home-friends-chip"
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
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    columnGap: spacing.sm,
    minHeight: layout.touchTarget,
  },
  pressed: { opacity: stateOpacity.pressed },
  faces: { flexDirection: 'row' },
  overlap: { marginStart: -spacing.sm },
  text: { flexShrink: 1 },
});
