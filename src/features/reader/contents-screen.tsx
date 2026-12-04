import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  Card,
  ContentState,
  Icon,
  QuranText,
  ReaderSearchField,
  Screen,
  layout,
  spacing,
  stateOpacity,
  type IconSymbol,
} from '@/ui';

import { READER_CONFIG } from './config';
import {
  BookmarksList,
  HizbRow,
  ReaderSegmented,
  ResumeHero,
  ShortcutRow,
  SurahRow,
  type ReaderChoiceOption,
} from './contents-parts';
import { surahDisplayName } from './surah-name';
import type { ContentsActions, ContentsModel, ContentsView } from './use-contents-model';

const NO_RESULT_SYMBOL: IconSymbol = { ios: 'magnifyingglass', android: 'search' };
const PAGE_SYMBOL: IconSymbol = { ios: 'book.pages', android: 'auto_stories' };

export interface ContentsScreenProps {
  model: ContentsModel;
  actions: ContentsActions;
  /** The « Mémoriser » shortcut (feature flag `memorize`), first. */
  memorizeShortcut?: ReactNode;
  /** The « Pour un défunt » shortcut (D59), second. */
  memorialShortcut?: ReactNode;
  /** The khatmas for a person who died already made on this phone, under the shortcuts. */
  memorialSection?: ReactNode;
}

/**
 * The Quran tab (ui-award `coran.jpg`, step 6, D95): where do I resume, and how do I reach a
 * surah, a juz or a bookmark? In order of importance (layout.md › Visual hierarchy;
 * writing.md › Consider each screen's purpose):
 *
 * - the title, in the title face;
 * - the inline search field, above the list it searches (search-fields.md › Search as an inline
 *   field). A number from 1 to 604 puts a "Page n" row at the top of the results;
 * - « Reprendre » with the last marker of the mushaf's margin passed and the first line of the
 *   page, the one filled button of the screen (buttons.md › Style), tightened so that five surahs
 *   show under it (audit-az 51, D108);
 * - the quiet shortcuts, low white rows that say where the person is (« Mémoriser », and
 *   « Pour un défunt » until it moves to Proches, lot 5). « Reconnaître » is the rosette of the
 *   tab bar now (D89);
 * - the surahs on the paper itself, the juz with their hizb and their quarters, or the bookmarks,
 *   switched by a segmented control (segmented-controls.md › Mobile: closely related subviews).
 *   While something is typed, the results replace them.
 */
export function ContentsScreen({
  model,
  actions,
  memorizeShortcut,
  memorialShortcut,
  memorialSection,
}: ContentsScreenProps) {
  const { t } = useTranslation('reader');
  const viewOptions: readonly ReaderChoiceOption<ContentsView>[] = [
    { value: 'surahs', label: t('contents.view.surahs') },
    { value: 'juz', label: t('contents.view.juz') },
    { value: 'bookmarks', label: t('contents.view.bookmarks') },
  ];
  const isSearching = model.query.trim() !== '';
  const hasShortcuts = memorizeShortcut !== undefined || memorialShortcut !== undefined;
  return (
    <Screen background="canvas" scroll isUnderTabBar testID="contents">
      <View style={styles.content} testID="contents-list">
        <AppText variant="largeTitle" color="ink" style={styles.title} accessibilityRole="header">
          {t('contents.title')}
        </AppText>
        <ReaderSearchField
          label={t('contents.search.label')}
          placeholder={t('contents.search.placeholder')}
          value={model.query}
          onChange={actions.setQuery}
          clearLabel={t('contents.search.clear')}
          testID="contents-search"
        />
        {isSearching ? (
          <SearchResults model={model} actions={actions} />
        ) : (
          <>
            <ResumeHero
              resume={model.resume}
              line={model.resumeLine}
              onResume={() => actions.openPage(model.resume.page)}
            />
            {hasShortcuts ? (
              <ShortcutRow>
                {memorizeShortcut ?? null}
                {memorialShortcut ?? null}
              </ShortcutRow>
            ) : null}
            {memorialSection ?? null}
            <ReaderSegmented
              label={t('contents.view.label')}
              options={viewOptions}
              value={model.view}
              onChange={actions.setView}
              sharesFromLabels
              testID="contents-view"
            />
            <ContentsList model={model} actions={actions} />
          </>
        )}
      </View>
    </Screen>
  );
}

/** The list the segmented control shows: the 114 surahs, the 30 juz, or the bookmarks. */
function ContentsList({ model, actions }: Pick<ContentsScreenProps, 'model' | 'actions'>) {
  const { t } = useTranslation('reader');
  if (model.view === 'bookmarks') {
    return (
      <BookmarksList
        bookmarks={model.bookmarks}
        resumePage={model.resume.page}
        onOpen={actions.openPage}
      />
    );
  }
  if (model.view === 'surahs') {
    // On the paper itself, no card: the list is the page (ui-award `coran.jpg`).
    return (
      <View testID="contents-surahs-list">
        {model.surahs.map((entry, index) => (
          <SurahRow
            key={entry.surah}
            entry={entry}
            isFirst={index === 0}
            onOpen={actions.openPage}
          />
        ))}
      </View>
    );
  }
  return (
    <>
      {model.juz.map((juz) => (
        <View key={juz.juz} style={styles.juz}>
          <View style={styles.juzHeader} accessible accessibilityRole="header">
            <AppText variant="title2" color="ink">
              {t('contents.juz.title', { juz: juz.juz })}
            </AppText>
            {model.juzOpenings[juz.juz] === undefined ? null : (
              <QuranText
                runs={[{ text: model.juzOpenings[juz.juz] ?? '' }]}
                variant="openingWords"
                align="start"
              />
            )}
          </View>
          <Card contentGap="md">
            <View>
              {juz.hizbs.map((hizb, index) => (
                <HizbRow
                  key={hizb.hizb}
                  entry={hizb}
                  quartersRead={model.hizbQuarters[hizb.hizb] ?? 0}
                  isFirst={index === 0}
                  onOpen={actions.openPage}
                />
              ))}
            </View>
          </Card>
        </View>
      ))}
    </>
  );
}

/** The results of a search: the page it names first, then the surahs it matches, or a next step. */
function SearchResults({ model, actions }: Pick<ContentsScreenProps, 'model' | 'actions'>) {
  const { t } = useGenderedTranslation('reader');
  const { goTo } = model;
  if (goTo === null && model.surahs.length === 0) {
    // Never a dead end: what to type instead, with two examples (refonte 13.8; writing.md ›
    // Provide clear next steps on any blank screens; ux-writing › Empty states).
    const example = READER_CONFIG.searchExampleSurah;
    return (
      <ContentState
        kind="empty"
        symbol={NO_RESULT_SYMBOL}
        placement="top"
        title={t('contents.search.empty', { query: model.query.trim() })}
        text={t('contents.search.emptyHint', {
          example: surahDisplayName(example),
          page: quranStructure.pageOfVerse({ surah: example, verse: 1 }),
        })}
        testID="contents-search-empty"
      />
    );
  }
  return (
    <Card contentGap="md" testID="contents-results">
      <View>
        {goTo === null ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={() => actions.openPage(goTo.page)}
            testID="contents-page-result"
            style={({ pressed }) => [styles.pageResult, pressed && styles.pressed]}
          >
            <Icon symbol={PAGE_SYMBOL} textStyle="headline" color="ink" />
            <View style={styles.pageResultWords}>
              <AppText variant="headline" color="ink">
                {t('contents.search.page', { page: goTo.page })}
              </AppText>
              <AppText variant="footnote" color="ink2">
                {t('contents.search.pageDetail', {
                  surah: surahDisplayName(goTo.surah),
                  juz: goTo.juz,
                })}
              </AppText>
            </View>
          </Pressable>
        )}
        {model.surahs.map((entry, index) => (
          <SurahRow
            key={entry.surah}
            entry={entry}
            isFirst={goTo === null && index === 0}
            onOpen={actions.openPage}
          />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.s4,
    paddingHorizontal: layout.screenMargin,
    paddingTop: layout.tabTitle.top,
    paddingBottom: spacing.s8,
  },
  // The title of a tab starts at the same place on every tab (`layout.tabTitle`).
  title: { marginStart: layout.tabTitle.inset - layout.screenMargin },
  juz: { gap: spacing.sm },
  juzHeader: { gap: spacing.xs, paddingTop: spacing.sm },
  pageResult: {
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  pageResultWords: { flex: 1 },
  pressed: { opacity: stateOpacity.pressed },
});
