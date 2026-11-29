/**
 * A closure without any JavaScript error (a native crash, or iOS ending the app for memory or a
 * hang) left nothing behind until now (D52). A small journal of the session, written synchronously
 * at each step that matters (a screen, a native call about to be made, the app going to the
 * background, a beat every few seconds), tells the next launch that the app was in front when it
 * ended, and what it was doing.
 */
import { decodeCrashRecord, formatCrashRecord } from '../crash-record';
import { createDiagnostics, type ErrorUtilsLike } from '../diagnostics';
import { createMemoryRecordFile, type RecordFile } from '../record-file';

const APP = { version: '0.1.0', build: '57', os: 'ios 26.1', device: 'iPhone 15' };

function launch(file: RecordFile, journal: RecordFile, start: number) {
  let time = start;
  const diagnostics = createDiagnostics({ file, journal, now: () => time, app: APP });
  diagnostics.load();
  return {
    diagnostics,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

const T0 = Date.parse('2026-11-27T22:40:00.000Z');

function fatalUtils() {
  let handler: (error: unknown, isFatal?: boolean) => void = () => undefined;
  const utils: ErrorUtilsLike = {
    getGlobalHandler: () => handler,
    setGlobalHandler: (next) => {
      handler = next;
    },
  };
  return { utils, throwIt: (error: unknown) => handler(error, true) };
}

describe('the step written by the microphone module itself (D64)', () => {
  function launchWithStep(file: RecordFile, journal: RecordFile, step: RecordFile, start: number) {
    const diagnostics = createDiagnostics({
      file,
      journal,
      nativeStep: step,
      now: () => start,
      app: APP,
    });
    diagnostics.load();
    return diagnostics;
  }

  it('joins the trail of a native closure, in its place in time', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const step = createMemoryRecordFile();
    const first = launch(file, journal, T0);
    first.diagnostics.setRoute('/listening');
    first.advance(100);
    first.diagnostics.noteNative('mic: starting (audio session .record, engine, tap)');
    step.write(`${T0 + 150} tap installed (48000 Hz, 1 ch)`);

    const second = launchWithStep(file, journal, step, T0 + 60_000);
    const crumbs = second.getSnapshot().previous?.breadcrumbs ?? [];
    expect(crumbs.slice(-2).map((crumb) => crumb.label)).toEqual([
      'mic: starting (audio session .record, engine, tap)',
      'microphone module: tap installed (48000 Hz, 1 ch)',
    ]);
  });

  it('is left out when it was written before that launch began', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const step = createMemoryRecordFile(`${T0 - 5000} stopped`);
    const first = launch(file, journal, T0);
    first.diagnostics.setRoute('/');
    const second = launchWithStep(file, journal, step, T0 + 60_000);
    const labels = second.getSnapshot().previous?.breadcrumbs.map((crumb) => crumb.label);
    expect(labels).not.toContain('microphone module: stopped');
  });

  it('is ignored when unreadable, and never shown without a native closure', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const step = createMemoryRecordFile('garbage');
    const first = launch(file, journal, T0);
    first.diagnostics.setRoute('/');
    const second = launchWithStep(file, journal, step, T0 + 60_000);
    expect(second.getSnapshot().previous?.source).toBe('native');
    const clean = launchWithStep(
      createMemoryRecordFile(),
      createMemoryRecordFile(),
      createMemoryRecordFile(`${T0} engine started`),
      T0,
    );
    expect(clean.getSnapshot().previous).toBeNull();
  });
});

describe('the journal of the session', () => {
  it('a launch after the app ended in front, without a JavaScript error, shows a native closure', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const first = launch(file, journal, T0);
    first.diagnostics.setRoute('/');
    first.advance(1500);
    first.diagnostics.noteNative('voice model: loading');
    first.advance(900);
    // The process ends here: nothing more is written.

    const second = launch(file, journal, T0 + 60_000);
    const { previous, isSheetOpen } = second.diagnostics.getSnapshot();
    expect(isSheetOpen).toBe(true);
    expect(previous).toMatchObject({ source: 'native', route: '/', app: APP, isShown: false });
    expect(previous?.message).toMatch(/without a JavaScript error/);
    expect(previous?.breadcrumbs.map((crumb) => [crumb.kind, crumb.label])).toEqual(
      expect.arrayContaining([
        ['nav', '/'],
        ['native', 'voice model: loading'],
      ]),
    );
    // The time is the last moment the journal knew the app alive.
    expect(previous?.time).toBe(new Date(T0 + 1500).toISOString());
    expect(formatCrashRecord(previous!)).toMatch(/^App closed without a JavaScript error/);
    // Kept in the record file, so that the settings show it until it is cleared.
    expect(decodeCrashRecord(file.read())?.source).toBe('native');
  });

  it('a beat keeps the time the app was last seen alive', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const first = launch(file, journal, T0);
    first.advance(10_000);
    first.diagnostics.beat();
    first.advance(4_000);

    const second = launch(file, journal, T0 + 60_000);
    expect(second.diagnostics.getSnapshot().previous?.time).toBe(
      new Date(T0 + 10_000).toISOString(),
    );
  });

  it('says nothing after the app went to the background (iOS ends such apps quietly)', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const first = launch(file, journal, T0);
    first.diagnostics.setAppState('background');

    const second = launch(file, journal, T0 + 60_000);
    expect(second.diagnostics.getSnapshot()).toEqual({ previous: null, isSheetOpen: false });
  });

  it('counts the app back in front after the background', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const first = launch(file, journal, T0);
    first.diagnostics.setAppState('background');
    first.diagnostics.setAppState('active');

    const second = launch(file, journal, T0 + 60_000);
    expect(second.diagnostics.getSnapshot().previous?.source).toBe('native');
  });

  it('a JavaScript fatal error of that session wins: its record is the one shown', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    const first = launch(file, journal, T0);
    const { utils, throwIt } = fatalUtils();
    first.diagnostics.installGlobalHandler(utils);
    first.advance(2000);
    throwIt(new Error('boom'));

    const second = launch(file, journal, T0 + 60_000);
    expect(second.diagnostics.getSnapshot().previous).toMatchObject({
      source: 'fatal',
      message: 'boom',
    });
  });

  it('a first launch, with no journal, shows nothing', () => {
    const second = launch(createMemoryRecordFile(), createMemoryRecordFile(), T0);
    expect(second.diagnostics.getSnapshot()).toEqual({ previous: null, isSheetOpen: false });
  });

  it('shows the native closure once: the launch after it is quiet if the app ended well', () => {
    const file = createMemoryRecordFile();
    const journal = createMemoryRecordFile();
    launch(file, journal, T0);
    const second = launch(file, journal, T0 + 60_000);
    expect(second.diagnostics.getSnapshot().isSheetOpen).toBe(true);
    second.diagnostics.setAppState('background');
    const third = launch(file, journal, T0 + 120_000);
    expect(third.diagnostics.getSnapshot()).toMatchObject({ isSheetOpen: false });
    expect(third.diagnostics.getSnapshot().previous?.source).toBe('native');
  });

  it('never throws when the journal cannot be written', () => {
    const broken: RecordFile = {
      read: () => {
        throw new Error('no disk');
      },
      write: () => {
        throw new Error('no disk');
      },
      remove: () => undefined,
    };
    const { diagnostics } = launch(createMemoryRecordFile(), broken, T0);
    expect(() => {
      diagnostics.noteNative('x');
      diagnostics.beat();
      diagnostics.setAppState('background');
      diagnostics.setRoute('/');
    }).not.toThrow();
  });

  it('works as before without a journal (the tests of the recorder)', () => {
    const diagnostics = createDiagnostics({
      file: createMemoryRecordFile(),
      now: () => T0,
      app: APP,
    });
    diagnostics.load();
    expect(() => diagnostics.noteNative('x')).not.toThrow();
    expect(diagnostics.breadcrumbs.snapshot().map((crumb) => crumb.label)).toEqual(['x']);
  });
});
