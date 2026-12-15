import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';

import type { UserId } from '@/domain/social';
import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  ContextMenu,
  ExampleChip,
  friendShapes,
  GradientBackdrop,
  Icon,
  type IconSymbol,
  layout,
  Placeholder,
  radius,
  spacing,
  stateOpacity,
  useColors,
} from '@/ui';

import { CardGarden } from './card-garden';
import { pinMenuItems, type FriendGesture, type FriendPin } from './friend-card-grid';
import { compactDetails } from './friend-words';
import { isThirstyFriend } from './friends-list-model';
import type { FriendCard } from './friends-model';

const HEART: IconSymbol = { ios: 'heart', android: 'favorite_border' };
const DROP: IconSymbol = { ios: 'drop.fill', android: 'water_drop' };
const CHECK: IconSymbol = { ios: 'checkmark', android: 'check' };

/** The garden fills its picture and its corners are cut by it (the home screen's cards). */
const PICTURE_ZOOM = 1.15;

export interface FriendRowProps {
  card: FriendCard;
  isExample: boolean;
  onOpen: (userId: UserId) => void;
  gesture: FriendGesture;
  pin?: FriendPin;
  /** Where the row sits in its group: its corners and its line follow (lists-and-tables.md). */
  isFirst: boolean;
  isLast: boolean;
  /** Room kept at the trailing side for the index of letters. */
  leavesIndexRoom?: boolean;
}

/**
 * A friend's row, from seven friends (recommandation.md, section 7, validated on 1 December
 * 2026; D94): a picture of their garden under its sky (blue when watered, grey when thirsty),
 * the name, « Hizb 42 · arrosé aujourd’hui » or « Hizb 41 · 9 jours sans eau », and one round
 * button of 44 points (buttons.md › Best practices). « Encourager » is a heart alone in a pale
 * green circle (the owner's exception of 1 December 2026 to « every action says its name »: its
 * name is said by VoiceOver and written in the message after the touch); to a garden three days
 * without water, the drop on full green, « Envoyer de l’eau ». After the touch, a check.
 *
 * For VoiceOver the row is one step, « Amandier, Hizb 6 · arrosé aujourd’hui », that opens the
 * garden, with « Encourager » and « Épingler » as its actions (voiceover.md › Navigation: group
 * what belongs together); the round button is the same action for the finger.
 */
export function FriendRow({
  card,
  isExample,
  onOpen,
  gesture,
  pin,
  isFirst,
  isLast,
  leavesIndexRoom = false,
}: FriendRowProps) {
  const { t } = useGenderedTranslation('friends');
  const colors = useColors();
  const isThirsty = isThirstyFriend(card);
  const details = compactDetails(card, t);
  const label = t('card.label', { name: card.name, details });
  const gestureLabel = gesture.sent
    ? t('row.sentWater', { name: card.name })
    : isThirsty
      ? t('row.sendWater', { name: card.name })
      : t('friend.encourage', { name: card.name });
  const actions = [
    ...(gesture.sent ? [] : [{ name: 'gesture', label: gestureLabel }]),
    ...(pin === undefined || (pin.toggle === null && !pin.isPinned)
      ? []
      : [{ name: 'pin', label: t(pin.isPinned ? 'list.unpin' : 'list.pin') }]),
  ];
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'gesture') gesture.onPress();
    if (event.nativeEvent.actionName === 'pin') pin?.toggle?.();
  };
  // Touch and hold: « Épingler » / « Ne plus épingler » (D97). The lifted row takes the corners of
  // the group's ends (context-menus.md › Ensure that your preview looks good as it animates).
  return (
    <ContextMenu
      items={pinMenuItems(pin, t)}
      previewCornerRadius={radius.m}
      testID={`friend-menu-${card.userId}`}
    >
      <View
        style={[
          styles.row,
          { backgroundColor: colors.card },
          isFirst && styles.first,
          isLast && styles.last,
          leavesIndexRoom && styles.indexRoom,
        ]}
        testID={`friend-row-${card.userId}`}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isExample ? t('card.exampleLabel', { label }) : label}
          accessibilityHint={t('list.openGarden')}
          accessibilityActions={actions}
          onAccessibilityAction={onAction}
          onPress={() => onOpen(card.userId)}
          style={({ pressed }) => [styles.open, pressed && styles.pressed]}
          testID={`friend-card-${card.userId}`}
        >
          <View style={styles.picture}>
            <GradientBackdrop
              name={isThirsty ? 'friendThirsty' : 'friendWatered'}
              style={StyleSheet.absoluteFill}
            />
            {card.garden === null ? (
              <Placeholder name={t('card.hidden')} style={StyleSheet.absoluteFill} />
            ) : (
              <View style={styles.zoomed}>
                <CardGarden state={card.garden} level={card.level} />
              </View>
            )}
          </View>
          <View style={styles.words}>
            <View style={styles.nameLine}>
              <AppText variant="headline" color="heading" style={styles.name}>
                {card.name}
              </AppText>
              {/* The same mark as the cards (D119): the row is read with it already. */}
              {isExample ? (
                <ExampleChip
                  label={t('card.example')}
                  ground="card"
                  testID={`friend-example-${card.userId}`}
                />
              ) : null}
            </View>
            <AppText variant="subhead" color="muted">
              {details}
            </AppText>
          </View>
        </Pressable>
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          disabled={gesture.sent}
          onPress={gesture.onPress}
          style={({ pressed }) => [
            styles.gesture,
            gesture.sent
              ? null
              : { backgroundColor: isThirsty ? colors.action : colors.actionTonal },
            pressed && styles.pressed,
          ]}
          testID={`friend-gesture-${card.userId}`}
        >
          <Icon
            symbol={gesture.sent ? CHECK : isThirsty ? DROP : HEART}
            textStyle="body"
            color={!gesture.sent && isThirsty ? 'onAction' : 'actionTint'}
          />
        </Pressable>
        {isLast ? null : <View style={[styles.line, { backgroundColor: colors.hairlineStrong }]} />}
      </View>
    </ContextMenu>
  );
}

const PICTURE = friendShapes.row.picture;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: friendShapes.row.least,
    paddingStart: spacing.sm,
    paddingEnd: spacing.sm,
    columnGap: spacing.sm,
  },
  first: { borderTopStartRadius: radius.m, borderTopEndRadius: radius.m },
  last: { borderBottomStartRadius: radius.m, borderBottomEndRadius: radius.m },
  indexRoom: { marginEnd: friendShapes.index.width },
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.md - spacing.xs,
    paddingVertical: spacing.sm - spacing.xs / 2,
  },
  pressed: { opacity: stateOpacity.pressed },
  picture: {
    width: PICTURE,
    height: PICTURE,
    borderRadius: radius.s,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  zoomed: { transform: [{ scale: PICTURE_ZOOM }] },
  words: { flex: 1, gap: spacing.xs / 2 },
  nameLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.sm,
    rowGap: spacing.xs / 2,
  },
  name: { flexShrink: 1 },
  gesture: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The line between two rows starts after the picture (the list's inset separator).
  line: {
    position: 'absolute',
    bottom: 0,
    start: spacing.sm + PICTURE + spacing.md - spacing.xs,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
});
