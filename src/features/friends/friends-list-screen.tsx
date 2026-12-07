import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ScrollView,
  SectionList,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import type { UserId } from '@/domain/social';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  Avatar,
  Card,
  ExampleChip,
  friendShapes,
  GlassRoundButton,
  Icon,
  layout,
  SectionHeader,
  spacing,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';

import { ExampleWeek } from './example-week';
import { avatarIndexOf, initialOf } from './friend-avatar';
import {
  FriendCardStack,
  FriendSkyCard,
  type FriendGesture,
  type FriendPin,
} from './friend-card-grid';
import { FriendRow } from './friend-garden-rows';
import { canPin } from './closeness';
import {
  featuredFriends,
  filterCountsOf,
  friendsLayoutOf,
  indexLettersOf,
  orderedFriends,
  sectionsOf,
  type Closeness,
  type FriendsFilter,
} from './friends-list-model';
import {
  FriendsButtonPair,
  FriendsFilters,
  FriendsPage,
  FriendsRow,
  FriendsSeparator,
  FriendsToast,
  LetterIndex,
} from './friends-kit';
import {
  requestsLayoutOf,
  type FriendCard,
  type FriendsModel,
  type GroupLine,
} from './friends-model';
import type { ShownRefusal } from './refusal';
import type { SocialNotice } from './social-store';
import type { FriendsListActions } from './use-friends';

const GROUP_SYMBOL: IconSymbol = { ios: 'person.3', android: 'groups' };
const PLUS_SYMBOL: IconSymbol = { ios: 'plus', android: 'add' };
const QR_SYMBOL: IconSymbol = { ios: 'qrcode', android: 'qr_code_2' };
const SCAN_SYMBOL: IconSymbol = { ios: 'qrcode.viewfinder', android: 'qr_code_scanner' };

export interface FriendsListScreenProps {
  model: FriendsModel;
  refusal: ShownRefusal | null;
  actions: FriendsListActions;
  /** Who is pinned and how often each friend was encouraged, kept on the phone. */
  closeness: Closeness;
  /** Why the demonstration shows in a build that wanted real friends (one calm line). */
  notice?: SocialNotice | null;
  /**
   * What else is read with others, after the groups under « Ensemble »: the khatma for the
   * departed (owner, 4 December 2026, question 3 of the A-to-Z audit; D109). Its rows come from
   * their own feature, which the route puts here.
   */
  together?: ReactNode;
}

/**
 * The Proches tab, award redesign (ui-award `friends`, approved on 30 November 2026), at every
 * scale (recommandation.md, section 7, and the owner's decisions of 1 December 2026; D94):
 *
 * - the title and « + » (the sheet « Ajouter un proche »), then the requests at the top, small,
 *   without a title of their own (one card, or one row per person: section 1 of the requests,
 *   validated; made smaller by the A-to-Z audit, board `07-proches`, D109);
 * - up to six friends, a card of sky each, with one named gesture;
 * - from seven, the pinned friends stay big in a row that slides (the three encouraged most when
 *   no one is pinned), then the filters « Tous », « Aujourd’hui », « Ont soif », then one compact
 *   row per friend, those who watered today first;
 * - from thirty, « Tous » goes by letter, with the index at the trailing edge;
 * - « Ensemble »: the groups, then the khatma for the departed (D109), then the line of the
 *   demonstration.
 *
 * The tab lies on the paper, as Coran and Profil do, and what scrolls dies out in a veil of the
 * paper before it passes under the tab bar (D106, `EdgeVeil`; audit 42 and 43).
 *
 * The list is the system's recycled list from seven friends (`SectionList`): 120 rows scroll as
 * lightly as 8 (lists-and-tables.md › Best practices).
 */
export function FriendsListScreen({
  model,
  refusal,
  actions,
  closeness,
  notice = null,
  together,
}: FriendsListScreenProps) {
  const { t, i18n } = useGenderedTranslation('friends');
  const insets = useSafeInsets();
  const layoutKind = friendsLayoutOf(model.friends.length);
  const [filter, setFilter] = useState<FriendsFilter>('all');
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const list = useRef<SectionList<FriendCard>>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const say = (message: string) => {
    setToast(message);
    AccessibilityInfo.announceForAccessibility(message);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), friendShapes.toastMs);
  };
  const gestureOf = (card: FriendCard, saysIt: boolean): FriendGesture => ({
    sent: actions.hasSentWater(card.userId),
    onPress: () => {
      actions.sendWater(card.userId);
      if (saysIt) {
        say(t('row.sentToast', { name: card.name }));
      }
    },
  });
  const pinOf = (card: FriendCard): FriendPin => {
    const isPinned = closeness.pinned.includes(card.userId);
    return {
      isPinned,
      toggle: canPin(closeness, card.userId)
        ? () => actions.setPinned(card.userId, !isPinned)
        : null,
    };
  };
  // Western digits in every language, as the rest of the app (D129).
  const number = (value: number) =>
    new Intl.NumberFormat(`${i18n.language}-u-nu-latn`).format(value);

  // While there is no real friend, the title is the invitation (D114): the tab does not title
  // itself « Proches » over nothing, it says what it is for. The tab bar already says « Proches ».
  const isInviting = layoutKind === 'cards' && model.isInvitation;
  const header = (
    <View style={styles.header}>
      {/* The invitation is the message of the screen, on one line as the mockup sets it (Title 1,
          brand-spec › Typographie; review of 6 December 2026, bug 16); « Proches » its title. */}
      <AppText
        variant={isInviting ? 'title1' : 'largeTitle'}
        color="heading"
        accessibilityRole="header"
        style={styles.title}
      >
        {t(isInviting ? 'invitation.title' : 'title')}
      </AppText>
      <GlassRoundButton
        symbol={PLUS_SYMBOL}
        label={t('add.title')}
        onPress={actions.addFriend}
        testID="friends-add"
      />
    </View>
  );
  const requests = <Requests model={model} actions={actions} refusal={refusal} />;
  const groups = <Together model={model} actions={actions} together={together} />;
  const footer = (
    <View style={styles.part}>
      {isInviting || (model.gardensAreExamples && model.friends.length > 0) ? (
        <AppText variant="footnote" color="muted">
          {t('list.examples')}
        </AppText>
      ) : null}
      {groups}
      {model.isDemonstration ? (
        <AppText variant="footnote" color="muted" testID="friends-demo-note">
          {notice === 'not-connected' ? t('notConnected') : t('demoNote')}
        </AppText>
      ) : null}
    </View>
  );
  const toastLayer = <FriendsToast message={toast} bottom={insets.bottom + spacing.md} />;

  if (layoutKind === 'cards') {
    // Pinned friends first, then the others in the order of the list.
    const pinned = new Set(closeness.pinned);
    const cards = [
      ...closeness.pinned
        .map((id) => model.friends.find((card) => card.userId === id))
        .filter((card): card is FriendCard => card !== undefined),
      ...model.friends.filter((card) => !pinned.has(card.userId)),
    ];
    return (
      <FriendsPage isBare isUnderTabBar testID="friends-list">
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
        >
          {header}
          {isInviting ? <Invitation onShowCode={actions.addFriend} onScan={actions.scan} /> : null}
          {requests}
          {model.friends.length === 0 ? null : (
            <FriendCardStack
              cards={cards}
              isExample={model.gardensAreExamples}
              onOpen={actions.openFriend}
              gestureOf={(card) => gestureOf(card, false)}
              pinOf={pinOf}
            />
          )}
          {isInviting ? <ExampleWeek /> : null}
          {footer}
        </ScrollView>
        {toastLayer}
      </FriendsPage>
    );
  }

  const counts = filterCountsOf(model.friends);
  const ordered = orderedFriends(model.friends, filter, layoutKind, i18n.language);
  const byLetter = layoutKind === 'indexed' && filter === 'all';
  const sections = byLetter
    ? sectionsOf(ordered, i18n.language).map((section) => ({
        key: section.letter,
        letter: section.letter,
        data: section.friends,
      }))
    : [{ key: filter, letter: null, data: ordered }];
  const letters = byLetter ? indexLettersOf(sectionsOf(ordered, i18n.language)) : [];
  const featured = featuredFriends(model.friends, closeness);
  const filters = [
    { value: 'all' as const, label: t('list.filterAll'), count: counts.all },
    { value: 'today' as const, label: t('list.filterToday'), count: counts.today },
    { value: 'thirsty' as const, label: t('list.filterThirsty'), count: counts.thirsty },
  ].map((option) => ({ ...option, countText: number(option.count) }));

  return (
    <FriendsPage isBare isUnderTabBar testID="friends-list">
      <SectionList
        ref={list}
        sections={sections}
        keyExtractor={(card) => card.userId}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        initialNumToRender={12}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {header}
            {requests}
            <Featured
              cards={featured}
              isExample={model.gardensAreExamples}
              onOpen={actions.openFriend}
              gestureOf={(card) => gestureOf(card, false)}
              pinOf={pinOf}
            />
            <FriendsFilters
              options={filters}
              value={filter}
              onChange={setFilter}
              countLabel={(count) => t('list.friendsCount', { count })}
              testID="friends-filters"
            />
          </View>
        }
        renderSectionHeader={({ section }) =>
          section.letter === null ? null : (
            <AppText
              variant="footnoteEmphasized"
              color="muted"
              accessibilityRole="header"
              style={styles.letter}
            >
              {section.letter}
            </AppText>
          )
        }
        renderItem={({ item, index, section }) => (
          <FriendRow
            card={item}
            isExample={model.gardensAreExamples}
            onOpen={actions.openFriend}
            gesture={gestureOf(item, true)}
            pin={pinOf(item)}
            isFirst={index === 0}
            isLast={index === section.data.length - 1}
            leavesIndexRoom={byLetter}
          />
        )}
        ListEmptyComponent={
          <AppText
            variant="subhead"
            color="muted"
            style={styles.none}
            testID="friends-filter-empty"
          >
            {t(filter === 'thirsty' ? 'list.noneThirsty' : 'list.noneToday')}
          </AppText>
        }
        ListFooterComponent={<View style={styles.listFooter}>{footer}</View>}
        testID="friends-rows"
      />
      {byLetter ? (
        <View pointerEvents="box-none" style={[styles.indexRoom, { bottom: insets.bottom }]}>
          <LetterIndex
            letters={letters}
            label={t('list.index')}
            onLetter={(sectionIndex) =>
              list.current?.scrollToLocation({ sectionIndex, itemIndex: 0, viewOffset: 0 })
            }
            testID="friends-index"
          />
        </View>
      ) : null}
      {toastLayer}
    </FriendsPage>
  );
}

/** The pinned friends, big, in a row that slides: the next card shows past the edge. */
function Featured({
  cards,
  isExample,
  onOpen,
  gestureOf,
  pinOf,
}: {
  cards: readonly FriendCard[];
  isExample: boolean;
  onOpen: (userId: UserId) => void;
  gestureOf: (card: FriendCard) => FriendGesture;
  pinOf: (card: FriendCard) => FriendPin;
}) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - layout.screenMargin * 2) * friendShapes.carouselShare;
  if (cards.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={cardWidth + layout.controlGap}
      style={styles.featuredBand}
      contentContainerStyle={styles.featured}
      testID="friends-featured"
    >
      {cards.map((card) => (
        <FriendSkyCard
          key={card.userId}
          card={card}
          isExample={isExample}
          onOpen={onOpen}
          gesture={gestureOf(card)}
          pin={pinOf(card)}
          width={cardWidth}
          testID={`friend-featured-${card.userId}`}
        />
      ))}
    </ScrollView>
  );
}

/**
 * While there is no real friend (D114; mockup `decouverte-proches`): the sentence of the first
 * launch's page of the friends, then the two ways in, « Mon QR code » filled and « Scanner »
 * tonal side by side (buttons.md › Style: style, not size, tells the preferred one; they stack at
 * the largest text sizes). The example friends and the example week follow, marked « Exemple ».
 * The sentence is the one validated for the presentation, said here where it serves, once the
 * title has said what the tab is for.
 */
function Invitation({ onShowCode, onScan }: { onShowCode: () => void; onScan: () => void }) {
  const { t } = useGenderedTranslation('friends');
  return (
    <View style={styles.part} testID="friends-invitation">
      <AppText variant="body" color="muted" style={styles.invitationText}>
        {t('invitation.text')}
      </AppText>
      <FriendsButtonPair>
        <ActionButton
          variant="filled"
          label={t('list.myQr')}
          symbol={QR_SYMBOL}
          onPress={onShowCode}
          grows
          testID="friends-invitation-qr"
        />
        <ActionButton
          variant="tonal"
          label={t('list.scan')}
          symbol={SCAN_SYMBOL}
          onPress={onScan}
          grows
          testID="friends-invitation-scan"
        />
      </FriendsButtonPair>
    </View>
  );
}

/**
 * The requests, at the top of the tab (recommandation.md, section 1, validated on 1 December
 * 2026): one request, the validated card, « Accepter » in green and « Refuser » soft side by side
 * (buttons.md › Style: style, not size, tells the preferred one); two or three, one card with a
 * row per person and both buttons on the row. From four, the validated design is one line that
 * opens the page « Demandes », which waits for the server (D94): until then the rows go on.
 *
 * Made small by the A-to-Z audit (board `07-proches`, D109; audit 39): no « Demandes » title, the
 * row says it (« Veut devenir ton proche »); the card's padding and the compact capsules of 44
 * points (buttons.md › Best practices: 44 by 44 at least), so that the friends come first. The
 * request stays at the top: it waits for an answer (construct.md, proposal 8).
 */
function Requests({
  model,
  actions,
  refusal,
}: {
  model: FriendsModel;
  actions: FriendsListActions;
  refusal: ShownRefusal | null;
}) {
  const { t } = useGenderedTranslation('friends');
  const layoutKind = requestsLayoutOf(model.requests.length, false);
  if (layoutKind === 'none') return null;
  // A request of the demonstration is an example, as its gardens are (D119): marked, seen and
  // heard, so that no one takes Taghread for a real person asking. Its buttons do what they say
  // on the phone only: « Accepter » makes her one more example friend, « Refuser » takes the
  // request away; nothing is sent, and the demonstration starts again at the next launch.
  const mark = model.isDemonstration ? (
    <ExampleChip label={t('card.example')} ground="card" />
  ) : undefined;
  const heard = (name: string) => {
    const label = t('card.label', { name, details: t('list.requestDetail') });
    return model.isDemonstration ? t('card.exampleLabel', { label }) : label;
  };
  return (
    <View style={styles.part}>
      {layoutKind === 'card' ? (
        model.requests.map((request) => (
          <Card
            padding="sm"
            contentGap="sm"
            key={request.userId}
            testID={`request-card-${request.userId}`}
          >
            <FriendsRow
              label={request.name}
              labelAccessory={mark}
              detail={t('list.requestDetail')}
              accessibilityLabel={heard(request.name)}
              leading={
                <Avatar
                  content={{ initial: initialOf(request.name) }}
                  color={avatarIndexOf(request.userId)}
                  size="medium"
                />
              }
              testID={`request-${request.userId}`}
            />
            <FriendsButtonPair>
              <ActionButton
                variant="filled"
                isCompact
                label={t('list.acceptShort')}
                accessibilityLabel={t('list.accept', { name: request.name })}
                onPress={() => actions.accept(request.userId)}
                grows
                testID={`request-accept-${request.userId}`}
              />
              <ActionButton
                variant="tonal"
                isCompact
                label={t('list.declineShort')}
                accessibilityLabel={t('list.decline', { name: request.name })}
                onPress={() => actions.decline(request.userId)}
                grows
                testID={`request-decline-${request.userId}`}
              />
            </FriendsButtonPair>
          </Card>
        ))
      ) : (
        <Card contentGap="none" style={styles.requestRows}>
          {model.requests.map((request, index) => (
            <View key={request.userId}>
              {index === 0 ? null : <FriendsSeparator />}
              <FriendsRow
                label={request.name}
                labelAccessory={mark}
                detail={t('list.requestDetail')}
                accessibilityLabel={heard(request.name)}
                leading={
                  <Avatar
                    content={{ initial: initialOf(request.name) }}
                    color={avatarIndexOf(request.userId)}
                    size="medium"
                  />
                }
                trailing={
                  <View style={styles.requestButtons}>
                    <ActionButton
                      variant="filled"
                      isCompact
                      fullWidth={false}
                      label={t('list.acceptShort')}
                      accessibilityLabel={t('list.accept', { name: request.name })}
                      onPress={() => actions.accept(request.userId)}
                      testID={`request-accept-${request.userId}`}
                    />
                    <ActionButton
                      variant="plain"
                      isCompact
                      fullWidth={false}
                      label={t('list.declineShort')}
                      accessibilityLabel={t('list.decline', { name: request.name })}
                      onPress={() => actions.decline(request.userId)}
                      testID={`request-decline-${request.userId}`}
                    />
                  </View>
                }
                testID={`request-${request.userId}`}
              />
            </View>
          ))}
        </Card>
      )}
      {refusal === null ? null : (
        <AppText variant="footnote" color="muted">
          {t(`refusals.${refusal}`)}
        </AppText>
      )}
    </View>
  );
}

/**
 * « Ensemble » (owner, 4 December 2026; construct.md, proposal 3; D109): what is read with others,
 * in one card. The groups, « Créer un groupe », then what the route adds (the khatma for the
 * departed), and tomorrow the challenges (D101). A title of the same rank as the friends' cards
 * would have been heavier than they are: it is the section header of the tab (`SectionHeader`).
 */
function Together({
  model,
  actions,
  together,
}: {
  model: FriendsModel;
  actions: FriendsListActions;
  together: ReactNode;
}) {
  const { t } = useGenderedTranslation('friends');
  // The group of the demonstration is an example: it says so first (D119).
  const groupLabel = (group: GroupLine) => {
    const label = t('card.label', {
      name: group.name,
      details: t('list.members', { count: group.memberCount }),
    });
    return model.isDemonstration ? t('card.exampleLabel', { label }) : label;
  };
  return (
    <View style={styles.part} testID="friends-together">
      <SectionHeader title={t('list.togetherTitle')} />
      <Card contentGap="md" style={styles.groups}>
        {model.groups.length === 0 ? (
          <FriendsRow label={t('list.noGroups')} testID="groups-empty" />
        ) : (
          model.groups.map((group) => (
            <View key={group.id}>
              <FriendsRow
                label={group.name}
                labelAccessory={
                  model.isDemonstration ? (
                    <ExampleChip label={t('card.example')} ground="card" />
                  ) : undefined
                }
                detail={t('list.members', { count: group.memberCount })}
                leading={<Icon symbol={GROUP_SYMBOL} color="actionTint" />}
                onPress={() => actions.openGroup(group.id)}
                accessibilityLabel={groupLabel(group)}
                testID={`group-${group.id}`}
              />
              <FriendsSeparator />
            </View>
          ))
        )}
        <FriendsRow
          label={t('list.createGroup')}
          labelColor="actionTint"
          leading={<Icon symbol={PLUS_SYMBOL} color="actionTint" />}
          onPress={actions.createGroup}
          accessibilityLabel={t('list.createGroup')}
          testID="groups-create"
        />
        {together}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenMargin,
    // The last line rests above the veil of the tab bar, not under it (D109).
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  listContent: { paddingTop: spacing.md, paddingHorizontal: layout.screenMargin },
  listHeader: { gap: spacing.lg, paddingBottom: spacing.md },
  listFooter: { paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  // The title of a tab starts at the same place on every tab (`layout.tabTitle`).
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: layout.tabTitle.top - spacing.md,
    columnGap: spacing.sm,
  },
  title: { flexShrink: 1, marginStart: layout.tabTitle.inset - layout.screenMargin },
  part: { gap: spacing.md },
  // The sentence sits right under the title, which has its own air above.
  invitationText: { marginTop: -spacing.xs },
  groups: { gap: spacing.none, paddingVertical: spacing.sm },
  requestRows: { paddingVertical: spacing.xs },
  requestButtons: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.xs },
  featuredBand: { flexGrow: 0, marginHorizontal: -layout.screenMargin },
  featured: {
    gap: layout.controlGap,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.md,
  },
  letter: { paddingTop: spacing.md, paddingBottom: spacing.sm, paddingHorizontal: spacing.xs },
  none: { paddingVertical: spacing.lg, textAlign: 'center' },
  indexRoom: {
    position: 'absolute',
    top: 0,
    end: 0,
    justifyContent: 'center',
  },
});
