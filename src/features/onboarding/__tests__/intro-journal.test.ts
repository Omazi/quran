import { SETTLES_PER_NOTE, settleNote } from '../intro-journal';

const memory = { pictures: { count: 17, megabytes: 32 }, soundPlayers: 10 };

describe('the introduction’s lines in the session journal (D66)', () => {
  it('writes one every fifth page rested on, none in between', () => {
    expect(SETTLES_PER_NOTE).toBe(5);
    const due = Array.from({ length: 12 }, (_, k) => settleNote(k + 1, 2, memory) !== null);
    expect(due).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(settleNote(0, 0, memory)).toBeNull();
  });

  it('says the page, the pictures mounted and what they decode to, and the sound players', () => {
    expect(settleNote(10, 2, memory)).toBe(
      'intro: settle 10 on page 3, 17 pictures mounted (~32 MB decoded), 10 sound players',
    );
  });
});
