"""Waits for the app to say that its screen can be photographed (the iOS check, D117).

    python3 tools/ci/wait-screen.py <state file> <word> <timeout in seconds>

The check's build writes one line in `screen-check-state.txt`, in its own folder, when the home
screen is at rest (`rest ...`) or held at the heart of a moment (`moment first-water ...`):
src/features/screen-check/rest-signal.tsx. This waits for a line that starts with the word, then a
moment more for the screen to settle (the garden's fade, the glass), and returns. If the word
never comes it returns at the timeout: the picture is taken anyway, and the log says so. It never
fails the check: a picture that cannot wait for its word is a finding, not a stop.
"""

import pathlib
import sys
import time
from typing import NamedTuple

# After the word, before the picture: the 3D garden has taken the picture's place (200 ms), the
# system's glass and the screenshot's own latency.
SETTLE_SECONDS = 1.0
POLL_SECONDS = 0.25


class Seen(NamedTuple):
    found: bool
    line: str
    seconds: float


def _line_with(path: pathlib.Path, word: str) -> str | None:
    try:
        text = path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None
    for line in text.splitlines():
        if line == word or line.startswith(word + " "):
            return line
    return None


def wait(path, word: str, timeout: float, settle: float = SETTLE_SECONDS, poll: float = POLL_SECONDS) -> Seen:
    path = pathlib.Path(path)
    start = time.monotonic()
    while True:
        line = _line_with(path, word)
        if line is not None:
            time.sleep(settle)
            return Seen(True, line, time.monotonic() - start)
        if time.monotonic() - start >= timeout:
            return Seen(False, "", time.monotonic() - start)
        time.sleep(poll)


def main(arguments: list[str]) -> int:
    if len(arguments) != 3:
        print(__doc__)
        return 0
    path, word, timeout_text = arguments
    try:
        timeout = float(timeout_text)
    except ValueError:
        print(f"screen-check: no timeout in {timeout_text!r}; photographed without waiting")
        return 0
    seen = wait(path, word, timeout)
    if seen.found:
        print(f"screen-check: {seen.line!r} after {seen.seconds:.1f} s")
    else:
        print(f"screen-check: no {word!r} after {seen.seconds:.1f} s; photographed anyway")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
