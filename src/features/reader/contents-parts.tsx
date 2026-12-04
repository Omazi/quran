import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { quranStructure } from '@/data/quran';
import { HIZB_PER_JUZ, QUARTERS_PER_HIZB, type DivisionMark } from '@/domain/quran';
import { getDisplayedLanguage } from '@/i18n';
import {
  ContentState,
  ActionButton,
  AppText,
  Card,
  Icon,
  StarMark,
  emphasisWeight,
  fontFamily,
  layout,
  pieceSizes,
  radius,
  readerShapes,
  spacing,
  stateOpacity,
  QuranText,
  useColors,
  useColorValues,
  useElevation,
  type IconSymbol,
  ProgressThread,
} from '@/ui';

import type { HizbEntry, SurahEntry } from './contents-model';
import { divisionLabel, divisionMarginGlyph } from './division-label';
import { surahDisplayName } from './surah-name';
import type { ContentsModel } from './use-contents-model';

const BOOK_SYMBOL: IconSymbol = { ios: 'book', android: 'menu_book' };
const CHEVRON_SYMBOL: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };
const BOOKMARK_SYMBOL: IconSymbol = { ios: 'bookmark.fill', android: 'bookmark' };
const EMPTY_BOOKMARK_SYMBOL: IconSymbol = { ios: 'bookmark', android: 'bookmark_border' };
const DONE_SYMBOL: IconSymbol = { ios: 'checkmark', android: 'check' };
const { shadowOpacity, shadowRadius } = readerShapes;
/** How far the first line of « Reprendre » fades from its end: a third of the line. */
const FIRST_LINE_FADE = `${pieceSizes.resumeLineFade * 100}%`;
/** The margin mark of the last quarter passed, by quarters passed (1..3). */
const MARK_OF_QUARTERS_READ: readonly (DivisionMark | null)[] = [
  null,
  'quarter',
  'half',
  'threeQuarters',
];

/**
 * « Reprendre », the hero of the Quran tab (ui-award `coran.jpg`, step 6; audit-az `04-coran.jpg`,
 * D108): on the reading paper with a thin golden edge, the surah being read in the title face and
 * its Arabic name in gold, the last marker of the mushaf's margin passed (« ¼ du hizb 25 »), the
 * first line of that page as the mushaf prints it, fading where the card cuts it, then the one
 * filled button of the screen, « Reprendre page 245 » (buttons.md › Style: one prominent button for
 * the most likely action; writing.md › Be action oriented). Each thing is said once
 * (writing.md › Be clear): no « Reprendre la lecture » above the name, no « Page 245 » beside the
 * marker, the button says both. The card is not a button: the button is (one action, one target).
 * In Arabic the surah is already named in Arabic, so the gold name is not repeated.
 */
export function ResumeHero({
  resume,
  line,
  onResume,
}: {
  resume: ContentsModel['resume'];
  line: ContentsModel['resumeLine'];
  onResume: () => void;
}) {
  const { t } = useTranslation('reader');
  const colors = useColors();
  const { paper } = useColorValues();
  const shadow = useElevation('card');
  const name = surahDisplayName(resume.surah);
  const isArabic = getDisplayedLanguage() === 'ar';
  const marker = divisionLabel(t, resume.marker);
  return (
    <View
      style={[styles.hero, { backgroundColor: colors.paper, boxShadow: shadow }]}
      testID="contents-resume"
    >
      {/* The golden edge, gold at a little under half (`.qr-resume`: gold-line at 45 %): a
          thread around the paper, not a frame. */}
      <View
        pointerEvents="none"
        style={[styles.heroEdge, { borderColor: colors.goldLine }]}
        testID="contents-resume-edge"
      />
      <View style={styles.heroTop}>
        <View style={styles.heroWords}>
          <AppText variant="title2" color="ink" numberOfLines={1} accessibilityRole="header">
            {name}
          </AppText>
          <AppText
            variant="footnote"
            color="ink2"
            accessibilityLabel={divisionLabel(t, resume.marker, 'spoken')}
            testID="contents-resume-where"
          >
            {marker}
          </AppText>
        </View>
        {isArabic ? null : <ArabicName name={quranStructure.surah(resume.surah).nameArabic} />}
      </View>
      {line === null || line.length === 0 ? null : (
        <View style={styles.firstLine} testID="contents-resume-line">
          <QuranText runs={line} variant="openingWords" align="start" numberOfLines={1} />
          {/* The line fades where the card cuts it, at its end: the left, Arabic reads from the
              right in every interface. The gradient runs left to right on every platform, over
              the whole line: no side to mirror. A plain colour: it is a gradient. */}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: `linear-gradient(90deg, ${paper} 0%, ${paper}00 ${FIRST_LINE_FADE})`,
              },
            ]}
          />
        </View>
      )}
      <ActionButton
        symbol={BOOK_SYMBOL}
        label={t(resume.hasStarted ? 'contents.resume.action' : 'contents.resume.start', {
          page: resume.page,
        })}
        accessibilityLabel={t(
          resume.hasStarted ? 'contents.resume.spoken' : 'contents.resume.startSpoken',
          { surah: name, page: resume.page },
        )}
        onPress={onResume}
        testID="contents-resume-button"
      />
    </View>
  );
}

/**
 * A surah's Arabic name in gold, in the title font of Arabic names, as the mockup writes « يوسف »
 * at the end of the hero and of each row. A name, set larger than the words around it; it grows
 * with the text size of the title it sits beside.
 */
function ArabicName({ name, size = 'large' }: { name: string; size?: 'large' | 'row' }) {
  const colors = useColors();
  return (
    <Text
      accessibilityLanguage="ar"
      dynamicTypeRamp="title2"
      style={[styles.arabicName, readerShapes.arabicName[size], { color: colors.goldInk }]}
    >
      {name}
    </Text>
  );
}

/**
 * The shortcuts under « Reprendre » (refonte 6.1; audit-az `04-coran.jpg`, D108): low rows side by
 * side, equal shares, the most likely first (layout.md › Visual hierarchy); one alone takes the
 * width. Each child is a `ShortcutTile`.
 */
export function ShortcutRow({ children }: { children: ReactNode }) {
  return (
    <View style={styles.shortcuts} testID="contents-shortcuts">
      {children}
    </View>
  );
}

export interface ReaderChoiceOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

/**
 * A choice between closely related views or values, drawn as the mockup's segmented control
 * (`.seg`): a warm track and a white thumb under the chosen label. Each segment is a radio button
 * for screen readers, 44 points tall (segmented-controls.md › Best practices: closely related
 * choices, equal widths, nouns; deviation 83). On glass (the reader's « Aa » panel), the track is
 * the glass well and the thumb the strong glass, both labels semibold.
 */
export function ReaderSegmented<Value extends string>({
  label,
  options,
  value,
  onChange,
  fitsContent = false,
  sharesFromLabels = false,
  tone = 'page',
  testID,
}: {
  label: string;
  options: readonly ReaderChoiceOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** True in a bar, where the control takes the width of its labels instead of the whole row. */
  fitsContent?: boolean;
  /**
   * True when the labels differ much in length (« Sourates | Juz | Marque-pages »): the width
   * left after the labels is shared equally, instead of equal segments that would cut the longest
   * (segmented-controls.md › Best practices: keep segment size consistent « in general »).
   */
  sharesFromLabels?: boolean;
  /** `page`: on the warm ground. `glass`: on a glass panel over the reader. */
  tone?: 'page' | 'glass';
  testID?: string;
}) {
  const colors = useColors();
  const isGlass = tone === 'glass';
  // The track's padding is part of each segment's touch: 44 points from edge to edge of the track
  // (buttons.md › Best practices: a hit region of at least 44 by 44 points).
  const inset = isGlass ? readerShapes.glassSegmentPadding : spacing.xs;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      testID={testID}
      style={[
        styles.track,
        isGlass && styles.glassTrack,
        { backgroundColor: isGlass ? colors.glassWell : colors.inset },
      ]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: isSelected, checked: isSelected }}
            onPress={() => onChange(option.value)}
            hitSlop={{ top: inset, bottom: inset }}
            testID={testID === undefined ? undefined : `${testID}-${option.value}`}
            style={({ pressed }) => [
              styles.segment,
              fitsContent
                ? styles.segmentFittingContent
                : sharesFromLabels
                  ? styles.segmentFromLabel
                  : styles.segmentEqual,
              isGlass && styles.glassSegment,
              isSelected && [
                styles.thumb,
                {
                  backgroundColor: isGlass ? colors.glassStrong : colors.card,
                  shadowColor: colors.shadow,
                },
              ],
              pressed && styles.pressed,
            ]}
          >
            <AppText
              variant={isGlass ? 'subheadEmphasized' : 'subhead'}
              color={isSelected ? 'ink' : 'ink2'}
              align="center"
              numberOfLines={1}
            >
              {isSelected && !isGlass ? (
                <Text style={styles.emphasis}>{option.label}</Text>
              ) : (
                option.label
              )}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The number of a surah, in the thin gold eight-pointed medal of the mockup (`.medal`). */
function SurahMedal({ number }: { number: number }) {
  return (
    <View style={styles.medal}>
      <StarMark size={pieceSizes.surahMedal} variant="medal" />
      <View style={styles.medalNumber}>
        <AppText variant="footnote" emphasized color="goldInk" align="center">
          {number}
        </AppText>
      </View>
    </View>
  );
}

/**
 * A row of a list: 44 points at least, a press state, and a hairline above all but the first that
 * starts at the words, past the medal (lists-and-tables.md › Mobile: inset separators).
 */
function ListRow({
  isFirst,
  accessibilityLabel,
  onPress,
  testID,
  children,
}: {
  isFirst: boolean;
  accessibilityLabel: string;
  onPress: () => void;
  testID: string;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {isFirst ? null : (
        <View
          pointerEvents="none"
          style={[styles.separator, { backgroundColor: colors.hairline }]}
        />
      )}
      {children}
    </Pressable>
  );
}

/**
 * One surah (refonte 6.1): its number in the gold medal, its name, whether it is Meccan or
 * Medinan and its verses, and its Arabic name in gold at the end. In Arabic the row is named by
 * its Arabic name alone, and a chevron ends it instead (lists-and-tables.md › Mobile: a
 * disclosure indicator for a row that opens a view; deviation 7). VoiceOver also hears its page.
 */
export function SurahRow({
  entry,
  isFirst,
  onOpen,
}: {
  entry: SurahEntry;
  isFirst: boolean;
  onOpen: (page: number) => void;
}) {
  const { t } = useTranslation('reader');
  const isArabic = getDisplayedLanguage() === 'ar';
  const name = isArabic ? entry.nameArabic : entry.nameTransliterated;
  const detail = t('contents.surah.detail', {
    count: entry.verseCount,
    place: t(`contents.surah.${entry.revelationPlace}`),
  });
  return (
    <ListRow
      isFirst={isFirst}
      accessibilityLabel={t('contents.surah.spoken', {
        number: entry.surah,
        name,
        arabic: entry.nameArabic,
        detail,
        page: entry.page,
      })}
      onPress={() => onOpen(entry.page)}
      testID={`contents-surah-${entry.surah}`}
    >
      <SurahMedal number={entry.surah} />
      <View style={styles.rowWords}>
        <AppText variant="headline" color="ink" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="footnote" color="ink2">
          {detail}
        </AppText>
      </View>
      {isArabic ? (
        <Icon symbol={CHEVRON_SYMBOL} textStyle="footnote" color="inkFaint" />
      ) : (
        <ArabicName name={entry.nameArabic} size="row" />
      )}
    </ListRow>
  );
}

/**
 * One hizb of the juz list (D95; divisions mockup `juz.jpg`): its number in the gold medal, the
 * surah and verse it starts with and its page, and its thread ruled in four quarters like the
 * margin of the mushaf, filled up to the last quarter the khatma holds. At the end, a tick once it
 * is read, or the fraction already passed (« ¼ »: the first quarter is passed). The fraction is
 * written, never told by the water alone, and VoiceOver hears it in words
 * (accessibility.md › Vision; progress-indicators.md › Best practices).
 */
export function HizbRow({
  entry,
  quartersRead,
  isFirst,
  onOpen,
}: {
  entry: HizbEntry;
  /** Quarters of this hizb the khatma holds, 0..4. */
  quartersRead: number;
  isFirst: boolean;
  onOpen: (page: number) => void;
}) {
  const { t } = useTranslation('reader');
  const label = t('contents.juz.hizb', { hizb: entry.hizb });
  const detail = t('contents.juz.start', {
    surah: surahDisplayName(entry.start.surah),
    verse: entry.start.verse,
    page: entry.page,
  });
  const isRead = quartersRead >= QUARTERS_PER_HIZB;
  const passed = isRead || quartersRead === 0 ? null : MARK_OF_QUARTERS_READ[quartersRead];
  const state = isRead
    ? t('contents.juz.read')
    : passed === undefined || passed === null
      ? null
      : divisionLabel(
          t,
          { mark: passed, juz: Math.ceil(entry.hizb / HIZB_PER_JUZ), hizb: entry.hizb },
          'spoken',
        );
  const glyph = passed === undefined || passed === null ? null : divisionMarginGlyph(passed);
  return (
    <ListRow
      isFirst={isFirst}
      accessibilityLabel={[label, detail, state].filter(Boolean).join(', ')}
      onPress={() => onOpen(entry.page)}
      testID={`contents-hizb-${entry.hizb}`}
    >
      <SurahMedal number={entry.hizb} />
      <View style={styles.rowWords}>
        <View style={styles.hizbTitle}>
          <AppText variant="headline" color="ink">
            {label}
          </AppText>
          <AppText variant="footnote" color="ink2" style={styles.grow}>
            {detail}
          </AppText>
        </View>
        <ProgressThread
          value={{ kind: 'counted', reached: quartersRead, total: QUARTERS_PER_HIZB }}
          weight="thin"
          isGoldWhenComplete={false}
          accessibilityLabel={label}
          accessibilityValue={state ?? ''}
          testID={`contents-hizb-${entry.hizb}-thread`}
        />
      </View>
      {isRead ? (
        <Icon symbol={DONE_SYMBOL} textStyle="headline" color="actionInk" />
      ) : glyph === null ? null : (
        <AppText variant="headline" color="water" testID={`contents-hizb-${entry.hizb}-passed`}>
          {glyph}
        </AppText>
      )}
    </ListRow>
  );
}

/**
 * The pages bookmarked in the reader, the third view of the list (refonte 6.1), each row opening
 * its page. Before the first bookmark, the empty state of the refonte (13.9) says how to make one
 * and offers the page to resume (writing.md › Provide clear next steps on any blank screens).
 */
export function BookmarksList({
  bookmarks,
  resumePage,
  hasStarted,
  onOpen,
}: {
  bookmarks: ContentsModel['bookmarks'];
  resumePage: number;
  hasStarted: boolean;
  onOpen: (page: number) => void;
}) {
  const { t } = useTranslation('reader');
  if (bookmarks.length === 0) {
    return (
      <ContentState
        kind="empty"
        symbol={EMPTY_BOOKMARK_SYMBOL}
        title={t('contents.bookmarks.empty.title')}
        text={t('contents.bookmarks.empty.text')}
        placement="top"
        primary={{
          label: t(hasStarted ? 'contents.resume.action' : 'contents.resume.start', {
            page: resumePage,
          }),
          onPress: () => onOpen(resumePage),
          testID: 'contents-bookmarks-empty-resume',
        }}
        testID="contents-bookmarks-empty"
      />
    );
  }
  return (
    <Card contentGap="md" testID="contents-bookmarks">
      <View>
        {bookmarks.map((place, index) => {
          const label = t('contents.search.page', { page: place.page });
          const detail = t('contents.search.pageDetail', {
            surah: surahDisplayName(place.surah),
            juz: place.juz,
          });
          return (
            <ListRow
              key={place.page}
              isFirst={index === 0}
              accessibilityLabel={`${label}, ${detail}`}
              onPress={() => onOpen(place.page)}
              testID={`contents-bookmark-${place.page}`}
            >
              <Icon symbol={BOOKMARK_SYMBOL} textStyle="headline" color="goldInk" />
              <View style={styles.rowWords}>
                <AppText variant="headline" color="ink">
                  {label}
                </AppText>
                <AppText variant="footnote" color="ink2">
                  {detail}
                </AppText>
              </View>
            </ListRow>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  // Tightened (audit-az 51, D108): the mockup's `.resume`, 14 above, 16 at the sides and below.
  hero: {
    borderRadius: radius.l,
    paddingTop: spacing.s3 + spacing.s1 / 2,
    paddingHorizontal: spacing.s4,
    paddingBottom: spacing.s4,
    gap: spacing.s2,
  },
  heroEdge: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.l,
    borderWidth: layout.outlineWidth,
    opacity: pieceSizes.heroEdgeOpacity,
  },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.s3 },
  heroWords: { flex: 1, minWidth: 0 },
  firstLine: { overflow: 'hidden' },
  grow: { flex: 1 },
  emphasis: { fontWeight: emphasisWeight },
  arabicName: { fontFamily: fontFamily.quranTitle, writingDirection: 'rtl' },
  shortcuts: { flexDirection: 'row', columnGap: spacing.s2 },
  pressed: { opacity: stateOpacity.pressed },
  track: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.full,
  },
  segment: {
    minHeight: layout.touchTarget - 2 * spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s3,
    borderRadius: radius.full,
  },
  // Equal shares on a page. In a bar the segment carries no `flex` at all: Yoga turns a defined
  // `flex` above 0 into a basis of 0, even beside `flexBasis: 'auto'`, which left the labels no
  // room on iOS. Shared from the labels: each segment starts from its label and the room left is
  // shared equally, so « Marque-pages » keeps its letters where equal thirds cut it at 390 points.
  segmentEqual: { flex: 1 },
  segmentFromLabel: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  segmentFittingContent: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  glassTrack: { padding: readerShapes.glassSegmentPadding },
  glassSegment: {
    minHeight: readerShapes.glassControl - 2 * readerShapes.glassSegmentPadding,
    paddingHorizontal: spacing.md - spacing.xs / 2,
  },
  thumb: {
    shadowOpacity,
    shadowRadius: shadowRadius / 2,
    shadowOffset: { width: 0, height: 1 },
  },
  medal: {
    width: pieceSizes.surahMedal,
    height: pieceSizes.surahMedal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalNumber: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  row: {
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.controlGap,
    paddingVertical: spacing.s3,
  },
  // From the words to the end of the row: past the medal and its gap.
  separator: {
    position: 'absolute',
    top: 0,
    start: pieceSizes.surahMedal + layout.controlGap,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
  hizbTitle: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: spacing.s2,
  },
  rowWords: { flex: 1, gap: spacing.xs / 2 },
});
