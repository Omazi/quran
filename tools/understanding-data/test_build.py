"""Tests of build.py on made-up inputs ([FIXTURE]): python3 -I -m unittest discover tools/understanding-data"""

import json
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

COUNTS = [3, 2]


class QuranEncTest(unittest.TestCase):
    def write(self, folder: Path, surah: int, rows: list[dict]) -> None:
        (folder / f"{surah:03d}.json").write_text(json.dumps({"result": rows}), encoding="utf-8")

    def row(self, sura: int, aya: int, translation: str, footnotes: str = "") -> dict:
        return {"id": "x", "sura": str(sura), "aya": str(aya), "arabic_text": "-", "translation": translation, "footnotes": footnotes}

    def test_copies_each_text_and_note_untouched(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            self.write(folder, 1, [self.row(1, 1, " [FIXTURE] a « b » "), self.row(1, 2, "c", "[1] note"), self.row(1, 3, "")])
            self.write(folder, 2, [self.row(2, 1, "d"), self.row(2, 2, "e")])
            surahs = build.from_quranenc(folder, COUNTS)
        self.assertEqual(surahs, [[[" [FIXTURE] a « b » "], ["c", "[1] note"], []], [["d"], ["e"]]])

    def test_refuses_a_verse_out_of_place_or_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            self.write(folder, 1, [self.row(1, 1, "a"), self.row(1, 3, "b"), self.row(1, 2, "c")])
            self.write(folder, 2, [self.row(2, 1, "d"), self.row(2, 2, "e")])
            with self.assertRaises(SystemExit):
                build.from_quranenc(folder, COUNTS)
            self.write(folder, 1, [self.row(1, 1, "a")])
            with self.assertRaises(SystemExit):
                build.from_quranenc(folder, COUNTS)


class TafsirCenterTest(unittest.TestCase):
    def database(self, folder: Path, rows: list[tuple]) -> Path:
        path = folder / "quran.db"
        connection = sqlite3.connect(path)
        connection.execute("CREATE TABLE tafsir_katheer (sura INTEGER, aya INTEGER, tafsir TEXT)")
        connection.executemany("INSERT INTO tafsir_katheer VALUES (?, ?, ?)", rows)
        connection.commit()
        connection.close()
        return path

    def test_reads_ibn_kathir_untouched_and_leaves_silent_verses_empty(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self.database(Path(tmp), [(1, 1, "[FIXTURE] تفسير"), (1, 3, ""), (2, 2, "نص\nثان")])
            surahs = build.from_tafsir_center(path, COUNTS, None)
        self.assertEqual(surahs, [[["[FIXTURE] تفسير"], [], []], [[], ["نص\nثان"]]])

    def test_refuses_another_file_than_the_published_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self.database(Path(tmp), [])
            with self.assertRaises(SystemExit):
                build.from_tafsir_center(path, COUNTS, build.TAFSIR_CENTER_SHA256)

    def test_refuses_a_verse_that_does_not_exist_or_twice(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(SystemExit):
                build.from_tafsir_center(self.database(Path(tmp), [(1, 4, "x")]), COUNTS, None)
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(SystemExit):
                build.from_tafsir_center(self.database(Path(tmp), [(1, 1, "x"), (1, 1, "y")]), COUNTS, None)


class OutputTest(unittest.TestCase):
    def test_writes_compact_files_and_the_index(self):
        with tempfile.TemporaryDirectory() as tmp:
            out, index = Path(tmp) / "out", Path(tmp) / "index.ts"
            surahs = [[["[FIXTURE] a"]] for _ in range(114)]
            build.write_edition("rashid-fr", "1.0.3", surahs, out)
            sizes = build.write_index(out, index)
            first = json.loads((out / "rashid-fr" / "001.json").read_text(encoding="utf-8"))
            self.assertEqual(first, {"edition": "rashid-fr", "surah": 1, "verses": [["[FIXTURE] a"]]})
            self.assertEqual([edition for edition, _ in sizes], ["rashid-fr"])
            code = index.read_text(encoding="utf-8")
            # A single-quoted string, as prettier writes it: the generated file passes its check.
            self.assertIn("version: '1.0.3',", code)
            self.assertEqual(code.count("require('../../../assets/understanding/rashid-fr/"), 114)

    def test_knows_the_french_meaning_chosen_on_3_december_2026(self):
        # Owner, 3 December 2026: Rashid Maach (QuranEnc french_rashid), in place of Hamidullah.
        self.assertIn("rashid-fr", build.EDITIONS)
        with tempfile.TemporaryDirectory() as tmp:
            build.write_edition("rashid-fr", "1.0.3", [[["[FIXTURE] a"]] for _ in range(114)], Path(tmp))
            meta = json.loads((Path(tmp) / "rashid-fr" / "meta.json").read_text(encoding="utf-8"))
        self.assertEqual(meta, {"edition": "rashid-fr", "version": "1.0.3"})

    def test_writes_a_version_with_a_quote_safely(self):
        self.assertEqual(build.ts_string("1.0'3\\"), "'1.0\\'3\\\\'")

    def test_refuses_an_edition_nobody_chose(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(SystemExit):
                build.write_edition("other", None, [], Path(tmp))


if __name__ == "__main__":
    unittest.main()
