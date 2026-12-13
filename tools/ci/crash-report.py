"""Turns what the iOS check's crash hunt collected into one short text report.

    python3 tools/ci/crash-report.py --progress P --closure C --ips-dir D --log L --alive 0|1 --out R \
        [--voice V] [--memory M] [--pid N] [--exit-log X ...] [--capture K]

The crash hunt (`.github/workflows/ios-check.yml`, step "Crash hunt") starts the check build on a
fresh install with `-screenCheckAutoSwipe 1`: the app plays the first day the home tells at the
first launch (touches the earth, waits for the lake, runs back and forth along the thread of time,
sets the goal, « Créer mon jardin », D152), swipes through the eleven pages of Réglages › Revoir la
présentation and flicks them back and forth, then opens the demonstration friend's page, zooms its
garden, presses "Encourager" and scrolls.
This script reads what it left (the progress file the run writes in the app's folder, the record
of the app's own error recorder, the crash reports and the simulator's log) and prints one word:

    OK          the app lived to the end of the run
    CRASH       the app's process died (or a crash report or a JavaScript record exists)
    INCOMPLETE  the app is alive but the run did not end in time (a hang?)

With `--voice`, the report also carries the voice proof (step "Voice proof" of the same job):
the lines `voice-proof: ...` that the check build wrote after playing recitations to its real
speech engine (src/features/screen-check/voice-proof.tsx): the passage found for each clip, how
long after the start, and how long each reading by Whisper took in the simulator.

With `--memory`, the report also carries the memory of the app's process along the run: the
crash hunt samples it from the Mac once a second (`ps` resident size, and `footprint`'s
phys_footprint, the figure iOS's memory limit reads, when the runner has the tool), one line per
sample, `<UTC time> <rss KB> [<footprint MB>]`. The app itself has no native hook that reads its
own footprint (D57). In the simulator the GPU's memory is the Mac's: GL and Metal buffers count
less, or not at all, than on a phone; the curve shows what grows, not the phone's figure.
When the run flicked the presentation back and forth (its lines `pager: flicks start` and
`pager: flicks done`, D66), the report says the peak during the flicks and how much it grew; the
same for the finger on the first day's thread of time (`first-day: thread sweeps start` and
`first-day: thread sweeps done`, D152).

With `--pid`, the process the run launched (`simctl launch` prints it, D69): the simulator's log is
cut to that process's own lines (its last LOG_LINES, those before it died), and each crash report
says whether it is that process's. Until D69 the log was read from its first 2 MB, so a long log
showed lines of an older process, and the crash reports were looked for 5 s after the death only.
With `--exit-log` (one or more), what the simulator's and the Mac's own services said about the
app (launchd, RunningBoard, ReportCrash: an exit status, a signal, a memory limit): the lines that
name the process. With `--capture`, what the crash hunt looked through (the folders of crash
reports, the times), so that a report without a crash report says where none was found.

With `--journal`, the app's session journal (`last-session.json`, D52): the errors the UI thread's
guard caught (D71: an error thrown inside a frame no longer aborts the app, it is written there,
`ui-thread error caught (<where>, <count>x): <error>`), said under the verdict, and the journal's
last lines. A caught error is a bug to fix even though the app lived on.

The crash reports are given twice: a summary (the exception, the thread that crashed) and their
text, every thread's frames, `usedImages` cut to the images the frames name.

The report is plain text, made of printable characters and capped in size: it is the one file of
the hunt that `publish-screens.py` may put on the branch `ci-screens` (docs/SECURITY.md).
"""

import argparse
import json
import pathlib
import re
import sys

MAX_REPORT_BYTES = 300_000
MAX_INPUT_BYTES = 2_000_000
PROGRESS_LINES = 60
LOG_LINES = 300
EXIT_LINES = 80
CAPTURE_LINES = 60
IPS_TEXT_BYTES = 60_000
MAX_IPS = 5
FRAMES = 40
NO_PROGRESS = "(no progress file: the app never started the run)"
VOICE_LINES = 20
MEMORY_LINES = 80
JOURNAL_LINES = 30
# How the app's journal names an error the UI thread caught (start-diagnostics.ts, D71).
UI_THREAD_ERROR = "ui-thread error caught"
# How the guard writes the same error to the device's log at once (src/ui/worklet-guard.ts).
UI_THREAD_LOG = "[Jannatuk] UI thread error caught"
UI_THREAD_LOG_LINES = 20

_CONTROL = re.compile(r"[^\n\t\x20-\x7e -\U0010ffff]")


def clean(text: str, limit: int = MAX_REPORT_BYTES) -> str:
    """Printable text only (no escape sequences, no NUL), cut to `limit` characters."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = _CONTROL.sub("", text)
    return text[:limit]


def read_text(path: pathlib.Path | None, tail: bool = False) -> str | None:
    """A file's text, or None when it is missing; bytes that are not UTF-8 are replaced.

    At most MAX_INPUT_BYTES: the first ones, or with `tail` the last ones (a log, whose end is what
    matters: until D69 a long log was cut at its start and showed an older process).
    """
    if path is None or not path.is_file() or path.is_symlink():
        return None
    data = path.read_bytes()
    data = data[-MAX_INPUT_BYTES:] if tail else data[:MAX_INPUT_BYTES]
    return data.decode("utf-8", errors="replace")


def parse_progress(text: str | None) -> dict:
    lines = [line for line in (text or "").splitlines() if line.strip()]
    return {
        "lines": lines,
        "last": lines[-1] if lines else NO_PROGRESS,
        "finished": any("auto-run: DONE" in line for line in lines),
    }


def _image(images: list, index) -> str:
    if isinstance(index, int) and 0 <= index < len(images) and isinstance(images[index], dict):
        return str(images[index].get("name", "?"))
    return "?"


def _frames(frames, images) -> list[str]:
    out = []
    for frame in (frames if isinstance(frames, list) else [])[:FRAMES]:
        if not isinstance(frame, dict):
            continue
        symbol = frame.get("symbol")
        where = f"{_image(images, frame.get('imageIndex'))}+{frame.get('imageOffset', '?')}"
        out.append(f"    {symbol} ({where})" if symbol else f"    {where}")
    return out


def summarize_ips(text: str) -> list[str]:
    """The exception, the reason and the frames of the thread that crashed, from an `.ips` file.

    The file is two JSON values, a header line and the body; anything that is not that is said to
    be unreadable rather than copied.
    """
    try:
        _, _, body_text = text.partition("\n")
        body = json.loads(body_text)
        if not isinstance(body, dict):
            raise ValueError("not an object")
    except ValueError:
        return ["  (unreadable crash report)"]
    images = body.get("usedImages") if isinstance(body.get("usedImages"), list) else []
    lines = [f"  process: {body.get('procName', '?')} pid {body.get('pid', '?')}"]
    if body.get("captureTime"):
        lines.append(f"  time: {body.get('captureTime')}")
    exception = body.get("exception")
    if isinstance(exception, dict):
        lines.append(f"  exception: {exception.get('type', '?')} {exception.get('signal', '')}".rstrip())
    termination = body.get("termination")
    if isinstance(termination, dict):
        lines.append(f"  termination: {termination.get('namespace', '')} {termination.get('indicator', '')}".rstrip())
    asi = body.get("asi")
    if isinstance(asi, dict):
        for library, messages in asi.items():
            lines.append(f"  {library}: {messages}")
    threads = body.get("threads") if isinstance(body.get("threads"), list) else []
    index = body.get("faultingThread")
    crashed = [t for t in threads if isinstance(t, dict) and t.get("triggered")]
    if not crashed and isinstance(index, int) and 0 <= index < len(threads) and isinstance(threads[index], dict):
        crashed = [threads[index]]
    for thread in crashed[:1]:
        name = thread.get("name") or thread.get("queue") or ""
        lines.append(f"  crashed thread {thread.get('id', '?')} {name}".rstrip())
        lines += _frames(thread.get("frames"), images)
    backtrace = body.get("lastExceptionBacktrace")
    if isinstance(backtrace, list) and backtrace:
        lines.append("  last exception backtrace:")
        lines += _frames(backtrace, images)
    return lines


def ips_pid(text: str) -> int | None:
    """The pid a crash report is about, or None."""
    try:
        body = json.loads(text.partition("\n")[2])
    except ValueError:
        return None
    pid = body.get("pid") if isinstance(body, dict) else None
    return pid if isinstance(pid, int) else None


def ips_text(text: str) -> list[str]:
    """A crash report's own text, readable: its header, then its body with `usedImages` cut to the
    images its frames name (the rest is hundreds of system libraries), indented, capped."""
    header, _, body_text = text.partition("\n")
    try:
        body = json.loads(body_text)
        if not isinstance(body, dict):
            raise ValueError("not an object")
    except ValueError:
        return ["  (unreadable crash report)"]
    images = body.get("usedImages") if isinstance(body.get("usedImages"), list) else []
    named = set()
    frames = []
    for thread in body.get("threads") if isinstance(body.get("threads"), list) else []:
        if isinstance(thread, dict) and isinstance(thread.get("frames"), list):
            frames += thread["frames"]
    if isinstance(body.get("lastExceptionBacktrace"), list):
        frames += body["lastExceptionBacktrace"]
    for frame in frames:
        if isinstance(frame, dict) and isinstance(frame.get("imageIndex"), int):
            named.add(frame["imageIndex"])
    if images:
        body["usedImages"] = {str(i): images[i] for i in sorted(named) if 0 <= i < len(images)}
    out = json.dumps(body, indent=1, ensure_ascii=False)[:IPS_TEXT_BYTES]
    return [f"  {header[:2000]}"] + [f"  {line}" for line in out.splitlines()]


_PID_IN_LOG = re.compile(r"\[(\d+):[0-9a-fx]+\]")


def log_lines(log: str | None, pid: int | None) -> list[str]:
    """The simulator's log of the app: the last LOG_LINES of the run's process when its pid is
    known (what it did before it died), else the last lines, saying which processes they are."""
    lines = [line for line in (log or "").splitlines() if line.strip()]
    if not lines:
        return ["Simulator log of the app: (none)"]
    pids = []
    for line in lines:
        match = _PID_IN_LOG.search(line)
        if match and match.group(1) not in pids:
            pids.append(match.group(1))
    if pid is not None:
        own = [line for line in lines if f"[{pid}:" in line]
        if own:
            first = own[0][:23]
            last = own[-1][:23]
            head = (
                f"Simulator log of the run's process (pid {pid}, {len(own)} lines from {first} to {last};"
                f" the last {min(LOG_LINES, len(own))}: the end is where it stopped):"
            )
            return [head] + [f"  {line[:400]}" for line in own[-LOG_LINES:]]
        head = (
            f"Simulator log of the app: NO line of the run's process (pid {pid});"
            f" processes in the log: {', '.join(pids) or 'none'}. Last {LOG_LINES} lines, NOT the run's process:"
        )
    else:
        head = f"Simulator log of the app (pid of the run unknown; processes in the log: {', '.join(pids) or 'none'}), last {LOG_LINES} lines:"
    return [head] + [f"  {line[:400]}" for line in lines[-LOG_LINES:]]


_EXIT_WORDS = re.compile(
    r"(?i)(exit|terminat|signal|crash|jetsam|memorystatus|kill|watchdog|8badf00d|died|death|"
    r"invalidat|reason|abort|SIG[A-Z]+|EXC_|limit|launchd|runningboard|ReportCrash|osanalytics)"
)


def exit_lines(texts: list[tuple[str, str | None]], pid: int | None, names: tuple[str, ...]) -> list[str]:
    """What the system's services said about the app's end: in each exit log (read from the run's
    start, when the app was launched once), the lines that name the process (its pid, its name or
    its bundle) and speak of an exit, a signal, a crash or a limit; the last EXIT_LINES of each."""
    out = []
    for label, text in texts:
        if text is None:
            out.append(f"Exit reasons ({label}): not collected")
            continue
        keys = [str(pid)] if pid is not None else []
        keys += list(names)
        kept = [
            line
            for line in text.splitlines()
            if any(key in line for key in keys) and _EXIT_WORDS.search(line)
        ]
        out.append(f"Exit reasons ({label}): {len(kept)} lines" + (f", last {EXIT_LINES}:" if kept else ""))
        out += [f"  {line[:400]}" for line in kept[-EXIT_LINES:]]
    return out


def _closure_lines(closure: str | None) -> list[str]:
    if closure is None:
        return ["JavaScript record (the app's own error recorder): none. With no JavaScript record, a process that died was ended by something native."]
    try:
        record = json.loads(closure)
        if not isinstance(record, dict):
            raise ValueError("not an object")
    except ValueError:
        return ["JavaScript record: present but unreadable."]
    lines = [
        "JavaScript record (the app's own error recorder): PRESENT",
        f"  source: {record.get('source', '?')} (fatal: the app closed; boundary: an error screen was shown)",
        f"  message: {record.get('message', '?')}",
        f"  screen: {record.get('route', '?')}",
        f"  time: {record.get('time', '?')}",
    ]
    stack = str(record.get("stack", ""))
    lines += ["  stack:"] + [f"    {line}" for line in stack.splitlines()[:25]]
    trail = record.get("breadcrumbs")
    if isinstance(trail, list):
        lines.append("  trail (last 30):")
        for crumb in trail[-30:]:
            if isinstance(crumb, dict):
                lines.append(f"    {crumb.get('kind', '?')} {crumb.get('label', '?')}")
    return lines


def journal_crumbs(journal: str | None) -> list[str] | None:
    """The labels of the session journal's trail, `<kind> <label>`; None when unreadable."""
    try:
        data = json.loads(journal or "")
        crumbs = data.get("breadcrumbs") if isinstance(data, dict) else None
        if not isinstance(crumbs, list):
            raise ValueError("no trail")
    except ValueError:
        return None
    return [
        f"{crumb.get('kind', '?')} {crumb.get('label', '?')}"[:300] for crumb in crumbs if isinstance(crumb, dict)
    ]


def ui_thread_errors(journal: str | None) -> list[str]:
    """The errors the UI thread's guard caught (D71), from the journal."""
    crumbs = journal_crumbs(journal) or []
    return [crumb.split(" ", 1)[1] for crumb in crumbs if f" {UI_THREAD_ERROR}" in crumb]


def ui_thread_log_lines(log: str | None) -> list[str]:
    """The guard's own lines in the whole device log (the report keeps only its end otherwise)."""
    found = [line.strip() for line in (log or "").splitlines() if UI_THREAD_LOG in line]
    return [line[:400] for line in found[:UI_THREAD_LOG_LINES]]


def journal_lines(journal: str | None, log: str | None = None) -> list[str]:
    caught = ui_thread_errors(journal)
    logged = ui_thread_log_lines(log)
    lines = [f"UI-thread errors caught (D71): {len(caught) or len(logged) or 'none'}"]
    lines += [f"  {line}" for line in caught]
    if logged:
        lines.append("  in the device log:")
        lines += [f"    {line}" for line in logged]
    if journal is None:
        return lines + ["Session journal: none (the app wrote no journal, or the run did not copy it)."]
    crumbs = journal_crumbs(journal)
    if crumbs is None:
        return lines + ["Session journal: present but unreadable."]
    lines.append(f"Session journal, its last {JOURNAL_LINES} lines:")
    lines += [f"  {line}" for line in crumbs[-JOURNAL_LINES:]] or ["  (empty)"]
    return lines


def voice_lines(text: str | None) -> list[str]:
    """The voice proof's own lines (`voice-proof: ...`), at most VOICE_LINES, each cut short."""
    if text is None:
        return ["Voice proof: not run (no voice-proof.txt)"]
    kept = [line[line.index("voice-proof:"):][:400] for line in text.splitlines() if "voice-proof:" in line]
    finished = any(line.startswith("voice-proof: DONE") for line in kept)
    head = "Voice proof (recitations played to the real speech engine in the simulator):"
    if not finished:
        head += " NOT FINISHED"
    return [head] + [f"  {line}" for line in kept[-VOICE_LINES:]] + ([] if kept else ["  (empty)"])


_SAMPLE = re.compile(r"^(\S+)\s+(\d+)(?:\s+(\d+(?:\.\d+)?))?\s*$")


def parse_memory(text: str | None) -> list[tuple[str, int, float | None]]:
    """The samples `<time> <rss KB> [<footprint MB>]`; any other line is left out."""
    samples = []
    for line in (text or "").splitlines():
        match = _SAMPLE.match(line.strip())
        if match:
            footprint = float(match.group(3)) if match.group(3) else None
            samples.append((match.group(1)[:40], int(match.group(2)), footprint))
    return samples


def memory_lines(text: str | None, progress_lines: list[str]) -> list[str]:
    """The memory along the run, each sample next to the step the run had reached then."""
    if text is None:
        return ["Memory of the app's process: not sampled (no memory file)"]
    samples = parse_memory(text)
    if not samples:
        return ["Memory of the app's process: no sample (the process was never found)"]
    steps = []
    for line in progress_lines:
        time, _, what = line.partition(" ")
        steps.append((time, what))

    def mb(sample):
        _, rss, footprint = sample
        return footprint if footprint is not None else rss / 1024

    peak = max(samples, key=mb)
    lines = [
        "Memory of the app's process (sampled from the Mac each second; MB, footprint when known, "
        "else resident):",
        f"  peak {mb(peak):.0f} MB at {peak[0]}",
    ]
    lines += sweep_lines(samples, steps, mb)
    lines += flick_lines(samples, steps, mb)
    last_step = None
    for sample in samples[-MEMORY_LINES:]:
        reached = [what for time, what in steps if time <= sample[0]]
        step = reached[-1] if reached else "(before the run)"
        mark = f"  <- {step[:120]}" if step != last_step else ""
        last_step = step
        lines.append(f"  {sample[0]} {mb(sample):7.0f} MB{mark}")
    return lines


def peak_lines(samples, steps, mb, name: str, start_prefix: str, end_prefix: str) -> list[str]:
    """The memory between two lines of the run: its peak, from where it was."""
    starts = [time for time, what in steps if what.startswith(start_prefix)]
    if not starts:
        return []
    start = starts[-1]
    ends = [time for time, what in steps if what.startswith(end_prefix) and time >= start]
    end = ends[0] if ends else None
    during = [s for s in samples if s[0] >= start and (end is None or s[0] <= end)]
    if not during:
        return [f"  {name}: no sample during them"]
    before = [s for s in samples if s[0] < start]
    first = before[-1] if before else during[0]
    top = max(during, key=mb)
    line = (
        f"  {name}: peak {mb(top):.0f} MB at {top[0]}, from {mb(first):.0f} MB at their start "
        f"({mb(top) - mb(first):+.0f} MB)"
    )
    if end is None:
        return [line + "; they never ended"]
    return [line + f", {mb(during[-1]):.0f} MB at their end"]


def flick_lines(samples, steps, mb) -> list[str]:
    """The memory during the fast flicks of the presentation's pages (D66)."""
    return peak_lines(samples, steps, mb, "fast flicks", "pager: flicks start", "pager: flicks done")


def sweep_lines(samples, steps, mb) -> list[str]:
    """The memory while the finger runs along the thread of time of the first day (D152)."""
    return peak_lines(
        samples, steps, mb, "thread sweeps", "first-day: thread sweeps start", "first-day: thread sweeps done"
    )


def build_report(
    progress, closure, ips, log, alive, voice=None, memory=None, pid=None, exits=None, capture=None, journal=None
) -> tuple[str, str]:
    steps = parse_progress(progress)
    has_javascript_record = closure is not None
    if not alive or ips or has_javascript_record:
        verdict = "CRASH"
    elif steps["finished"]:
        verdict = "OK"
    else:
        verdict = "INCOMPLETE"
    lines = [
        f"VERDICT: {verdict}",
        f"Process alive at the end of the run: {'yes' if alive else 'NO'}",
        f"Run finished: {'yes' if steps['finished'] else 'no'}",
        f"Last step reached: {steps['last']}",
    ]
    if pid is not None:
        lines.append(f"Run's process: pid {pid}")
    caught = len(ui_thread_errors(journal)) or len(ui_thread_log_lines(log))
    if caught:
        after = "the app lived on" if alive else "the app still died"
        lines.append(f"UI-thread errors caught (D71): {caught}, {after}; see below")
    lines += [""]
    lines += voice_lines(voice) + [""]
    if memory is not None:
        lines += memory_lines(memory, steps["lines"]) + [""]
    lines += _closure_lines(closure)
    lines += [""] + journal_lines(journal, log)
    # The run's own process first.
    ips = sorted(ips, key=lambda text: 0 if pid is not None and ips_pid(text) == pid else 1)
    lines += ["", f"Crash reports (.ips): {len(ips)}" + (f" (the run's process: pid {pid})" if pid is not None else "")]
    for number, text in enumerate(ips, 1):
        whose = ips_pid(text)
        mark = "" if pid is None or whose is None else (" (the run's process)" if whose == pid else " (ANOTHER process)")
        lines.append(f" report {number}{mark}:")
        lines += summarize_ips(text)
    if capture is not None:
        lines += ["", "Capture (what the crash hunt looked through):"]
        lines += [f"  {line[:300]}" for line in capture.splitlines()[:CAPTURE_LINES]] or ["  (empty)"]
    if exits:
        lines += [""] + exit_lines(exits, pid, ("Jannatuk", "com.omazi.quran"))
    lines += ["", f"Progress (last {PROGRESS_LINES} lines):"]
    lines += [f"  {line}" for line in steps["lines"][-PROGRESS_LINES:]] or ["  (none)"]
    # The crash reports' text before the log: the report is capped, the log comes last.
    for number, text in enumerate(ips, 1):
        lines += ["", f"Crash report {number}, its text (usedImages cut to the images its frames name):"]
        lines += ips_text(text)
    lines += [""] + log_lines(log, pid)
    text = clean("\n".join(lines) + "\n")
    return verdict, text.encode("utf-8")[:MAX_REPORT_BYTES].decode("utf-8", errors="ignore")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--progress", type=pathlib.Path)
    parser.add_argument("--closure", type=pathlib.Path)
    parser.add_argument("--ips-dir", type=pathlib.Path)
    parser.add_argument("--log", type=pathlib.Path)
    parser.add_argument("--alive", choices=["0", "1"], required=True)
    parser.add_argument("--out", type=pathlib.Path, required=True)
    parser.add_argument("--voice", type=pathlib.Path)
    parser.add_argument("--memory", type=pathlib.Path)
    parser.add_argument("--pid", type=int)
    parser.add_argument("--exit-log", type=pathlib.Path, action="append", default=[])
    parser.add_argument("--capture", type=pathlib.Path)
    parser.add_argument("--journal", type=pathlib.Path)
    args = parser.parse_args()
    ips = []
    if args.ips_dir is not None and args.ips_dir.is_dir():
        found = [read_text(path) for path in sorted(args.ips_dir.glob("*.ips"))]
        found = [text for text in found if text is not None]
        # The run's process first, then the others, at most MAX_IPS.
        found.sort(key=lambda text: 0 if args.pid is not None and ips_pid(text) == args.pid else 1)
        ips = found[:MAX_IPS]
    exits = [(path.name, read_text(path, tail=True)) for path in args.exit_log]
    verdict, text = build_report(
        read_text(args.progress),
        read_text(args.closure),
        ips,
        read_text(args.log, tail=True),
        args.alive == "1",
        read_text(args.voice),
        read_text(args.memory),
        args.pid,
        exits,
        read_text(args.capture),
        read_text(args.journal),
    )
    args.out.write_text(text, encoding="utf-8")
    print(verdict)
    return 0


if __name__ == "__main__":
    sys.exit(main())
