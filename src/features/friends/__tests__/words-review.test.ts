/**
 * Words of the review of 6 December 2026, bug 16 (D121): the English of a friend's page in one
 * case for its buttons (title case, brand-spec › Voix), and the sign « ≈ » before its figure in
 * Arabic too.
 */
const en = jest.requireActual<{
  friend: Record<string, string>;
}>('@/i18n/locales/en/friends.json');
const arProfile = jest.requireActual<{ hasanat: { value: string } }>(
  '@/i18n/locales/ar/profile.json',
);

describe('the words of the review', () => {
  it('writes the buttons of a friend’s page in title case, in English', () => {
    expect(en.friend.pin).toBe('Pin to the Top of My Friends');
    expect(en.friend.readWith_male).toBe('{{verb}} with Him');
    expect(en.friend.readWith_female).toBe('{{verb}} with Her');
  });

  it('puts « ≈ » before the figure in Arabic: the line starts right to left', () => {
    // The right-to-left mark: without a letter, the line took the figure's direction and the sign
    // stood after the figure for a reader of Arabic.
    expect(arProfile.hasanat.value).toBe('\u200f≈\u00a0{{value}}');
  });
});
