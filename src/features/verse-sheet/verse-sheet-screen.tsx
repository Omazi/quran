import type { TFunction } from 'i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { useQuranFont } from '@/features/reader';
import {
  ActionButton,
  AppText,
  CommentaryBlock,
  ContentUnavailable,
  GlassCloseButton,
  layout,
  ProgressIndicator,
  QuranText,
  quranVerseMark,
  spacing,
  useColors,
  useSafeInsets,
  VerseFrame,
  type CommentaryCreditLine,
  type IconSymbol,
} from '@/ui';

import type { VerseSheetModel } from './use-verse-sheet';
import type { VerseSheetBlockView, VerseSheetPendingPart } from './verse-sheet-model';

const ERROR_SYMBOL: IconSymbol = { ios: 'exclamationmark.triangle', android: 'warning' };
const RETRY_SYMBOL: IconSymbol = { ios: 'arrow.clockwise', android: 'refresh' };

export interface VerseSheetScreenProps {
  readonly model: VerseSheetModel;
  readonly onClose: () => void;
}

/**
 * The sheet of a verse, « Comprendre » (maquette comprendre-ecouter `verse`, validated on
 * 3 December 2026, D99). A sheet of the system that rises from the reader to half height and is
 * pulled up for the rest (sheets.md › Mobile: the medium detent for progressive disclosure, a
 * grabber, swipe to dismiss), drawn by the route. Inside: the surah and the verse, the page and
 * the juz; the verse in its gold frame, in the Quran's font and exactly as stored; then, outside
 * the frame, the sentence that says it is not the Quran, and the blocks of the interface language,
 * each signed with its source and author. One scroll, no tabs: the parts follow one another
 * (mockup, question 2 A).
 */
export function VerseSheetScreen({ model, onClose }: VerseSheetScreenProps) {
  const { t } = useGenderedTranslation('verse');
  const colors = useColors();
  const insets = useSafeInsets();
  const isFontReady = useQuranFont() === 'ready';
  const { place } = model;
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]} testID="verse-sheet">
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
      >
        <View style={styles.header}>
          <View style={styles.headerWords}>
            <AppText variant="title2" testID="verse-sheet-title">
              {t('title', { surah: place.surahName, verse: place.verse })}
            </AppText>
            <AppText variant="footnote" color="inkSecondary">
              {t('place', { page: place.page, juz: place.juz })}
            </AppText>
          </View>
          <GlassCloseButton
            label={t('close')}
            onPress={onClose}
            surface="well"
            testID="verse-sheet-close"
          />
        </View>
        {model.status === 'loading' || (model.status === 'ready' && !isFontReady) ? (
          <View style={styles.state}>
            <ProgressIndicator accessibilityLabel={t('loading')} />
          </View>
        ) : model.status === 'error' ? (
          <View style={styles.state} testID="verse-sheet-error">
            <ContentUnavailable
              title={t('error.title')}
              description={t('error.description')}
              symbol={ERROR_SYMBOL}
            />
          </View>
        ) : (
          <>
            {/* The Quran, only in its frame and only in its font (D19, owner's rule of D99). */}
            <VerseFrame testID="verse-sheet-frame">
              <QuranText
                runs={[
                  { text: model.verseText },
                  { text: quranVerseMark(place.verse), isVerseMark: true },
                ]}
                variant="verse"
                testID="verse-sheet-verse"
              />
            </VerseFrame>
            {model.blocks.length === 0 && model.pending.length === 0 ? (
              <AppText variant="subhead" color="inkSecondary" align="center">
                {t('empty')}
              </AppText>
            ) : (
              <>
                <AppText
                  variant="footnote"
                  color="inkSecondary"
                  align="center"
                  testID="verse-sheet-not-quran"
                  style={styles.notQuran}
                >
                  {t('notQuran')}
                </AppText>
                {model.blocks.map((block) => (
                  <CommentaryBlock
                    key={block.editionId}
                    title={t(`part.${block.role}`)}
                    paragraphs={block.paragraphs}
                    footnotes={block.footnoteLines}
                    footnotesTitle={t('notes')}
                    groupNote={groupNoteOf(block, t)}
                    introduction={
                      block.introductionParagraphs === null
                        ? null
                        : { title: t('introduction'), paragraphs: block.introductionParagraphs }
                    }
                    credits={creditLines(block, t)}
                    language={block.language}
                    testID={`verse-sheet-${block.role}`}
                  />
                ))}
                {model.pending.map((part) => (
                  <PendingPart key={part.editionId} part={part} onRetry={model.retry} t={t} />
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** « Commenté avec les versets 2 à 3 », for a text that explains several verses together. */
function groupNoteOf(block: VerseSheetBlockView, t: TFunction): string | null {
  const span = block.sharedWith ?? null;
  return span === null ? null : t('sharedWith', { first: span.first, last: span.last });
}

/**
 * A part whose surah is downloading, or could not be downloaded (D99, « Données du 3 décembre »):
 * its title stays where its text will be (loading.md › Show something as soon as possible), with a
 * spinner and a precise description (progress-indicators.md › Best practices: no vague
 * « loading »), or the reason and a way to try again.
 */
function PendingPart({
  part,
  onRetry,
  t,
}: {
  part: VerseSheetPendingPart;
  onRetry: () => void;
  t: TFunction;
}) {
  const testID = `verse-sheet-${part.role}-${part.state}`;
  return (
    <View style={styles.pending} testID={testID}>
      <AppText variant="headline" accessibilityRole="header">
        {t(`part.${part.role}`)}
      </AppText>
      {part.state === 'downloading' ? (
        <View style={styles.downloading}>
          <ProgressIndicator accessibilityLabel={t('download.progress')} />
          <AppText variant="subhead" color="inkSecondary" style={styles.downloadingWords}>
            {t('download.progress')}
          </AppText>
        </View>
      ) : (
        <>
          <AppText variant="subhead" color="inkSecondary">
            {t(part.state === 'offline' ? 'download.offline' : 'download.failed')}
          </AppText>
          <ActionButton
            label={t('download.retry')}
            symbol={RETRY_SYMBOL}
            variant="tonal"
            fullWidth={false}
            onPress={onRetry}
            testID={`${testID}-retry`}
          />
        </>
      )}
    </View>
  );
}

/** "Source : QuranEnc.com, version 1.2" and "Auteur : Rachid Maach", on every block. */
function creditLines(block: VerseSheetBlockView, t: TFunction): readonly CommentaryCreditLine[] {
  const { credit, version } = block;
  const where =
    credit.work === null
      ? credit.source
      : t('workAndSource', { work: credit.work, source: credit.source });
  return [
    {
      label: t('source'),
      value: version === null ? where : t('version', { source: where, version }),
    },
    { label: t('author'), value: credit.author },
  ];
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.lg,
    rowGap: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.s3 },
  headerWords: { flex: 1 },
  state: { paddingVertical: spacing.xxl, alignItems: 'center' },
  notQuran: { marginHorizontal: spacing.sm },
  pending: { rowGap: spacing.sm, alignItems: 'flex-start' },
  downloading: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.s3 },
  downloadingWords: { flexShrink: 1 },
});
