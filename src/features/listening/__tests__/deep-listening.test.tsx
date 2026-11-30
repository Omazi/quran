/**
 * « Reconnaître » on the deep water (D89): the rosette's rings, the time left, the ready state.
 */
import { act, render, screen, within } from '@testing-library/react-native';
import { View } from 'react-native';

import { quranStructure } from '@/data/quran';
import type { VerseIndex } from '@/domain/recognition';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { DEEP_LISTENING } from '../config';
import { ListeningScreen } from '../listening-screen';
import { facetsPath } from '../rosette/rosette-geometry';
import { WaterRosette } from '../rosette/water-rosette';
import { createScenarioEngine } from '../simulated/scenarios';
import { loadQuranVerseIndex, loadQuranVerseText } from '../verse-index-source';

// A mock factory runs before imports: `require` is the only way to load the stand-in here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('../test-support/reanimated-stand-in'));

let index: VerseIndex;
beforeAll(async () => {
  index = await loadQuranVerseIndex();
});

afterEach(async () => {
  jest.useRealTimers();
  await resetDeviceConditions();
});

const HIDDEN = { includeHiddenElements: true };

/** A shared value as the stand-in makes it, fixed. */
function fixed(value: number) {
  return { value, get: () => value, set: () => undefined, modify: () => undefined } as never;
}

/** The same rosette at a quiet voice and at full voice, side by side. */
async function renderQuietAndLoud(reducedMotion: boolean) {
  await render(
    <View>
      <View testID="quiet">
        <WaterRosette
          starRadius={125}
          level={fixed(0)}
          found={fixed(0)}
          reducedMotion={reducedMotion}
        />
      </View>
      <View testID="loud">
        <WaterRosette
          starRadius={125}
          level={fixed(1)}
          found={fixed(0)}
          reducedMotion={reducedMotion}
        />
      </View>
    </View>,
  );
  const inside = (which: string, testID: string) =>
    within(screen.getByTestId(which, HIDDEN)).getByTestId(testID, HIDDEN);
  return {
    scale: (which: string, testID: string) => scaleIn(inside(which, testID)),
    opacity: (which: string, testID: string) => styleOf(inside(which, testID)).opacity as number,
  };
}

function scaleIn(element: ReturnType<typeof screen.getByTestId>): number {
  const transform = styleOf(element).transform as { scale?: number }[] | undefined;
  return transform?.find((step) => step.scale !== undefined)?.scale ?? 1;
}

function opacityOf(testID: string): number {
  return styleOf(screen.getByTestId(testID, HIDDEN)).opacity as number;
}

describe('the rosette of the deep water', () => {
  it('opens its rings and lights them with the voice', async () => {
    const { scale, opacity } = await renderQuietAndLoud(false);
    const ring = 'water-rosette-ring-1';
    expect(scale('loud', ring)).toBeGreaterThan(scale('quiet', ring));
    expect(opacity('loud', ring)).toBeGreaterThan(opacity('quiet', ring));
    // The mockup's rule: 1 + i × (0.2 + 0.07 × level).
    expect(scale('loud', 'water-rosette-ring-4')).toBeCloseTo(1 + 4 * 0.27);
  });

  it('with Reduce Motion, keeps its rings still: only their light follows the voice', async () => {
    const { scale, opacity } = await renderQuietAndLoud(true);
    const ring = 'water-rosette-ring-2';
    expect(scale('loud', ring)).toBe(scale('quiet', ring));
    expect(opacity('loud', ring)).toBeGreaterThan(opacity('quiet', ring));
  });

  it('found: its lines are gold and two rings remain', async () => {
    await render(
      <WaterRosette
        starRadius={125}
        level={fixed(DEEP_LISTENING.foundLevel)}
        found={fixed(1)}
        reducedMotion={false}
      />,
    );
    expect(opacityOf('water-rosette-lines-gold')).toBe(1);
    expect(opacityOf('water-rosette-lines-water')).toBe(0);
    expect(opacityOf('water-rosette-ring-2')).toBeGreaterThan(0);
    expect(opacityOf('water-rosette-ring-3')).toBe(0);
    expect(opacityOf('water-rosette-ring-4')).toBe(0);
  });

  it('draws the mockup’s thin lines: one from each point, two more from each hollow', () => {
    expect(facetsPath(100, 43).match(/M/g)).toHaveLength(16 + 8 * 2);
  });
});

function screenFor(
  scenario: Parameters<typeof createScenarioEngine>[0],
  options: {
    autoStart?: boolean;
    listenLimitMs?: number;
  },
) {
  return (
    <ListeningScreen
      engine={createScenarioEngine(scenario)}
      autoStart={options.autoStart ?? true}
      listenLimitMs={options.listenLimitMs}
      loadVerseIndex={() => Promise.resolve(index)}
      structure={quranStructure}
      loadVerseText={loadQuranVerseText}
      understandingEntries={[]}
      onClose={jest.fn()}
      onOpenPage={jest.fn()}
      onOpenSettings={jest.fn()}
      onReadFrom={jest.fn()}
    />
  );
}

async function wait(milliseconds: number) {
  await act(async () => {
    for (let elapsed = 0; elapsed < milliseconds; elapsed += 100) {
      jest.advanceTimersByTime(100);
      await Promise.resolve();
      await Promise.resolve();
    }
  });
}

describe('the time left (« Encore 11 secondes »)', () => {
  it('counts down from the engine’s limit once the microphone is open', async () => {
    await showLanguage('fr');
    jest.useFakeTimers();
    await render(screenFor('listening', { listenLimitMs: 30000 }));
    await wait(1500);
    const secondsLeft = () =>
      Number(/\d+/.exec(String(screen.getByText(/^Encore \d+ secondes$/).props.children))?.[0]);
    expect(screen.getByTestId('listening-countdown')).toBeOnTheScreen();
    const before = secondsLeft();
    expect(before).toBeLessThanOrEqual(30);
    await wait(3000);
    expect(secondsLeft()).toBe(before - 3);
  });

  it('is not shown without a limit', async () => {
    await showLanguage('fr');
    jest.useFakeTimers();
    await render(screenFor('listening', {}));
    await wait(1500);
    expect(screen.queryByTestId('listening-countdown')).toBeNull();
  });

  it('in Arabic, with the plural of the number', async () => {
    await showLanguage('ar');
    jest.useFakeTimers();
    await render(screenFor('listening', { listenLimitMs: 9000 }));
    await wait(1500);
    expect(screen.getByText(/^بقيت \d+ ثوانٍ$/)).toBeOnTheScreen();
  });
});

describe('ready (opened by a link)', () => {
  it('waits for the one button, the rosette at full light, closing in the bar', async () => {
    await showLanguage('fr');
    jest.useFakeTimers();
    await render(screenFor('listening', { autoStart: false }));
    await wait(200);
    expect(screen.getByRole('header', { name: 'Prêt quand tu l’es' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Commencer l’écoute' })).toBeOnTheScreen();
    // One « Fermer »: the bar's round button; no second button under the first.
    expect(screen.getAllByRole('button', { name: 'Fermer' })).toHaveLength(1);
    expect(screen.queryByTestId('listening-ready-close')).toBeNull();
  });
});
