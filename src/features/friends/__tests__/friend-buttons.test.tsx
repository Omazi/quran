/**
 * The two buttons under a friend's figures, « Encourager » and « Lire avec lui » (D97): the same
 * width side by side, a word never cut. A label that needs a second line (« Encouragé
 * aujourd’hui », a long name, a large text size) puts the buttons one under the other instead
 * (layout.md › Adaptability), at the same font size.
 */

import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { DEMO_USERS } from '@/data/social';
import { deviceLocalDate } from '@/features/home';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { FriendScreen } from '../friend-screen';
import { buildFriendPageModel, type FriendPageModel } from '../friends-model';
import { signedInDemoForTest } from '../test-support/demo';

afterEach(resetDeviceConditions);

const noop = () => undefined;

async function friendModel(encouragedToday: boolean): Promise<FriendPageModel> {
  const { demo } = await signedInDemoForTest();
  const model = buildFriendPageModel({
    isDemonstration: true,
    view: await demo.repository.getPersonView(DEMO_USERS.mustapha),
    encouragedToday,
    today: deviceLocalDate(new Date()),
  });
  if (model.status !== 'friend') throw new Error('Mostapha is a friend');
  return model;
}

async function show(encouragedToday: boolean) {
  setDeviceConditions({ fontScale: 1 });
  await showLanguage('fr');
  await render(
    <FriendScreen
      model={await friendModel(encouragedToday)}
      refusal={null}
      actions={{ encourage: noop, remove: noop, block: noop }}
    />,
  );
  return screen.findByTestId('friend-buttons');
}

/** iOS reports the lines it laid a label out on. */
async function layOut(label: string, lines: number) {
  await fireEvent(screen.getByText(label), 'textLayout', {
    nativeEvent: { lines: Array.from({ length: lines }, () => ({ text: label })) },
  });
}

describe('the buttons of a friend’s page', () => {
  it('share the row at the same width, with the room of a button in a row', async () => {
    const pair = await show(false);
    expect(styleOf(pair)).toMatchObject({ flexDirection: 'row' });
    // Each button's own view is a direct child of the row, and grows from nothing.
    const cells = pair.children.filter((child) => typeof child !== 'string');
    expect(cells).toHaveLength(2);
    for (const [index, id] of ['friend-encourage', 'friend-read'].entries()) {
      expect(within(cells[index]!).getByTestId(id)).toBeOnTheScreen();
      expect(styleOf(cells[index]!)).toMatchObject({ flexGrow: 1, flexBasis: 0 });
    }
    expect(screen.getByText('Encourager').props.numberOfLines).toBeUndefined();
  });

  it('stay side by side while each label holds on one line', async () => {
    const pair = await show(false);
    await layOut('Encourager', 1);
    await layOut('Lire avec lui', 1);
    expect(styleOf(pair)).toMatchObject({ flexDirection: 'row' });
  });

  it('go one under the other rather than cut « Encourager » in two', async () => {
    const pair = await show(false);
    await layOut('Encourager', 2);
    expect(styleOf(pair)).toMatchObject({ flexDirection: 'column' });
    expect(styleOf(screen.getByText('Encourager')).fontSize).toBe(17);
  });

  it('go one under the other for « Encouragé aujourd’hui », at the same size', async () => {
    const pair = await show(true);
    await layOut('Encouragé aujourd’hui', 2);
    expect(styleOf(pair)).toMatchObject({ flexDirection: 'column' });
    expect(styleOf(screen.getByText('Encouragé aujourd’hui')).fontSize).toBe(17);
  });
});
