import { useEffect, useRef, useState } from 'react';

import type { NotificationPermissions } from '@/data/notifications';
import {
  computeGoalPlan,
  readingMomentAt,
  remindersForReadingMoment,
  type Goal,
  type GoalKind,
  type GoalPlan,
  type ReadingMoment,
} from '@/domain/goal-plan';
import type { LocalDate } from '@/domain/shared/local-date';
import { noteNative } from '@/features/diagnostics';
import { playFeedback, playHaptic, soundPlayersAlive } from '@/features/feedback';
import { useToday } from '@/features/home/use-today';
// Deep import: the pure part of the reader's phonetics, without the reader's screens.
import {
  answerOfChoice,
  choiceOfAnswer,
  type ReadsArabicAnswer,
} from '@/features/reader/phonetics';
import { useAppStore } from '@/store';

import { STORY_MOTION } from './config';
import { settleNote } from './intro-journal';
import { picturesMounted } from './intro-pictures';
import { ONBOARDING_PAGES, type OnboardingPage } from './pages';

/** The prototype's choices before the person touches anything: three months, the evening. */
export const DEFAULT_GOAL: GoalKind = '3-months';
export const DEFAULT_MOMENT: ReadingMoment = 'evening';

/** What the first-launch flow shows. */
export interface OnboardingModel {
  readonly pages: readonly OnboardingPage[];
  /** Zero-based index of the page shown. */
  readonly pageIndex: number;
  /**
   * True when the person opened the flow again from the settings. They can then leave it at any
   * time; at the first launch the only way forward is the last page.
   */
  readonly isReplay: boolean;
  /** Today, from which the plan counts. */
  readonly today: LocalDate;
  readonly goal: GoalKind;
  /** What the goal means from today: pages a day, end date, hizb after a month (live). */
  readonly plan: GoalPlan;
  readonly moment: ReadingMoment;
  readonly fridayKahf: boolean;
  readonly thirstyGarden: boolean;
  /** True from the press on the last button until the flow closes. */
  readonly isFinishing: boolean;
  /**
   * The answer to « Tu lis l'arabe ? » (D58): null at the first launch until the person answers
   * (the reader then shows the Arabic alone); opened again, the answer the settings stand for.
   */
  readonly readsArabic: ReadsArabicAnswer | null;
}

/** What the person can do in the first-launch flow. */
export interface OnboardingActions {
  showPage: (pageIndex: number) => void;
  chooseGoal: (goal: GoalKind) => void;
  chooseMoment: (moment: ReadingMoment) => void;
  setFridayKahf: (on: boolean) => void;
  setThirstyGarden: (on: boolean) => void;
  /** Answers « Tu lis l'arabe ? »: the reader's display is set at once (D58). */
  chooseReadsArabic: (answer: ReadsArabicAnswer) => void;
  /**
   * "Créer mon jardin": saves the goal, the moment and the reminders, marks the introduction
   * done, then ends, saying whether the system must still be asked to notify (D100).
   */
  finish: () => void;
}

export interface OnboardingDependencies {
  readonly notifications: NotificationPermissions;
  /**
   * Called when the flow ends, to show what comes after it. `asksNotifications`: the system was
   * never asked, so the screen before its alert comes next (D100).
   */
  readonly onFinished: (flow: { isReplay: boolean; asksNotifications: boolean }) => void;
  readonly pages?: readonly OnboardingPage[];
  /** The page shown first. Defaults to the first one. */
  readonly initialPageIndex?: number;
  /** Today, for the khatma's end date. Defaults to the device's day. */
  readonly today?: LocalDate;
}

/** Builds the model and the actions of the first-launch flow. */
export function useOnboarding({
  notifications,
  onFinished,
  pages = ONBOARDING_PAGES,
  initialPageIndex = 0,
  today: givenToday,
}: OnboardingDependencies): { model: OnboardingModel; actions: OnboardingActions } {
  const settings = useAppStore((state) => state.settings);
  const setReadingGoal = useAppStore((state) => state.setReadingGoal);
  const setReadingMoment = useAppStore((state) => state.setReadingMoment);
  const updateReminders = useAppStore((state) => state.updateReminders);
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const setPhoneticDisplay = useAppStore((state) => state.setPhoneticDisplay);
  const setPhoneticWordTap = useAppStore((state) => state.setPhoneticWordTap);
  const deviceToday = useToday();
  const today = givenToday ?? deviceToday;
  // Decided once, when the flow opens: finishing it must not turn it into a replay.
  const [isReplay] = useState(settings.onboardingCompleted);
  const [pageIndex, setPageIndex] = useState(initialPageIndex);
  // Opened again, the flow starts from what the person chose before.
  const [goal, setGoal] = useState<GoalKind>(() =>
    settings.onboardingCompleted ? settings.goalKind : DEFAULT_GOAL,
  );
  const [moment, setMoment] = useState<ReadingMoment>(() =>
    settings.onboardingCompleted
      ? (readingMomentAt(settings.reminders.dailyTime) ?? DEFAULT_MOMENT)
      : DEFAULT_MOMENT,
  );
  const [fridayKahf, setFridayKahf] = useState(settings.reminders.fridayKahfEnabled);
  const [thirstyGarden, setThirstyGarden] = useState(settings.reminders.thirstyGardenEnabled);
  const [isFinishing, setFinishing] = useState(false);
  const [readsArabic, setReadsArabic] = useState<ReadsArabicAnswer | null>(() =>
    settings.onboardingCompleted
      ? answerOfChoice({ display: settings.phoneticDisplay, wordTap: settings.phoneticWordTap })
      : null,
  );
  // The own pace keeps the pages the person already reads, when they come back to it.
  const chosen: Goal =
    goal === 'own-pace' && settings.goalKind === 'own-pace' && settings.onboardingCompleted
      ? { kind: goal, pagesPerDay: settings.dailyGoalPages }
      : { kind: goal };
  const plan = computeGoalPlan(chosen, today);

  const finish = async () => {
    if (isFinishing) return;
    setFinishing(true);
    // On the same frame as the press: a medium impact (motion spec §13, playing-haptics.md › Impact).
    // It goes through the feedback service: the "Vibrations" switch and the silences apply.
    playHaptic('medium');
    setReadingGoal(chosen);
    setReadingMoment(moment);
    const reminders = remindersForReadingMoment(moment, { fridayKahf, thirstyGarden });
    updateReminders({
      fridayKahfEnabled: reminders.fridayKahfEnabled,
      thirstyGardenEnabled: reminders.thirstyGardenEnabled,
    });
    // At the first launch, when the system was never asked, the screen before its alert comes
    // next (D100): it shows tonight's notification, and only its « Activer mon rappel » asks.
    // Even if the system cannot say, the flow ends: the settings say later what blocks them.
    let asksNotifications = false;
    if (!isReplay && reminders.dailyEnabled) {
      try {
        asksNotifications = (await notifications.getStatus()) === 'undetermined';
      } catch {
        // Nothing to do: see above.
      }
    }
    completeOnboarding();
    onFinished({ isReplay, asksNotifications });
  };

  const tick = () => {
    playHaptic('selection');
  };

  // A page's sound is played once the page has been the one chosen for 150 ms: flicked through on
  // the way to another, a page is silent, and only the page the person stops on is heard (owner,
  // 28 November 2026; apple-design skill › Multimodal feedback: utility).
  const pageSound = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The pages rested on, for the session journal (intro-journal.ts, D66).
  const settles = useRef(0);
  useEffect(
    () => () => {
      if (pageSound.current !== null) clearTimeout(pageSound.current);
    },
    [],
  );
  const playWhenSettled = (sound: 'page' | 'splash', settledPage: number) => {
    if (pageSound.current !== null) clearTimeout(pageSound.current);
    pageSound.current = setTimeout(() => {
      pageSound.current = null;
      playFeedback(sound);
      settles.current += 1;
      const line = settleNote(settles.current, settledPage, {
        pictures: picturesMounted(),
        soundPlayers: soundPlayersAlive(),
      });
      if (line !== null) noteNative(line);
    }, STORY_MOTION.settledFeedbackMs);
  };

  return {
    model: {
      pages,
      pageIndex,
      isReplay,
      today,
      goal,
      plan,
      moment,
      fridayKahf,
      thirstyGarden,
      isFinishing,
      readsArabic,
    },
    actions: {
      showPage: (next) => {
        if (next === pageIndex) return;
        setPageIndex(next);
        // The water comes back to the dead garden: the splash of the validated mockup (« l’eau
        // revient »). Any other page: the lightest sound of the palette and a light tick as it
        // settles (playing-haptics.md › Selection). Audit of 27 November 2026, M2.
        // The dead earth (14 days, the drought page since D81) to the revival.
        const isRevival = pages[pageIndex]?.garden === 'd14' && pages[next]?.id === 'revival';
        playWhenSettled(isRevival ? 'splash' : 'page', next);
      },
      chooseGoal: (next) => {
        if (next === goal) return;
        setGoal(next);
        tick();
      },
      chooseMoment: (next) => {
        if (next === moment) return;
        setMoment(next);
        tick();
      },
      setFridayKahf,
      setThirstyGarden,
      chooseReadsArabic: (answer) => {
        const choice = choiceOfAnswer(answer);
        setReadsArabic(answer);
        setPhoneticDisplay(choice.display);
        setPhoneticWordTap(choice.wordTap);
        tick();
      },
      finish: () => {
        void finish();
      },
    },
  };
}
