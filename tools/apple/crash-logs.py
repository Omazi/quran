"""Downloads the crash reports testers shared through TestFlight (D52).

    python3 tools/apple/crash-logs.py --bundle com.omazi.quran --out "$RUNNER_TEMP/crashes" [--limit 20]

When the app crashes, TestFlight offers the tester to share it with the developer; what is shared
lands in App Store Connect ("beta feedback crash submissions", API 4.0). For each one, newest
first, this writes `<date>-<id>.crash` (the crash log as Apple gives it) and `<date>-<id>.json`
(the device, the system, how long the app had run), never the tester's e-mail, name or comment
(the tester knows what they wrote). The job's log, public on a public repository, shows only the date, the device
model and the system of each report. Memory kills (jetsam) and watchdog ends are not crash
reports: Apple does not collect them here (docs/BUILD.md, "Diagnostic d'une fermeture").

Reads APPLE_KEY_ID, APPLE_ISSUER_ID and APP_STORE_CONNECT_API_KEY (asc.py). Standard library only.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from asc import AppleError, Connect, fail

# What could name the tester, or that they wrote themselves: never written, never printed. The
# artifact of a run on a public repository can be downloaded by anyone signed in to GitHub.
PERSONAL = ("email", "name", "firstName", "lastName", "comment")


def file_stem(created: str, identifier: str) -> str:
    """A name for the files of one report: its date, then its id, with nothing a path could misread."""
    day = re.sub(r"[^0-9T]", "-", created[:19]) or "undated"
    return f"{day}-{re.sub(r'[^A-Za-z0-9_-]', '', identifier)[:64]}"


def download(connect, bundle: str, out: Path, limit: int) -> int:
    apps = [a for a in connect.call("GET", f"/apps?filter[bundleId]={bundle}&limit=5").get("data", []) if a.get("attributes", {}).get("bundleId") == bundle]
    if len(apps) != 1:
        raise AppleError(f"No single app with the identifier {bundle} in App Store Connect.")
    app_id = apps[0]["id"]
    submissions = connect.all(f"/apps/{app_id}/betaFeedbackCrashSubmissions?sort=-createdDate&limit={min(limit, 200)}")[:limit]
    out.mkdir(parents=True, exist_ok=True)
    if not submissions:
        print("No crash report was shared through TestFlight for this app.")
        return 0
    print(f"{len(submissions)} crash report(s), newest first:")
    for submission in submissions:
        attributes = {k: v for k, v in submission.get("attributes", {}).items() if k not in PERSONAL}
        created = str(attributes.get("createdDate", ""))
        stem = file_stem(created, str(submission.get("id", "")))
        log = connect.call("GET", f"/betaFeedbackCrashSubmissions/{submission['id']}/crashLog", accept=(404,))
        text = log.get("data", {}).get("attributes", {}).get("logText") if "error" not in log else None
        (out / f"{stem}.crash").write_text(text or "(Apple gave no crash log for this report.)")
        (out / f"{stem}.json").write_text(json.dumps({"id": submission.get("id"), **attributes}, indent=2, ensure_ascii=False))
        print(f"  {created} {attributes.get('deviceModel', '?')} iOS {attributes.get('osVersion', '?')}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--bundle", required=True)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--limit", type=int, default=20)
    args = parser.parse_args()
    try:
        return download(Connect(), args.bundle, args.out, max(1, args.limit))
    except AppleError as error:
        return fail(error)


if __name__ == "__main__":
    sys.exit(main())
