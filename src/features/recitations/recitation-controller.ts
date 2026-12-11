import {
  buildListeningQueue,
  createRepeatPlan,
  listeningRange,
  playbackSource,
  downloadPermission,
  reciterById,
  recordingUrl,
  startIndexFor,
  type Connection,
  type ListeningItem,
  type ListeningPlaces,
  type PlaybackSpeed,
  type Reciter,
  type ReciterId,
  type RepeatPlan,
  type RepeatSettings,
  type StopChoice,
  type SurahDownloadStatus,
  type SurahTimings,
} from '@/domain/audio';
import type { QuranStructure, VerseRef } from '@/domain/quran';
import {
  createListeningSession,
  type ListeningSession,
  type NowPlaying,
  type RecitationAudioSession,
  type RecitationDownloads,
  type RecitationPlayerPort,
  type SessionState,
  type SilenceTimer,
} from '@/data/audio';
import type { Suppression } from '@/data/feedback';
import type { KeyValueStorage } from '@/store';

import {
  DEFAULT_RECITATION_PREFERENCES,
  RECITATION_PREFERENCES_KEY,
  parseRecitationPreferences,
  serializeRecitationPreferences,
  type RecitationPreferences,
} from './preferences';

/** A player of the phone: the session's port, and the lock screen when it has one. */
export type ControllerPlayer = RecitationPlayerPort & {
  setNowPlaying?(info: NowPlaying | null): void;
};

export interface RecitationControllerDeps {
  readonly createPlayer: () => ControllerPlayer;
  readonly audioSession: RecitationAudioSession;
  readonly timer: SilenceTimer;
  readonly suppression: Pick<Suppression, 'set' | 'subscribe'>;
  /** The recordings on the phone; null where there is no file system (the web). */
  readonly downloads: RecitationDownloads | null;
  readonly structure: ListeningPlaces & Pick<QuranStructure, 'surahs'>;
  readonly loadTimings: (
    reciterId: ReciterId,
    surah: number,
    verseCount: number,
  ) => SurahTimings | null;
  readonly storage: KeyValueStorage | null;
  /** What the lock screen says of an item (« Yusuf, verset 80 », the reciter), in the language. */
  readonly nowPlaying: (item: ListeningItem, reciter: Reciter) => NowPlaying;
  /**
   * The network of the phone, read by expo-network (D103, finishings of 3 December): Wi-Fi, mobile
   * data, none, or `unknown` (counted as mobile data for « Wi-Fi seulement », rule 10).
   */
  readonly connection: () => Connection;
  /** Calls `listener` each time the network changes; returns the function that stops it. */
  readonly subscribeToConnection?: (listener: () => void) => () => void;
  /** The seal of a voice as a picture for the lock screen (a `file://` address), or null. */
  readonly artworkOf?: (reciterId: ReciterId) => string | null;
}

/** A surah waiting for its turn or downloading. */
export interface DownloadJob {
  readonly reciterId: ReciterId;
  readonly surah: number;
}

export interface DownloadsSnapshot {
  readonly queue: readonly DownloadJob[];
  /** The job running and its files done, or null. */
  readonly running: (DownloadJob & { readonly done: number; readonly total: number }) | null;
  /** Why the queue does not move: it waits for Wi-Fi (rule 10), or for the network. */
  readonly waiting: 'wifi' | 'offline' | null;
  /** The phone has not the room (rule 12): what is missing, in bytes. */
  readonly noRoom: { readonly job: DownloadJob; readonly missingBytes: number } | null;
  /** Changes each time a file is added or erased: the statuses are read again. */
  readonly revision: number;
}

export interface RecitationSnapshot {
  readonly preferences: RecitationPreferences;
  readonly hasLoadedPreferences: boolean;
  /** The reciter of what is heard; null before the first listen. */
  readonly reciter: Reciter | null;
  readonly session: SessionState;
  /** The repetition heard, or null. */
  readonly repeat: RepeatPlan | null;
  /** The word timings of the surah heard, for this reciter; null without them. */
  readonly timings: SurahTimings | null;
  /** The network of the phone, as last read. */
  readonly connection: Connection;
  /**
   * The phone is known to be offline, or the last stream or download failed for want of network
   * (rule 11), until the network comes back or one succeeds.
   */
  readonly isOffline: boolean;
  readonly downloads: DownloadsSnapshot;
}

const IDLE: SessionState = { phase: 'idle' };
/** The sample of a voice: Al-Fatiha, whole. */
const SAMPLE = { from: { surah: 1, verse: 1 } } as const;
const NO_DOWNLOADS: DownloadsSnapshot = {
  queue: [],
  running: null,
  waiting: null,
  noRoom: null,
  revision: 0,
};

/** A session that holds a recording: something is heard, paused or waited for. */
export function isSessionActive(
  session: SessionState,
): session is Exclude<SessionState, { phase: 'idle' } | { phase: 'ended' }> {
  return session.phase !== 'idle' && session.phase !== 'ended';
}

const sameJob = (a: DownloadJob, b: DownloadJob) =>
  a.reciterId === b.reciterId && a.surah === b.surah;

/**
 * Listening to a reciter in the app (D103): one session shared by the reader, its bar and the
 * sheet of the player. It plays the queue or the repetition (src/data/audio), keeps the reciter,
 * the speed and the stop chosen, downloads surahs one after the other, shows what plays on the
 * lock screen, takes the audio session for the time of the recitation and gives it back, keeps
 * the interface sounds silent over the Quran, and stops as soon as the microphone opens (« Réciter »,
 * D64: one master of the audio session). Listening never writes the reading log (D82).
 */
export function createRecitationController(deps: RecitationControllerDeps) {
  let snapshot: RecitationSnapshot = {
    preferences: DEFAULT_RECITATION_PREFERENCES,
    hasLoadedPreferences: deps.storage === null,
    reciter: null,
    session: IDLE,
    repeat: null,
    timings: null,
    connection: deps.connection(),
    isOffline: deps.connection() === 'none',
    downloads: NO_DOWNLOADS,
  };
  const listeners = new Set<() => void>();
  let player: ControllerPlayer | null = null;
  let session: ListeningSession | null = null;
  const timingsCache = new Map<string, SurahTimings | null>();
  let nowPlayingKey: string | null = null;
  let isSessionClaimed = false;
  let runningAbort: AbortController | null = null;

  function update(change: Partial<RecitationSnapshot>): void {
    snapshot = { ...snapshot, ...change };
    for (const listener of [...listeners]) listener();
  }

  function updateDownloads(change: Partial<DownloadsSnapshot>): void {
    update({ downloads: { ...snapshot.downloads, ...change } });
  }

  const verseCountOf = (surah: number) => deps.structure.surah(surah).verseCount;

  function timingsOf(reciterId: ReciterId, surah: number): SurahTimings | null {
    const key = `${reciterId}:${surah}`;
    if (!timingsCache.has(key)) {
      let timings: SurahTimings | null = null;
      try {
        timings = deps.loadTimings(reciterId, surah, verseCountOf(surah));
      } catch (error) {
        // A defect of the build: the verse is still heard, but no word can be lit (D144): the
        // text keeps its ink and only the reading mark follows the voice.
        console.error(`No word timings for ${reciterId}, surah ${surah}.`, error);
      }
      timingsCache.set(key, timings);
    }
    return timingsCache.get(key) ?? null;
  }

  function sourceOf(recording: VerseRef): string | null {
    const reciter = snapshot.reciter;
    if (reciter === null) return null;
    const local = deps.downloads?.localUri(reciter.id, recording) ?? null;
    const source = playbackSource({
      isDownloaded: local !== null,
      isOnline: deps.connection() !== 'none',
    });
    if (source === 'file') return local;
    return source === 'stream' ? recordingUrl(reciter, recording) : null;
  }

  function onSessionChange(state: SessionState): void {
    const reciter = snapshot.reciter;
    const surah = isSessionActive(state)
      ? state.item.kind === 'verse'
        ? state.item.verse.surah
        : state.item.surah
      : null;
    const timings = reciter === null || surah === null ? null : timingsOf(reciter.id, surah);
    let isOffline = snapshot.isOffline;
    if (state.phase === 'unavailable' && state.reason === 'offline') isOffline = true;
    // The voice is heard: the network answered.
    if (state.phase === 'playing' && state.positionMs > 0) isOffline = false;
    const repeat = isSessionActive(state) && state.step !== null ? snapshot.repeat : null;
    update({ session: state, timings, isOffline, repeat });

    deps.suppression.set('recitation', state.phase === 'playing' || state.phase === 'sayBack');
    showOnLockScreen(state, reciter);
    if (!isSessionActive(state) && isSessionClaimed) {
      isSessionClaimed = false;
      // The microphone took the session (« Réciter », D64): it is not turned off under it.
      void deps.audioSession.release({ notifyOthers: !isMicrophoneOpen });
    }
  }

  function showOnLockScreen(state: SessionState, reciter: Reciter | null): void {
    if (player?.setNowPlaying === undefined) return;
    const isShown =
      reciter !== null &&
      (state.phase === 'playing' || state.phase === 'paused' || state.phase === 'sayBack');
    if (!isShown) {
      if (nowPlayingKey !== null) player.setNowPlaying(null);
      nowPlayingKey = null;
      return;
    }
    const item = state.item;
    // The arrows go from verse to verse, never inside a repetition (they would do nothing there).
    const canSkip = state.step === null;
    const key = `${reciter.id}:${item.kind}:${item.kind === 'verse' ? `${item.verse.surah}:${item.verse.verse}` : item.surah}:${canSkip}`;
    if (key === nowPlayingKey) return;
    nowPlayingKey = key;
    const artworkUrl = deps.artworkOf?.(reciter.id) ?? null;
    player.setNowPlaying({
      ...deps.nowPlaying(item, reciter),
      ...(artworkUrl === null ? {} : { artworkUrl }),
      canSkip,
    });
  }

  function sessionOf(): ListeningSession {
    if (session === null) {
      player = deps.createPlayer();
      session = createListeningSession({
        player,
        timer: deps.timer,
        sourceOf,
        onChange: onSessionChange,
      });
      session.setSpeed(snapshot.preferences.speed);
    }
    return session;
  }

  function claim(): void {
    if (isSessionClaimed) return;
    isSessionClaimed = true;
    void deps.audioSession.claim();
  }

  function setPreferences(change: Partial<RecitationPreferences>): void {
    const preferences = { ...snapshot.preferences, ...change };
    update({ preferences });
    deps.storage
      ?.setItem(RECITATION_PREFERENCES_KEY, serializeRecitationPreferences(preferences))
      .catch(() => {
        // Not kept this time: this session still has it.
      });
  }

  function queueFrom(start: VerseRef): { items: readonly ListeningItem[]; index: number } {
    const { from, to } = listeningRange(start, snapshot.preferences.stopAt, deps.structure);
    const items = buildListeningQueue(from, to, verseCountOf);
    return { items, index: startIndexFor(items, start) };
  }

  /** The verse heard (the basmala belongs to the surah's first verse), or null. */
  function verseHeard(): VerseRef | null {
    const state = snapshot.session;
    if (!isSessionActive(state)) return null;
    return state.item.kind === 'verse' ? state.item.verse : { surah: state.item.surah, verse: 1 };
  }

  /**
   * The network changed: known offline at once (the bubble and the band need no failure first);
   * downloads that wait leave when they may, and one running on Wi-Fi stops when the phone moves
   * to mobile data with « Wi-Fi seulement » (it keeps its place and resumes, rule 10).
   */
  function onConnectionChange(): void {
    const connection = deps.connection();
    if (connection === snapshot.connection) return;
    const isOffline =
      connection === 'none' ? true : connection === 'unknown' ? snapshot.isOffline : false;
    update({ connection, isOffline });
    const running = snapshot.downloads.running;
    const permission = downloadPermission({ wifiOnly: snapshot.preferences.wifiOnly, connection });
    if (running !== null && permission !== 'allowed') {
      runningAbort?.abort();
      return;
    }
    void pump();
  }

  const stopFollowingConnection = deps.subscribeToConnection?.(onConnectionChange) ?? (() => {});

  // The microphone opens (« Réciter »): the voice of the reciter stops (D64).
  let isMicrophoneOpen = false;
  const stopOnMicrophone = deps.suppression.subscribe((reason, active) => {
    if (reason !== 'microphone') return;
    isMicrophoneOpen = active;
    if (active) session?.stop();
  });

  // --- Downloads ---------------------------------------------------------------------------

  async function pump(): Promise<void> {
    const downloads = deps.downloads;
    if (downloads === null || snapshot.downloads.running !== null) return;
    const job = snapshot.downloads.queue[0];
    if (job === undefined) {
      updateDownloads({ waiting: null });
      return;
    }
    const permission = downloadPermission({
      wifiOnly: snapshot.preferences.wifiOnly,
      connection: deps.connection(),
    });
    if (permission !== 'allowed') {
      updateDownloads({ waiting: permission === 'wait-for-wifi' ? 'wifi' : 'offline' });
      return;
    }
    const abort = new AbortController();
    runningAbort = abort;
    updateDownloads({ running: { ...job, done: 0, total: 0 }, waiting: null, noRoom: null });
    const result = await downloads.downloadSurah({
      reciter: reciterById(job.reciterId),
      surah: job.surah,
      verseCount: verseCountOf(job.surah),
      wifiOnly: snapshot.preferences.wifiOnly,
      connection: deps.connection(),
      signal: abort.signal,
      onProgress: (done, total) =>
        updateDownloads({
          running: { ...job, done, total },
          revision: snapshot.downloads.revision + 1,
        }),
    });
    runningAbort = null;
    const rest = snapshot.downloads.queue.filter((queued) => !sameJob(queued, job));
    switch (result.kind) {
      case 'done':
        update({ isOffline: false });
        updateDownloads({ running: null, queue: rest, revision: snapshot.downloads.revision + 1 });
        return pump();
      case 'cancelled':
        updateDownloads({ running: null, revision: snapshot.downloads.revision + 1 });
        return pump();
      case 'no-room':
        updateDownloads({
          running: null,
          queue: rest,
          noRoom: { job, missingBytes: result.missingBytes },
        });
        return;
      case 'wait-for-wifi':
        updateDownloads({ running: null, waiting: 'wifi' });
        return;
      case 'offline':
      case 'failed':
        // The surah stays first in line: it resumes where it stopped (« reprendra »).
        update({ isOffline: true });
        updateDownloads({
          running: null,
          waiting: 'offline',
          revision: snapshot.downloads.revision + 1,
        });
        return;
    }
  }

  function enqueue(jobs: readonly DownloadJob[]): void {
    const queue = [...snapshot.downloads.queue];
    for (const job of jobs) if (!queue.some((queued) => sameJob(queued, job))) queue.push(job);
    updateDownloads({ queue, noRoom: null });
    void pump();
  }

  return {
    getSnapshot: (): RecitationSnapshot => snapshot,

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Reads the choices kept on the phone, once. */
    async loadPreferences(): Promise<void> {
      if (deps.storage === null || snapshot.hasLoadedPreferences) return;
      let preferences = DEFAULT_RECITATION_PREFERENCES;
      try {
        preferences = parseRecitationPreferences(
          await deps.storage.getItem(RECITATION_PREFERENCES_KEY),
        );
      } catch {
        // Unreadable storage: the defaults, for this session.
      }
      update({ preferences, hasLoadedPreferences: true });
      session?.setSpeed(preferences.speed);
    },

    /**
     * Chooses the reciter. While a recitation is heard, the new voice takes it up at the same
     * verse (the queue does not depend on the reciter).
     */
    chooseReciter(reciterId: ReciterId): void {
      const reciter = reciterById(reciterId);
      setPreferences({ reciterId });
      const verse = verseHeard();
      const repeat = snapshot.repeat;
      update({ reciter });
      if (verse === null) return;
      if (repeat !== null) this.playRepeat(repeat);
      else this.listenFrom(verse);
    },

    /** Listens from `verse` with the reciter chosen, until the stop chosen (rules 4, 16). */
    listenFrom(verse: VerseRef): void {
      const reciterId = snapshot.preferences.reciterId;
      if (reciterId === null) throw new Error('No reciter chosen yet');
      update({ reciter: reciterById(reciterId), repeat: null });
      const { items, index } = queueFrom(verse);
      claim();
      sessionOf().playQueue(items, index);
    },

    /**
     * « Extrait »: Al-Fatiha in a voice, before choosing it (maquette `reciters`). The choice kept
     * does not change.
     */
    playSample(reciterId: ReciterId): void {
      update({ reciter: reciterById(reciterId), repeat: null });
      const items = buildListeningQueue(
        SAMPLE.from,
        { surah: SAMPLE.from.surah, verse: verseCountOf(SAMPLE.from.surah) },
        verseCountOf,
      );
      claim();
      sessionOf().playQueue(items, 0);
    },

    /** Starts « Répéter pour mémoriser » (rule 6). */
    startRepeat(settings: RepeatSettings): void {
      this.playRepeat(createRepeatPlan(settings, verseCountOf));
    },

    playRepeat(plan: RepeatPlan): void {
      const reciterId = snapshot.preferences.reciterId;
      if (reciterId === null) throw new Error('No reciter chosen yet');
      update({ reciter: reciterById(reciterId), repeat: plan });
      claim();
      sessionOf().playRepeat(plan);
    },

    pause: () => session?.pause(),
    resume(): void {
      claim();
      session?.resume();
    },
    togglePlay(): void {
      if (snapshot.session.phase === 'paused') this.resume();
      else this.pause();
    },
    next: () => session?.next(),
    previous: () => session?.previous(),
    stop: () => session?.stop(),

    setSpeed(speed: PlaybackSpeed): void {
      setPreferences({ speed });
      session?.setSpeed(speed);
    },

    /** The stop chosen applies at once to the recitation heard (rule 16). */
    setStopAt(stopAt: StopChoice): void {
      setPreferences({ stopAt });
      const state = snapshot.session;
      const verse = verseHeard();
      if (verse === null || session === null || !isSessionActive(state) || state.index === null) {
        return;
      }
      const { items } = queueFrom(verse);
      // The basmala heard opens the new queue; a verse heard is found in it.
      const at =
        state.item.kind === 'basmala'
          ? 0
          : items.findIndex(
              (item) =>
                item.kind === 'verse' &&
                item.verse.surah === verse.surah &&
                item.verse.verse === verse.verse,
            );
      session.replaceQueue(items, at);
    },

    setWifiOnly(wifiOnly: boolean): void {
      setPreferences({ wifiOnly });
      void pump();
    },

    // --- Downloads (rule 9) --------------------------------------------------------------

    /** The state of the 114 surahs of a reciter, read from the files and the queue. */
    surahStatuses(reciterId: ReciterId): readonly SurahDownloadStatus[] {
      const downloads = deps.downloads;
      const { queue, running } = snapshot.downloads;
      return deps.structure.surahs.map((info) => {
        const job = { reciterId, surah: info.surah };
        const task =
          running !== null && sameJob(running, job)
            ? 'running'
            : queue.some((queued) => sameJob(queued, job))
              ? 'queued'
              : null;
        if (downloads === null) return task === null ? { state: 'absent' } : { state: 'queued' };
        return downloads.status(reciterId, info.surah, info.verseCount, task);
      });
    },

    downloadSurah(reciterId: ReciterId, surah: number): void {
      enqueue([{ reciterId, surah }]);
    },

    /** « Tout le Coran »: every surah not on the phone, in the order of the mushaf. */
    downloadAll(reciterId: ReciterId): void {
      const statuses = this.surahStatuses(reciterId);
      enqueue(
        deps.structure.surahs
          .filter((_, index) => statuses[index]?.state !== 'downloaded')
          .map((info) => ({ reciterId, surah: info.surah })),
      );
    },

    /** Cancels a surah waiting or downloading; the verses already there stay. */
    cancelDownload(reciterId: ReciterId, surah: number): void {
      const job = { reciterId, surah };
      updateDownloads({
        queue: snapshot.downloads.queue.filter((queued) => !sameJob(queued, job)),
      });
      const running = snapshot.downloads.running;
      if (running !== null && sameJob(running, job)) runningAbort?.abort();
    },

    /** Erases a surah of a reciter (its basmala stays while another surah needs it). */
    deleteSurah(reciterId: ReciterId, surah: number): void {
      const downloads = deps.downloads;
      if (downloads === null) return;
      this.cancelDownload(reciterId, surah);
      const statuses = this.surahStatuses(reciterId);
      const downloaded = deps.structure.surahs
        .filter((_, index) => statuses[index]?.state === 'downloaded')
        .map((info) => info.surah);
      downloads.deleteSurah(reciterId, surah, verseCountOf(surah), downloaded);
      updateDownloads({ revision: snapshot.downloads.revision + 1 });
    },

    /** Tries the queue again (the network came back, the person asked). */
    resumeDownloads(): void {
      void pump();
    },

    dispose(): void {
      stopOnMicrophone();
      stopFollowingConnection();
      runningAbort?.abort();
      session?.dispose();
      session = null;
      player = null;
    },
  };
}

export type RecitationController = ReturnType<typeof createRecitationController>;
