import {
  deepChipColors,
  deepListeningShape,
  deepWaterScene,
  listeningShape,
} from '../listening-tokens';
import { contrastRatio } from '../test-support/contrast';
import { colorRoles } from '../tokens';

// The colours of the voice-following view are roles of the one palette, measured in
// palette.test.ts.

describe('the shapes of the voice-following view', () => {
  it('keeps every control at 44 points or more', () => {
    expect(listeningShape.sceneButtonHit).toBeGreaterThanOrEqual(44);
    expect(listeningShape.followStopDiameter).toBeGreaterThanOrEqual(44);
  });
});

/** The water's colour straight under its lit centre, at `y` (a share of the screen's height). */
function waterAt(y: number): string {
  const stops: readonly { offset: number; color: string }[] = deepWaterScene.stops;
  const { centre, radii } = deepWaterScene;
  const distance = Math.min(1, Math.abs(y - centre.y) / radii.y);
  const index = Math.max(
    1,
    stops.findIndex((stop) => stop.offset >= distance),
  );
  const from = stops[index - 1] ?? stops[0];
  const to = stops[index] ?? from;
  if (from === undefined || to === undefined) throw new Error('no water');
  const share = (distance - from.offset) / (to.offset - from.offset || 1);
  const channel = (hex: string, at: number) => parseInt(hex.slice(1 + at * 2, 3 + at * 2), 16);
  const mixed = [0, 1, 2].map((at) =>
    Math.round(channel(from.color, at) * (1 - share) + channel(to.color, at) * share),
  );
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

describe('« Reconnaître » on the deep water (D89)', () => {
  // The words start at 60 % of the screen (`.words { top: 510px }` of 844); the buttons sit at the
  // bottom; the found verse just under the seal, near the water's lit centre.
  const wordsLine = waterAt(510 / 844);
  const footLine = waterAt(0.9);
  const lightestWater = deepWaterScene.stops[0].color;

  it.each([
    ['the title', colorRoles.onDeep.dark, wordsLine],
    ['the sentence', colorRoles.onDeep2.dark, wordsLine],
    ['the facts’ words', deepChipColors.ink, wordsLine],
    ['the time left', colorRoles.onDeep2.dark, footLine],
    ['« Écouter à nouveau », « Fermer »', colorRoles.actionInk.dark, footLine],
    ['the verse in gold, at the lit centre', colorRoles.goldLight.dark, lightestWater],
    // « Plusieurs passages »: its rows start under the seal, a quarter down the screen.
    ['a place of several, under the seal', colorRoles.onDeep2.dark, waterAt(0.24)],
  ])('%s keeps 4.5:1 on the water under it', (_name, ink, water) => {
    expect(contrastRatio(ink, water)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws its chips at the mockup’s height, its bar at least a touch target high', () => {
    expect(deepListeningShape.chipHeight).toBe(30);
    expect(deepListeningShape.barHeight).toBeGreaterThanOrEqual(44);
  });
});
