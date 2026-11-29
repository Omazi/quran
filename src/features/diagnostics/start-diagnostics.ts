import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { AppState, Platform } from 'react-native';

import { setVoiceModelJournal } from '@/data/speech';
import { installFrameGuard } from '@/ui';

import { setActiveDiagnostics, noteNative } from './active';
import type { AppInfo } from './crash-record';
import { createDeviceRecordFile } from './device-record-file';
import { createDiagnostics, type Diagnostics, type ErrorUtilsLike } from './diagnostics';

/** What the app is running on, for the record. */
function readAppInfo(): AppInfo {
  return {
    version: Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? '?',
    build: Constants.nativeBuildVersion ?? '?',
    os: `${Platform.OS} ${String(Platform.Version)}`,
    device: Device.modelName ?? '?',
  };
}

export interface StartOptions {
  /** React Native's `ErrorUtils`; defaults to the global one. */
  errorUtils?: ErrorUtilsLike;
  /** Defaults to the global console. */
  console?: Console;
}

/**
 * How the journal names an error the UI thread caught (D71); the crash hunt's report looks for it
 * (tools/ci/crash-report.py, `UI_THREAD_ERROR`).
 */
export const UI_THREAD_ERROR = 'ui-thread error caught';

/** How often the journal notes that the app is still alive, while it is in front (D52). */
export const JOURNAL_BEAT_MS = 10_000;

let started: Diagnostics | null = null;
let undo: (() => void)[] = [];

/**
 * Starts the diagnostics, once, as the app's first module loads: reads the record of the last
 * launch (and its journal: an app that ended in front without a record ended natively), then puts the recorder in front of the global error handler and keeps the console's
 * errors. Whatever fails here is left behind: the diagnostics must never be why the app does not
 * start.
 */
export function startDiagnostics(options: StartOptions = {}): Diagnostics {
  if (started !== null) return started;
  const diagnostics = createDiagnostics({
    file: createDeviceRecordFile(),
    journal: createDeviceRecordFile('last-session.json'),
    // Written by the microphone module's Swift code at each step of a recording (D64).
    nativeStep: createDeviceRecordFile('voice-capture-step.txt'),
    now: Date.now,
    app: safely(readAppInfo) ?? { version: '?', build: '?', os: '?', device: '?' },
  });
  // Read before installing: this launch's own record comes after it.
  safely(() => diagnostics.load());
  const errorUtils =
    'errorUtils' in options
      ? options.errorUtils
      : (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (errorUtils !== undefined) {
    const uninstall = safely(() => diagnostics.installGlobalHandler(errorUtils));
    if (uninstall) undo.push(uninstall);
  }
  const target = 'console' in options ? options.console : console;
  if (target !== undefined) {
    const uninstall = safely(() => diagnostics.installConsoleCapture(target));
    if (uninstall) undo.push(uninstall);
  }
  safely(() => {
    diagnostics.breadcrumbs.add('app', 'start');
    const subscription = AppState.addEventListener('change', (state) =>
      diagnostics.setAppState(state),
    );
    undo.push(() => subscription.remove());
    const beat = setInterval(() => diagnostics.beat(), JOURNAL_BEAT_MS);
    undo.push(() => clearInterval(beat));
  });
  // An error on the UI thread no longer closes the app: it goes in the journal (D71).
  safely(() =>
    installFrameGuard((where, message, count) =>
      noteNative(`${UI_THREAD_ERROR} (${where}, ${count}x): ${message}`),
    ),
  );
  // The voice model let go (D57) goes in the journal, as its loading does.
  safely(() => setVoiceModelJournal(noteNative));
  setActiveDiagnostics(diagnostics);
  started = diagnostics;
  return diagnostics;
}

function safely<T>(run: () => T): T | undefined {
  try {
    return run();
  } catch {
    return undefined;
  }
}

/** Takes the diagnostics down, so that a test can start them again. */
export function stopDiagnosticsForTests(): void {
  undo.forEach((run) => safely(run));
  undo = [];
  started = null;
  setActiveDiagnostics(null);
}
