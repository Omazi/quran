import fr from '@/i18n/locales/fr/onboarding.json';

import {
  FIRST_LAUNCH,
  FIRST_LAUNCH_PAGES,
  ONBOARDING_PAGES,
  REPLAY,
  SHORT_STORY_PAGES,
  STORY_PAGES,
  introductionFor,
  pagesAsShown,
} from '../pages';
import { storyMarks } from '../story-math';
import { storyPositionAt, storyStops } from '../story-track';

function translate(key: string): string {
  const value = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], fr);
  if (typeof value !== 'string') throw new Error(`No French words for ${key}`);
  return value;
}

describe('the short presentation of the first launch (D113): four pages', () => {
  it('turns four pages: bare earth, the water flows, the drought, the goal', () => {
    expect(FIRST_LAUNCH_PAGES.map((page) => page.id)).toEqual([
      'bareEarth',
      'gardens',
      'drought',
      'setup',
    ]);
    expect(FIRST_LAUNCH_PAGES.map((page) => page.kind)).toEqual([
      'story',
      'story',
      'story',
      'setup',
    ]);
  });

  it('says only validated words: no title is rewritten', () => {
    expect(FIRST_LAUNCH_PAGES.map((page) => translate(page.title))).toEqual([
      'Une terre nue.',
      'Lis, et l’eau coule.',
      'Si tu arrêtes de lire, il se dessèche.',
      'Ton objectif du jour.',
    ]);
    expect(FIRST_LAUNCH_PAGES.map((page) => page.text)).toEqual([
      'pages.bareEarth.text',
      'pages.gardens.text',
      'pages.drought.text',
      'pages.setup.text',
    ]);
  });

  it('leaves « Tu lis l’arabe ? », the voice, Reconnaître, the friends and the deceased to the app', () => {
    const kinds = FIRST_LAUNCH_PAGES.map((page) => page.kind);
    for (const kind of ['phonetics', 'voice', 'recognition', 'friends', 'memorial'] as const) {
      expect(kinds).not.toContain(kind);
    }
  });

  it('rests page 2 on the complete garden, the first of seven, its verse on the line of hizb 20', () => {
    const gardens = FIRST_LAUNCH_PAGES[1];
    expect(gardens?.garden).toBe('g60');
    expect(gardens?.caption).toEqual({ kind: 'garden', garden: 1, total: 7 });
    // The line the mockup shows over the growing garden: Al-Fatiha 1:4, as the eleven pages’ page 2.
    expect(gardens?.verseAt).toBe(2);
  });

  it('dries page 3 to the dead earth, and its touch brings the water back with the revival’s words', () => {
    const drought = FIRST_LAUNCH_PAGES[2];
    expect(drought?.garden).toBe('d14');
    expect(drought?.caption).toEqual({ kind: 'drought', days: 14 });
    const revived = drought?.revived;
    expect(revived?.id).toBe('drought');
    expect(revived?.garden).toBe('g60');
    expect(revived?.caption).toEqual({ kind: 'revival' });
    expect(translate(revived?.title ?? '')).toBe('Une page suffit pour le faire revivre.');
    expect(translate(revived?.text ?? '')).toBe(
      'Tes hizb lus restent acquis. Reprends, et l’eau revient.',
    );
  });

  // D129: the eleven pages of Revoir la présentation show the same setting on their last page.
  it('asks « Me le rappeler » on the last page only, in the four pages and in the eleven', () => {
    for (const pages of [FIRST_LAUNCH_PAGES, ONBOARDING_PAGES]) {
      expect(pages.at(-1)?.asksReminder).toBe(true);
      expect(pages.filter((page) => page.asksReminder === true)).toHaveLength(1);
    }
  });

  it('shows the revived page 3 once the water came back, and nothing else changes', () => {
    const shown = pagesAsShown(FIRST_LAUNCH_PAGES, true);
    expect(shown.map((page) => page.id)).toEqual(['bareEarth', 'gardens', 'drought', 'setup']);
    expect(shown[2]?.title).toBe('pages.revival.title');
    expect(shown[1]).toBe(FIRST_LAUNCH_PAGES[1]);
    expect(pagesAsShown(FIRST_LAUNCH_PAGES, false)).toBe(FIRST_LAUNCH_PAGES);
    // The eleven pages have nothing to revive.
    expect(pagesAsShown(ONBOARDING_PAGES, true)).toEqual(ONBOARDING_PAGES);
  });

  it('takes the four pages at the first launch and the eleven in Réglages › Revoir la présentation', () => {
    expect(introductionFor(false)).toBe(FIRST_LAUNCH);
    expect(introductionFor(true)).toBe(REPLAY);
    expect(FIRST_LAUNCH.pages).toBe(FIRST_LAUNCH_PAGES);
    expect(REPLAY.pages).toBe(ONBOARDING_PAGES);
    expect(REPLAY.story).toBe(STORY_PAGES);
    expect(ONBOARDING_PAGES).toHaveLength(11);
  });
});

describe('the short track of the stage (D113)', () => {
  it('is the story without the voice, Reconnaître, the friends and the reminders', () => {
    expect(SHORT_STORY_PAGES.map((page) => page.id)).toEqual([
      'bareEarth',
      'hizb8',
      'hizb20',
      'hizb30',
      'hizb40',
      'hizb60',
      'thirsty',
      'wilting',
      'dying',
      'dead',
      'revival',
      'goal',
    ]);
    expect(SHORT_STORY_PAGES.map((page) => page.storyAt)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
    expect(FIRST_LAUNCH.story).toBe(SHORT_STORY_PAGES);
  });

  it('rests the four pages on bare earth, the complete garden, the dead earth and the goal', () => {
    expect(storyStops(FIRST_LAUNCH_PAGES)).toEqual([0, 5, 9, 11]);
    expect(storyStops(pagesAsShown(FIRST_LAUNCH_PAGES, true))).toEqual([0, 5, 10, 11]);
  });

  it('goes from the dead earth to the goal through the revival only, never the voice pages', () => {
    const stops = storyStops(FIRST_LAUNCH_PAGES);
    const marks = storyMarks(SHORT_STORY_PAGES);
    for (let position = 2; position <= 3; position += 0.05) {
      const place = storyPositionAt(position, stops);
      const page = SHORT_STORY_PAGES[Math.round(place)];
      expect(['story', 'goal']).toContain(page?.kind);
    }
    expect(marks.hasFeatures).toBe(false);
    expect(marks.goal).toBe(11);
    expect(marks.revival).toBe(10);
  });

  it('marks the long story as the one with the features', () => {
    expect(storyMarks(STORY_PAGES).hasFeatures).toBe(true);
  });
});
