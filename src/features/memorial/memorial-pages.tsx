import { useCallback, type ReactElement } from 'react';
import { Share, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import { ActionButton, AppText, spacing } from '@/ui';

import { MEMORIAL_SCREEN_CONFIG } from './config';
import { MemorialBornScreen } from './born-screen';
import { MemorialChooseScreen } from './choose-screen';
import { MemorialDuasScreen } from './duas-screen';
import { MemorialIntroScreen } from './intro-screen';
import { MemorialKhatmaScreen } from './khatma-screen';
import { FIRST_GARDEN_STEP, MemorialBar, MemorialScene } from './memorial-kit';
import { gridModel, type GridMode } from './memorial-model';
import { useMemorialSky } from './memorial-sky';
import { useMemorialState } from './memorial-store';
import { MemorialNameScreen } from './name-screen';
import { useCreateMemorial, useMemorialKhatma, useMemorialSelf } from './use-memorial';

/** The glass's tint over the garden behind the words of a khatma not found. */
const MISSING_VEIL = 0.6;

/** The link a relative opens to join: the mockup's `quranapp://khatma/7GQ2XK`. */
export function memorialInviteLink(code: string): string {
  return `${MEMORIAL_SCREEN_CONFIG.inviteLinkPrefix}${code}`;
}

/**
 * A khatma this phone does not have (a link to another phone's khatma, with no server yet): said
 * calmly, with the way back, never an error (Proches' « ne cache rien », D33).
 */
export function MemorialMissing({ onBack }: { onBack: () => void }) {
  const { t } = useGenderedTranslation('memorial');
  const sky = useMemorialSky();
  return (
    <MemorialScene
      sky={sky}
      gardenStep={FIRST_GARDEN_STEP}
      veil={MISSING_VEIL}
      testID="memorial-missing"
    >
      <MemorialBar appearance={sky.appearance} />
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.missing}>
        <AppText variant="title1" color="heading">
          {t('join.title')}
        </AppText>
        <AppText variant="body" color="muted">
          {t('join.text')}
        </AppText>
        <ActionButton label={t('join.back')} onPress={onBack} testID="memorial-missing-back" />
      </SafeAreaView>
    </MemorialScene>
  );
}

/** While the khatmas are read: the sky alone, never « not found » for a moment. */
function MemorialLoading() {
  const sky = useMemorialSky();
  return (
    <MemorialScene sky={sky} gardenStep={null} testID="memorial-loading">
      <MemorialBar appearance={sky.appearance} />
    </MemorialScene>
  );
}

export function MemorialIntroPage({ onStart }: { onStart: () => void }) {
  return <MemorialIntroScreen onStart={onStart} />;
}

export function MemorialNamePage({ onCreated }: { onCreated: (id: string) => void }) {
  const create = useCreateMemorial();
  return <MemorialNameScreen onCreate={(name, gender) => onCreated(create(name, gender))} />;
}

export function MemorialBornPage({
  id,
  onChoose,
  onBack,
}: {
  id: string;
  onChoose: () => void;
  onBack: () => void;
}) {
  const { t } = useGenderedTranslation('memorial');
  const state = useMemorialKhatma(id);
  const invite = useCallback(() => {
    if (state.status !== 'ready') return;
    const link = memorialInviteLink(state.khatma.inviteCode);
    // The system's share sheet (activity-views.md): the person picks how to send it.
    void Share.share({
      message: t('born.shareMessage', {
        name: state.model.name,
        link,
        code: state.khatma.inviteCode,
      }),
    }).catch(() => {
      // Closed or refused: nothing to say, the button stays.
    });
  }, [state, t]);
  if (state.status === 'loading') return <MemorialLoading />;
  if (state.status !== 'ready') return <MemorialMissing onBack={onBack} />;
  return (
    <MemorialBornScreen
      model={state.model}
      showsNotice={!state.isExample}
      onInvite={invite}
      onChoose={onChoose}
    />
  );
}

export function MemorialChoosePage({
  id,
  onRead,
  onLater,
  onBack,
}: {
  id: string;
  onRead: (page: number) => void;
  onLater: () => void;
  onBack: () => void;
}) {
  const state = useMemorialKhatma(id);
  const self = useMemorialSelf();
  const khatma = state.status === 'ready' ? state.khatma : null;
  const cellsOf = useCallback(
    (mode: GridMode) =>
      khatma === null ? [] : gridModel(khatma, self.id, mode, quranStructure.hizbPageRanges()),
    [khatma, self.id],
  );
  if (state.status === 'loading') return <MemorialLoading />;
  if (state.status !== 'ready') return <MemorialMissing onBack={onBack} />;
  return (
    <MemorialChooseScreen
      gardenStep={state.model.gardenStep}
      cellsOf={cellsOf}
      onTake={state.actions.take}
      onRead={onRead}
      onLater={onLater}
    />
  );
}

export function MemorialKhatmaPage({
  id,
  onOpenGrid,
  onRead,
  onDuas,
  onStarted,
  onBack,
}: {
  id: string;
  onOpenGrid: () => void;
  onRead: (page: number) => void;
  onDuas: () => void;
  /** A new khatma for the same person was made: its id. */
  onStarted: (id: string) => void;
  onBack: () => void;
}) {
  const state = useMemorialKhatma(id);
  const create = useCreateMemorial();
  if (state.status === 'loading') return <MemorialLoading />;
  if (state.status !== 'ready') return <MemorialMissing onBack={onBack} />;
  return (
    <MemorialKhatmaScreen
      model={state.model}
      isExample={state.isExample}
      onOpenGrid={onOpenGrid}
      onRead={onRead}
      onDuas={onDuas}
      onStartAnother={() => onStarted(create(state.model.name, state.model.gender))}
    />
  );
}

export function MemorialDuasPage({ id, onBack }: { id: string; onBack: () => void }) {
  const state = useMemorialKhatma(id);
  if (state.status === 'loading') return <MemorialLoading />;
  if (state.status !== 'ready') return <MemorialMissing onBack={onBack} />;
  return <MemorialDuasScreen name={state.model.name} />;
}

/** The khatma an invitation code names on this phone, null if none, undefined while reading. */
export function useKhatmaOfCode(code: string): string | null | undefined {
  const { state } = useMemorialState();
  const all = [...state.local, ...(state.demo ?? [])];
  const found = all.find((khatma) => khatma.inviteCode === code.toUpperCase())?.id ?? null;
  return found === null && !state.isLoaded ? undefined : found;
}

/** The page of an invitation link: the khatma's grid, the calm « not on this phone », or the sky. */
export function MemorialJoinPage({
  code,
  onFound,
  onBack,
}: {
  code: string;
  onFound: (id: string) => ReactElement;
  onBack: () => void;
}) {
  const id = useKhatmaOfCode(code);
  if (id === undefined) return <MemorialLoading />;
  if (id === null) return <MemorialMissing onBack={onBack} />;
  return onFound(id);
}

const styles = StyleSheet.create({
  missing: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    rowGap: spacing.md,
  },
});
