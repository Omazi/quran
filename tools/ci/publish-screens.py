"""Prepares the pictures of the app's screens for the branch `ci-screens`.

    python3 tools/ci/publish-screens.py <downloaded artifact> <output folder> --run 123 --sha abc

The artifact `ios-first-screen` comes from a job that ran the whole build, third-party tools
included, so it is read as untrusted data: nothing in it is executed, only the pictures listed in
`tools/ci/screens.py` are kept (a fixed list of names, taken from this repository's `main`, not
from the artifact), and each one must be a whole PNG file of a plausible size, read chunk by chunk
to its end. The build log and any other file that travels in the same artifact are left behind.

The output folder receives the pictures and a README.md that shows them, grouped, with a caption
under each. The
workflow `.github/workflows/ios-screens.yml` then replaces the branch with that folder.
"""

import argparse
import html
import importlib.util
import os
import pathlib
import re
import struct
import sys
import zlib

def _load_screens():
    """The list of pictures, read from the file next to this one (its folder is not on the path
    under `python3 -I`)."""
    path = pathlib.Path(__file__).resolve().with_name("screens.py")
    spec = importlib.util.spec_from_file_location("ci_screens", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SCREENS = _load_screens()
# File name -> caption shown under the picture. The names are those of ios-check.yml.
EXPECTED = SCREENS.EXPECTED
# The screens of the app, without the photographs of the experiment on the ground (D155) nor of the film (D156).
APP_EXPECTED = SCREENS.APP_EXPECTED
GROUP_OF = {shot.name: shot.group for shot in SCREENS.SHOTS}
# D156: the pictures of the opening film, in a group of their own (not screens of the app).
GROUP_OF.update(SCREENS.FILM_GROUPS)
VARIANT_OF = {shot.name: shot.variant for shot in SCREENS.SHOTS if shot.experiment}
# D157, D158, D160, D161: the launches of a trial, by name without .png; and their groups.
TRIAL = {shot.name[: -len(".png")]: shot for shot in SCREENS.SHOTS if shot.trial is not None}
TRIAL_OF_GROUP = {shot.group: shot.trial for shot in TRIAL.values()}
COLUMNS = 4

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
MAX_BYTES = 15 * 1024 * 1024
MAX_TOTAL_BYTES = 700 * 1024 * 1024  # all the pictures together (300 since D158, about 2 MB each, the films' halved): the branch is pushed whole
MAX_REPORT_BYTES = 320_000  # the crash hunt's text report, with its crash reports' text (D69)
MAX_SIDE = 4000  # an iPhone screenshot is at most 1320 x 2868 pixels today
MAX_NOTES_BYTES = 200_000  # the ground's lines (D153): a few hundred characters per garden picture
# One line of screen-notes.txt: a picture of the list, then the app's line on its ground, or (D157)
# on the first frames of a filmed launch, or (D158) its journal, in plain printable characters (no
# backquote, no angle bracket, no backslash: nothing that acts in a README).
# D162: or what a friend's garden waited for (`friend-garden ...`, `no friend-garden line`).
NOTE_LINE = re.compile(r"(?P<name>[a-z0-9-]+): (?P<text>no ground line|no friend-garden line|(?:ground (?P<verdict>[a-z-]+)|frames|events|friend-garden)(?: [^`<>\\\x00-\x1f\x7f-\U0010ffff]*)?)")
FRIEND_LINES = ("friend-garden", "no friend-garden line")
# The app's stamp at the end of a line (` 14100 ms`): the moment it was written.
STAMP = re.compile(r" [0-9]+ ms$")


def png_size(data: bytes) -> tuple[int, int] | None:
    """Width and height when `data` is a whole PNG file and nothing else, otherwise nothing.

    Every chunk is walked with its checksum, from the header to the end marker, and no byte may
    follow: a file that only starts like a picture is refused.
    """
    if not data.startswith(PNG_SIGNATURE):
        return None
    position, size, seen_data = len(PNG_SIGNATURE), None, False
    while True:
        if position + 12 > len(data):
            return None
        (length,) = struct.unpack(">I", data[position : position + 4])
        kind = data[position + 4 : position + 8]
        end = position + 12 + length
        if end > len(data):
            return None
        body = data[position + 8 : position + 8 + length]
        (checksum,) = struct.unpack(">I", data[end - 4 : end])
        if zlib.crc32(kind + body) & 0xFFFFFFFF != checksum:
            return None
        if size is None:
            if kind != b"IHDR" or length != 13:
                return None
            width, height = struct.unpack(">II", body[:8])
            if not (0 < width <= MAX_SIDE and 0 < height <= MAX_SIDE):
                return None
            size = (width, height)
        elif kind == b"IDAT":
            seen_data = True
        elif kind == b"IEND":
            return size if seen_data and length == 0 and end == len(data) else None
        position = end


def crash_report(data: bytes) -> tuple[str, str] | None:
    """The verdict and the clean text of the crash hunt's report, or nothing.

    Only what looks exactly like `tools/ci/crash-report.py`'s output is kept: UTF-8 text of a
    plausible size whose first line is `VERDICT: ` and one known word. Characters that are not
    printable (escape sequences, NUL) are dropped, so that nothing in it can act on a terminal.
    """
    if len(data) > MAX_REPORT_BYTES:
        return None
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return None
    text = re.sub(r"[^\n\t\x20-\x7e\u00a0-\U0010ffff]", "", text.replace("\r", ""))
    first = text.split("\n", 1)[0]
    match = re.fullmatch(r"VERDICT: (" + "|".join(SCREENS.CRASH_VERDICTS) + ")", first)
    return (match.group(1), text) if match else None


def ground_notes(data: bytes) -> list[tuple[str, str]] | None:
    """The (picture, line) pairs of screen-notes.txt, or nothing when any line is not of the app's shape."""
    if len(data) > MAX_NOTES_BYTES:
        return None
    try:
        text = data.decode("ascii")
    except UnicodeDecodeError:
        return None
    notes = []
    for line in text.split("\n"):
        if line == "":
            continue
        match = NOTE_LINE.fullmatch(line)
        if match is None or f"{match.group('name')}.png" not in EXPECTED:
            return None
        notes.append((match.group("name"), match.group("text")))
    return notes


def _field(text: str, name: str) -> str | None:
    match = re.search(rf"(?:^| ){name}=([^ ]+)", text)
    return None if match is None or match.group(1) == "-" else match.group(1)


def _count(number: int, one: str, many: str) -> str:
    return f"{number} {one if number == 1 else many}"


WAITING = re.compile(r" rest=not-yet (?P<why>.*?)(?: [0-9]+ ms)?$")


def _lines_by_picture(notes: list[tuple[str, str]]) -> dict[str, list[str]]:
    by_name: dict[str, list[str]] = {}
    for name, text in notes:
        by_name.setdefault(name, []).append(text)
    return by_name


def _summary(lines: list[str]) -> tuple[str | None, str]:
    """The verdict of a picture's last line on its ground (None without one), and what it says in a few words."""
    # D157, D158: the lines on the first frames and the journal are not lines on the ground.
    lines = [line for line in lines if not line.startswith(("frames ", "events "))] or [""]
    last = lines[-1]
    if not last.startswith("ground "):
        return None, ""
    verdict = last.split(" ")[1]
    parts = []
    frames = _field(last, "frames")
    if frames is not None and frames.isdigit():
        parts.append(_count(int(frames), "image", "images"))
    wait = _field(last, "last-frame")
    if wait is not None:
        parts.append(f"dernière image {wait.replace('ms', ' ms')}")
    steps = _field(last, "gl-steps")
    if steps is not None:
        parts.append(f"erreurs GL par étape : {'aucune' if steps == 'none' else steps}")
    text = "".join(f", {part}" for part in parts)
    for line in lines:
        waiting = WAITING.search(line)
        if waiting is not None:
            text += f" ; pas au repos : {waiting.group('why')}"
            break
    return verdict, text


def ground_section(notes: list[tuple[str, str]]) -> list[str]:
    """The README's summary of the ground at each photograph of the app's screens (D153, D155)."""
    by_name = {
        name: lines
        for name, lines in _lines_by_picture(notes).items()
        if f"{name}.png" not in VARIANT_OF
        and name not in TRIAL
        and not all(line.startswith(FRIEND_LINES) for line in lines)
    }
    summaries = {name: _summary(lines) for name, lines in by_name.items()}
    verdicts = [verdict for verdict, _ in summaries.values()]
    in_scene = verdicts.count("in-scene")
    out_of_scene = verdicts.count("not-in-scene")
    blank = verdicts.count(None)
    others = len(verdicts) - in_scene - out_of_scene - blank
    total = f"**{in_scene} en scène, {out_of_scene} hors scène, {blank} sans ligne"
    total += f", {others} autres (sans GL, sans sol attendu)**" if others else "**"
    lines = [
        "",
        "## Le sol du jardin à chaque photo (D153, D155)",
        "",
        "Au moment de chaque photo d'un écran à jardin, l'appli écrit ce qu'elle sait de son sol : le sol",
        "attendu, ce que la scène en tient, combien d'images ont été dessinées avec lui, les erreurs du GL",
        "(en attente, et après chaque étape des trois premières images), des shaders et de three.js. Elle",
        "ne relit plus l'écran (D155) : c'est la photo qui dit si le sol y est. Détail dans",
        f"[`{SCREENS.GROUND_NOTES}`]({SCREENS.GROUND_NOTES}).",
        "",
        total,
    ]
    rows = [
        f"- `{name}` : **{verdict}**{text}"
        for name, (verdict, text) in summaries.items()
        if verdict is not None
    ]
    return lines + ([""] + rows if rows else [])


def friend_section(notes: list[tuple[str, str]]) -> list[str]:
    """D162: what a friend's garden waited for at each photograph of a friend's page."""
    rows = []
    for name, lines in _lines_by_picture(notes).items():
        mine = [line for line in lines if line.startswith(FRIEND_LINES)]
        if not mine:
            continue
        last = mine[-1]
        text = "pas de ligne" if last == "no friend-garden line" else STAMP.sub("", last[len("friend-garden "):])
        rows.append(f"- `{name}` : {text}")
    if not rows:
        return []
    return [
        "",
        "## Le jardin d'un proche (D162)",
        "",
        "Au moment de la photo de la page d'un proche, l'appli dit ce que son jardin attendait : son",
        "dessin (`model` : le modèle 3D seul ; `pictures` : le paquet entier ; `loading` ; `unavailable`),",
        "quand il est arrivé, depuis quand la page était ouverte, et combien de paquets entiers elle a",
        "fait télécharger (`packs-started`, D163 : aucun attendu).",
        "",
        *rows,
    ]


def experiment_section(notes: list[tuple[str, str]] | None, kept: list[tuple[str, str, tuple[int, int]]], repository: str) -> list[str]:
    """D155: the photographs of the experiment on the missing ground, apart from the app's screens."""
    shots = [shot for shot in SCREENS.SHOTS if shot.experiment]
    if not shots:
        return []
    kept_names = {name: size for name, _, size in kept}
    by_name = _lines_by_picture(notes or [])
    lines = [
        "",
        "## L'essai du sol (D155)",
        "",
        "Pas des écrans de l'appli : le même écran photographié avec chaque façon de composer une image",
        "du jardin (`-screenCheckGroundVariant`, version du contrôle seulement). La photo qui retrouve son",
        "sol dit la cause, d'après le tableau des prédictions de",
        f"[`docs/DECISIONS.md`]({repository}/blob/main/docs/DECISIONS.md) (D155). Le témoin est pris au",
        "début et à la fin.",
        "",
        f"Photos : {sum(1 for shot in shots if shot.name in kept_names)} sur {len(shots)}.",
    ]
    groups: dict[str, list] = {}
    for shot in shots:
        groups.setdefault(shot.group, []).append(shot)
    for group, members in groups.items():
        lines += ["", f"### {group}", "", "<table>"]
        for start in range(0, len(members), COLUMNS):
            lines.append("<tr>")
            for shot in members[start : start + COLUMNS]:
                caption = html.escape(shot.label)
                picture_lines = by_name.get(shot.name[: -len(".png")])
                verdict, text = _summary(picture_lines) if picture_lines else (None, "")
                said = html.escape(f"{verdict}{text}") if verdict is not None else "pas de ligne"
                if shot.name in kept_names:
                    width, height = kept_names[shot.name]
                    lines.append(
                        f'<td valign="top"><img src="{shot.name}" alt="{caption}" width="160"><br>'
                        f"<sub><b>{html.escape(shot.variant)}</b> : {caption}<br>{said}<br><code>{shot.name}</code> {width}×{height}</sub></td>"
                    )
                else:
                    lines.append(f"<td valign=\"top\"><sub><b>{html.escape(shot.variant)}</b> : {caption}<br>photo manquante</sub></td>")
            lines.append("</tr>")
        lines.append("</table>")
    return lines


def trial_intro(trial: str, repository: str) -> list[str]:
    """D157, D158, D160, D161: said once, before the first group of a trial."""
    decisions = f"[`docs/DECISIONS.md`]({repository}/blob/main/docs/DECISIONS.md)"
    if trial == "water":
        return [
            "",
            f"## {SCREENS.WATER_GROUP}",
            "",
            "Pas des écrans de l'appli : l'accueil du jardin mûr lancé dix-sept fois, chaque fois avec une",
            "façon de dessiner le reflet de l'eau (`-screenCheckGroundVariant`, version du contrôle",
            "seulement), filmé toutes les 15 s pendant 120 s puis photographié au repos. Sous chaque",
            "lancement : ce que l'appli a dit de son sol au repos, et sa ligne `frames` (pour ses premières",
            "images : le temps depuis la première, en secondes, et `1` quand le reflet a été redessiné). Le",
            "tableau des prédictions est dans",
            f"{decisions} (D157).",
        ]
    if trial == "hair2":
        return [
            "",
            f"## {SCREENS.HAIR2_GROUP}",
            "",
            "Pas des écrans de l'appli : l'accueil du jardin mûr lancé quatorze fois, toujours dans le mauvais",
            "ordre (la première image attend que l'accueil soit mesuré). Depuis D161, l'appli porte le cheveu de",
            "sa caméra (un cadre un dix-millième plus large) dès la 2e image, et pour de bon : `settled-first`.",
            "Les autres coupent ce cheveu et le portent autrement : `settled-hair-once-2` (à la 2e image",
            "seulement), `settled-hair-once-3` (à la 3e seulement), `settled-hair-window` (une image sur deux",
            "pendant les 40 premières) ; `settled-first-no-nudge` : jamais (le témoin)",
            "(`-screenCheckGroundVariant`, version du contrôle seulement). Chacun filmé toutes les 15 s",
            "pendant 120 s puis photographié au repos. Sous chaque lancement : ce que l'appli a dit de son sol",
            "au repos, sa ligne `frames` (le cheveu image par image : `hair=0111…`) et sa ligne `events`",
            "(chaque image où le cadre change : `frame:2@…`, puis `frame-more:<compte>`). Le tableau des",
            f"prédictions est dans {decisions} (D161).",
        ]
    if trial == "hair":
        return [
            "",
            f"## {SCREENS.HAIR_GROUP}",
            "",
            "Pas des écrans de l'appli : l'accueil du jardin mûr lancé huit fois. Depuis D160, l'appli élargit",
            "le cadre de sa caméra d'un cheveu pendant une image (la 2e de chaque contexte GL, puis celle qui",
            "suit le premier dessin d'une autre sorte de sol). `settled-first` : la première image attend que",
            "l'accueil soit mesuré (l'ordre qui perdait le lac), avec ce cheveu ; `settled-first-no-nudge` : le",
            "même ordre, le cheveu coupé (le témoin) ; `normal` : le chemin de l'appli",
            "(`-screenCheckGroundVariant`, version du contrôle seulement). Chacun filmé toutes les 15 s",
            "pendant 120 s puis photographié au repos. Sous chaque lancement : ce que l'appli a dit de son sol",
            "au repos, sa ligne `frames` et sa ligne `events` (l'image du cheveu : `nudge:2@…`). Le tableau des",
            f"prédictions est dans {decisions} (D160).",
        ]
    return [
        "",
        f"## {SCREENS.FIRST_FRAME_GROUP}",
        "",
        "Pas des écrans de l'appli : l'accueil du jardin mûr lancé dix-huit fois, chaque fois avec une",
        "façon d'ordonner ou de soigner la première image du jardin 3D (`-screenCheckGroundVariant`,",
        "version du contrôle seulement), filmé toutes les 15 s pendant 120 s puis photographié au repos.",
        "Sous chaque lancement : ce que l'appli a dit de son sol au repos ; sa ligne `frames` (pour ses",
        "premières images : le temps depuis la première demandée, le reflet redessiné, le sol montré `W`,",
        "puis là où changent la sorte du sol, le cadre de l'accueil, le zoom et le tampon) ; et sa ligne",
        "`events` (ce que l'accueil a dit au jardin, et quand, sur la même horloge que `t0`). Le tableau",
        f"des prédictions est dans {decisions} (D158).",
    ]


def trial_notes(lines: list[str] | None) -> list[str]:
    """D157, D158: what a launch of a trial said: its ground at rest, its last frames and events lines."""
    lines = lines or []
    verdict, text = _summary(lines) if lines else (None, "")
    said = [f"Au repos : **{verdict}**{text}" if verdict is not None else "Au repos : pas de ligne sur le sol."]
    frames = [line for line in lines if line.startswith("frames ")]
    said.append(f"Images : `{frames[-1]}`" if frames else "Images : pas de ligne `frames`.")
    events = [line for line in lines if line.startswith("events ")]
    if events:
        said.append(f"Journal : `{events[-1]}`")
    return ["", *(f"- {line}" for line in said)]


def find(folder: pathlib.Path, name: str) -> pathlib.Path | None:
    """The one regular file called `name` under `folder`; links are never followed."""
    found = [
        path
        for path in sorted(folder.rglob(name))
        if path.is_file() and not path.is_symlink() and not any(p.is_symlink() for p in path.parents)
    ]
    return found[0] if len(found) == 1 else None


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("incoming", type=pathlib.Path)
    parser.add_argument("out", type=pathlib.Path)
    parser.add_argument("--run", required=True)
    parser.add_argument("--sha", required=True)
    args = parser.parse_args()

    if not re.fullmatch(r"[0-9]{1,20}", args.run) or not re.fullmatch(r"[0-9a-f]{7,40}", args.sha):
        print("::error::the run number or the commit is not what GitHub gives", file=sys.stderr)
        return 1

    args.out.mkdir(parents=True, exist_ok=False)
    kept = []
    total = 0
    for name, label in EXPECTED.items():
        source = find(args.incoming, name)
        if source is None:
            print(f"missing: {name}")
            continue
        if source.stat().st_size > MAX_BYTES:
            print(f"refused: {name} is too large")
            continue
        if total + source.stat().st_size > MAX_TOTAL_BYTES:
            print(f"refused: {name} would pass the total size allowed")
            continue
        data = source.read_bytes()
        size = png_size(data)
        if size is None:
            print(f"refused: {name} is not a PNG picture")
            continue
        (args.out / name).write_bytes(data)
        total += len(data)
        kept.append((name, label, size))
        print(f"kept: {name} {size[0]}x{size[1]}")

    if not kept:
        print("::error::no picture to publish", file=sys.stderr)
        return 1

    verdict = None
    report_source = find(args.incoming, SCREENS.CRASH_REPORT)
    if report_source is not None and report_source.stat().st_size <= MAX_REPORT_BYTES:
        checked = crash_report(report_source.read_bytes())
        if checked is None:
            print(f"refused: {SCREENS.CRASH_REPORT} is not a report of the expected shape")
        else:
            verdict, report_text = checked
            (args.out / SCREENS.CRASH_REPORT).write_text(report_text, encoding="utf-8")
            print(f"kept: {SCREENS.CRASH_REPORT} ({verdict})")
    else:
        print(f"missing or too large: {SCREENS.CRASH_REPORT}")

    notes = None
    notes_source = find(args.incoming, SCREENS.GROUND_NOTES)
    if notes_source is not None and notes_source.stat().st_size <= MAX_NOTES_BYTES:
        notes = ground_notes(notes_source.read_bytes())
        if notes is None:
            print(f"refused: {SCREENS.GROUND_NOTES} has a line that is not the app's")
        else:
            text = "".join(f"{name}: {line}\n" for name, line in notes)
            (args.out / SCREENS.GROUND_NOTES).write_text(text, encoding="ascii")
            print(f"kept: {SCREENS.GROUND_NOTES} ({len(notes)} lines)")
    else:
        print(f"missing or too large: {SCREENS.GROUND_NOTES}")

    repository = "https://github.com/" + os.environ.get("GITHUB_REPOSITORY", "Omazi/quran")
    lines = [
        "# Les écrans de l'appli, dans le simulateur d'iPhone",
        "",
        "Images prises automatiquement par la vérification iOS, sur un Mac de GitHub, dans une version",
        "faite pour ce contrôle (jardin de démonstration, proches de démonstration).",
        "",
        f"- Version du code : [`{args.sha[:7]}`]({repository}/commit/{args.sha})",
        f"- Exécution : [{args.run}]({repository}/actions/runs/{args.run})",
        f"- Images : {sum(1 for name, _, _ in kept if name in APP_EXPECTED)} sur {len(APP_EXPECTED)}",
        "",
        "Cette branche ne contient que ces images (et le rapport de la chasse au plantage et les lignes du sol, s'il y en a).",
        "Elle est remplacée à chaque vérification : ne rien y écrire à la main.",
    ]
    if verdict is not None:
        lines += [
            "",
            f"Chasse au plantage (l'appli joue seule le premier jour, feuillette la présentation, puis agit sur le jardin d'un proche) : **{verdict}**, détail dans [`{SCREENS.CRASH_REPORT}`]({SCREENS.CRASH_REPORT}).",
        ]
    if notes:
        lines += ground_section(notes)
        lines += friend_section(notes)
    lines += experiment_section(notes, kept, repository)
    by_group: dict[str, list] = {}
    for name, label, size in kept:
        if name in VARIANT_OF:
            continue
        by_group.setdefault(GROUP_OF[name], []).append((name, label, size))
    by_picture = _lines_by_picture(notes or [])
    trials_said: set[str] = set()
    for group, pictures in by_group.items():
        trial = TRIAL_OF_GROUP.get(group)
        if trial is not None:
            if trial not in trials_said:
                lines += trial_intro(trial, repository)
                trials_said.add(trial)
            lines += ["", f"## {group}"]
            stem = next(name for name, shot in TRIAL.items() if shot.group == group)
            lines += trial_notes(by_picture.get(stem))
            lines += ["", "<table>"]
        else:
            lines += ["", f"## {group}", "", "<table>"]
        for start in range(0, len(pictures), COLUMNS):
            lines.append("<tr>")
            for name, label, (width, height) in pictures[start : start + COLUMNS]:
                caption = html.escape(label)
                lines.append(
                    f'<td valign="top"><img src="{name}" alt="{caption}" width="200"><br>'
                    f"<sub>{caption}<br><code>{name}</code> {width}×{height}</sub></td>"
                )
            lines.append("</tr>")
        lines.append("</table>")
    missing = [name for name in APP_EXPECTED if name not in {k[0] for k in kept}]
    if missing:
        lines += ["", "## Images manquantes", ""] + [f"- `{name}` : {APP_EXPECTED[name]}" for name in missing]
    (args.out / "README.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
