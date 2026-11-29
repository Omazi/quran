/**
 * The glass pill keeps its width when its words change as the drop lands ("Une goutte pour les
 * canaux" then "Les canaux ont avancé"), so its ring does not slide and the splash stays on it.
 * Jest has no layout engine: the width a line takes is modelled as its characters, and the
 * pill's width as the widest line of its words (what the hidden lines make real layout do).
 */

import { render, screen, within } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { readerShapes } from '@/ui';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { DropPill } from '../drop-pill';
import type { DropMoment } from '../drop-moment';
import type { ReadingFeedback } from '../reading-feedback';

const SCREEN_WIDTH = 390;
const RING = 28;
const CHARACTER = 7;

const feedback: ReadingFeedback = {
  kind: 'page-counted',
  page: 10,
  growth: { hizb: 1, pagesBefore: 0, pagesAfter: 1, pageCount: 11 },
  todayBefore: 0,
  todayAfter: 1,
  growingKind: 'channels',
};

type Live = Exclude<DropMoment, { phase: 'idle' }>;
const falling: Live = { phase: 'falling', feedback, id: 1, todayShown: 0, drops: [] };
const received: Live = { phase: 'received', feedback, id: 1 };

async function renderPill(moment: Live) {
  const centers: number[] = [];
  const tree = (m: Live) => (
    <DropPill moment={m} offset={0} isMotionReduced onRingLayout={(x) => centers.push(x)} />
  );
  const view = await render(tree(moment));
  return { view, tree, centers };
}

const widthOf = (text: string) => text.length * CHARACTER;

/** The ring's middle across the screen, as the layout would put it. */
function ringCenter(isRightToLeft: boolean): { center: number; pill: number; visible: number } {
  const hidden = screen
    .getAllByTestId('reader-feedback-sizer', { includeHiddenElements: true })
    .map((sizer) => within(sizer).getByText(/./, { includeHiddenElements: true }).props.children);
  const words = Math.max(...hidden.map((text: string) => widthOf(text)));
  const content = screen.getByTestId('reader-feedback-content');
  const visible = Math.max(
    ...within(content)
      .getAllByText(/./)
      .map((node) => widthOf(String(node.props.children))),
  );
  const { dropPillLeading, dropPillTrailing } = readerShapes;
  const pill = dropPillLeading + RING + 10 + words + dropPillTrailing;
  const left = (SCREEN_WIDTH - pill) / 2;
  const inside = dropPillLeading + RING / 2;
  return { center: isRightToLeft ? left + pill - inside : left + inside, pill, visible };
}

afterEach(resetDeviceConditions);

describe.each([
  ['fr', false],
  ['ar', true],
] as const)('the pill in %s', (language, isRightToLeft) => {
  beforeEach(async () => {
    setDeviceConditions({ os: 'android', scheme: 'light', rightToLeft: isRightToLeft });
    await showLanguage(language);
  });

  it('keeps its width, so its ring stays put, when its words change as the drop lands', async () => {
    const { view, tree } = await renderPill(falling);
    const before = ringCenter(isRightToLeft);
    const wordsBefore = within(screen.getByTestId('reader-feedback-content'))
      .getAllByText(/./)
      .map((node) => node.props.children);
    await view.rerender(tree(received));
    const after = ringCenter(isRightToLeft);
    const wordsAfter = within(screen.getByTestId('reader-feedback-content'))
      .getAllByText(/./)
      .map((node) => node.props.children);

    // The words did change (otherwise this proves nothing)...
    expect(wordsAfter).not.toEqual(wordsBefore);
    // ...the pill is as wide as its widest line, whichever one shows...
    expect(before.pill).toBe(after.pill);
    expect(before.pill).toBeGreaterThanOrEqual(
      readerShapes.dropPillLeading + RING + 10 + before.visible + readerShapes.dropPillTrailing,
    );
    // ...and the ring did not move.
    expect(after.center).toBe(before.center);
  });

  it('says every line of both states, hidden from VoiceOver, and speaks the moment once', async () => {
    await renderPill(falling);
    const sizers = screen.getAllByTestId('reader-feedback-sizer', { includeHiddenElements: true });
    expect(sizers).toHaveLength(4);
    for (const sizer of sizers) {
      expect(sizer).toHaveProp('accessibilityElementsHidden', true);
      expect(sizer).toHaveProp('importantForAccessibility', 'no-hide-descendants');
    }
    expect(screen.getByTestId('reader-feedback-content').props.accessibilityLabel).toEqual(
      expect.any(String),
    );
  });
});
