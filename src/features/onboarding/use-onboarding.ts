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
import { useReducedMotion } from '@/ui';

import { STORY_MOTION } from './config';
import { settleNote } from './intro-journal';
import { picturesMounted } from './intro-pictures';
import { introductionFor, pagesAsShown, type Introduction, type OnboardingPage } from './pages';

/** A point of the screen, in points. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * The presentation a person gets, decided once when it opens: the four pages at the first launch,
 * the eleven of Réglages › Revoir la présentation once it is done (D113). The route reads it to
 * know how many pages the check may ask for.
 */
export function useIntroduction(): Introduction {
  const completed = useAppStore((state) => state.settings.onboardingCompleted);
  const [isReplay] = useState(completed);
  return introductionFor(isReplay);
}

/** The prototype's choices before the person touches anything: three months, the evening. */
export const DEFAULT_GOAL: GoalKind = '3-months';
export const DEFAULT_MOMENT: ReadingMoment = 'evening';

/** What the first-launch flow shows. */
export interface OnboardingModel {
  /** The pages as they are shown (page 3 of the short presentation revived once touched, D113). */
  readonly pages: readonly OnboardingPage[];
  /** The story of the stage the pages walk: the short track at the first launch (D113). */
  readonly story: readonly OnboardingPage[];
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
   * « Me le rappeler » (D113): the daily reminder, on until the person switches it off. Off, the
   * system's alert is not asked for.
   */
  readonly remind: boolean;
  /**
   * The water came back to the dry garden of page 3 (D113): touched, or the page after it reached.
   * It stays back for the rest of the presentation.
   */
  readonly isRevived: boolean;
  /** The drop of page 3 is falling, from the touch until the water comes back (`dropFallMs`). */
  readonly isDropFalling: boolean;
  /** The page whose dry garden waits for a touch (page 3 of the four pages, D113), or -1. */
  readonly revivingPage: number;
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
  /** « Me le rappeler » switched on or off (D113). */
  setRemind: (on: boolean) => void;
  /**
   * The dry garden of page 3 touched (D113): the drop falls, then the water comes back. Nothing
   * once it is back.
   */
  touchGarden: () => void;
  /** Where « Créer mon jardin » is on the screen, once laid out (the threshold rises there). */
  placeFinish: (point: Point) => void;
  /** Answers « Tu lis l'arabe ? »: the reader's display is set at once (D58). */
  chooseReadsArabic: (answer: ReadsArabicAnswer) => void;
  /**
   * "Créer mon jardin": saves the goal, the moment and the reminders, marks the introduction
   * done, asks the system to notify right away when the reminder is on and it was never asked
   * (D113: no screen before the alert), then ends.
   */
  finish: () => void;
}

export interface OnboardingDependencies {
  readonly notifications: NotificationPermissions;
  /**
   * Called when the flow ends (the system's alert answered, if it was asked), to show what
   * follows. `from`: the centre of « Créer mon jardin » on the screen, where the threshold's water
   * rises from (D113); null until the button has been laid out.
   */
  readonly onFinished: (flow: { isReplay: boolean; from: Point | null }) => void;
  /**
   * The presentation shown: by default the four pages at the first launch and the eleven once it
   * is done (`introductionFor`, D113).
   */
  readonly introduction?: Introduction;
  /** The page shown first. Defaults to the first one. */
  readonly initialPageIndex?: number;
  /** Page 3 opens with the water back (the iOS check's picture of it, D113). */
  readonly startsRevived?: boolean;
  /** Today, for the khatma's end date. Defaults to the device's day. */
  readonly today?: LocalDate;
}

/** Builds the model and the actions of the first-launch flow. */
export function useOnboarding({
  notifications,
  onFinished,
  introduction: givenIntroduction,
  initialPageIndex = 0,
  startsRevived = false,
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
  const introduction = givenIntroduction ?? introductionFor(isReplay);
  const reducedMotion = useReducedMotion();
  // On at the first launch (D113); opened again, the person's own daily reminder (D129).
  const [remind, setRemindState] = useState(() =>
    settings.onboardingCompleted ? settings.reminders.dailyEnabled : true,
  );
  const [isRevived, setRevived] = useState(startsRevived);
  // Where « Créer mon jardin » is on the screen: the threshold's water rises from there (D113).
  const finishPlace = useRef<Point | null>(null);
  const [isDropFalling, setDropFalling] = useState(false);
  const pages = pagesAsShown(introduction.pages, isRevived);
  /** The page whose garden is touched (page 3 of the short presentation), or -1. */
  const revivingPage = introduction.pages.findIndex((page) => page.revived !== undefined);
  const asksReminder = introduction.pages.some((page) => page.asksReminder === true);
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
    // « Me le rappeler » on the last page (D113). At the first launch, off cuts every kind of
    // notification, not the day's alone (D118): the Friday one and the thirsty garden's would ring
    // as soon as the system allows it. The person switches on what they want in Réglages ›
    // Notifications, one by one, and nothing turns itself back on. Opened again from Réglages, it
    // is the daily reminder's own switch, as in Réglages › Notifications (D129): it changes that
    // one, and the two others stay as the person left them.
    const daily = asksReminder ? remind : true;
    const cutsEverything = !daily && !isReplay;
    const reminders = remindersForReadingMoment(
      moment,
      cutsEverything
        ? { daily: false, fridayKahf: false, thirstyGarden: false }
        : { daily, fridayKahf, thirstyGarden },
    );
    updateReminders({
      dailyEnabled: reminders.dailyEnabled,
      fridayKahfEnabled: reminders.fridayKahfEnabled,
      thirstyGardenEnabled: reminders.thirstyGardenEnabled,
    });
    completeOnboarding();
    // At the first launch, the system's alert comes right after « Créer mon jardin » (D113): the
    // page has just said what the reminder will do, and the person chose it. Only when it is on,
    // and only if the system was never asked; whatever the answer, or if the system cannot say,
    // the flow ends: the settings say later what blocks the reminders.
    if (!isReplay && reminders.dailyEnabled) {
      try {
        if ((await notifications.getStatus()) === 'undetermined') await notifications.request();
      } catch {
        // Nothing to do: see above.
      }
    }
    onFinished({ isReplay, from: finishPlace.current });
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
  // The drop of page 3 falls before the water comes back (D113).
  const dropFall = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (pageSound.current !== null) clearTimeout(pageSound.current);
      if (dropFall.current !== null) clearTimeout(dropFall.current);
    },
    [],
  );
  const revive = () => {
    setDropFalling(false);
    setRevived(true);
  };
  const touchGarden = () => {
    if (revivingPage < 0 || isRevived || isDropFalling || pageIndex !== revivingPage) return;
    // The water comes back: the splash of the validated mockup (« l'eau revient »), at the touch,
    // and a light impact (playing-haptics.md › Impact: a small object meeting another).
    playFeedback('splash');
    playHaptic('light');
    // With Reduce Motion the drop does not fall: the water comes back at once, by a fade.
    if (reducedMotion) {
      revive();
      return;
    }
    setDropFalling(true);
    dropFall.current = setTimeout(() => {
      dropFall.current = null;
      revive();
    }, STORY_MOTION.dropFallMs);
  };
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
      story: introduction.story,
      remind,
      isRevived,
      isDropFalling,
      revivingPage,
    },
    actions: {
      showPage: (next) => {
        if (next === pageIndex) return;
        setPageIndex(next);
        // The water comes back to the dead garden: the splash of the validated mockup (« l’eau
        // revient »). Any other page: the lightest sound of the palette and a light tick as it
        // settles (playing-haptics.md › Selection). Audit of 27 November 2026, M2.
        // The dead earth (14 days, the drought page since D81) to the revival; on the four pages
        // (D113), the dry garden left forwards untouched: the water comes back on the way.
        const leavesDryForwards =
          revivingPage >= 0 && !isRevived && pageIndex <= revivingPage && next > revivingPage;
        const isRevival =
          (pages[pageIndex]?.garden === 'd14' && pages[next]?.id === 'revival') ||
          leavesDryForwards;
        if (leavesDryForwards) revive();
        playWhenSettled(isRevival ? 'splash' : 'page', next);
      },
      chooseGoal: (next) => {
        if (next === goal) return;
        setGoal(next);
        tick();
      },
      chooseMoment: (next) => {
        // A moment chosen while « Me le rappeler » is off turns it back on (D113).
        if (next === moment && remind) return;
        setMoment(next);
        setRemindState(true);
        tick();
      },
      setRemind: (on) => {
        if (on === remind) return;
        setRemindState(on);
        tick();
      },
      touchGarden,
      placeFinish: (point) => {
        finishPlace.current = point;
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
