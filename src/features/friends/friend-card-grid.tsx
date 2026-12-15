import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { UserId } from '@/domain/social';
import { useGenderedTranslation } from '@/features/gender';
import { genderContext } from '@/i18n';
import {
  ActionButton,
  AppearanceScope,
  AppText,
  ContextMenu,
  type ContextMenuItem,
  ExampleChip,
  friendShapes,
  GradientBackdrop,
  type IconSymbol,
  layout,
  Placeholder,
  radius,
  spacing,
  stateOpacity,
  useAppearance,
  useElevation,
} from '@/ui';

import { CardGarden } from './card-garden';
import { cardLines, rowLabel } from './friend-words';
import { isThirstyFriend } from './friends-list-model';
import type { FriendCard } from './friends-model';

const HEART: IconSymbol = { ios: 'heart', android: 'favorite_border' };
const DROP: IconSymbol = { ios: 'drop.fill', android: 'water_drop' };
const CHECK: IconSymbol = { ios: 'checkmark', android: 'check' };
const PIN: IconSymbol = { ios: 'pin', android: 'keep' };
const UNPIN: IconSymbol = { ios: 'pin.slash', android: 'keep_off' };

/** What a card or a row lets one do for a friend, once a day: encourage, or send water. */
export interface FriendGesture {
  /** Water was sent to this friend today: the button says so and rests. */
  readonly sent: boolean;
  readonly onPress: () => void;
}

/** The friend can be pinned above the rows (VoiceOver's action; the friend's page's menu). */
export interface FriendPin {
  readonly isPinned: boolean;
  /** Null when five friends are pinned already: the action is hidden, not dimmed. */
  readonly toggle: (() => void) | null;
}

/**
 * The context menu of a friend's card or row (touch and hold; owner's choice, D97): « Épingler »
 * or « Ne plus épingler », the same command as VoiceOver's action and the friend's page menu
 * (context-menus.md › Always make context menu items available in the main interface, too). Once
 * five friends are pinned, « Épingler » is hidden, not dimmed (› Hide unavailable menu items).
 */
export function pinMenuItems(
  pin: FriendPin | undefined,
  t: (key: 'list.pin' | 'list.unpin') => string,
): ContextMenuItem[] {
  const toggle = pin?.toggle;
  if (pin === undefined || toggle === null || toggle === undefined) return [];
  return [
    {
      label: t(pin.isPinned ? 'list.unpin' : 'list.pin'),
      symbol: pin.isPinned ? UNPIN : PIN,
      onPress: toggle,
    },
  ];
}

export interface FriendSkyCardProps {
  card: FriendCard;
  isExample: boolean;
  onOpen: (userId: UserId) => void;
  gesture: FriendGesture;
  pin?: FriendPin;
  /** In the row that slides, a card takes a share of the width; in the stack, the whole width. */
  width?: number;
  testID?: string;
}

/**
 * A friend as their garden under its sky (ui-award `friends`, approved on 30 November 2026; D94):
 * the sky blue while the garden is watered, a grey of dust from three days without water
 * (« Ont soif », owner, 1 December 2026); the garden at the trailing side, past the card's edge;
 * the name in the titles' serif, « Exemple » beside it in the demonstration, one sentence, and
 * one gesture with its name (buttons.md › Content: a few words that start with a verb):
 * « Encourager » on the glass, or « Envoyer de l’eau » in green to a garden that waits for it.
 *
 * The card opens the friend's garden; its button is a separate element, so that VoiceOver reaches
 * both (voiceover.md › Navigation).
 *
 * Audit A to Z (board `07-proches`, D109): the garden's place and its water on two whole lines
 * (`cardLines`); at night, the sky of the evening and light words, the card in the dark appearance
 * like the rest of the tab (audit 41; dark-mode.md › Dark Mode colors: dimmer backgrounds, brighter
 * foregrounds), where it stayed a card of full day on the warm black.
 */
export function FriendSkyCard({
  card,
  isExample,
  onOpen,
  gesture,
  pin,
  width,
  testID,
}: FriendSkyCardProps) {
  const { t } = useGenderedTranslation('friends');
  // The card's sky follows the appearance: the day's by day, the evening's at night (D109).
  const appearance = useAppearance();
  const shadow = useElevation('skyCard');
  const { fontScale } = useWindowDimensions();
  const isLarge = fontScale > layout.sideBySideMaxFontScale;
  const isThirsty = isThirstyFriend(card);
  const label = rowLabel(card, t);
  const lines = cardLines(card, t);
  const context = genderContext(card.gender);
  const [buttonHeight, setButtonHeight] = useState<number>(layout.touchTarget);
  const pinActions =
    pin === undefined || (pin.toggle === null && !pin.isPinned)
      ? []
      : [{ name: 'pin', label: t(pin.isPinned ? 'list.unpin' : 'list.pin') }];
  return (
    <ContextMenu
      items={pinMenuItems(pin, t)}
      previewCornerRadius={radius.l}
      style={width === undefined ? null : { width }}
      testID={testID === undefined ? `friend-menu-${card.userId}` : `${testID}-menu`}
    >
      <View
        style={[styles.card, { boxShadow: shadow }, width === undefined ? null : { width }]}
        testID={testID ?? `friend-sky-${card.userId}`}
      >
        {/* The card opens the garden; its words are read with it, as one element. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isExample ? t('card.exampleLabel', { label }) : label}
          accessibilityHint={t('list.openGarden')}
          accessibilityActions={pinActions}
          onAccessibilityAction={() => pin?.toggle?.()}
          onPress={() => onOpen(card.userId)}
          style={({ pressed }) => [styles.open, pressed && styles.pressed]}
          testID={testID === undefined ? `friend-card-${card.userId}` : `${testID}-open`}
        >
          <GradientBackdrop
            name={isThirsty ? 'friendThirsty' : 'friendWatered'}
            direction="across"
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.garden} pointerEvents="none">
            {card.garden === null ? (
              <Placeholder name={t('card.hidden')} style={styles.hidden} />
            ) : (
              <CardGarden state={card.garden} level={card.level} />
            )}
          </View>
          <View
            style={[
              styles.words,
              { maxWidth: isLarge ? friendShapes.card.wordsLarge : friendShapes.card.words },
            ]}
          >
            <AppearanceScope appearance={appearance}>
              <View style={styles.nameRow}>
                <AppText variant="title2" color="heading" style={styles.name}>
                  {card.name}
                </AppText>
                {isExample ? (
                  <ExampleChip
                    label={t('card.example')}
                    testID={`friend-card-${card.userId}-example`}
                  />
                ) : null}
              </View>
              {lines === null ? (
                <AppText variant="footnote" color="heading">
                  {t('card.hidden')}
                </AppText>
              ) : (
                <View>
                  <AppText variant="footnote" color="heading">
                    {lines.hizb}
                  </AppText>
                  <AppText variant="footnote" color="heading">
                    {lines.water}
                  </AppText>
                </View>
              )}
            </AppearanceScope>
          </View>
          {/* The room of the button, which is its own element over this corner. */}
          <View style={{ height: buttonHeight }} />
        </Pressable>
        <AppearanceScope appearance={appearance}>
          <View
            style={styles.action}
            onLayout={(event) => setButtonHeight(event.nativeEvent.layout.height)}
          >
            {isThirsty && !gesture.sent ? (
              <ActionButton
                variant="filled"
                isCompact
                fullWidth={false}
                symbol={DROP}
                label={t('row.sendWaterShort')}
                accessibilityLabel={t('row.sendWater', { name: card.name })}
                onPress={gesture.onPress}
                testID={`friend-water-${card.userId}`}
              />
            ) : (
              <ActionButton
                variant="glassInk"
                isCompact
                fullWidth={false}
                symbol={gesture.sent ? CHECK : HEART}
                // Once sent, the button keeps the words of the gesture made (brand-spec › Voix: a
                // button keeps its name): « Eau envoyée » after « Envoyer de l'eau », « Encouragé
                // aujourd'hui » after « Encourager » (review of 6 December 2026, bug 16).
                label={
                  gesture.sent
                    ? isThirsty
                      ? t('row.sentWaterShort')
                      : t('friend.encouraged', { context })
                    : t('friend.encourageShort')
                }
                accessibilityLabel={
                  gesture.sent
                    ? isThirsty
                      ? t('row.sentWater', { name: card.name })
                      : `${card.name}, ${t('friend.encouraged', { context })}`
                    : t('friend.encourage', { name: card.name })
                }
                onPress={gesture.onPress}
                isDone={gesture.sent}
                testID={`friend-encourage-${card.userId}`}
              />
            )}
          </View>
        </AppearanceScope>
      </View>
    </ContextMenu>
  );
}

export interface FriendCardStackProps {
  cards: readonly FriendCard[];
  isExample: boolean;
  onOpen: (userId: UserId) => void;
  gestureOf: (card: FriendCard) => FriendGesture;
  pinOf?: (card: FriendCard) => FriendPin;
}

/** Up to six friends: a card each, one under the other (the mockup's `friends`). */
export function FriendCardStack({
  cards,
  isExample,
  onOpen,
  gestureOf,
  pinOf,
}: FriendCardStackProps) {
  return (
    <View style={styles.stack} testID="friends-cards">
      {cards.map((card) => (
        <FriendSkyCard
          key={card.userId}
          card={card}
          isExample={isExample}
          onOpen={onOpen}
          gesture={gestureOf(card)}
          pin={pinOf?.(card)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md - spacing.xs / 2 },
  card: { borderRadius: radius.l, overflow: 'hidden' },
  // The whole card opens the garden: its least height is the card's (44 points and more).
  open: {
    minHeight: friendShapes.card.least,
    paddingVertical: friendShapes.card.paddingVertical,
    paddingHorizontal: friendShapes.card.paddingHorizontal,
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  pressed: { opacity: stateOpacity.pressed },
  // The garden at the trailing side, past the card's edge (`.fcard img.g`).
  garden: {
    position: 'absolute',
    end: -friendShapes.card.gardenOverhang,
    top: -friendShapes.card.gardenLift,
    width: friendShapes.card.gardenWidth,
  },
  hidden: { aspectRatio: 1, borderRadius: radius.m },
  words: { gap: spacing.xs / 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.sm },
  name: { flexShrink: 1 },
  action: {
    position: 'absolute',
    start: friendShapes.card.paddingHorizontal,
    bottom: friendShapes.card.paddingVertical,
    alignItems: 'flex-start',
  },
});
