import { RECOGNITION_STORY, recognitionStory, storyEventsBetween } from '../recognition-story';

describe('the recognition told as a story (MOTION-SPEC.md §3)', () => {
  it('uses the mockup’s moments: tap 700, listen 950, found 4300, card 5050', () => {
    expect(RECOGNITION_STORY).toMatchObject({
      tapMs: 700,
      listenMs: 950,
      foundMs: 4300,
      cardMs: 5050,
    });
  });

  it('first shows the cue: the button, its pulsing ring, the finger coming', () => {
    const start = recognitionStory(0, false);
    expect(start.state).toBe('tap');
    expect(start.button).toBe(1);
    expect(start.listening).toBe(false);
    expect(start.card).toBe(0);
    expect(recognitionStory(450, false).finger).toBeCloseTo(1);
    expect(recognitionStory(300, false).ring).toBeGreaterThan(0);
  });

  it('then the finger presses the button (0.95, 140 ms) and the button goes (300 ms)', () => {
    expect(recognitionStory(700 + 140, false).press).toBeCloseTo(1);
    expect(recognitionStory(950, false).button).toBeCloseTo(1);
    expect(recognitionStory(950 + 300, false).button).toBe(0);
  });

  it('then it listens: the heartbeat, until the passage is found', () => {
    const listening = recognitionStory(2000, false);
    expect(listening).toMatchObject({ state: 'listening', listening: true, bloomSince: -1 });
    expect(listening.ring).toBe(0);
  });

  it('then the rosette blooms with « Trouvé », and only then the card rises', () => {
    const found = recognitionStory(4300 + 100, false);
    expect(found).toMatchObject({ state: 'found', listening: false, bloomSince: 100, card: 0 });
    // The card rises 750 ms after the bloom, in 520 ms on the drawer curve.
    expect(recognitionStory(5050 - 1, false).card).toBe(0);
    expect(recognitionStory(5050 + 260, false).card).toBeGreaterThan(0.5);
    expect(recognitionStory(5050 + 520, false).card).toBe(1);
    expect(recognitionStory(5050 + 520, false).state).toBe('where');
    // And it stays: the story is told once per visit, not looped.
    expect(recognitionStory(60000, false)).toMatchObject({ card: 1, state: 'where' });
  });

  it('with reduce motion, shows the end at once: the card, no button, no heartbeat', () => {
    expect(recognitionStory(0, true)).toMatchObject({
      state: 'where',
      card: 1,
      button: 0,
      listening: false,
      bloomSince: -1,
    });
  });

  it('names the moments felt in the hand: the tap, then the found', () => {
    expect(storyEventsBetween(600, 720)).toEqual(['tap']);
    expect(storyEventsBetween(4200, 4310)).toEqual(['found']);
    expect(storyEventsBetween(-1, 6000)).toEqual(['tap', 'found']);
    expect(storyEventsBetween(1000, 2000)).toEqual([]);
  });
});
