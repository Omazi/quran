import { Pressable, StyleSheet, View } from 'react-native';

import type { GardenPhase } from '@/domain/garden';
import type { UserId } from '@/domain/social';
import { GARDEN_PICTURE_ASPECT_RATIO, GardenScene } from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import { genderContext } from '@/i18n';
import {
  AppText,
  Avatar,
  Card,
  GradientBackdrop,
  Icon,
  layout,
  Placeholder,
  radius,
  spacing,
  stateOpacity,
  useColors,
  type IconSymbol,
} from '@/ui';

import { avatarIndexOf, initialOf } from './friend-avatar';
import { rowDetails, rowLabel } from './friend-words';
import type { FriendCard } from './friends-model';

const DISCLOSURE: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };
const DROP: IconSymbol = { ios: 'drop.fill', android: 'water_drop' };

/** The phases where a garden waits for water: its row offers to send some. */
const THIRSTY: ReadonlySet<GardenPhase> = new Set(['thirsty', 'wilting', 'dying', 'dead']);

/** The garden fills its tile and its corners are cut by it (the home screen's cards). */
const TILE_ZOOM = 1.12;

/** Whether a friend's garden waits for water. A hidden garden says nothing. */
export function isThirstyGarden(card: FriendCard): boolean {
  return card.garden !== null && THIRSTY.has(card.garden.phase);
}

export interface FriendGardenRowsProps {
  cards: readonly FriendCard[];
  /** The gardens are the demonstration's: each says "Exemple", on its garden and aloud. */
  areExamples?: boolean;
  onOpen: (userId: UserId) => void;
  /** « Envoyer de l'eau »: the encouragement that already exists, under its v3 words. */
  onSendWater: (userId: UserId) => void;
  /** Whether water was sent to this friend today: the button says so and rests. */
  hasSentWater: (userId: UserId) => boolean;
}

/**
 * Their gardens first, v3 (award review, approved by the owner on 28 November 2026): one row per
 * friend, the garden on its tile of sky, the name, and one sentence, « Hizb 38 sur 60, arrosé
 * aujourd’hui ». No column of streaks to rank people (Gentler Streak: compare with oneself). A
 * garden that waits for water gets one gesture, a round 44-point button « Envoyer de l’eau à
 * Sarah » (buttons.md › Best practices: 44 × 44), beside the row and not inside it, so that
 * VoiceOver reaches both (voiceover.md › Navigation).
 */
export function FriendGardenRows({
  cards,
  areExamples = false,
  onOpen,
  onSendWater,
  hasSentWater,
}: FriendGardenRowsProps) {
  return (
    <View style={styles.list} testID="friends-gardens">
      {cards.map((card) => (
        <FriendGardenRow
          key={card.userId}
          card={card}
          isExample={areExamples}
          onOpen={onOpen}
          onSendWater={onSendWater}
          sent={hasSentWater(card.userId)}
        />
      ))}
    </View>
  );
}

function FriendGardenRow({
  card,
  isExample,
  onOpen,
  onSendWater,
  sent,
}: {
  card: FriendCard;
  isExample: boolean;
  onOpen: (userId: UserId) => void;
  onSendWater: (userId: UserId) => void;
  sent: boolean;
}) {
  const { t } = useGenderedTranslation('friends');
  const colors = useColors();
  const isThirsty = isThirstyGarden(card);
  const label = rowLabel(card, t);
  const context = genderContext(card.gender);
  return (
    <Card tone="raised" padding="sm" testID={`friend-row-${card.userId}`}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isExample ? t('card.exampleLabel', { label }) : label}
          onPress={() => onOpen(card.userId)}
          style={({ pressed }) => [styles.open, pressed && styles.pressed]}
          testID={`friend-card-${card.userId}`}
        >
          <View style={styles.tile}>
            <GradientBackdrop
              name={isThirsty ? 'thirsty' : 'growing'}
              style={StyleSheet.absoluteFill}
            />
            {card.garden === null ? (
              <Placeholder name={t('card.hidden')} style={styles.hidden} />
            ) : (
              <View style={styles.zoomed}>
                <GardenScene state={card.garden} size="band" />
              </View>
            )}
            {isExample ? (
              <View
                style={[styles.example, { backgroundColor: colors.exampleChip }]}
                testID={`friend-card-${card.userId}-example`}
              >
                <AppText variant="footnote" color="dateLabel">
                  {t('card.example')}
                </AppText>
              </View>
            ) : null}
          </View>
          <View style={styles.words}>
            <View style={styles.nameRow}>
              <Avatar
                content={{ initial: initialOf(card.name) }}
                color={avatarIndexOf(card.userId)}
                size="small"
              />
              <AppText variant="pillTitle" color="heading" style={styles.name}>
                {card.name}
              </AppText>
            </View>
            <AppText variant="subhead" color="muted">
              {rowDetails(card, t)}
            </AppText>
          </View>
          {isThirsty ? null : <Icon symbol={DISCLOSURE} textStyle="footnote" color="muted" />}
        </Pressable>
        {isThirsty ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(sent ? 'row.sentWater' : 'row.sendWater', {
              name: card.name,
              context,
            })}
            accessibilityState={{ disabled: sent }}
            disabled={sent}
            onPress={() => onSendWater(card.userId)}
            style={({ pressed }) => [
              styles.water,
              { backgroundColor: sent ? colors.waterFill : colors.waterTrack },
              pressed && styles.pressed,
            ]}
            testID={`friend-water-${card.userId}`}
          >
            <Icon symbol={DROP} textStyle="title3" color={sent ? 'onAction' : 'waterFill'} />
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

const TILE = layout.touchTarget * 2;

const styles = StyleSheet.create({
  list: { gap: layout.controlGap },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', columnGap: spacing.md },
  pressed: { opacity: stateOpacity.pressed },
  tile: {
    width: TILE,
    minHeight: TILE,
    borderRadius: radius.lg,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  zoomed: { transform: [{ scale: TILE_ZOOM }] },
  hidden: { aspectRatio: GARDEN_PICTURE_ASPECT_RATIO },
  example: {
    position: 'absolute',
    top: spacing.xs,
    start: spacing.xs,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
  },
  words: { flex: 1, gap: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  water: {
    minWidth: layout.touchTarget,
    minHeight: layout.touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: spacing.xs,
  },
});
