/**
 * D159: the home asks its garden to keep its flat ground under the 3D (a net for the lake the
 * simulator's GL sometimes does not draw), except when the iOS check is launched to photograph
 * what the GL draws alone (`-screenCheckHairGuard`, D164). The check's seam is a field of the launch
 * it parsed (`screenCheckLaunch`, null in every build that is published).
 */
import { render } from '@testing-library/react-native';

import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { parseLocalDate } from '@/domain/shared/local-date';
import { skyStateAt, type LivingGarden } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { READING_HISTORY_CONFIG } from '../dev-preview/reading-histories';
import { buildHomeModel, type HomeActions, type HomeReadyModel } from '../home-model';
import { LivingHome } from '../living-home';
import { chromeOf } from '../use-sky-chrome';

jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));

let living: LivingGarden | undefined;
jest.mock('@/features/garden', () => {
  const actual = jest.requireActual<typeof import('@/features/garden')>('@/features/garden');
  return {
    ...actual,
    GardenView3D: (props: { living?: LivingGarden }) => {
      living = props.living;
      return null;
    },
  };
});

/** What the check parsed from its launch: null in the app people have. */
let mockLaunch: { hairGuard?: boolean } | null = null;
jest.mock('@/features/screen-check', () => ({
  get screenCheckLaunch() {
    return mockLaunch;
  },
}));

const TODAY = parseLocalDate('2026-12-05');

function reader(): HomeReadyModel {
  let journal = EMPTY_JOURNAL;
  for (let page = 1; page <= 30; page += 1)
    journal = recordPageRead(journal, { page, date: TODAY });
  return buildHomeModel({
    journal,
    settings: {
      dailyGoalPages: 5,
      userSeed: READING_HISTORY_CONFIG.userSeed,
      lastOpenedPage: null,
      pauses: [],
    },
    today: TODAY,
    hizbPageRanges: quranStructure.hizbPageRanges(),
  });
}

async function renderHome() {
  await render(
    <LivingHome
      model={reader()}
      actions={{} as unknown as HomeActions}
      today={TODAY}
      neighbours={{ status: 'signed-out' }}
      isFocused
      chrome={chromeOf(skyStateAt(12.5), 'light')}
      sunNotice={null}
      firstMomentsStorage={null}
    />,
  );
}

beforeEach(async () => {
  living = undefined;
  mockLaunch = null;
  await showLanguage('fr');
});
afterEach(resetDeviceConditions);

describe('the home garden’s flat ground (D159)', () => {
  it('is kept under the 3D garden in the app people have', async () => {
    await renderHome();
    expect(living?.keepsFlatGround).toBe(true);
  });

  it('is kept under any launch of the check that does not ask for the hair’s guard', async () => {
    mockLaunch = {};
    await renderHome();
    expect(living?.keepsFlatGround).toBe(true);
  });

  it('is not kept when the check is launched for the hair’s guard, to see what the GL draws alone', async () => {
    mockLaunch = { hairGuard: true };
    await renderHome();
    expect(living?.keepsFlatGround).toBe(false);
  });
});
