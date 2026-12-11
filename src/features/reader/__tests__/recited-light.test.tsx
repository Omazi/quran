/**
 * The light of the word being recited (D146, validated mockup `lecteur-v2`, planche 2 A): a warm,
 * round, borderless pool laid by the text engine as the word's own shadow; the ink of the word
 * does not change colour, it only gets a shade denser; the words to come keep their ink (the
 * Quran is never greyed, D103); the words said just before keep a share of the light, the wake,
 * which one named list rules.
 */
import { render, screen } from '@testing-library/react-native';

import { READER_CONFIG } from '@/features/reader/config';
import { looksWithTrail, type WordLook } from '@/features/reader/follow-model';
import { VerseWords } from '@/features/reader/verse-words';
import { fadedColor, palette } from '@/ui/tokens';
import { styleOf } from '@/ui/test-support/environment';

const TEXT = 'بسم الله الرحمن الرحيم';
const TEXT_SIZE = 26;
const same = (text: string) => text;

async function renderWords(looks: readonly WordLook[]) {
  await render(
    <VerseWords
      text={TEXT}
      shown={same}
      look={{ kind: 'words', looks }}
      textSize={TEXT_SIZE}
      selectedWord={null}
      fadesUpcoming={false}
      testID="verse"
    />,
  );
}

const glowOf = (index: number) => {
  const style = styleOf(screen.getByTestId(`verse-word-${index}`));
  return { color: style.textShadowColor, radius: style.textShadowRadius };
};

describe('the wake of the recitation', () => {
  it('leaves the light of the word said on the words just before it, weaker each step', () => {
    const looks = looksWithTrail(['plain', 'plain', 'plain', 'current', 'plain']);
    expect(looks).toEqual(['plain', 'trail2', 'trail1', 'current', 'plain']);
  });

  it('has as many words as the one list that rules it', () => {
    expect(READER_CONFIG.recitedLight.trailShares).toEqual([0.4, 0.15]);
  });

  it('leaves nothing on a word that already says something: a word said right is green', () => {
    expect(looksWithTrail(['read', 'read', 'current'])).toEqual(['read', 'read', 'current']);
  });

  it('leaves nothing before the first word of a verse, and nothing when no word is recited', () => {
    expect(looksWithTrail(['current', 'plain'])).toEqual(['current', 'plain']);
    expect(looksWithTrail(['plain', 'plain'])).toEqual(['plain', 'plain']);
  });

  it('stops at the first word that is not drawn in its own ink', () => {
    expect(looksWithTrail(['plain', 'reread', 'plain', 'current'])).toEqual([
      'plain',
      'reread',
      'trail1',
      'current',
    ]);
  });
});

describe('the pool of light on the page', () => {
  it('lays a warm light around the word recited and no fill behind it', async () => {
    await renderWords(['plain', 'current', 'plain', 'plain']);
    const style = styleOf(screen.getByTestId('verse-word-1'));
    expect(style.textShadowColor).toBe(palette.followNowLight.light);
    expect(style.textShadowRadius).toBe(TEXT_SIZE * READER_CONFIG.recitedLight.glowReachEm);
    expect(style.textShadowOffset).toEqual({ width: 0, height: 0 });
    // A fill has edges and cuts the signs of the Uthmani: there is none (D146).
    expect(style.backgroundColor).toBeUndefined();
  });

  it('keeps the ink of the word recited the ink, only a shade denser', async () => {
    await renderWords(['current']);
    expect(styleOf(screen.getByTestId('verse-word-0')).color).toBe(palette.followNowInk.light);
  });

  it('leaves the words to come in their own ink: the Quran is never greyed', async () => {
    await renderWords(['current', 'plain', 'plain']);
    const style = styleOf(screen.getByTestId('verse-word-2'));
    expect(style.color).toBeUndefined();
    expect(style.textShadowColor).toBeUndefined();
  });

  it('gives the wake the same light at a share of its strength, and leaves its ink alone', async () => {
    await renderWords(['plain', 'plain', 'current']);
    const [first, second] = READER_CONFIG.recitedLight.trailShares;
    expect(glowOf(1)).toEqual({
      color: fadedColor(palette.followNowLight.light, first!),
      radius: TEXT_SIZE * READER_CONFIG.recitedLight.glowReachEm,
    });
    expect(glowOf(0).color).toBe(fadedColor(palette.followNowLight.light, second!));
    expect(styleOf(screen.getByTestId('verse-word-0')).color).toBeUndefined();
    expect(styleOf(screen.getByTestId('verse-word-1')).color).toBeUndefined();
  });

  it('grows the light with the text size, so it follows Dynamic Type', async () => {
    await render(
      <VerseWords
        text={TEXT}
        shown={same}
        look={{ kind: 'words', looks: ['current'] }}
        textSize={40}
        selectedWord={null}
        fadesUpcoming={false}
        testID="big"
      />,
    );
    expect(styleOf(screen.getByTestId('big-word-0')).textShadowRadius).toBe(
      40 * READER_CONFIG.recitedLight.glowReachEm,
    );
  });
});
