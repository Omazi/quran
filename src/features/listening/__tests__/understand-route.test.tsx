/**
 * « Comprendre ce passage » (D56): the route of a topic's page, where its buttons lead, and the
 * calm "in review" state the app shows while no summary has been reviewed (it ships empty).
 */
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import { quranStructure } from '@/data/quran';
import type { UnderstandingTopic } from '@/domain/understanding';
import {
  FIXTURE_REVELATION_RANGE,
  FIXTURE_STORY_RANGE,
} from '@/domain/understanding/__fixtures__/entries';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  touchTargetHeight,
} from '@/ui/test-support/environment';

import { TopicScreen } from '../understand/topic-screen';
import {
  parseTopicParam,
  parseVerseParams,
  readingPlaceHref,
  topicHref,
} from '../understand/understand-navigation';
import { useTopicModel } from '../understand/use-topic-model';
import { loadQuranVerseText } from '../verse-index-source';

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  // A getter: the navigation module is imported before `mockRouter` is set.
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: string }) => {
    const { Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
    return <MockText testID="redirect">{href}</MockText>;
  },
}));

afterEach(async () => {
  jest.clearAllMocks();
  await resetDeviceConditions();
});

async function openRoute(params: Record<string, string>, language: 'fr' | 'ar' = 'fr') {
  mockParams = params;
  await showLanguage(language);
  const Route = jest.requireActual<{ default: ComponentType }>('@/app/understand/[topic]').default;
  await render(<Route />);
}

describe('the address of a topic’s page', () => {
  it('names the topic and the verse', () => {
    expect(topicHref('story', { surah: 18, verse: 10 })).toBe(
      '/understand/story?surah=18&verse=10',
    );
    expect(parseTopicParam('revelation')).toBe('revelation');
    expect(parseTopicParam('story')).toBe('story');
    expect(parseTopicParam('tafsir')).toBeNull();
    expect(parseTopicParam(undefined)).toBeNull();
  });

  it('reads only a verse that exists', () => {
    expect(parseVerseParams('18', '10')).toEqual({ surah: 18, verse: 10 });
    for (const [surah, verse] of [
      ['18', '111'],
      ['0', '1'],
      ['115', '1'],
      ['18', '1.5'],
      ['x', '1'],
      [undefined, '1'],
    ] as const) {
      expect(parseVerseParams(surah, verse)).toBeNull();
    }
  });

  it('opens the reader at the verse’s page, the verse at the reading line', () => {
    expect(readingPlaceHref({ page: 294, landingVerse: { surah: 18, verse: 10 } })).toBe(
      '/reader/294?verse=18:10',
    );
    expect(readingPlaceHref({ page: 604, landingVerse: null })).toBe('/reader/604');
  });
});

describe('the route /understand/[topic]', () => {
  it('goes home for an unknown topic or a verse that does not exist', async () => {
    await openRoute({ topic: 'tafsir', surah: '18', verse: '10' });
    expect(screen.getByTestId('redirect')).toHaveTextContent('/');
    await openRoute({ topic: 'story', surah: '18', verse: '111' });
    expect(screen.getByTestId('redirect')).toHaveTextContent('/');
  });

  it.each(['revelation', 'story'] as const)(
    'shows « %s » in review: no summary is reviewed yet, and no text is made up',
    async (topic) => {
      await openRoute({ topic, surah: '18', verse: '10' });
      expect(screen.getByTestId(`topic-${topic}`)).toBeOnTheScreen();
      expect(screen.getByTestId('topic-in-review')).toBeOnTheScreen();
      expect(screen.getByText('Ce résumé est en cours de relecture.')).toBeOnTheScreen();
      expect(screen.queryByTestId('topic-summary')).toBeNull();
      expect(screen.queryByTestId('topic-source')).toBeNull();
      // The surah, the verse found and its page, from the mushaf's data.
      expect(screen.getByText('Verset 10 · page 294')).toBeOnTheScreen();
    },
  );

  it('reads the surah from its start, and goes back to the passage', async () => {
    await openRoute({ topic: 'revelation', surah: '18', verse: '10' });
    await fireEvent.press(screen.getByRole('button', { name: 'Lire la sourate depuis le début' }));
    // Al-Kahf starts mid-page 293: the reader opens there, verse 1 at the reading line.
    expect(mockRouter.push).toHaveBeenCalledWith('/reader/293?verse=18:1');
    await fireEvent.press(screen.getByRole('button', { name: 'Revenir au passage' }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }));
    expect(mockRouter.back).toHaveBeenCalledTimes(2);
  });

  it('keeps every control at 44 points, and nothing placed by a physical side (Arabic)', async () => {
    setDeviceConditions({ rightToLeft: true });
    await openRoute({ topic: 'story', surah: '18', verse: '10' }, 'ar');
    expect(screen.getByText('هذا الملخّص قيد المراجعة.')).toBeOnTheScreen();
    for (const id of ['topic-back', 'topic-read-surah', 'topic-back-to-passage']) {
      expect(touchTargetHeight(screen.getByTestId(id))).toBeGreaterThanOrEqual(44);
    }
    expect(directionDependentStyles(screen.getByTestId('topic-story'))).toEqual([]);
  });
});

/** The page with the test fixtures in place of the shipped (empty) entries. */
function FixturePage({ topic, verse }: { topic: UnderstandingTopic; verse: number }) {
  const model = useTopicModel(
    topic,
    { surah: 18, verse },
    [FIXTURE_REVELATION_RANGE, FIXTURE_STORY_RANGE],
    quranStructure,
  );
  return (
    <TopicScreen
      model={model}
      loadVerseText={loadQuranVerseText}
      onReadFrom={onReadFrom}
      onBack={jest.fn()}
    />
  );
}
const onReadFrom = jest.fn();

describe('a reviewed summary (test fixtures, never shipped)', () => {
  it('shows the summary, its verses, its references and its reviewer', async () => {
    await showLanguage('fr');
    await render(<FixturePage topic="revelation" verse={23} />);
    expect(screen.getByText('Pourquoi ces versets sont descendus')).toBeOnTheScreen();
    expect(
      screen.getByText('[FIXTURE] Paragraphe de test, pas un contenu religieux.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('versets 23 à 24')).toBeOnTheScreen();
    expect(
      screen.getByText(
        '[FIXTURE] Ouvrage de test, [FIXTURE] Auteur de test, [FIXTURE] Édition de test, 2000, tome 1, p. 1-2',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('topic-reviewed-by')).toHaveTextContent(
      'Relu par [FIXTURE] Relecteur, le 28 novembre 2026',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Lire depuis le verset 23' }));
    expect(onReadFrom).toHaveBeenCalledWith({ surah: 18, verse: 23 });
  });

  it('shows a story with its title, its range and the verse it starts with', async () => {
    await showLanguage('fr');
    await render(
      <AppStoreProvider store={createTestAppStore()}>
        <FixturePage topic="story" verse={10} />
      </AppStoreProvider>,
    );
    expect(screen.getByTestId('topic-title')).toHaveTextContent('[FIXTURE] Titre du récit');
    expect(screen.getByText('Al-Kahf, versets 9 à 26')).toBeOnTheScreen();
    expect(screen.getByText('[FIXTURE] Second paragraphe.')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByTestId('topic-first-verse')).toBeOnTheScreen());
    // The verse is the data layer's own text, never typed in.
    const verse9 = await loadQuranVerseText({ surah: 18, verse: 9 });
    expect(screen.getByTestId('topic-first-verse').props.accessibilityLabel).toContain(verse9);
    await fireEvent.press(screen.getByRole('button', { name: 'Lire ces versets' }));
    expect(onReadFrom).toHaveBeenCalledWith({ surah: 18, verse: 9 });
  });

  it('is in review in Arabic, where the fixture story is not written yet', async () => {
    await showLanguage('ar');
    await render(<FixturePage topic="story" verse={10} />);
    expect(screen.getByTestId('topic-in-review')).toBeOnTheScreen();
  });
});

describe('where the topic pages lead', () => {
  it('opens the reader on a verse through its reading place', async () => {
    const { useUnderstandNavigation } = jest.requireActual<
      typeof import('../understand/understand-navigation')
    >('../understand/understand-navigation');
    const { result } = await renderHook(() => useUnderstandNavigation());
    result.current.readFrom({ surah: 18, verse: 10 });
    expect(mockRouter.push).toHaveBeenLastCalledWith('/reader/294?verse=18:10');
    result.current.readFrom(quranStructure.firstVerseOfPage(294));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/reader/294');
    result.current.openTopic('revelation', { surah: 18, verse: 10 });
    expect(mockRouter.push).toHaveBeenLastCalledWith('/understand/revelation?surah=18&verse=10');
    result.current.openSources();
    expect(mockRouter.push).toHaveBeenLastCalledWith('/licences');
    mockRouter.canGoBack.mockReturnValueOnce(false);
    result.current.back();
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });
});
