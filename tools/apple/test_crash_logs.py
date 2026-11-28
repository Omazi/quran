"""Tests of tools/apple/crash-logs.py: the TestFlight crash reports, downloaded without a name or an e-mail.

    python3 -m unittest discover -s tools/apple -p "test_*.py"
"""

from __future__ import annotations

import contextlib
import importlib
import io
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import asc  # noqa: E402

crash_logs = importlib.import_module("crash-logs")

BUNDLE = "com.example.app"


class FakeConnect:
    """App Store Connect as the script sees it: one app, two crash submissions, their logs."""

    def __init__(self, submissions: list[dict] | None = None) -> None:
        self.paths: list[str] = []
        self.submissions = submissions if submissions is not None else [
            {
                "id": "S2",
                "attributes": {
                    "createdDate": "2026-11-27T22:58:01.000Z",
                    "deviceModel": "iPhone14,5",
                    "osVersion": "26.1",
                    "appUptimeInMilliseconds": 95000,
                    "comment": "Sur l'accueil",
                    "email": "someone@example.com",
                    "buildBundleId": BUNDLE,
                },
            },
            {"id": "S1", "attributes": {"createdDate": "2026-11-25T10:00:00.000Z", "email": "x@example.com"}},
        ]

    def call(self, method: str, path: str, body: dict | None = None, accept: tuple[int, ...] = ()) -> dict:
        self.paths.append(path)
        if path.startswith("/apps?filter[bundleId]="):
            return {"data": [{"id": "APP1", "attributes": {"bundleId": BUNDLE}}]}
        if path.startswith("/betaFeedbackCrashSubmissions/") and path.endswith("/crashLog"):
            submission = path.split("/")[2]
            return {"data": {"id": f"L-{submission}", "attributes": {"logText": f"Exception Type: EXC_{submission}"}}}
        raise AssertionError(f"unexpected call {path}")

    def all(self, path: str) -> list[dict]:
        self.paths.append(path)
        if path.startswith("/apps/APP1/betaFeedbackCrashSubmissions"):
            return self.submissions
        raise AssertionError(f"unexpected list {path}")


class CrashLogsTest(unittest.TestCase):
    def run_script(self, connect: FakeConnect, folder: Path, limit: int = 10) -> str:
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = crash_logs.download(connect, BUNDLE, folder, limit)
        self.assertEqual(code, 0)
        return out.getvalue()

    def test_writes_each_log_and_its_details_newest_first(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            self.run_script(FakeConnect(), folder)
            names = sorted(path.name for path in folder.iterdir())
            self.assertEqual(
                names,
                [
                    "2026-11-25T10-00-00-S1.crash",
                    "2026-11-25T10-00-00-S1.json",
                    "2026-11-27T22-58-01-S2.crash",
                    "2026-11-27T22-58-01-S2.json",
                ],
            )
            self.assertEqual((folder / "2026-11-27T22-58-01-S2.crash").read_text(), "Exception Type: EXC_S2")
            details = (folder / "2026-11-27T22-58-01-S2.json").read_text()
            self.assertIn("iPhone14,5", details)
            self.assertNotIn("Sur l'accueil", details)

    def test_never_keeps_or_prints_an_email_or_a_comment(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            printed = self.run_script(FakeConnect(), folder)
            everything = printed + "".join(path.read_text() for path in folder.iterdir())
            self.assertNotIn("@example.com", everything)
            # The log and the artifact of a public repository show only what identifies no one.
            self.assertNotIn("Sur l'accueil", everything)
            self.assertIn("2026-11-27T22:58:01.000Z iPhone14,5 iOS 26.1", printed)

    def test_asks_for_the_newest_first_and_no_more_than_the_limit(self) -> None:
        connect = FakeConnect()
        with tempfile.TemporaryDirectory() as tmp:
            self.run_script(connect, Path(tmp), limit=1)
        listing = next(path for path in connect.paths if "betaFeedbackCrashSubmissions?" in path)
        self.assertIn("sort=-createdDate", listing)
        self.assertEqual(sum(1 for path in connect.paths if path.endswith("/crashLog")), 1)

    def test_says_plainly_when_there_is_none(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            printed = self.run_script(FakeConnect(submissions=[]), Path(tmp))
        self.assertIn("No crash report was shared through TestFlight", printed)

    def test_refuses_an_unknown_app(self) -> None:
        class NoApp(FakeConnect):
            def call(self, method, path, body=None, accept=()):
                return {"data": []}

        with tempfile.TemporaryDirectory() as tmp, self.assertRaises(asc.AppleError):
            crash_logs.download(NoApp(), BUNDLE, Path(tmp), 10)


if __name__ == "__main__":
    unittest.main()
