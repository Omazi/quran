"""Tests of the crash report and of how it is published. Run: python3 -m unittest tools/ci/test_crash_report.py"""

import importlib.util
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


report = load("crash_report", "crash-report.py")
publish = load("publish", "publish-screens.py")

DONE = "2026-11-25T18:00:50.000Z auto-run: DONE (handles: kept)\n"
PROGRESS = (
    "2026-11-25T18:00:01.000Z auto-run: start\n"
    "2026-11-25T18:00:10.000Z pager: swipe 3/15 from page 3\n"
)

IPS_HEADER = json.dumps({"app_name": "Jannatuk", "bug_type": "309"})
IPS_BODY = json.dumps(
    {
        "procName": "Jannatuk",
        "exception": {"type": "EXC_CRASH", "signal": "SIGABRT"},
        "termination": {"namespace": "SIGNAL", "indicator": "Abort trap: 6"},
        "asi": {"libsystem_c.dylib": ["abort() called"]},
        "faultingThread": 1,
        "usedImages": [{"name": "Jannatuk"}, {"name": "libsystem_kernel.dylib"}],
        "threads": [
            {"id": 1, "frames": []},
            {
                "id": 2,
                "triggered": True,
                "name": "com.facebook.react.JavaScript",
                "frames": [
                    {"imageIndex": 1, "imageOffset": 4660, "symbol": "__pthread_kill"},
                    {"imageIndex": 0, "imageOffset": 9000},
                ],
            },
        ],
        "lastExceptionBacktrace": [{"imageIndex": 0, "imageOffset": 123, "symbol": "objc_exception_throw"}],
    }
)
IPS = IPS_HEADER + "\n" + IPS_BODY


class ProgressTest(unittest.TestCase):
    def test_reads_where_the_run_got_to(self):
        progress = report.parse_progress(PROGRESS)
        self.assertFalse(progress["finished"])
        self.assertIn("swipe 3/15", progress["last"])
        self.assertTrue(report.parse_progress(PROGRESS + DONE)["finished"])

    def test_an_empty_or_missing_log_is_not_finished(self):
        self.assertFalse(report.parse_progress("")["finished"])
        self.assertFalse(report.parse_progress(None)["finished"])
        self.assertEqual(report.parse_progress(None)["last"], "(no progress file: the app never started the run)")


class IpsTest(unittest.TestCase):
    def test_keeps_the_exception_and_the_frames_of_the_thread_that_crashed(self):
        lines = report.summarize_ips(IPS)
        text = "\n".join(lines)
        self.assertIn("EXC_CRASH", text)
        self.assertIn("SIGABRT", text)
        self.assertIn("abort() called", text)
        self.assertIn("com.facebook.react.JavaScript", text)
        self.assertIn("__pthread_kill", text)
        self.assertIn("Jannatuk+9000", text)
        self.assertIn("objc_exception_throw", text)

    def test_does_not_choke_on_what_is_not_a_crash_report(self):
        self.assertIn("unreadable", "\n".join(report.summarize_ips("not json at all")).lower())
        self.assertIn("unreadable", "\n".join(report.summarize_ips("{}\n[1,2]")).lower())


class VerdictTest(unittest.TestCase):
    def build(self, **overrides):
        arguments = dict(progress=PROGRESS + DONE, closure=None, ips=[], log=None, alive=True)
        arguments.update(overrides)
        return report.build_report(**arguments)

    def test_ok_when_the_app_lived_to_the_end(self):
        verdict, text = self.build()
        self.assertEqual(verdict, "OK")
        self.assertTrue(text.startswith("VERDICT: OK\n"))

    def test_crash_when_the_process_died_whatever_else_is_known(self):
        verdict, text = self.build(progress=PROGRESS, alive=False)
        self.assertEqual(verdict, "CRASH")
        self.assertIn("swipe 3/15", text)
        self.assertIn("no JavaScript record", text)

    def test_crash_when_a_crash_report_exists_even_if_the_process_is_back(self):
        verdict, text = self.build(ips=[IPS])
        self.assertEqual(verdict, "CRASH")
        self.assertIn("EXC_CRASH", text)

    def test_crash_with_the_javascript_record_when_the_app_wrote_one(self):
        record = json.dumps({"message": "x is not a function", "stack": "at Foo", "route": "/onboarding"})
        verdict, text = self.build(closure=record, alive=False)
        self.assertEqual(verdict, "CRASH")
        self.assertIn("x is not a function", text)
        self.assertIn("/onboarding", text)
        self.assertNotIn("no JavaScript record", text)

    def test_incomplete_when_alive_but_the_run_never_ended(self):
        verdict, _ = self.build(progress=PROGRESS)
        self.assertEqual(verdict, "INCOMPLETE")

    def test_the_report_is_small_and_made_of_printable_text(self):
        verdict, text = self.build(log="line\x00\x1b[31m red\n" * 100000, alive=False)
        self.assertLessEqual(len(text.encode()), report.MAX_REPORT_BYTES)
        self.assertNotIn("\x00", text)
        self.assertNotIn("\x1b", text)


class VoiceProofTest(unittest.TestCase):
    PROOF = (
        "2026-11-25T18:01:00.000Z voice-proof: start, 2 clips\n"
        "2026-11-25T18:01:20.000Z voice-proof: faraj-2__83-1-3.wav expected 83:1-3 | found 83:1-83:3 at 6.1 s"
        " after 6 words | 7 readings, median 420 ms, max 610 ms | stopped at the answer | OK\n"
        "2026-11-25T18:01:40.000Z voice-proof: DONE right 1/1, wrong 0\n"
    )

    def build(self, voice):
        return report.build_report(PROGRESS + DONE, None, [], None, True, voice)

    def test_carries_the_passage_found_and_the_timings(self):
        verdict, text = self.build(self.PROOF)
        self.assertEqual(verdict, "OK")
        self.assertIn("  voice-proof: faraj-2__83-1-3.wav expected 83:1-3 | found 83:1-83:3 at 6.1 s", text)
        self.assertIn("voice-proof: DONE right 1/1", text)
        self.assertNotIn("NOT FINISHED", text)
        # Near the top: the step summary shows the first 40 lines.
        self.assertLess(text.splitlines().index("  voice-proof: DONE right 1/1, wrong 0"), 40)

    def test_says_when_it_did_not_run_or_did_not_finish(self):
        self.assertIn("Voice proof: not run", self.build(None)[1])
        self.assertIn("NOT FINISHED", self.build("voice-proof: start, 2 clips\n")[1])

    def test_keeps_only_its_own_lines_short_and_printable(self):
        _, text = self.build("other line\nvoice-proof: x\x1b[31m" + "y" * 1000 + "\n")
        self.assertNotIn("other line", text)
        self.assertNotIn("\x1b", text)
        self.assertNotIn("y" * 500, text)


class MemoryTest(unittest.TestCase):
    SAMPLES = (
        "2026-11-25T18:00:00.500Z 204800 210.5\n"
        "2026-11-25T18:00:02.500Z 409600\n"
        "garbage line\n"
        "2026-11-25T18:00:03.500Z 307200 330\n"
    )

    def build(self, memory):
        return report.build_report(PROGRESS + DONE, None, [], None, True, None, memory)

    def test_marks_each_step_with_the_memory_then_and_the_peak(self):
        _, text = self.build(self.SAMPLES)
        self.assertIn("peak 400 MB at 2026-11-25T18:00:02.500Z", text)
        self.assertIn("2026-11-25T18:00:00.500Z     210 MB", text)
        self.assertIn("2026-11-25T18:00:03.500Z     330 MB", text)
        self.assertNotIn("garbage", text)

    FLICKS = (
        "2026-11-25T18:00:01.000Z pager: done, page 11 of 11 shown\n"
        "2026-11-25T18:00:02.000Z pager: flicks start (30 back and forth, 450 ms apart), 13 pictures mounted (~25 MB)\n"
        "2026-11-25T18:00:04.000Z pager: flicks done, page 1, 5 pictures mounted (~10 MB)\n"
    )
    FLICK_SAMPLES = (
        "2026-11-25T18:00:01.500Z 204800 300\n"
        "2026-11-25T18:00:02.500Z 204800 340\n"
        "2026-11-25T18:00:03.000Z 204800 380\n"
        "2026-11-25T18:00:03.800Z 204800 330\n"
        "2026-11-25T18:00:04.500Z 204800 320\n"
    )

    def test_says_the_peak_during_the_fast_flicks_and_how_much_it_grew(self):
        _, text = report.build_report(PROGRESS + self.FLICKS + DONE, None, [], None, True, None, self.FLICK_SAMPLES)
        self.assertIn(
            "fast flicks: peak 380 MB at 2026-11-25T18:00:03.000Z, from 300 MB at their start (+80 MB), "
            "330 MB at their end",
            text,
        )

    def test_says_when_the_fast_flicks_never_ended(self):
        progress = PROGRESS + self.FLICKS.splitlines(keepends=True)[1]
        _, text = report.build_report(progress, None, [], None, False, None, self.FLICK_SAMPLES)
        self.assertIn("(+80 MB); they never ended", text)

    SWEEPS = (
        "2026-11-25T18:00:01.000Z first-day: the lake is there after 4200 ms\n"
        "2026-11-25T18:00:02.000Z first-day: thread sweeps start (4 back and forth, 16 ms a hizb)\n"
        "2026-11-25T18:00:04.000Z first-day: thread sweeps done, let go at hizb 40\n"
    )

    def test_says_the_peak_while_the_finger_runs_along_the_thread_of_the_first_day(self):
        # D152: the first launch plays the first day; the 3D works hardest on the thread.
        _, text = report.build_report(PROGRESS + self.SWEEPS + DONE, None, [], None, True, None, self.FLICK_SAMPLES)
        self.assertIn(
            "thread sweeps: peak 380 MB at 2026-11-25T18:00:03.000Z, from 300 MB at their start (+80 MB), "
            "330 MB at their end",
            text,
        )
        self.assertNotIn("fast flicks", text)

    def test_says_nothing_of_flicks_in_a_run_without_them(self):
        self.assertNotIn("fast flicks", self.build(self.SAMPLES)[1])

    def test_says_when_memory_was_not_sampled(self):
        self.assertNotIn("Memory of the app", self.build(None)[1])
        self.assertIn("no sample", self.build("nothing here\n")[1])


class CommandLineTest(unittest.TestCase):
    def test_prints_the_verdict_and_writes_the_report(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = pathlib.Path(tmp)
            (folder / "progress.txt").write_text(PROGRESS, encoding="utf-8")
            (folder / "Jannatuk-1.ips").write_text(IPS, encoding="utf-8")
            result = subprocess.run(
                [
                    sys.executable, str(HERE / "crash-report.py"),
                    "--progress", str(folder / "progress.txt"),
                    "--closure", str(folder / "missing.json"),
                    "--ips-dir", str(folder),
                    "--log", str(folder / "missing.log"),
                    "--alive", "0",
                    "--out", str(folder / "crash-report.txt"),
                ],
                capture_output=True,
                text=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.strip(), "CRASH")
            written = (folder / "crash-report.txt").read_text(encoding="utf-8")
            self.assertTrue(written.startswith("VERDICT: CRASH\n"))
            self.assertIn("EXC_CRASH", written)


class CurrentProcessTest(unittest.TestCase):
    """D69: the report shows the process the run launched, its crash report and why it ended."""

    PID = 61234

    def ips(self, pid):
        body = json.loads(IPS_BODY)
        body["pid"] = pid
        body["usedImages"] = [{"name": "Jannatuk"}, {"name": "libsystem_kernel.dylib"}] + [
            {"name": f"lib{n}.dylib"} for n in range(500)
        ]
        return IPS_HEADER + "\n" + json.dumps(body)

    def build(self, **overrides):
        arguments = dict(progress=PROGRESS, closure=None, ips=[], log=None, alive=False, pid=self.PID)
        arguments.update(overrides)
        return report.build_report(**arguments)

    def test_a_long_log_is_read_from_its_end_not_its_start(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp, "log.txt")
            old = "2026-11-29 16:27:10.349 Df Jannatuk[49709:59bc1] an older process\n" * 40_000
            new = "2026-11-29 16:40:37.001 Df Jannatuk[61234:7a] the run, just before it died\n"
            path.write_text(old + new, encoding="utf-8")
            self.assertGreater(path.stat().st_size, report.MAX_INPUT_BYTES)
            text = report.read_text(path, tail=True)
        self.assertIn("just before it died", text)

    def test_keeps_the_lines_of_the_runs_process_only(self):
        log = (
            "2026-11-29 16:27:10.349 Df Jannatuk[49709:59bc1] an older process\n"
            "2026-11-29 16:40:30.000 Df Jannatuk[61234:7a] pager settled\n"
            "2026-11-29 16:40:37.001 E  Jannatuk[61234:7b] the last line\n"
        )
        _, text = self.build(log=log)
        self.assertIn("Simulator log of the run's process (pid 61234, 2 lines", text)
        self.assertIn("the last line", text)
        self.assertNotIn("an older process", text)

    def test_says_when_the_log_holds_no_line_of_the_runs_process(self):
        log = "2026-11-29 16:27:10.349 Df Jannatuk[49709:59bc1] an older process\n"
        _, text = self.build(log=log)
        self.assertIn("NO line of the run's process (pid 61234); processes in the log: 49709", text)

    def test_puts_the_runs_crash_report_first_and_says_whose_each_is(self):
        _, text = self.build(ips=[self.ips(999), self.ips(self.PID)])
        self.assertIn("Crash reports (.ips): 2 (the run's process: pid 61234)", text)
        first = text.index(" report 1 (the run's process):")
        self.assertLess(first, text.index(" report 2 (ANOTHER process):"))
        self.assertIn("pid 61234", text)

    def test_carries_the_crash_reports_text_with_only_the_images_its_frames_name(self):
        _, text = self.build(ips=[self.ips(self.PID)])
        self.assertIn("Crash report 1, its text", text)
        self.assertIn('"faultingThread": 1', text)
        self.assertIn("libsystem_kernel.dylib", text)
        self.assertNotIn("lib499.dylib", text)
        self.assertLessEqual(len(text.encode()), report.MAX_REPORT_BYTES)

    def test_says_why_the_system_ended_the_process(self):
        sim = (
            "2026-11-29 16:40:37.500 Df runningboardd[300:9] [app<application.com.omazi.quran>:61234] termination reported by launchd (2, 9, 9)\n"
            "2026-11-29 16:40:37.600 Df SpringBoard[200:1] something unrelated\n"
            "2026-11-29 16:40:37.700 Df runningboardd[300:9] [app<application.com.omazi.quran>:61234] Now flagged as pending exit for reason: workspace client connection invalidated\n"
        )
        _, text = self.build(exits=[("exit-sim.txt", sim), ("exit-host.txt", None)])
        self.assertIn("Exit reasons (exit-sim.txt): 2 lines", text)
        self.assertIn("termination reported by launchd (2, 9, 9)", text)
        self.assertNotIn("something unrelated", text)
        self.assertIn("Exit reasons (exit-host.txt): not collected", text)

    def test_says_what_the_capture_looked_through(self):
        _, text = self.build(capture="pid 61234\nDiagnosticReports: (nothing newer than the run)\n")
        self.assertIn("Capture (what the crash hunt looked through):", text)
        self.assertIn("DiagnosticReports: (nothing newer than the run)", text)

    def test_the_command_line_takes_the_pid_the_exit_logs_and_the_capture(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = pathlib.Path(tmp)
            (folder / "progress.txt").write_text(PROGRESS, encoding="utf-8")
            (folder / "Jannatuk-1.ips").write_text(self.ips(self.PID), encoding="utf-8")
            (folder / "log.txt").write_text("2026-11-29 16:40:37.001 E  Jannatuk[61234:7b] last\n", encoding="utf-8")
            (folder / "exit-sim.txt").write_text("x [app<application.com.omazi.quran>:61234] exited, signal 11\n", encoding="utf-8")
            (folder / "capture.txt").write_text("pid 61234\n", encoding="utf-8")
            result = subprocess.run(
                [
                    sys.executable, str(HERE / "crash-report.py"),
                    "--progress", str(folder / "progress.txt"),
                    "--ips-dir", str(folder),
                    "--log", str(folder / "log.txt"),
                    "--alive", "0",
                    "--pid", str(self.PID),
                    "--exit-log", str(folder / "exit-sim.txt"),
                    "--exit-log", str(folder / "missing.txt"),
                    "--capture", str(folder / "capture.txt"),
                    "--out", str(folder / "crash-report.txt"),
                ],
                capture_output=True,
                text=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            written = (folder / "crash-report.txt").read_text(encoding="utf-8")
        self.assertIn(" report 1 (the run's process):", written)
        self.assertIn("exited, signal 11", written)
        self.assertIn("Exit reasons (missing.txt): not collected", written)
        self.assertIn("Simulator log of the run's process (pid 61234", written)


class UiThreadErrorTest(unittest.TestCase):
    """The errors the UI thread's guard caught (D71), from the app's session journal."""

    def journal(self, labels):
        crumbs = [{"at": 1, "kind": "native", "label": label} for label in labels]
        return json.dumps({"state": "foreground", "startedAt": 0, "lastAt": 1, "breadcrumbs": crumbs})

    def build(self, journal, alive=True, progress=PROGRESS + DONE):
        return report.build_report(progress, None, [], None, alive, journal=journal)

    def test_says_the_errors_caught_under_the_verdict_and_lists_them(self):
        caught = "ui-thread error caught (frame, 1x): ReferenceError: PROJECTED_PAGING is not defined"
        verdict, text = self.build(self.journal(["intro: settle 5 on page 3", caught]))
        self.assertEqual(verdict, "OK")
        head = text.splitlines()[:6]
        self.assertIn("UI-thread errors caught (D71): 1, the app lived on; see below", head)
        self.assertIn(f"  {caught}", text)
        self.assertIn("  native intro: settle 5 on page 3", text)
        _, died = self.build(self.journal([caught]), alive=False)
        self.assertIn("UI-thread errors caught (D71): 1, the app still died; see below", died)

    def test_says_when_none_was_caught_and_when_there_is_no_journal(self):
        _, text = self.build(self.journal(["intro: settle 5 on page 3"]))
        self.assertIn("UI-thread errors caught (D71): none", text)
        _, text = self.build(None)
        self.assertIn("Session journal: none", text)
        _, text = self.build("not json")
        self.assertIn("Session journal: present but unreadable", text)

    def test_finds_them_in_the_whole_device_log_too(self):
        line = "2026-11-29 20:43:43.300 E  Jannatuk[40368:59b5b] [com.facebook.react.log:javascript] [Jannatuk] UI thread error caught (frame, 1x): ReferenceError: PROJECTED_PAGING is not defined"
        log = line + "\n" + "2026-11-29 20:43:43.301 Df Jannatuk[40368:59caa] [com.apple.coremedia:] noise\n" * 500
        verdict, text = report.build_report(PROGRESS + DONE, None, [], log, True, pid=40368, journal=None)
        self.assertIn("UI-thread errors caught (D71): 1, the app lived on; see below", text)
        self.assertIn("ReferenceError: PROJECTED_PAGING is not defined", text.split("Session journal")[0])

    def test_the_command_line_takes_the_journal(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = pathlib.Path(tmp)
            (folder / "progress.txt").write_text(PROGRESS + DONE, encoding="utf-8")
            (folder / "last-session.json").write_text(
                self.journal(["ui-thread error caught (story clock, 2x): TypeError: x"]), encoding="utf-8"
            )
            result = subprocess.run(
                [
                    sys.executable, str(HERE / "crash-report.py"),
                    "--progress", str(folder / "progress.txt"),
                    "--journal", str(folder / "last-session.json"),
                    "--alive", "1",
                    "--out", str(folder / "crash-report.txt"),
                ],
                capture_output=True,
                text=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            written = (folder / "crash-report.txt").read_text(encoding="utf-8")
        self.assertIn("ui-thread error caught (story clock, 2x): TypeError: x", written)


class PublishTest(unittest.TestCase):
    def run_publish(self, files):
        png = load("screens_tests", "test_screens.py").png  # the picture helper lives with its tests

        with tempfile.TemporaryDirectory() as tmp:
            incoming = pathlib.Path(tmp, "in")
            incoming.mkdir()
            (incoming / "intro-01-terre-fr-clair.png").write_bytes(png())
            for name, data in files.items():
                (incoming / name).write_bytes(data)
            out = pathlib.Path(tmp, "out")
            result = subprocess.run(
                [sys.executable, str(HERE / "publish-screens.py"), str(incoming), str(out), "--run", "1", "--sha", "abcdef1"],
                capture_output=True,
                text=True,
            )
            kept = sorted(p.name for p in out.glob("*")) if out.exists() else []
            readme = (out / "README.md").read_text(encoding="utf-8") if (out / "README.md").exists() else ""
            body = (out / "crash-report.txt").read_text(encoding="utf-8") if (out / "crash-report.txt").exists() else None
            return result, kept, readme, body

    def test_keeps_the_report_when_it_is_text_in_the_expected_shape_and_says_the_verdict(self):
        good = b"VERDICT: CRASH\nProcess alive: no\n\x1b[31mred\x00\n"
        result, kept, readme, body = self.run_publish({"crash-report.txt": good})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("crash-report.txt", kept)
        self.assertIn("CRASH", readme)
        self.assertNotIn("\x1b", body)
        self.assertNotIn("\x00", body)

    def test_refuses_a_report_that_is_not_text_or_too_big_or_not_in_shape(self):
        for bad in (b"\xff\xfe\x00binary", b"VERDICT: OK\n" + b"x" * 400_000, b"hello\n", b"VERDICT: <script>\n"):
            result, kept, readme, body = self.run_publish({"crash-report.txt": bad})
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertNotIn("crash-report.txt", kept, bad[:20])
            self.assertIsNone(body)

    def test_does_not_keep_the_other_files_of_the_crash_hunt(self):
        result, kept, _, _ = self.run_publish(
            {"simulator-log.txt": b"secret?", "Jannatuk-1.ips": b"{}", "auto-run-progress.txt": b"x"}
        )
        self.assertEqual(kept, ["README.md", "intro-01-terre-fr-clair.png"])


if __name__ == "__main__":
    sys.path.insert(0, str(HERE))
    unittest.main()
