import { useMemo } from 'react';

import { mixHex, skyHourAt, skyStateAt } from '@/features/garden';
import { useSunMoment } from '@/features/sky-clock';
import { launchInk } from '@/ui';

const systemClock = () => new Date();

/**
 * The light of the hour on the water (mockup: `lightOfHour`): the ink's light mixed with the sun
 * of the sky the home shows now, the real sun of the phone's time zone (D51). The rings of the
 * ripple and the light where the drop lands take it, so the water opens already in the colour of
 * the garden's hour. The iOS check never shows the launch, so its pinned clock is not needed here.
 */
export function useHourLight(inkLight: string): string {
  const { instant, place } = useSunMoment(systemClock);
  return useMemo(
    () =>
      mixHex(inkLight, skyStateAt(skyHourAt(instant, place)).sunColor, launchInk.hourLightShare),
    [inkLight, instant, place],
  );
}
