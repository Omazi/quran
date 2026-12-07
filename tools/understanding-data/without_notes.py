"""Ibn Kathir without the notes of his modern editor (D130): writes, from the 114 files of the
Release `data-ibn-kathir-ar-v1`, the same files without the editor's notes, for a later Release.

    python3 -I tools/understanding-data/without_notes.py <v1 folder> <out folder>
    python3 -I tools/understanding-data/without_notes.py <v1 folder> <out folder> --check

The first writes `<out>/001.json` … `114.json` (the compact format of build.py), `meta.json`,
`SHA256SUMS` (the digests the app must carry for the new files, ibn-kathir-release.ts),
`report.json` and `report.md` (notes taken out per surah, sizes before and after, the cases of the
rule of last resort). `--check` writes nothing: it checks that no sign of a note, call or markup is
left in the written files, and that each text is, character for character, the text of v1 with
the notes taken out by the rule below.

The rule is the app's (src/domain/understanding/editor-notes.ts, which says it in full): keep both
in step. The app applies it when it reads any file, so that phones holding files of v1 never show a
note; on these files it changes nothing.

Nothing is published here: the Release, and the app's address and digests, are the coordinator's.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

EDITION = "ibn-kathir-ar"
NOTE_OPEN = "¬"
NOTE_CLOSE = "¥"
LINE_BREAK = "\r\n"
OMISSION = "[…]"

BREAK_TAG = re.compile(r"(?:[ \t]|&nbsp;)*<br\s*/?>(?:[ \t]|&nbsp;)*", re.IGNORECASE)
NBSP_RUN = re.compile(r"[ \t]*(?:&nbsp;[ \t]*)+", re.IGNORECASE)
CLOSING = set(".,،؛;:!?؟)]}»\"\r\n")
TRAILING_SPACES = re.compile(r"[ \t]+$")
NOT_A_CALL_AFTER = {"رقم", "الآية", "آية"}
QUICK = re.compile(r"[¬¥&<*]|\(\d{1,2}\)")
LEFT_OVER = re.compile(r"[¬¥]|<br|&nbsp;|\[\*\]|\(\*\)")


@dataclass
class Tally:
    """What the rule took out, for the report."""

    notes: int = 0
    stray_signs: int = 0
    unclosed: int = 0
    closes_without_open: int = 0
    calls: int = 0
    last_resort_chars: int = 0
    last_resort: list[dict] = field(default_factory=list)
    calls_seen: list[str] = field(default_factory=list)


def without_markup(text: str) -> str:
    return NBSP_RUN.sub(" ", BREAK_TAG.sub(LINE_BREAK, text))


def without_notes(text: str, tally: Tally) -> str:
    kept: list[str] = []
    state = {"last_cut": 0}

    def joined() -> str:
        return "".join(kept)

    def seam(resume: int) -> int:
        following = text[resume : resume + 1]
        current = joined()
        if following == "" or following in CLOSING:
            current = TRAILING_SPACES.sub("", current)
        elif current == "" or current[-1] in " \t\n([":
            while resume < len(text) and text[resume] in " \t":
                resume += 1
        kept[:] = [current]
        state["last_cut"] = len(current)
        return resume

    def mark_omission() -> None:
        current = joined()
        if current and current[-1] not in " \t\n":
            current += " "
        kept[:] = [current + OMISSION]

    at = 0
    while at < len(text):
        character = text[at]
        if character == NOTE_OPEN:
            after = text[at + 1 : at + 2]
            if after == ")" and joined().endswith("("):
                kept[:] = [joined()[:-1]]
                tally.stray_signs += 1
                at = seam(at + 2)
            elif after in (" ", ")"):
                tally.stray_signs += 1
                at = seam(at + 1)
            else:
                end = at + 1
                while end < len(text) and text[end] not in (NOTE_OPEN, NOTE_CLOSE):
                    end += 1
                tally.notes += 1
                closed = end < len(text) and text[end] == NOTE_CLOSE
                if not closed:
                    tally.unclosed += 1
                    tally.last_resort_chars += end - at
                    ending = "the next note" if end < len(text) else "the end of the text"
                    tally.last_resort.append({"kind": f"note left open, ended at {ending}", "hidden": text[at:end]})
                if closed:
                    at = seam(end + 1)
                else:
                    kept[:] = [TRAILING_SPACES.sub("", joined())]
                    mark_omission()
                    resume = end_of_dependent_sentence(text, end) if end < len(text) else end
                    tally.last_resort_chars += resume - end
                    tally.last_resort[-1]["hidden"] = text[at:resume]
                    at = seam(resume)
        elif character == NOTE_CLOSE:
            current = joined()
            start = max(current.rfind("\n") + 1, state["last_cut"])
            tally.closes_without_open += 1
            tally.last_resort_chars += len(current) - start
            tally.last_resort.append({"kind": "closing sign without an opening one", "hidden": current[start:]})
            kept[:] = [current[:start]]
            mark_omission()
            at = seam(at + 1)
        else:
            kept.append(character)
            at += 1
    return joined()


SENTENCE_END = set(".؟!?\r\n{")


def end_of_dependent_sentence(text: str, start: int) -> int:
    """Where the sentence after a hidden passage ends (see editor-notes.ts): skipped notes included."""
    in_note = False
    for at in range(start, len(text)):
        character = text[at]
        if character == NOTE_OPEN:
            in_note = True
        elif character == NOTE_CLOSE:
            in_note = False
        elif not in_note and character in SENTENCE_END:
            return at
    return len(text)


def _calls() -> list[tuple[re.Pattern[str], object]]:
    def word_call(match: re.Match[str]) -> str:
        edge, word = match.group(1), match.group(2)
        return match.group(0) if word in NOT_A_CALL_AFTER else edge + word

    return [
        (re.compile(r"([\])\"])[ \t]*\(\d{1,2}\)"), lambda m: m.group(1)),
        (re.compile(r"(^|\n)[ \t]*\(\d{1,2}\)[ \t]+(?=[\[(])"), lambda m: m.group(1)),
        (re.compile(r"(^|[ \t])([ء-غـ-ي]+) \(\d{1,2}\)(?=[.،؛:]|\r|\n|$)"), word_call),
        (re.compile(r"(^|\n)[ \t]*(?:\[\*\]|\(\*\))[ \t]*"), lambda m: m.group(1)),
        (re.compile(r"[ \t]*(?:\[\*\]|\(\*\))"), lambda m: ""),
    ]


CALLS = _calls()


def inside_braces(text: str) -> list[bool]:
    inside, depth = [], 0
    for character in text:
        if character == "{":
            depth += 1
        inside.append(depth > 0)
        if character == "}":
            depth = max(0, depth - 1)
    return inside


def without_note_calls(text: str, tally: Tally) -> str:
    current = text
    while True:
        following = current
        for pattern, keep in CALLS:
            braces = inside_braces(following)

            def replace(match: re.Match[str]) -> str:
                kept = keep(match)
                if kept == match.group(0) or braces[match.start() + len(kept)]:
                    return match.group(0)
                tally.calls += 1
                tally.calls_seen.append(match.group(0).strip())
                return kept

            following = pattern.sub(replace, following)
        if following == current:
            return current
        current = following


def without_editor_notes(text: str, tally: Tally | None = None) -> str:
    """The text without the editor's notes, their calls and the web markup (D130)."""
    if not QUICK.search(text):
        return text
    tally = tally if tally is not None else Tally()
    return without_note_calls(without_notes(without_markup(text), tally), tally)


def read_surah(folder: Path, surah: int) -> dict:
    content = json.loads((folder / f"{surah:03d}.json").read_text(encoding="utf-8"))
    if content.get("edition") != EDITION or content.get("surah") != surah:
        raise SystemExit(f"{folder}/{surah:03d}.json is not surah {surah} of {EDITION}")
    return content


def cleaned(content: dict, tally: Tally) -> list[list[str]]:
    verses = []
    for line in content["verses"]:
        if not line:
            verses.append([])
            continue
        if len(line) != 1:
            raise SystemExit(f"Surah {content['surah']}: a verse of Ibn Kathir has notes of its own")
        known = len(tally.last_resort)
        verses.append([without_editor_notes(line[0], tally)])
        for case in tally.last_resort[known:]:
            case["verse"] = len(verses)
    return verses


def compact(edition_surah: int, verses: list[list[str]]) -> bytes:
    content = {"edition": EDITION, "surah": edition_surah, "verses": verses}
    return json.dumps(content, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def write_release(source: Path, out: Path) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    surahs, sums, total = [], [], Tally()
    for surah in range(1, 115):
        content = read_surah(source, surah)
        tally = Tally()
        data = compact(surah, cleaned(content, tally))
        (out / f"{surah:03d}.json").write_bytes(data)
        sums.append(f"{hashlib.sha256(data).hexdigest()}  {surah:03d}.json")
        before = (source / f"{surah:03d}.json").stat().st_size
        surahs.append(
            {
                "surah": surah,
                "notes": tally.notes,
                "calls": tally.calls,
                "bytesBefore": before,
                "bytesAfter": len(data),
                "lastResort": tally.last_resort,
            }
        )
        for name in ("notes", "stray_signs", "unclosed", "closes_without_open", "calls", "last_resort_chars"):
            setattr(total, name, getattr(total, name) + getattr(tally, name))
        total.calls_seen += tally.calls_seen
    (out / "meta.json").write_text(json.dumps({"edition": EDITION, "version": None}) + "\n", encoding="utf-8")
    (out / "SHA256SUMS").write_text("\n".join(sums) + "\n", encoding="utf-8")
    report = {
        "edition": EDITION,
        "rule": "src/domain/understanding/editor-notes.ts (D130)",
        "notes": total.notes,
        "calls": total.calls,
        "straySigns": total.stray_signs,
        "unclosedNotes": total.unclosed,
        "closesWithoutOpen": total.closes_without_open,
        "lastResortChars": total.last_resort_chars,
        "bytesBefore": sum(entry["bytesBefore"] for entry in surahs),
        "bytesAfter": sum(entry["bytesAfter"] for entry in surahs),
        "callsTakenOut": sorted(set(total.calls_seen)),
        "surahs": surahs,
    }
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (out / "report.md").write_text(report_text(report), encoding="utf-8")
    return report


def report_text(report: dict) -> str:
    lines = [
        "# Ibn Kathir sans les notes de l'éditeur (D130)",
        "",
        f"- Notes retirées : {report['notes']} ; appels de note : {report['calls']}",
        f"- Signes isolés : {report['straySigns']} ; notes non fermées : {report['unclosedNotes']} ;"
        f" fermetures sans ouverture : {report['closesWithoutOpen']}",
        f"- Caractères cachés par la règle de secours : {report['lastResortChars']}",
        f"- Taille : {report['bytesBefore']} octets avant, {report['bytesAfter']} après",
        "",
        "| Sourate | Notes | Appels | Octets avant | Octets après |",
        "| ------- | ----- | ------ | ------------ | ------------ |",
    ]
    for entry in report["surahs"]:
        lines.append(
            f"| {entry['surah']} | {entry['notes']} | {entry['calls']} | {entry['bytesBefore']} | {entry['bytesAfter']} |"
        )
    lines += ["", "## Règle de secours", ""]
    for entry in report["surahs"]:
        for case in entry["lastResort"]:
            lines.append(
                f"- {entry['surah']}:{case['verse']} : {case['kind']} ({len(case['hidden'])} caractères cachés)"
            )
    return "\n".join(lines) + "\n"


def check_release(source: Path, out: Path) -> list[str]:
    """The problems of the written files; empty when they are right."""
    problems = []
    sums = {}
    sums_file = out / "SHA256SUMS"
    if sums_file.exists():
        for row in sums_file.read_text(encoding="utf-8").splitlines():
            digest, name = row.split("  ")
            sums[name] = digest
    for surah in range(1, 115):
        name = f"{surah:03d}.json"
        try:
            written = read_surah(out, surah)
        except (OSError, ValueError, SystemExit) as error:
            problems.append(f"{name}: {error}")
            continue
        if hashlib.sha256((out / name).read_bytes()).hexdigest() != sums.get(name):
            problems.append(f"{name}: SHA-256 differs from SHA256SUMS")
        expected = cleaned(read_surah(source, surah), Tally())
        if written["verses"] != expected:
            problems.append(f"{name}: not the text of v1 without its notes")
        for index, line in enumerate(written["verses"], start=1):
            for text in line:
                if LEFT_OVER.search(text):
                    problems.append(f"{surah}:{index}: a sign is left ({LEFT_OVER.search(text).group(0)})")
                if without_editor_notes(text) != text:
                    problems.append(f"{surah}:{index}: the rule would still change the text")
    return problems


def main(argv: list[str]) -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path, help="the 114 files of data-ibn-kathir-ar-v1")
    parser.add_argument("out", type=Path, help="where to write the files without notes")
    parser.add_argument("--check", action="store_true", help="check the written files, write nothing")
    args = parser.parse_args(argv)
    if args.check:
        problems = check_release(args.source, args.out)
        for problem in problems:
            print(problem)
        print(f"{len(problems)} problem(s)")
        raise SystemExit(1 if problems else 0)
    report = write_release(args.source, args.out)
    print(
        f"{report['notes']} notes and {report['calls']} calls taken out; "
        f"{report['bytesBefore'] / 1e6:.2f} MB -> {report['bytesAfter'] / 1e6:.2f} MB; "
        f"last resort: {report['lastResortChars']} characters hidden"
    )


if __name__ == "__main__":
    main(sys.argv[1:])
