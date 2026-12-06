"""Tests of the wait for the app's word. Run: python3 -m unittest tools/ci/test_wait_screen.py"""

import importlib.util
import pathlib
import tempfile
import threading
import time
import unittest

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("wait_screen", HERE / "wait-screen.py")
wait_screen = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wait_screen)


class WaitTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.state = pathlib.Path(self.folder.name, "screen-check-state.txt")

    def tearDown(self):
        self.folder.cleanup()

    def later(self, seconds, text):
        def write():
            time.sleep(seconds)
            with self.state.open("a", encoding="utf-8") as file:
                file.write(text)

        thread = threading.Thread(target=write, daemon=True)
        thread.start()
        return thread

    def test_returns_as_soon_as_the_app_says_the_word(self):
        self.state.write_text("launch\n", encoding="utf-8")
        self.later(0.4, "rest 5230 ms\n")
        start = time.monotonic()
        seen = wait_screen.wait(self.state, "rest", timeout=10, settle=0, poll=0.05)
        self.assertTrue(seen.found)
        self.assertEqual(seen.line, "rest 5230 ms")
        self.assertLess(time.monotonic() - start, 3)

    def test_waits_for_its_own_word_only(self):
        # A moment's picture must not be taken at « rest », nor a rest's at another line.
        self.state.write_text("launch\nrest 100 ms\n", encoding="utf-8")
        self.later(0.3, "moment first-water 9000 ms\n")
        seen = wait_screen.wait(self.state, "moment", timeout=10, settle=0, poll=0.05)
        self.assertTrue(seen.found)
        self.assertEqual(seen.line, "moment first-water 9000 ms")
        # « restless » is not « rest ».
        self.state.write_text("launch\nrestless\n", encoding="utf-8")
        self.assertFalse(wait_screen.wait(self.state, "rest", timeout=0.3, settle=0, poll=0.05).found)

    def test_gives_up_at_the_timeout_and_says_so(self):
        self.state.write_text("launch\n", encoding="utf-8")
        start = time.monotonic()
        seen = wait_screen.wait(self.state, "rest", timeout=0.4, settle=5, poll=0.05)
        self.assertFalse(seen.found)
        self.assertGreaterEqual(time.monotonic() - start, 0.4)
        # No settle after a word that never came: the time is already spent.
        self.assertLess(time.monotonic() - start, 2)

    def test_a_file_that_is_not_there_yet_is_not_an_error(self):
        self.later(0.3, "launch\nrest 1 ms\n")
        self.assertTrue(wait_screen.wait(self.state, "rest", timeout=5, settle=0, poll=0.05).found)
        missing = pathlib.Path(self.folder.name, "nothing.txt")
        self.assertFalse(wait_screen.wait(missing, "rest", timeout=0.2, settle=0, poll=0.05).found)

    def test_lets_the_screen_settle_after_the_word(self):
        self.state.write_text("rest 1 ms\n", encoding="utf-8")
        start = time.monotonic()
        wait_screen.wait(self.state, "rest", timeout=5, settle=0.3, poll=0.05)
        self.assertGreaterEqual(time.monotonic() - start, 0.3)

    def test_the_command_never_fails_the_check(self):
        self.state.write_text("launch\n", encoding="utf-8")
        self.assertEqual(wait_screen.main([str(self.state), "rest", "0"]), 0)
        self.assertEqual(wait_screen.main([str(self.state), "rest", "not-a-number"]), 0)
        self.assertEqual(wait_screen.main([]), 0)


if __name__ == "__main__":
    unittest.main()
