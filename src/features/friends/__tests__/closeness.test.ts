import {
  canPin,
  parseCloseness,
  pinnedOrNot,
  recordEncouragement,
  serializeCloseness,
} from '../closeness';
import { NO_CLOSENESS } from '../friends-list-model';

describe('pinning a friend (recommandation.md, section 7: five at most, kept on the phone)', () => {
  it('pins a friend at the end of the pinned ones, and unpins them', () => {
    const one = pinnedOrNot(NO_CLOSENESS, 'a', true);
    const two = pinnedOrNot(one, 'b', true);
    expect(two.pinned).toEqual(['a', 'b']);
    expect(pinnedOrNot(two, 'a', false).pinned).toEqual(['b']);
  });

  it('pins a friend once only', () => {
    const once = pinnedOrNot(NO_CLOSENESS, 'a', true);
    expect(pinnedOrNot(once, 'a', true)).toBe(once);
  });

  it('refuses a sixth pinned friend', () => {
    let closeness = NO_CLOSENESS;
    for (const id of ['a', 'b', 'c', 'd', 'e']) closeness = pinnedOrNot(closeness, id, true);
    expect(canPin(closeness, 'f')).toBe(false);
    expect(canPin(closeness, 'a')).toBe(true);
    expect(() => pinnedOrNot(closeness, 'f', true)).toThrow(RangeError);
  });
});

describe('counting encouragements (the three encouraged most are shown big)', () => {
  it('adds one per encouragement sent', () => {
    const once = recordEncouragement(NO_CLOSENESS, 'a');
    expect(recordEncouragement(once, 'a').encouragements).toEqual({ a: 2 });
  });
});

describe('keeping it on the phone', () => {
  it('reads back what it wrote', () => {
    const closeness = recordEncouragement(pinnedOrNot(NO_CLOSENESS, 'a', true), 'b');
    expect(parseCloseness(serializeCloseness(closeness))).toEqual(closeness);
  });

  it('reads nothing, or something damaged, as nothing kept', () => {
    expect(parseCloseness(null)).toEqual(NO_CLOSENESS);
    expect(parseCloseness('{')).toEqual(NO_CLOSENESS);
    expect(parseCloseness('{"pinned":[3],"encouragements":{"a":-1}}')).toEqual(NO_CLOSENESS);
    expect(parseCloseness('[]')).toEqual(NO_CLOSENESS);
  });
});
