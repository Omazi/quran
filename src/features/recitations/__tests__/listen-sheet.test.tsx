/**
 * The listening sheet (D103): the reciters (only the voices ready), the player and its settings
 * with the mentions EveryAyah and quran-align, « Répéter » with the mockup's sentence, the
 * downloads with the state of each surah, offline.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import { RETAINED_RECITERS, readyReciters } from '@/domain/audio';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { ListenSheetScreen } from '../listen-sheet-screen';
import type { ListenView } from '../listen-href';
import { replaceRecitationController } from '../shared-controller';
import { fakeController, settle } from '../test-support/fakes';

let fake: ReturnType<typeof fakeController>;
const onClose = jest.fn();

beforeEach(async () => {
  onClose.mockClear();
  setDeviceConditions();
  fake = fakeController();
  replaceRecitationController(fake.controller);
  await showLanguage('fr');
});

afterEach(async () => {
  replaceRecitationController(null);
  await resetDeviceConditions();
});

async function openSheet(view: ListenView, from: { surah: number; verse: number } | null = null) {
  return render(<ListenSheetScreen initialView={view} from={from} onClose={onClose} />);
}

describe('the reciters', () => {
  it('offers the nine voices ready (3 December 2026), never one to confirm, each with its seal', async () => {
    await openSheet('reciters', { surah: 12, verse: 80 });
    expect(screen.getByText('Récitants')).toBeOnTheScreen();
    expect(screen.getByText('Lecture de Hafs, celle du texte de l’appli.')).toBeOnTheScreen();
    for (const reciter of readyReciters()) {
      expect(screen.getByText(reciter.name.latin)).toBeOnTheScreen();
      expect(screen.getByText(reciter.name.arabic)).toBeOnTheScreen();
    }
    for (const reciter of RETAINED_RECITERS.filter((r) => r.everyAyahFolder === null)) {
      expect(screen.queryByText(reciter.name.latin)).toBeNull();
    }
    expect(screen.getAllByText('mot suivi')).toHaveLength(9);
    expect(screen.getByTestId('reciters-source')).toHaveTextContent(/EveryAyah/);
  });

  it('a touch chooses a voice, said by a ring and a check, not the colour alone', async () => {
    await openSheet('reciters', { surah: 12, verse: 80 });
    await fireEvent.press(screen.getByTestId('reciter-mahmoud-khalil-al-husary'));
    expect(screen.getByTestId('reciter-mahmoud-khalil-al-husary')).toHaveProp(
      'accessibilityState',
      { selected: true, checked: true },
    );
    expect(screen.getByTestId('reciter-mahmoud-khalil-al-husary-chosen')).toBeOnTheScreen();
  });

  it('« Écouter Yusuf » keeps the choice, plays from the verse and closes the sheet', async () => {
    await openSheet('reciters', { surah: 12, verse: 80 });
    await fireEvent.press(screen.getByTestId('reciter-mishary-alafasy'));
    await fireEvent.press(screen.getByRole('button', { name: 'Écouter Yusuf' }));
    expect(fake.controller.getSnapshot().preferences.reciterId).toBe('mishary-alafasy');
    expect(fake.player.calls).toContain(
      'load https://everyayah.com/data/Alafasy_128kbps/012080.mp3',
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('« Extrait » lets Al-Fatiha be heard in the voice touched', async () => {
    await openSheet('reciters', { surah: 12, verse: 80 });
    await fireEvent.press(screen.getByTestId('reciter-mahmoud-khalil-al-husary'));
    await fireEvent.press(screen.getByRole('button', { name: 'Écouter un extrait, la Fatiha' }));
    expect(fake.player.calls).toContain('load https://everyayah.com/data/Husary_64kbps/001001.mp3');
  });
});

describe('the player', () => {
  beforeEach(() => {
    fake.controller.chooseReciter('mishary-alafasy');
    fake.controller.listenFrom({ surah: 12, verse: 80 });
  });

  it('shows the voice, the verse heard and its settings', async () => {
    await openSheet('player');
    expect(screen.getByTestId('player-where')).toHaveTextContent('Yusuf, verset 80 sur 111');
    expect(screen.getByText('Répéter pour mémoriser')).toBeOnTheScreen();
    expect(screen.getByText('Vitesse')).toBeOnTheScreen();
    expect(screen.getByText('Arrêter')).toBeOnTheScreen();
    expect(screen.getByText('Récitant')).toBeOnTheScreen();
    expect(screen.getByText('Téléchargements')).toBeOnTheScreen();
  });

  it('says that listening waters nothing, and names EveryAyah, the reciter and quran-align', async () => {
    await openSheet('player');
    expect(screen.getByText(/Écouter ne compte pas dans tes pages du jour\./)).toBeOnTheScreen();
    expect(screen.getByText(/EveryAyah · Mishary Rashid Alafasy/)).toBeOnTheScreen();
    expect(
      screen.getByText(/quran-align, de Collin Fair, CC BY 4\.0, converti pour l’appli/),
    ).toBeOnTheScreen();
  });

  it('pauses, and goes from verse to verse', async () => {
    await openSheet('player');
    await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
    expect(fake.controller.getSnapshot().session.phase).toBe('paused');
    await fireEvent.press(screen.getByRole('button', { name: 'Verset suivant' }));
    expect(fake.player.calls).toContain(
      'load https://everyayah.com/data/Alafasy_128kbps/012081.mp3',
    );
  });

  it('opens « Répéter » in its place, with a way back', async () => {
    await openSheet('player');
    await fireEvent.press(screen.getByTestId('player-repeat'));
    expect(screen.getByTestId('repeat')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByTestId('player')).toBeOnTheScreen();
  });
});

describe('Répéter pour mémoriser', () => {
  beforeEach(() => {
    fake.controller.chooseReciter('mishary-alafasy');
    fake.controller.listenFrom({ surah: 12, verse: 80 });
  });

  it('says what will be heard in the mockup’s words, with the time when it is known', async () => {
    await openSheet('repeat');
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent(
      /^Tu entendras 2 versets, 3 fois chacun, puis le passage 2 fois\. Environ \d+ minutes?\.$/,
    );
    expect(screen.getByTestId('repeat-from-value')).toHaveTextContent('80');
    expect(screen.getByTestId('repeat-to-value')).toHaveTextContent('81');
  });

  it('follows the choices: one verse, once the passage, no end', async () => {
    await openSheet('repeat');
    await fireEvent.press(screen.getByTestId('repeat-to-minus'));
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent(
      /^Tu entendras 1 verset, 3 fois, puis le passage 2 fois\./,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Sans fin' }));
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent(
      'Tu entendras 1 verset, 3 fois, puis le passage sans fin.',
    );
  });

  it('starts the repetition and closes the sheet', async () => {
    await openSheet('repeat');
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer' }));
    expect(fake.controller.getSnapshot().repeat).toMatchObject({
      surah: 12,
      fromVerse: 80,
      toVerse: 81,
      timesPerVerse: 3,
      passes: 2,
      sayBack: true,
    });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('the downloads', () => {
  beforeEach(() => fake.controller.chooseReciter('mishary-alafasy'));

  it('says how many surahs are on the phone, without a weight, and the state of each', async () => {
    fake.setConnection('wifi');
    fake.controller.downloadSurah('mishary-alafasy', 112);
    await act(settle);
    await openSheet('downloads');
    expect(screen.getByTestId('downloads-summary')).toHaveTextContent(
      '1 sourate sur 114 sur ton iPhone',
    );
    expect(screen.queryByText(/Mo/)).toBeNull();
    expect(screen.getByTestId('downloads-surah-1')).toBeOnTheScreen();
  });

  it('downloads a surah from its row', async () => {
    fake.controller.setWifiOnly(false);
    await openSheet('downloads');
    await fireEvent.press(screen.getByRole('button', { name: 'Télécharger Al-Fatiha' }));
    await act(settle);
    expect(
      within(screen.getByTestId('downloads-surah-1')).getByText('Téléchargée'),
    ).toBeOnTheScreen();
  });

  it('says a surah waits for Wi-Fi when only Wi-Fi is allowed', async () => {
    await openSheet('downloads');
    await fireEvent.press(screen.getByRole('button', { name: 'Télécharger Al-Fatiha' }));
    expect(screen.getByTestId('downloads-surah-1-state')).toHaveTextContent('En attente du Wi-Fi');
    await fireEvent(screen.getByTestId('downloads-wifi-only'), 'valueChange', false);
    await act(settle);
    expect(screen.getByTestId('downloads-surah-1-state')).toHaveTextContent('Téléchargée');
  });

  it('on mobile data, a band says the downloads wait for Wi-Fi and how to start them now', async () => {
    fake.setConnection('cellular');
    await openSheet('downloads');
    expect(screen.queryByTestId('downloads-wifi-wait')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Télécharger Al-Fatiha' }));
    await act(settle);
    expect(screen.getByTestId('downloads-wifi-wait')).toHaveProp(
      'accessibilityLabel',
      'En attente du Wi-Fi. Tu es en données mobiles\u00a0: les téléchargements partiront en ' +
        'Wi-Fi. Pour les lancer maintenant, éteins «\u00a0Télécharger en Wi-Fi seulement\u00a0».',
    );
    expect(screen.getByRole('button', { name: 'Voir le réglage' })).toBeOnTheScreen();
    await fireEvent(screen.getByTestId('downloads-wifi-only'), 'valueChange', false);
    await act(settle);
    expect(screen.queryByTestId('downloads-wifi-wait')).toBeNull();
  });

  it('knows the phone is offline before anything fails (expo-network)', async () => {
    fake.setConnection('none');
    await openSheet('downloads');
    expect(screen.getByTestId('downloads-offline')).toBeOnTheScreen();
    await act(async () => fake.setConnection('wifi'));
    expect(screen.queryByTestId('downloads-offline')).toBeNull();
  });

  it('offline, says what still works and steps back what is not on the phone', async () => {
    fake.controller.listenFrom({ surah: 12, verse: 80 });
    await act(async () =>
      fake.player.status({ positionMs: 0, durationMs: 0, finished: false, error: 'offline' }),
    );
    await openSheet('downloads');
    expect(screen.getByTestId('downloads-offline')).toHaveProp(
      'accessibilityLabel',
      'Hors connexion. Tu peux écouter les sourates téléchargées. Les autres reviendront avec la connexion.',
    );
    expect(screen.getByTestId('downloads-surah-1-state')).toHaveTextContent(
      'Disponible une fois en ligne',
    );
  });
});

describe('in Arabic', () => {
  it('names the reciters and says what will be heard in Arabic', async () => {
    await showLanguage('ar');
    fake.controller.chooseReciter('mishary-alafasy');
    fake.controller.listenFrom({ surah: 12, verse: 80 });
    await openSheet('repeat');
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent(
      /^ستسمع آيتين، كل آية 3 مرات، ثم المقطع مرتين\./,
    );
  });

  // D129: in Arabic a name is written once, in Arabic (as the Mémoriser list, the player, the
  // listening bar and the downloads already do); French and English keep both, as the mockup.
  it('writes each reciter of the wall once, in Arabic, and VoiceOver hears that name', async () => {
    await showLanguage('ar');
    await openSheet('reciters', { surah: 12, verse: 80 });
    for (const reciter of readyReciters()) {
      expect(screen.getByText(reciter.name.arabic)).toBeOnTheScreen();
      expect(screen.queryByText(reciter.name.latin)).toBeNull();
      expect(screen.getByTestId(`reciter-${reciter.id}`)).toHaveProp(
        'accessibilityLabel',
        expect.stringMatching(new RegExp(`^${reciter.name.arabic}، `)),
      );
    }
  });
});
