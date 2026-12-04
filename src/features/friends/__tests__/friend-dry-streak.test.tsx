/**
 * A friend who has not read: the card never shows a streak at zero (D90). It says the state in
 * its short form, « 4 jours sans eau », in each language, and VoiceOver says the same words; a
 * friend who has never watered reads « Pas encore arrosé » (D97).
 */

import { render, screen, within } from '@testing-library/react-native';

import { DEMO_USERS } from '@/data/social';
import { deviceLocalDate } from '@/features/home';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { FriendScreen } from '../friend-screen';
import { buildFriendPageModel, type FriendPageModel } from '../friends-model';
import { signedInDemoForTest } from '../test-support/demo';

afterEach(resetDeviceConditions);

const noop = () => undefined;

async function dryModel(
  streakDays: number,
  water: { kind: 'days-ago'; days: number } | { kind: 'never' } | { kind: 'today' },
): Promise<FriendPageModel> {
  const { demo } = await signedInDemoForTest();
  const model = buildFriendPageModel({
    isDemonstration: true,
    view: await demo.repository.getPersonView(DEMO_USERS.mustapha),
    encouragedToday: false,
    today: deviceLocalDate(new Date()),
  });
  if (model.status !== 'friend') throw new Error('Mostapha is a friend');
  return { ...model, streakDays, card: { ...model.card, water } };
}

async function showCard(model: FriendPageModel) {
  await render(
    <FriendScreen
      model={model}
      refusal={null}
      actions={{ encourage: noop, remove: noop, block: noop }}
    />,
  );
  return within(await screen.findByTestId('friend-card'));
}

describe('a streak at zero is never shown', () => {
  it.each([
    ['fr', 'jours sans eau', 'Série'],
    ['en', 'days without water', 'Streak'],
    ['ar', 'أيام بلا ماء', 'الأيام المتتالية'],
  ] as const)('says the dry days instead, in %s', async (language, words, streakName) => {
    setDeviceConditions({ fontScale: 1, rightToLeft: language === 'ar' });
    await showLanguage(language);
    const card = await showCard(await dryModel(0, { kind: 'days-ago', days: 4 }));
    const figure = card.getByTestId('friend-streak');
    expect(figure).toHaveTextContent(new RegExp(words));
    expect(figure).toHaveTextContent(/4|٤/);
    expect(card.queryByText(streakName)).toBeNull();
    expect(figure.props.accessibilityLabel).toContain(words.split(' ')[1]);
  });

  it('gives the short form to VoiceOver, in French', async () => {
    await showLanguage('fr');
    const card = await showCard(await dryModel(0, { kind: 'days-ago', days: 4 }));
    expect(card.getByTestId('friend-streak')).toHaveProp(
      'accessibilityLabel',
      '4 jours sans\u00a0eau',
    );
  });

  it('says « 1 jour sans eau » the day after', async () => {
    await showLanguage('fr');
    const card = await showCard(await dryModel(0, { kind: 'days-ago', days: 1 }));
    expect(card.getByTestId('friend-streak')).toHaveProp(
      'accessibilityLabel',
      '1 jour sans\u00a0eau',
    );
  });

  it.each([
    ['fr', 'Pas encore arrosé'],
    ['en', 'Not watered yet'],
    ['ar', 'لم يُسقَ بعد'],
  ] as const)(
    'says « not watered yet » when the friend has never watered, in %s (D97)',
    async (language, words) => {
      setDeviceConditions({ fontScale: 1, rightToLeft: language === 'ar' });
      await showLanguage(language);
      const card = await showCard(await dryModel(0, { kind: 'never' }));
      const figure = card.getByTestId('friend-streak');
      expect(figure).toHaveTextContent(words);
      expect(figure).toHaveProp('accessibilityLabel', words);
      expect(card.queryByText('0 j')).toBeNull();
    },
  );

  it('keeps the streak when there is one', async () => {
    await showLanguage('fr');
    const card = await showCard(await dryModel(5, { kind: 'today' }));
    expect(card.getByTestId('friend-streak')).toHaveTextContent('5 jSérie');
  });
});
