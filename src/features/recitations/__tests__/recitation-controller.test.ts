import { RECITATION_PREFERENCES_KEY } from '../preferences';
import { fakeController, memoryStorage, settle } from '../test-support/fakes';

const ALAFASY = 'https://everyayah.com/data/Alafasy_128kbps';
const HUSARY = 'https://everyayah.com/data/Husary_64kbps';

describe('listening from the reader (D103)', () => {
  it('needs a reciter chosen first', () => {
    const { controller } = fakeController();
    expect(() => controller.listenFrom({ surah: 12, verse: 80 })).toThrow('No reciter chosen');
  });

  it('plays from the verse to the end of the surah, by default, with the voice chosen', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 110 });
    expect(player.calls.slice(0, 3)).toEqual([`rate 1`, `load ${ALAFASY}/012110.mp3`, 'rate 1']);
    player.finish(5000);
    player.finish(5000);
    expect(controller.getSnapshot().session).toEqual({ phase: 'ended' });
  });

  it('starts verse 1 with its basmala (rule 5)', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 112, verse: 1 });
    expect(player.calls).toContain(`load ${ALAFASY}/001001.mp3`);
  });

  it('takes the audio session for the recitation and gives it back at the end', () => {
    const { controller, player, modes } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 114, verse: 6 });
    expect(modes).toEqual(['claim']);
    player.finish(4000);
    expect(modes).toEqual(['claim', 'release']);
  });

  it('keeps the interface sounds silent while the Quran is heard', () => {
    const { controller, suppression } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 80 });
    expect(suppression.isSuppressed()).toBe(true);
    controller.pause();
    expect(suppression.isSuppressed()).toBe(false);
  });

  it('shows the verse and the reciter on the lock screen, and takes them away at the end', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 114, verse: 5 });
    player.finish(3000);
    controller.stop();
    const seal = 'file:///app/seals/mishary-alafasy.png';
    expect(player.lockScreen).toEqual([
      { title: '114:5', artist: 'Mishary Rashid Alafasy', artworkUrl: seal, canSkip: true },
      { title: '114:6', artist: 'Mishary Rashid Alafasy', artworkUrl: seal, canSkip: true },
      null,
    ]);
  });

  it('loads the word timings of the surah heard', () => {
    const { controller } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 112, verse: 2 });
    expect(controller.getSnapshot().timings).toMatchObject({
      reciterId: 'mishary-alafasy',
      surah: 112,
    });
  });
});

describe('D64 — one master of the audio session: the microphone and the reciter', () => {
  it('stops the reciter as soon as the microphone opens (« Réciter »)', () => {
    const { controller, suppression, modes } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 80 });
    suppression.set('microphone', true);
    expect(controller.getSnapshot().session).toEqual({ phase: 'idle' });
    // The session is the microphone's now: not turned off under it.
    expect(modes).toEqual(['claim', 'release, microphone']);
  });

  it('leaves the reciter alone when the microphone closes', () => {
    const { controller, suppression } = fakeController();
    suppression.set('microphone', true);
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 80 });
    suppression.set('microphone', false);
    expect(controller.getSnapshot().session.phase).toBe('playing');
  });
});

describe('« Extrait »', () => {
  it('plays Al-Fatiha in a voice without keeping it as the choice', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.playSample('mahmoud-khalil-al-husary');
    expect(player.calls).toContain(`load ${HUSARY}/001001.mp3`);
    expect(controller.getSnapshot().preferences.reciterId).toBe('mishary-alafasy');
    expect(controller.getSnapshot().reciter?.id).toBe('mahmoud-khalil-al-husary');
  });
});

describe('the choices of the player', () => {
  it('changing the reciter keeps the verse heard', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 80 });
    controller.chooseReciter('mahmoud-khalil-al-husary');
    expect(player.calls).toContain(`load ${HUSARY}/012080.mp3`);
    expect(controller.getSnapshot().reciter?.id).toBe('mahmoud-khalil-al-husary');
  });

  it('a new stop applies to the recitation heard (rule 16)', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 113, verse: 5 });
    controller.setStopAt('never');
    player.finish(3000);
    // Surah 114 follows, with its basmala.
    expect(player.calls).toContain(`load ${ALAFASY}/001001.mp3`);
  });

  it('the speed applies at once (rule 17)', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 80 });
    controller.setSpeed(1.25);
    expect(player.calls[player.calls.length - 1]).toBe('rate 1.25');
  });

  it('keeps the choices on the phone and reads them back', async () => {
    const { storage, items } = memoryStorage();
    const first = fakeController({ storage });
    await first.controller.loadPreferences();
    first.controller.chooseReciter('saud-ash-shuraim');
    first.controller.setStopAt('page');
    await settle();
    expect(JSON.parse(items.get(RECITATION_PREFERENCES_KEY) ?? '{}')).toMatchObject({
      reciterId: 'saud-ash-shuraim',
      stopAt: 'page',
    });
    const second = fakeController({ storage });
    await second.controller.loadPreferences();
    expect(second.controller.getSnapshot().preferences).toMatchObject({
      reciterId: 'saud-ash-shuraim',
      stopAt: 'page',
      speed: 1,
      wifiOnly: true,
    });
  });
});

describe('Répéter pour mémoriser', () => {
  it('plays the repetition and says « À toi » in the silence', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.startRepeat({
      from: { surah: 12, verse: 80 },
      to: { surah: 12, verse: 81 },
      timesPerVerse: 3,
      passes: 2,
    });
    player.finish(8000);
    expect(controller.getSnapshot().session).toMatchObject({
      phase: 'sayBack',
      step: { listen: 1, listensOfVerse: 3, pass: 1 },
    });
    expect(controller.getSnapshot().repeat).toMatchObject({ timesPerVerse: 3, passes: 2 });
  });
});

describe('rule 11 — offline', () => {
  it('a stream that cannot be reached says the phone is offline', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 80 });
    player.status({ positionMs: 0, durationMs: 0, finished: false, error: 'offline' });
    expect(controller.getSnapshot()).toMatchObject({
      session: { phase: 'unavailable', reason: 'offline' },
      isOffline: true,
    });
  });

  it('plays a downloaded surah from its file, without network', async () => {
    const { controller, player, files, setConnection } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.setWifiOnly(false);
    controller.downloadSurah('mishary-alafasy', 112);
    await settle();
    expect(files.files.has('recitations/mishary-alafasy/112002.mp3')).toBe(true);
    setConnection('none');
    controller.listenFrom({ surah: 112, verse: 2 });
    expect(player.calls).toContain(
      'load file:///private/app/Documents/recitations/mishary-alafasy/112002.mp3',
    );
  });
});

describe('rule 9, 10 — the downloads', () => {
  it('waits for Wi-Fi when only Wi-Fi is allowed and the network is not known to be Wi-Fi', () => {
    const { controller } = fakeController();
    controller.downloadSurah('mishary-alafasy', 112);
    expect(controller.getSnapshot().downloads).toMatchObject({ waiting: 'wifi', running: null });
    expect(controller.surahStatuses('mishary-alafasy')[111]).toEqual({ state: 'queued' });
  });

  it('downloads on Wi-Fi, one surah after the other, and says each is there', async () => {
    const { controller, setConnection } = fakeController();
    setConnection('wifi');
    controller.downloadSurah('mishary-alafasy', 112);
    controller.downloadSurah('mishary-alafasy', 113);
    await settle();
    const statuses = controller.surahStatuses('mishary-alafasy');
    expect(statuses[111]).toEqual({ state: 'downloaded' });
    expect(statuses[112]).toEqual({ state: 'downloaded' });
    expect(controller.getSnapshot().downloads.queue).toEqual([]);
  });

  it('shows the surah downloading with its files done', async () => {
    const { controller, files, setConnection } = fakeController();
    setConnection('wifi');
    files.hold();
    controller.downloadSurah('mishary-alafasy', 112);
    await settle();
    expect(controller.surahStatuses('mishary-alafasy')[111]).toMatchObject({
      state: 'downloading',
      filesTotal: 5,
    });
    files.letGo();
  });

  it('a download cut by the network stays first and says the phone is offline', async () => {
    const { controller, setConnection } = fakeController(
      {},
      { failOn: (url) => url.endsWith('112003.mp3') },
    );
    setConnection('wifi');
    controller.downloadSurah('mishary-alafasy', 112);
    await settle();
    expect(controller.getSnapshot()).toMatchObject({
      isOffline: true,
      downloads: { waiting: 'offline', queue: [{ reciterId: 'mishary-alafasy', surah: 112 }] },
    });
    expect(controller.surahStatuses('mishary-alafasy')[111]).toEqual({ state: 'queued' });
  });

  it('« Tout le Coran » queues every surah not yet on the phone', () => {
    const { controller } = fakeController();
    controller.downloadAll('mishary-alafasy');
    expect(controller.getSnapshot().downloads.queue).toHaveLength(114);
  });

  it('cancels a surah waiting its turn', () => {
    const { controller } = fakeController();
    controller.downloadSurah('mishary-alafasy', 1);
    controller.cancelDownload('mishary-alafasy', 1);
    expect(controller.surahStatuses('mishary-alafasy')[0]).toEqual({ state: 'absent' });
  });

  it('erases a downloaded surah', async () => {
    const { controller, files, setConnection } = fakeController();
    setConnection('wifi');
    controller.downloadSurah('mishary-alafasy', 113);
    await settle();
    controller.deleteSurah('mishary-alafasy', 113);
    expect(files.files.size).toBe(0);
    expect(controller.surahStatuses('mishary-alafasy')[112]).toEqual({ state: 'absent' });
  });
});

describe('the lock screen, complete (D103, finishings of 3 December)', () => {
  it('hides the arrows from verse to verse during a repetition', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.startRepeat({
      from: { surah: 12, verse: 80 },
      to: { surah: 12, verse: 80 },
      timesPerVerse: 3,
      passes: 1,
    });
    expect(player.lockScreen.at(-1)).toMatchObject({ canSkip: false });
  });

  it('plays the silence to say it back as sound', () => {
    const { controller, player } = fakeController();
    controller.chooseReciter('mishary-alafasy');
    controller.startRepeat({
      from: { surah: 12, verse: 80 },
      to: { surah: 12, verse: 80 },
      timesPerVerse: 3,
      passes: 1,
    });
    player.finish(8000);
    expect(player.calls.slice(-2)).toEqual(['silence', 'play']);
  });
});

describe('the network, known in advance (expo-network, D103, finishings of 3 December)', () => {
  it('says the phone is offline before anything fails, and comes back with the network', () => {
    const { controller, setConnection } = fakeController();
    setConnection('none');
    expect(controller.getSnapshot()).toMatchObject({ connection: 'none', isOffline: true });
    setConnection('cellular');
    expect(controller.getSnapshot()).toMatchObject({ connection: 'cellular', isOffline: false });
  });

  it('offline, a surah not on the phone is not even tried', () => {
    const { controller, player, setConnection } = fakeController();
    setConnection('none');
    controller.chooseReciter('mishary-alafasy');
    controller.listenFrom({ surah: 12, verse: 80 });
    expect(controller.getSnapshot().session).toMatchObject({
      phase: 'unavailable',
      reason: 'offline',
    });
    expect(player.calls.some((call) => call.startsWith('load'))).toBe(false);
  });

  it('on mobile data with « Wi-Fi seulement », downloads wait, and leave on Wi-Fi', async () => {
    const { controller, files, setConnection } = fakeController();
    setConnection('cellular');
    controller.downloadSurah('mishary-alafasy', 112);
    await settle();
    expect(controller.getSnapshot().downloads).toMatchObject({ waiting: 'wifi', running: null });
    expect(files.fetched).toEqual([]);
    setConnection('wifi');
    await settle();
    expect(controller.surahStatuses('mishary-alafasy')[111]).toEqual({ state: 'downloaded' });
    expect(controller.getSnapshot().downloads.waiting).toBeNull();
  });

  it('a download stops when the phone leaves Wi-Fi, keeps its place, and resumes on Wi-Fi', async () => {
    const { controller, files, setConnection } = fakeController();
    setConnection('wifi');
    files.hold();
    controller.downloadSurah('mishary-alafasy', 112);
    await settle();
    setConnection('cellular');
    files.letGo();
    await settle();
    expect(controller.getSnapshot().downloads).toMatchObject({
      waiting: 'wifi',
      running: null,
      queue: [{ reciterId: 'mishary-alafasy', surah: 112 }],
    });
    expect(files.fetched).toHaveLength(1);
    setConnection('wifi');
    await settle();
    expect(controller.surahStatuses('mishary-alafasy')[111]).toEqual({ state: 'downloaded' });
  });

  it('on mobile data, downloads leave at once when « Wi-Fi seulement » is off', async () => {
    const { controller, setConnection } = fakeController();
    setConnection('cellular');
    controller.downloadSurah('mishary-alafasy', 113);
    controller.setWifiOnly(false);
    await settle();
    expect(controller.surahStatuses('mishary-alafasy')[112]).toEqual({ state: 'downloaded' });
  });
});
