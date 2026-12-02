import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { HIZB_COUNT } from '@/domain/quran';
import { ActionButton, AppText, Card, spacing, stateOpacity } from '@/ui';

import { formatBadgeDate } from './format';
import { badgeOfShelfItem, type BadgeView, type GardenViewBadge } from './gardens-model';
import { KhatmaBadge } from './khatma-badge';

/** Size of a badge on the shelf, and of the column that holds it with its two lines. */
const SHELF_BADGE = 92;
const SHELF_COLUMN = 112;

/** Up to this many places the shelf shares its width; past it, it scrolls sideways. */
const PLACES_WITHOUT_SCROLL = 3;

export interface BadgeShelfProps {
  items: readonly BadgeView[];
  /**
   * Shares the badge of this khatma as a picture: a "Partager" under each earned badge. Omitted on a
   * friend's shelf, which is theirs to share, not ours.
   */
  onShare?: (khatm: number) => void;
  /** Turns the "Partager" buttons off while a share runs. */
  isShareDisabled?: boolean;
  /**
   * Opens the garden of a badge (owner, 28 November 2026): a completed khatma's, whole, or the one
   * in progress as it is now. A level to come, or a garden a friend hides, opens nothing.
   */
  onOpen?: (badge: GardenViewBadge) => void;
  /**
   * `card` (default): on a white card, as a friend's profile shows it. `paper`: on the paper
   * itself, as the person's own profile does (ui-award `profile.jpg`).
   */
  surface?: 'card' | 'paper';
  testID?: string;
}

/**
 * The badges of a person (profile.png, friendProfile.png): each completed khatma's badge with its
 * garden and date, the garden in progress, and on the person's own profile the next level, "À
 * venir", nothing more (D46: a surprise). Each place is one element for VoiceOver, its whole
 * sentence; the row scrolls sideways once there are more than three.
 */
export function BadgeShelf({
  items,
  onShare,
  isShareDisabled = false,
  onOpen,
  surface = 'card',
  testID,
}: BadgeShelfProps) {
  const isScrolling = items.length > PLACES_WITHOUT_SCROLL;
  const places = items.map((item) => (
    <ShelfPlace
      key={placeKey(item)}
      item={item}
      grows={!isScrolling}
      onShare={onShare}
      isShareDisabled={isShareDisabled}
      onOpen={onOpen}
      testID={testID === undefined ? undefined : `${testID}-${placeKey(item)}`}
    />
  ));
  const Surface = surface === 'card' ? Card : View;
  return (
    <Surface testID={testID}>
      {isScrolling ? (
        <ScrollView
          horizontal
          testID={testID === undefined ? undefined : `${testID}-scroll`}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {places}
        </ScrollView>
      ) : (
        <View style={styles.row}>{places}</View>
      )}
    </Surface>
  );
}

function placeKey(item: BadgeView): string {
  return item.kind === 'earned' ? `khatma-${item.khatm}` : `${item.kind}-${item.level}`;
}

function ShelfPlace({
  item,
  grows,
  onShare,
  isShareDisabled,
  onOpen,
  testID,
}: {
  item: BadgeView;
  grows: boolean;
  onShare?: (khatm: number) => void;
  isShareDisabled: boolean;
  onOpen?: (badge: GardenViewBadge) => void;
  testID?: string;
}) {
  const { t, i18n } = useTranslation('gardens');
  const words = shelfWords(item, t, i18n.language);
  const badge = onOpen === undefined ? null : badgeOfShelfItem(item);
  const content = (
    <>
      <KhatmaBadge view={item} size={SHELF_BADGE} />
      <View style={styles.words}>
        <AppText
          variant="subheadEmphasized"
          color={item.kind === 'locked' ? 'muted' : 'heading'}
          align="center"
        >
          {words.name}
        </AppText>
        <AppText variant="footnote" color="muted" align="center">
          {words.caption}
        </AppText>
      </View>
    </>
  );
  return (
    <View style={[styles.place, grows ? styles.grows : styles.fixed]} testID={testID}>
      {/* The badge and its words are one element for VoiceOver; the button is its own, beside it. */}
      {badge === null || onOpen === undefined ? (
        <View accessible accessibilityLabel={words.label} style={styles.group}>
          {content}
        </View>
      ) : (
        // A badge opens its garden: a button with a press state (buttons.md › Best practices),
        // its sentence and what a tap does for VoiceOver.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={words.label}
          accessibilityHint={t('badges.openHint')}
          onPress={() => onOpen(badge)}
          style={badgeButtonStyle}
          testID={testID === undefined ? undefined : `${testID}-open`}
        >
          {content}
        </Pressable>
      )}
      {item.kind === 'earned' && onShare !== undefined ? (
        <ActionButton
          variant="plain"
          label={t('share.button')}
          accessibilityLabel={t('share.buttonLabel', { khatm: item.khatm })}
          onPress={() => onShare(item.khatm)}
          disabled={isShareDisabled}
          fullWidth={false}
          testID={testID === undefined ? undefined : `${testID}-share`}
        />
      ) : null}
    </View>
  );
}

/** A badge that opens its garden: dimmed while pressed (buttons.md › Best practices). */
export function badgeButtonStyle({ pressed }: { pressed: boolean }): StyleProp<ViewStyle> {
  return [styles.group, pressed ? styles.pressed : null];
}

function shelfWords(item: BadgeView, t: TFunction<'gardens'>, language: string) {
  switch (item.kind) {
    case 'earned': {
      const garden = t(`styles.${item.styleId}`);
      const date = formatBadgeDate(item.completedOn, language);
      return {
        name: garden,
        caption: date,
        label: t('badges.earnedLabel', { khatm: item.khatm, garden, date }),
      };
    }
    case 'in-progress': {
      const garden = t(`styles.${item.styleId}`);
      const progress =
        item.hizbCompleted === null
          ? t('badges.inProgress')
          : t('current.progress', { count: item.hizbCompleted, total: HIZB_COUNT });
      // « 25 hizb sur 60 » under the garden growing (ui-award `profile.jpg`): what grows, said.
      // Never a zero before the first hizb (D90: « Premier jour », not « 0 jours »).
      return {
        name: garden,
        caption:
          item.hizbCompleted === null || item.hizbCompleted === 0
            ? t('badges.inProgress')
            : progress,
        label: t('badges.inProgressLabel', { garden, progress }),
      };
    }
    case 'locked':
      return {
        name: t('badges.lockedName', { level: item.level }),
        caption: t('badges.locked'),
        label: t('badges.lockedLabel', { level: item.level }),
      };
  }
}

const styles = StyleSheet.create({
  // Stretched, so that the "Partager" of each badge sits on one line whatever the garden's name.
  row: { flexDirection: 'row', alignItems: 'stretch', columnGap: spacing.sm },
  place: { alignItems: 'center', justifyContent: 'space-between', rowGap: spacing.xs },
  group: { alignSelf: 'stretch', alignItems: 'center', rowGap: spacing.sm },
  pressed: { opacity: stateOpacity.pressed },
  grows: { flex: 1, flexBasis: 0 },
  fixed: { width: SHELF_COLUMN },
  words: { alignSelf: 'stretch', rowGap: 2 },
});
