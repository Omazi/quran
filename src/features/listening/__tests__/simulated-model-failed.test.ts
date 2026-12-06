/**
 * D125: the simulated engine can fail as a speech model that does not load, so that the check of
 * the screens photographs « لم يُحمَّل النموذج الصوتي », an Arabic title whose damma and shadda
 * stand above the font's box.
 */
import { failureOf } from '@/domain/listening';

import { createScenarioEngine, parseScenario } from '../simulated/scenarios';

describe('the simulated model that does not load', () => {
  it('is a scenario of its own', () => {
    expect(parseScenario('model-failed')).toBe('model-failed');
  });

  it('fails its start as a model that could not be loaded', async () => {
    const engine = createScenarioEngine('model-failed');
    await engine.requestMicrophonePermission();
    const error = await engine.start().then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(failureOf(error)).toBe('model-failed');
  });

  it('keeps « failed » an engine that breaks for no stated reason', async () => {
    const engine = createScenarioEngine('failed');
    await engine.requestMicrophonePermission();
    const error = await engine.start().then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(failureOf(error)).toBe('unknown');
  });
});
