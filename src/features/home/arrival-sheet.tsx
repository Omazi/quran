import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { quranStructure } from '@/data/quran';
import { gardenVariant, type GardenState } from '@/domain/garden';
import { getProgression, type GardenStyleId } from '@/domain/levels';
import { previewGardenState } from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
// Deep import: the gardens feature reads the home feature's index.
import { GardenThumb } from '@/features/gardens/garden-thumb';
import { useOptionalAppStore } from '@/store';
import { ActionButton, AppText, IconTile, spacing } from '@/ui';

import { sayHowWaterKeepsFlowing, type Arrival } from './arrival';
import { ELEMENT_SYMBOLS, HOME_SYMBOLS } from './config';
import { DismissibleSheet } from './dismissible-sheet';

export interface ArrivalSheetProps {
  arrival: Arrival;
  onDismiss: () => void;
  onShare: (message: string) => void;
}

/**
 * The person's garden as it stands with this hizb, in its own style and layout: the level's style
 * and the layout of this khatma (`gardenVariant`), the elements of the hizb finished. Null without
 * a store or a journal the rules can read: the sheet then shows the element's symbol.
 */
function useArrivalGarden(hizb: number): { state: GardenState; styleId: GardenStyleId } | null {
  const journal = useOptionalAppStore((state) => state.journal, null);
  const userSeed = useOptionalAppStore((state) => state.settings.userSeed, null);
  return useMemo(() => {
    if (journal === null || userSeed === null) return null;
    try {
      const progression = getProgression(journal, quranStructure.hizbPageRanges());
      const variant = gardenVariant(progression.currentKhatm, userSeed);
      return {
        state: previewGardenState({ hizbCompleted: hizb, readsToday: true, variant }),
        styleId: progression.styleId,
      };
    } catch {
      return null;
    }
  }, [hizb, journal, userSeed]);
}

/**
 * A hizb just finished (ui-award `hizb-done`, D91): a sheet over the dimmed screen with the garden
 * as it now stands, the new element named in gold above « Hizb 25 terminé », the next element to
 * come, then « Voir dans mon jardin », which closes it, and a quieter word to share. The garden is
 * a picture inside a sheet that says it in words, so VoiceOver hears the words. It follows the
 * system sheet (`DismissibleSheet`: a grabber, a swipe down or a tap outside closes it), drawn
 * here to keep the mockup's card and its size (SKILLS.md, deviation 74).
 *
 * The first hizb's sheet has a line more, between the title and the next element: « Une page par
 * jour suffit à la faire couler. » (D112, the validated mockup): from now on the garden needs water,
 * told as good news. It is the water row's own sentence, not a new one.
 *
 * The mockup also shows the verse that inspired the element: none is validated by a teacher yet
 * (`displayableVerse`), so none is shown.
 */
/**
 * An element's name inside a sentence: the garden module writes it for a title (« Parterre »),
 * the sentence takes it as a common noun (mockup `j3-feuille-fr.jpg`: « … : dallage. », D122).
 * Arabic has no capitals: unchanged.
 */
function inSentence(name: string, language: string): string {
  return name.charAt(0).toLocaleLowerCase(language) + name.slice(1);
}

export function ArrivalSheet({ arrival, onDismiss, onShare }: ArrivalSheetProps) {
  const { t } = useGenderedTranslation('home');
  const { t: tGarden, i18n } = useTranslation('garden');
  const garden = useArrivalGarden(arrival.hizb);
  const next = arrival.next;
  return (
    <DismissibleSheet
      onDismiss={onDismiss}
      closeLabel={t('arrival.close')}
      testID="home-arrival"
      closeTestID="home-arrival-close"
      contentStyle={styles.sheet}
    >
      {garden === null ? (
        <IconTile symbol={ELEMENT_SYMBOLS[arrival.element.kind]} tone="waterStrong" size="large" />
      ) : (
        <View style={styles.garden} testID="home-arrival-garden">
          {/* The person's own garden, the sheet's width: its pack's full pictures (D163). */}
          <GardenThumb styleId={garden.styleId} state={garden.state} prefersPack />
        </View>
      )}
      <View style={styles.words}>
        <AppText variant="subheadEmphasized" color="ornament" align="center">
          {tGarden(`arrival.${arrival.element.kind}`)}
        </AppText>
        <AppText variant="title1" color="heading" align="center" accessibilityRole="header">
          {t('arrival.hizb', { hizb: arrival.hizb })}
        </AppText>
        {sayHowWaterKeepsFlowing(arrival) ? (
          <AppText variant="subhead" color="muted" align="center" testID="home-arrival-keep">
            {tGarden('water.detail.flowing')}
          </AppText>
        ) : null}
        {next === null ? null : (
          <AppText variant="subhead" color="muted" align="center">
            {t('arrival.next', {
              hizb: next.hizb,
              element: inSentence(tGarden(`kinds.${next.kind}`), i18n.language),
            })}
          </AppText>
        )}
      </View>
      <View style={styles.actions}>
        <ActionButton
          symbol={HOME_SYMBOLS.leafOutline}
          label={t('arrival.see')}
          onPress={onDismiss}
          testID="home-arrival-see"
        />
        <ActionButton
          variant="plain"
          symbol={HOME_SYMBOLS.share}
          label={t('arrival.share')}
          onPress={() => onShare(t('arrival.shareMessage', { hizb: arrival.hizb }))}
          testID="home-arrival-share"
        />
      </View>
    </DismissibleSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { alignItems: 'center', rowGap: spacing.md },
  // The garden runs to the sheet's edges, as the mockup's picture (`.hz-art`).
  garden: { alignSelf: 'stretch', marginHorizontal: -spacing.md },
  words: { alignSelf: 'stretch', rowGap: spacing.xs },
  actions: { alignSelf: 'stretch', rowGap: spacing.xs, marginTop: spacing.xs },
});
