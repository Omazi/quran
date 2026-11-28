import {
  ACCOUNT_CONFIG,
  isReservedPseudo,
  pseudoBaseFromName,
  pseudoFromTyping,
  pseudoProblem,
} from '../index';

describe('The pseudo (docs/design/compte, states 17 to 21; owner, 28 November 2026)', () => {
  describe('rule: 3 to 20 characters, a to z, 0 to 9, "." or "_", a letter first', () => {
    it.each(['omar', 'omar.b', 'omar_27', 'omar.jardin', 'abc', 'a1.', 'a__', 'n'.repeat(20)])(
      'accepts %s',
      (pseudo) => {
        expect(pseudoProblem(pseudo)).toBeNull();
      },
    );

    it('says how many characters are missing below 3', () => {
      expect(pseudoProblem('om')).toEqual({ kind: 'too-short', missing: 1 });
      expect(pseudoProblem('o')).toEqual({ kind: 'too-short', missing: 2 });
    });

    it('an empty field is its own state, not "too short"', () => {
      expect(pseudoProblem('')).toEqual({ kind: 'empty' });
    });

    it('refuses more than 20 characters', () => {
      expect(pseudoProblem('n'.repeat(21))).toEqual({ kind: 'too-long' });
    });

    it.each([
      ['omar-b', '-'],
      ['omar b', ' '],
      ['omär', 'ä'],
      ['عمر', 'ع'],
      ['omar@x', '@'],
      ['оmar', 'о'], // a Cyrillic o, which looks like the Latin one
    ])('names the first character that is not allowed in %s', (pseudo, character) => {
      expect(pseudoProblem(pseudo)).toEqual({ kind: 'forbidden-character', character });
    });

    it('a forbidden character is said before the length (state 20 before 21)', () => {
      expect(pseudoProblem('o-')).toEqual({ kind: 'forbidden-character', character: '-' });
    });

    it.each(['1omar', '.omar', '_omar'])('must start with a letter: %s', (pseudo) => {
      expect(pseudoProblem(pseudo)).toEqual({ kind: 'must-start-with-letter' });
    });

    it('capitals are not part of a pseudo: the field turns them to small letters first', () => {
      expect(pseudoProblem('Omar')).toEqual({ kind: 'forbidden-character', character: 'O' });
    });

    it('refuses what is not text', () => {
      expect(() => pseudoProblem(null as unknown as string)).toThrow(TypeError);
    });

    it('matches the limits of the server (supabase/migrations/…_profile_pseudo.sql)', () => {
      expect(ACCOUNT_CONFIG.pseudoMinLength).toBe(3);
      expect(ACCOUNT_CONFIG.pseudoMaxLength).toBe(20);
    });
  });

  describe('what the field does with the keys typed', () => {
    it('drops the @ typed in front (the field already shows one)', () => {
      expect(pseudoFromTyping('@omar')).toBe('omar');
      expect(pseudoFromTyping('@@omar')).toBe('omar');
    });

    it('turns Latin capitals into small letters, and nothing else', () => {
      expect(pseudoFromTyping('Omar.B')).toBe('omar.b');
      expect(pseudoFromTyping('ÉLÉ')).toBe('ÉlÉ');
      expect(pseudoFromTyping('omar-b')).toBe('omar-b');
    });
  });

  describe('reserved names (refused as "taken")', () => {
    it.each(['jannatuk', 'admin', 'support', 'moderation'])('%s is reserved', (pseudo) => {
      expect(isReservedPseudo(pseudo)).toBe(true);
    });

    it('a name is not reserved because it contains a reserved word', () => {
      expect(isReservedPseudo('omar.admin')).toBe(false);
      expect(isReservedPseudo('omar')).toBe(false);
    });
  });

  describe('the first suggestion, from the first name', () => {
    it.each([
      ['Omar', 'omar'],
      ['Anne-Sophie', 'anne.sophie'],
      ['Zoé', 'zoe'],
      ['Jean Paul', 'jean.paul'],
      ['عمر', 'omar'],
      ['فاطمة', 'fatima'],
      ['خديجة', 'khadija'],
      ['يوسف', 'yusuf'],
      ['  Nour  ', 'nour'],
    ])('%s gives %s', (name, base) => {
      expect(pseudoBaseFromName(name)).toBe(base);
    });

    it('is a valid pseudo whenever it is not empty', () => {
      for (const name of ['Omar', '1Omar', 'O', '__x', 'عمر الفاروق', 'Ⅻ', 'Ø']) {
        const base = pseudoBaseFromName(name);
        if (base !== '') expect(pseudoProblem(base)).toBeNull();
      }
    });

    it('leaves the field empty when nothing can be written in a to z', () => {
      expect(pseudoBaseFromName('')).toBe('');
      expect(pseudoBaseFromName('123')).toBe('');
      expect(pseudoBaseFromName('漢字')).toBe('');
    });

    it('leaves room for a suffix (14 characters at most)', () => {
      expect(pseudoBaseFromName('Maximiliano Alessandro').length).toBeLessThanOrEqual(14);
      expect(pseudoBaseFromName('Maximiliano Alessandro')).toBe('maximiliano.al');
    });
  });
});
