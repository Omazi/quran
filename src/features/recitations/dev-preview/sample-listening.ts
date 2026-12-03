/**
 * The states of « Écouter » for the web photographs (D103), while no sound can be played on the
 * machine that takes them (everyayah.com is refused there): a controller made of fakes, driven
 * into one state. Only loaded through `listeningPreview` (development and preview builds), and
 * only when an address asks for it (`?listen=play`, `/listen?preview=play`).
 */
import { verseLengthMs } from '@/domain/audio';
import { loadSurahTimings } from '@/data/audio';
import { quranStructure } from '@/data/quran';

import { replaceRecitationController } from '../shared-controller';
import { fakeController } from '../test-support/fakes';

export const PREVIEW_STATES = [
  'play',
  'verse',
  'repeat',
  'sayBack',
  'offline',
  'idle',
  'cellular',
] as const;
export type PreviewState = (typeof PREVIEW_STATES)[number];

export function isPreviewState(value: unknown): value is PreviewState {
  return PREVIEW_STATES.some((state) => state === value);
}

/** The verse of the mockup: Yusuf 80, on page 245. */
const VERSE = { surah: 12, verse: 80 } as const;
const RECITER = 'mishary-alafasy';

let installed: PreviewState | null = null;

/** The state installed, so that the sheet opened from the reader shows the same session. */
export function installedPreview(): PreviewState | null {
  return installed;
}

/** Installs a controller in the state asked, once per page load. */
export function installListeningPreview(state: PreviewState): void {
  if (installed === state) return;
  installed = state;
  const fake = fakeController();
  const { controller, player, files } = fake;
  // Three surahs on the phone, one downloading, one waiting (the mockup `downloads`). Offline,
  // Yusuf is not one of them (the mockup `listen-offline`).
  for (const surah of state === 'offline' ? [1, 18, 36] : [1, 12, 18]) {
    const count = quranStructure.surah(surah).verseCount;
    files.files.add(`recitations/${RECITER}/001001.mp3`);
    for (let verse = 1; verse <= count; verse += 1) {
      files.files.add(
        `recitations/${RECITER}/${String(surah).padStart(3, '0')}${String(verse).padStart(3, '0')}.mp3`,
      );
    }
  }
  for (let verse = 1; verse <= 180; verse += 1) {
    files.files.add(`recitations/${RECITER}/002${String(verse).padStart(3, '0')}.mp3`);
  }
  replaceRecitationController(controller);
  controller.chooseReciter(RECITER);
  // Al-Baqara downloading (held half way), Al Imran waiting its turn. On mobile data with
  // « Wi-Fi seulement », both wait for Wi-Fi (the band of the downloads, D103 finishings).
  fake.setConnection(state === 'cellular' ? 'cellular' : 'wifi');
  files.hold();
  controller.downloadSurah(RECITER, 2);
  controller.downloadSurah(RECITER, 3);
  if (state === 'idle' || state === 'cellular') return;
  if (state === 'repeat' || state === 'sayBack') {
    controller.startRepeat({
      from: VERSE,
      to: { surah: 12, verse: 81 },
      timesPerVerse: 3,
      passes: 2,
    });
    const timings = loadSurahTimings(RECITER, 12, quranStructure.surah(12).verseCount);
    const length = verseLengthMs(timings?.verses[VERSE.verse - 1] ?? []) ?? 8000;
    player.finish(length);
    if (state === 'repeat') {
      fake.silence.pending[0]?.done();
      player.status({ positionMs: length * 0.45, durationMs: length, finished: false });
    }
    return;
  }
  // Offline is known before anything is tried (expo-network): Yusuf is not even asked for.
  if (state === 'offline') {
    // The download running stops with the network and keeps its place (rule 10).
    fake.setConnection('none');
    files.letGo();
  }
  controller.listenFrom(VERSE);
  if (state === 'offline') return;
  const timings = loadSurahTimings(RECITER, 12, quranStructure.surah(12).verseCount);
  const runs = timings?.verses[VERSE.verse - 1] ?? [];
  const length = verseLengthMs(runs) ?? 8000;
  // `play`: the voice on the fifth run of words; `verse`: before the first word, the verse lit.
  const at = state === 'play' ? (runs[4]?.startMs ?? 0) + 10 : 0;
  player.status({ positionMs: at, durationMs: length, finished: false });
}
