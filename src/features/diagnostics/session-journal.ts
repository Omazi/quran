/**
 * The journal of the running session (D52): one small JSON text, rewritten synchronously at each
 * step that matters, so that it is on disk whatever ends the app. A native crash or iOS ending
 * the app (memory, a hang) runs no JavaScript: the record of a fatal error is never written. The
 * next launch reads the journal instead; one that still says the app was in front means it ended
 * there, and the journal's trail says what it was doing.
 *
 * Pure: the file and the clock are given by the diagnostics.
 */

import type { Breadcrumb } from './breadcrumbs';
import { breadcrumbsOf, type AppInfo, type CrashRecord } from './crash-record';

export interface SessionJournal {
  /** `foreground` while the app is in front (active or inactive), `background` once it left. */
  readonly state: 'foreground' | 'background';
  /** When this launch began, in milliseconds since 1970. */
  readonly startedAt: number;
  /** The last moment the app was known alive (a step or a beat). */
  readonly lastAt: number;
  readonly route: string | null;
  readonly app: AppInfo;
  readonly breadcrumbs: readonly Breadcrumb[];
}

export function encodeJournal(journal: SessionJournal): string {
  return JSON.stringify(journal);
}

export function decodeJournal(raw: string | null): SessionJournal | null {
  if (raw === null || raw === '') return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const data = value as Record<string, unknown>;
  if (data.state !== 'foreground' && data.state !== 'background') return null;
  if (typeof data.startedAt !== 'number' || typeof data.lastAt !== 'number') return null;
  const app = (typeof data.app === 'object' && data.app !== null ? data.app : {}) as Record<
    string,
    unknown
  >;
  const text = (entry: unknown) => (typeof entry === 'string' ? entry : '?');
  return {
    state: data.state,
    startedAt: data.startedAt,
    lastAt: data.lastAt,
    route: typeof data.route === 'string' ? data.route : null,
    app: {
      version: text(app.version),
      build: text(app.build),
      os: text(app.os),
      device: text(app.device),
    },
    breadcrumbs: breadcrumbsOf(data.breadcrumbs),
  };
}

export const NATIVE_CLOSURE_MESSAGE =
  'The app ended while it was in front, without a JavaScript error: a native crash, or iOS ' +
  'ending it (memory, a hang). The trail below is what it was doing. The phone may hold the ' +
  "system's report: Settings > Privacy & Security > Analytics & Improvements > Analytics Data, " +
  'a file starting with the app name (a crash) or JetsamEvent (memory), at the same time.';

/**
 * The record of a closure the previous launch's journal reveals, or null: none when that launch
 * left in the background (iOS ends such apps quietly), or when its own JavaScript record, written
 * during that launch, already says what happened.
 */
export function nativeClosureOf(
  previous: SessionJournal | null,
  record: CrashRecord | null,
): CrashRecord | null {
  if (previous === null || previous.state !== 'foreground') return null;
  if (record !== null && Date.parse(record.time) >= previous.startedAt) return null;
  return {
    source: 'native',
    message: NATIVE_CLOSURE_MESSAGE,
    stack: '',
    componentStack: null,
    recentErrors: [],
    time: new Date(previous.lastAt).toISOString(),
    route: previous.route,
    app: previous.app,
    breadcrumbs: previous.breadcrumbs,
    isShown: false,
  };
}

/**
 * The last step written by the microphone module itself (`voice-capture-step.txt`, D64): one line,
 * `<milliseconds since 1970> <step>`, rewritten synchronously by the Swift code at each step of a
 * recording (audio session set, engine built, tap installed, engine started, first buffer, stop).
 * The JavaScript journal only knows that the native start was called; this says how far it went.
 * Added to the trail of a native closure when it was written during that launch.
 */
export function withNativeStep(
  closure: CrashRecord,
  startedAt: number,
  raw: string | null,
  source: string,
): CrashRecord {
  if (raw === null) return closure;
  const match = /^(\d+) (.+)$/s.exec(raw.trim());
  if (match === null) return closure;
  const at = Number(match[1]);
  if (!Number.isFinite(at) || at < startedAt) return closure;
  const step: Breadcrumb = { at, kind: 'native', label: `${source}: ${match[2]!.trim()}` };
  const breadcrumbs = [...closure.breadcrumbs, step].sort((a, b) => a.at - b.at);
  return { ...closure, breadcrumbs };
}
