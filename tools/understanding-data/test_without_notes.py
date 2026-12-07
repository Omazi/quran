"""Tests of without_notes.py (D130): python3 -I -m unittest discover tools/understanding-data

The cases are short excerpts of the files of the Release `data-ibn-kathir-ar-v1`, shared with the
app's test (src/domain/understanding/__fixtures__/editor-notes-cases.json): both rules must agree.
"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import without_notes as wn  # noqa: E402

FIXTURE = Path(__file__).resolve().parents[2] / "src" / "domain" / "understanding" / "__fixtures__" / "editor-notes-cases.json"
CASES = [(case["source"], case["expected"]) for case in json.loads(FIXTURE.read_text(encoding="utf-8"))["cases"]]


class RuleTest(unittest.TestCase):
    def test_same_cases_as_the_app(self):
        for source, expected in CASES:
            with self.subTest(source=source):
                self.assertEqual(wn.without_editor_notes(source), expected)
                self.assertEqual(wn.without_editor_notes(expected), expected)

    def test_counts_the_notes_and_the_last_resort(self):
        report = wn.Tally()
        wn.without_editor_notes("أ ¬ب¥ ج (¬ د) هـ ¬و", report)
        self.assertEqual((report.notes, report.stray_signs, report.unclosed), (2, 1, 1))


class FilesTest(unittest.TestCase):
    def test_writes_files_without_notes_with_their_digests_and_checks_them(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, out = Path(tmp, "v1"), Path(tmp, "v2")
            source.mkdir()
            for surah in range(1, 115):
                verses = [["أ ¬ب¥ ج"], []] if surah == 2 else [["د"]]
                content = {"edition": "ibn-kathir-ar", "surah": surah, "verses": verses}
                Path(source, f"{surah:03d}.json").write_text(json.dumps(content, ensure_ascii=False), encoding="utf-8")
            report = wn.write_release(source, out)
            written = json.loads(Path(out, "002.json").read_text(encoding="utf-8"))
            self.assertEqual(written["verses"], [["أ ج"], []])
            sums = Path(out, "SHA256SUMS").read_text(encoding="utf-8").splitlines()
            self.assertEqual(len(sums), 114)
            self.assertEqual(sums[1].split("  ")[1], "002.json")
            self.assertEqual(report["surahs"][1]["notes"], 1)
            self.assertEqual(wn.check_release(source, out), [])
            Path(out, "003.json").write_text(Path(source, "002.json").read_text(encoding="utf-8"), encoding="utf-8")
            self.assertNotEqual(wn.check_release(source, out), [])


if __name__ == "__main__":
    unittest.main()
