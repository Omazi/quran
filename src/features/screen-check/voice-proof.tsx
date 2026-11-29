/**
 * CHECK BUILD ONLY (loaded through `door.ts`; a published bundle does not contain it). Asked with
 * `-screenCheckVoiceProof 1`: plays every recording the iOS check put in the app's
 * `Documents/voice-proof` folder to the real speech engine (`createFileSpeechEngine`) and the real
 * passage search, with the audio check (D49), and writes what came out to `Documents/voice-proof.txt`, one line per clip, then
 * `voice-proof: DONE`. Before that, the follow proof (D70): the first `FOLLOW_PROOF_CLIPS` clips
 * played to the engine in follow mode, through the reader's and Le prof's rules
 * (`follow-proof-run.ts`), lines `voice-proof: follow ...`. The check copies that file into its report (tools/ci/crash-report.py).
 */
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect } from 'react';

import { isQuranWord, quranRepository, quranStructure } from '@/data/quran';
import { createFileSpeechEngine, timeVoiceReading } from '@/data/speech';
import type { VerseRef } from '@/domain/quran';
import { loadQuranHeldTexts, loadQuranVerseIndex } from '@/features/listening';

import { runFollowProof } from './follow-proof-run';
import { createProgressLog } from './progress-log';
import { proofClipOf, runVoiceProof, type ProofClip } from './voice-proof-run';

export const VOICE_PROOF_FOLDER = 'voice-proof';
export const VOICE_PROOF_REPORT = 'voice-proof.txt';
/** Recordings the follow proof plays, in real time each (D70): enough to see, short enough to wait. */
export const FOLLOW_PROOF_CLIPS = 4;

const reportFile = () => new File(Paths.document, VOICE_PROOF_REPORT);
const report = createProgressLog({
  reset: () => {
    const file = reportFile();
    if (file.exists) file.delete();
    file.create();
  },
  append: (line) => reportFile().writeSync(line, { append: true }),
  now: Date.now,
});

function proofClips(): ProofClip[] {
  const folder = new Directory(Paths.document, VOICE_PROOF_FOLDER);
  if (!folder.exists) return [];
  return folder
    .list()
    .flatMap((entry) => (entry instanceof File ? [proofClipOf(entry.name, entry.uri)] : []))
    .filter((clip): clip is ProofClip => clip !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Mounted once at the root of the check build when asked; draws nothing. */
export function ScreenCheckVoiceProof() {
  useEffect(() => {
    report.reset();
    void (async () => {
      const clips = proofClips();
      const followed = clips.slice(0, FOLLOW_PROOF_CLIPS);
      try {
        const texts = new Map<number, readonly string[]>();
        // The surah of each clip, and the next one: the reader's track runs a few pages ahead.
        const surahs = followed.flatMap((clip) => [clip.surah, Math.min(114, clip.surah + 1)]);
        for (const surah of new Set(surahs)) {
          texts.set(
            surah,
            (await quranRepository.getSurahVerses(surah)).map((verse) => verse.text),
          );
        }
        await runFollowProof({
          clips: followed,
          createEngine: (clip, onReading) =>
            createFileSpeechEngine(clip.path, { onReading, mode: 'follow' }),
          uthmaniTextOf: ({ surah, verse }: VerseRef) => texts.get(surah)?.[verse - 1] ?? '',
          verseCount: (surah) => quranStructure.surah(surah).verseCount,
          isQuranWord,
          now: Date.now,
          log: report.line,
        });
      } catch (error) {
        report.line(
          `voice-proof: follow FAILED ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    })().then(() => runPassageProof());
  }, []);
  return null;
}

function runPassageProof(): void {
  void runVoiceProof({
    clips: proofClips(),
    loadIndex: loadQuranVerseIndex,
    createEngine: (clip, onReading, onHeldReading) =>
      createFileSpeechEngine(clip.path, { onReading, onHeldReading }),
    loadHeldTexts: loadQuranHeldTexts,
    yardstick: async () => {
      const ms = await timeVoiceReading();
      if (ms === null) throw new Error('no native voice module');
      return ms;
    },
    now: Date.now,
    log: report.line,
  }).catch((error: unknown) => {
    report.line(`voice-proof: FAILED ${error instanceof Error ? error.message : String(error)}`);
  });
}
