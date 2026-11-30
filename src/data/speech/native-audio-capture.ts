/**
 * The microphone through the app's own native module (`modules/voice-capture`, Swift). The module
 * converts the microphone to 16 kHz mono 16-bit samples and sends them as base64, every
 * `chunkMs`, and the level of the microphone about 25 times a second. Nothing is written to disk;
 * nothing leaves the phone.
 */
import type { MicrophonePermission, SpeechEndReason } from '@/domain/listening';

import { decodePcm16Base64, loudnessOfRms } from './audio-level';
import { SPEECH_ENGINE_CONFIG } from './config';
import type { AudioCapture, AudioListeners } from './whisper-speech-engine';

/** The name the native module registers (`VoiceCaptureModule.swift`). */
export const VOICE_CAPTURE_MODULE_NAME = 'VoiceCapture';

interface Subscription {
  remove(): void;
}

/** What the native module says of itself, for the diagnostics. */
export type NativeVoiceDiagnostics = Record<string, string | number | boolean>;

/** What the native module offers. */
export interface NativeVoiceCapture {
  /** `undetermined`, `granted` or `denied`. */
  getPermission(): Promise<string>;
  requestPermission(): Promise<string>;
  start(sampleRate: number, chunkMs: number): Promise<void>;
  /**
   * CHECK BUILD ONLY (`createFileSpeechEngine`): reads a WAV file of the app's `voice-proof`
   * folder instead of the microphone, through the same converter, chunks and events, in real
   * time, then sends silence. Absent from a build made before it existed.
   */
  startFile?(path: string, sampleRate: number, chunkMs: number): Promise<void>;
  stop(): Promise<void>;
  /**
   * Whether `modelFile` is in the app and its size, the microphone's format and counters. Absent
   * from a build made before it existed.
   */
  getDiagnostics?(modelFile: string): Promise<NativeVoiceDiagnostics>;
  addListener(event: 'onAudio', listener: (event: { pcm: string }) => void): Subscription;
  addListener(
    event: 'onLevel',
    listener: (event: { rms: number; peak: number }) => void,
  ): Subscription;
  addListener(
    event: 'onEnd',
    listener: (event: { reason: string; message?: string }) => void,
  ): Subscription;
}

/** The part of React Native's `AppState` this file needs. */
export interface AppStateLike {
  addEventListener(type: 'change', listener: (state: string) => void): Subscription;
}

function permissionOf(answer: string): MicrophonePermission {
  return answer === 'granted' || answer === 'denied' ? answer : 'undetermined';
}

function reasonOf(reason: string): SpeechEndReason {
  return reason === 'interrupted' || reason === 'finished' ? reason : 'failed';
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * The microphone of the native module. `note` is told each step in words, for the journal of the
 * session (D52, D64): the native start before it is called (the module then sets the audio
 * session to `.record`, builds its engine and installs its tap), its opening, the first audio, the
 * end and the stop. A native crash then leaves the step it happened in as the last line.
 */
export function createNativeAudioCapture(
  native: NativeVoiceCapture,
  appState?: AppStateLike,
  note: (label: string) => void = () => undefined,
): AudioCapture {
  let subscriptions: Subscription[] = [];
  /** The native start was called and the microphone not stopped since. */
  let isOpen = false;
  const say = (label: string) => {
    try {
      note(label);
    } catch {
      // The journal is a help, never a cause.
    }
  };

  function release(): void {
    for (const subscription of subscriptions) subscription.remove();
    subscriptions = [];
  }

  return {
    getPermission: async () => permissionOf(await native.getPermission()),
    requestPermission: async () => permissionOf(await native.requestPermission()),
    async start(listeners: AudioListeners) {
      release();
      let ended = false;
      let heard = false;
      const endWith = (reason: SpeechEndReason, message?: string) => {
        if (ended) return;
        ended = true;
        isOpen = false;
        release();
        say(`mic: ended (${reason}${message !== undefined ? `: ${message}` : ''})`);
        listeners.onEnd(reason, message);
      };
      subscriptions.push(
        native.addListener('onAudio', ({ pcm }) => {
          if (!heard) {
            heard = true;
            say('mic: first audio');
          }
          listeners.onAudio(decodePcm16Base64(pcm));
        }),
        native.addListener('onLevel', ({ rms }) => listeners.onLevel?.(loudnessOfRms(rms).level)),
        native.addListener('onEnd', ({ reason, message }) => endWith(reasonOf(reason), message)),
      );
      if (appState !== undefined) {
        // The module stops by itself in the background too; this is the same rule, said twice.
        subscriptions.push(
          appState.addEventListener('change', (state) => {
            if (state !== 'background') return;
            void native.stop().catch(() => undefined);
            endWith('interrupted');
          }),
        );
      }
      isOpen = true;
      say('mic: starting (audio session .record, engine, tap)');
      try {
        await native.start(SPEECH_ENGINE_CONFIG.sampleRate, SPEECH_ENGINE_CONFIG.chunkMs);
      } catch (error) {
        isOpen = false;
        release();
        say(`mic: start failed: ${messageOf(error)}`);
        throw error;
      }
      say('mic: recording started');
    },
    async stop() {
      release();
      // The module is one for the whole app: only the capture that opened it may close it. A stop
      // of a capture that is not open (never started, or already ended by the module, which then
      // stopped itself) would cut the microphone of another engine (D87).
      if (!isOpen) return;
      isOpen = false;
      say('mic: stopping');
      await native.stop();
      say('mic: stopped');
    },
  };
}
