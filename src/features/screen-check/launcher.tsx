/**
 * CHECK BUILD ONLY: opens the screen the iOS check asked for, after filling the app with a made-up
 * history when asked. Loaded only through `door.ts`: a published bundle does not contain it.
 */

import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { quranStructure } from '@/data/quran';
import { useSocialStore } from '@/features/friends';
import { deviceLocalDate } from '@/features/home';
import { markOpenedInApp } from '@/features/listening';
import { createDiscoveryLog, useAppStore, useAppStoreApi, type KeyValueStorage } from '@/store';

import { seedDemo, seedDrought, seedGardens, seedStory } from './demo-seed';
import {
  checkAddress,
  isPushedOverTabs,
  resumePageAsked,
  startsListening,
  weekEndingClock,
  type CheckLaunch,
} from './parse';

/** The phone's storage, loaded when a seed needs it (none where it cannot be: no memory written). */
function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

export function ScreenCheckLauncher({ launch }: { launch: CheckLaunch }) {
  const router = useRouter();
  const social = useSocialStore();
  const store = useAppStoreApi();
  const setReaderScript = useAppStore((s) => s.setReaderScript);
  const [isReady, setReady] = useState(false);
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;
    const run = async () => {
      try {
        if (launch.script !== null) setReaderScript(launch.script);
        if (launch.seedsDemo) {
          // One change, on the device before the picture: every launch starts from the same state.
          const seed = launch.seedsGardens
            ? seedGardens
            : launch.seedsDrought
              ? seedDrought
              : seedDemo;
          // The profile's week ends on the last Sunday, so that it is filled from Monday (D134).
          const today = deviceLocalDate(
            launch.endsWeek === true ? weekEndingClock(null)() : new Date(),
          );
          const ranges = quranStructure.hizbPageRanges();
          // What the phone remembers of the history too (the growth shown, the moments seen): a
          // history is photographed at rest, unless the launch asks to see a moment happen (D117).
          const memory = { storage: deviceStorageOrNull(), moment: launch.moment ?? null };
          if (launch.seedHistory !== null)
            await seedStory(store, today, ranges, launch.seedHistory, memory);
          else await seed(store, today, ranges, memory);
          // The friends of the demonstration, with its calm line, whatever client the build has:
          // with the keychain (work/account) it is the real one, and the simulator's sync makes
          // an empty real account at launch (iOS check of 423da7a: no friends, Mostapha's page
          // failed). Then signed in as the demonstration does.
          social.fallBackToDemo();
          await social.client.auth.signInWithApple();
          social.changed();
        }
        // The page the Quran tab resumes, when the launch names one (D123).
        const resumePage = resumePageAsked(launch);
        if (resumePage !== null) store.getState().setLastOpenedPage(resumePage);
        // The listening screen's presentation already seen, so that it starts by itself (D125).
        const storage = startsListening(launch) ? deviceStorageOrNull() : null;
        if (storage !== null) await createDiscoveryLog(storage).mark('recognition-intro');
      } catch (error) {
        // The picture is taken anyway: a screen that fails to fill is a finding, not a stop.
        console.warn('The screen check could not fill the app.', error);
      }
      setReady(true);
    };
    void run();
    // Runs once, for the launch the app was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launch, social]);

  useEffect(() => {
    if (!isReady || !isPushedOverTabs(launch)) return;
    // Over the tabs, as a person reaches them: with the back button behind. A friend's page sits
    // on the Proches list, as when it is opened from it (the anchor: without it, the tab's stack
    // held the friend's page alone and the bar had no back button, audit 44; D109).
    router.replace('/(tabs)');
    // As the app's own button does just before it opens the listening screen (D125).
    if (startsListening(launch)) markOpenedInApp('listening');
    router.push(checkAddress(launch) as never, { withAnchor: launch.screen === 'friend' });
  }, [isReady, launch, router]);

  if (!isReady || isPushedOverTabs(launch)) return null;
  return <Redirect href={checkAddress(launch) as never} />;
}
