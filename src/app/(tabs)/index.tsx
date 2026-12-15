import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { deviceNotificationPermissions } from '@/data/notifications';
import { useFirstDayStory } from '@/features/first-day';
import {
  levelsToFetchAhead,
  useGardenArt,
  usePrefetchGardens,
  useProgression,
} from '@/features/gardens';
import {
  AccountInvitation,
  HomeScreen,
  PASSAGE_VIA,
  useHomeScreen,
  type HomeActions,
} from '@/features/home';
import { useOpenRecognition } from '@/features/listening';
import { useResumePage } from '@/features/reader';
import { screenCheckFirstDay } from '@/features/screen-check';

/**
 * The "Jardin" tab. It only composes: the hook gathers what the screen shows, the screen shows
 * it, and this file says where each button leads. "Lire et arroser" opens the reader on the page
 * to resume (docs/specs/reader.md, section 4); opening it records nothing, only reading does.
 *
 * The invitation to create an account rises over the garden after the first page read, at the next
 * opening of the app, where the `accountInvitation` flag allows it (D118,
 * docs/specs/account-invitation.md); `?welcome=1` (from "Créer mon jardin") no longer brings it.
 */
/** The listening, opened under the rosette the home screen has grown (no system animation). */
function openListeningAfterPassage() {
  router.push({ pathname: '/listening', params: { via: PASSAGE_VIA } });
}

export default function HomeRoute() {
  const { model, today, neighbours, selfName, arrival, retry, dismissArrival, share } =
    useHomeScreen();
  const resumePage = useResumePage();
  // The tab stays mounted under the reader: the garden's growth plays when it is in front again.
  const isFocused = useIsFocused();
  const progression = useProgression();
  // The garden of the person's level (D46): its own, never another in its place (D162); and the
  // next one's 3D model, fetched ahead in the last part of the khatma.
  const gardenArt = useGardenArt(progression?.styleId ?? null);
  usePrefetchGardens(levelsToFetchAhead(progression));
  // `?introAt=lake` opens the first day at one of its moments, in the iOS check's build only.
  const { welcome, introAt } = useLocalSearchParams<{ welcome?: string; introAt?: string }>();
  // At the first launch the home tells the first day itself (D150): the bare earth, the water,
  // time, then the goal; the story ends on this very screen.
  const story = useFirstDayStory({
    model: model.status === 'ready' ? model : null,
    notifications: deviceNotificationPermissions,
    startAt: screenCheckFirstDay(introAt),
  });
  const recognize = useOpenRecognition();
  const recognizeAfterPassage = useOpenRecognition(openListeningAfterPassage);
  // No voice model loaded ahead of time here (D52): the living 3D garden is the heaviest screen of
  // the app, and Whisper base adds about 290 MB. The Quran tab still loads it ahead of time; a
  // listening opened from here loads it then ("preparing").
  const actions = useMemo<HomeActions>(
    () => ({
      readAndWater: (passage) =>
        passage === 'shared'
          ? router.push({
              pathname: '/reader/[page]',
              params: { page: resumePage, via: PASSAGE_VIA },
            })
          : router.push(`/reader/${resumePage}`),
      retry,
      openProfile: () => router.push('/profile'),
      openFriends: () => router.push('/friends'),
      openFriend: (userId) => router.push(`/friends/${userId}`),
      startNewKhatma: (page) => router.push(`/reader/${page}`),
      share,
      dismissArrival,
      recognize: (passage) => (passage === 'shared' ? recognizeAfterPassage() : recognize()),
    }),
    [resumePage, retry, share, dismissArrival, recognize, recognizeAfterPassage],
  );
  return (
    <>
      <HomeScreen
        model={model}
        actions={actions}
        today={today}
        neighbours={neighbours}
        selfName={selfName}
        arrival={arrival}
        isFocused={isFocused}
        gardenArt={gardenArt}
        story={story}
      />
      <AccountInvitation
        requested={welcome === '1'}
        gardenShown={model.status === 'ready' && isFocused}
        // A finished hizb that waits to rise holds the garden (D118): a layer never rises over another.
        isHomeFree={arrival === null && story === undefined}
      />
    </>
  );
}
