"""Checks that what is about to be signed, then what was signed, is the one app that was asked for.

    python3 tools/apple/check-app.py archive "$RUNNER_TEMP/archive/App.xcarchive" --bundle com.omazi.quran --build 20261124.1380 \
        --extension com.omazi.quran.widgets
    python3 tools/apple/check-app.py signed "$RUNNER_TEMP/check" --bundle com.omazi.quran --build 20261124.1380 \
        --extension com.omazi.quran.widgets

The archive comes from the job that compiles, which runs other people's code (npm, CocoaPods) and
holds no secret. The job that holds the Apple key signs only what passes here:
  - exactly one app, a real folder reached through real folders, with the expected identifier and
    build number;
  - nothing else that runs: no watch app, no service, no code bundled deeper in the app, and no
    extension but, with --extension, the one widget extension (D80): exactly one `.appex`, in
    `PlugIns/`, a real folder, with the expected identifier and the same build number, holding no
    code bundle of its own. The profiles made for the send cover these two identifiers only;
  - no link that leaves the app: a link to a file of the machine would travel in the signed app.

`archive` hands the two paths to the following steps through GITHUB_ENV. `signed` is given the
folder where the .ipa was unpacked and asks the same questions of what is about to be uploaded.
"""

from __future__ import annotations

import argparse
import os
import plistlib
import re
import sys
from pathlib import Path

from asc import AppleError, fail

# The name is written to GITHUB_ENV: a line break in it would set another variable of the job.
SAFE_APP_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9 ._-]*\.app")
# An extension, a watch app or a service is a second thing that runs: wherever it sits, it is refused.
BUNDLES_OF_CODE = (".app", ".appex", ".xpc")


def read_plist(path: Path) -> dict:
    try:
        content = plistlib.loads(path.read_bytes())
    except (OSError, ValueError, plistlib.InvalidFileException):
        raise AppleError(f"{path.name} cannot be read as a property list.") from None
    if not isinstance(content, dict):
        raise AppleError(f"{path.name} is not a dictionary.")
    return content


def only_app(top: Path, *folders: str) -> Path:
    """The one app found in top/folders, when every folder on the way and the app itself are real folders."""
    container = top.joinpath(*folders)
    found = sorted(entry for entry in container.iterdir() if entry.name.endswith(".app")) if container.is_dir() else []
    if len(found) != 1:
        raise AppleError(f"Exactly one app is expected in {container.name}; found {len(found)}.")
    app = found[0]
    # A link anywhere on the way would make the checks read one place and the signing another.
    if not app.is_dir() or os.path.realpath(app) != os.path.join(os.path.realpath(top), *folders, app.name):
        raise AppleError("The app, or a folder on the way to it, is a link or a file, not a folder of its own.")
    if not SAFE_APP_NAME.fullmatch(app.name):
        raise AppleError("The app's name holds characters that are not expected.")
    return app


def check_content(app: Path, allowed: frozenset[str] = frozenset()) -> None:
    """Nothing that runs inside the app but the bundles of `allowed` (real paths), and no link out."""
    root = os.path.realpath(app)
    for folder, folders, files in os.walk(app):  # links to folders are listed, never entered
        for name in folders + files:
            path = os.path.join(folder, name)
            if name.lower().endswith(BUNDLES_OF_CODE) and not (path in allowed and not os.path.islink(path)):
                raise AppleError("The app holds other code bundled inside it (an app, an extension or a service).")
            if os.path.islink(path):
                target = os.path.realpath(path)
                if target != root and not target.startswith(root + os.sep):
                    raise AppleError("The app holds a link that leaves the app.")


SAFE_EXTENSION_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*\.appex")


def extension_of(app: Path) -> Path:
    """The one widget extension of the app: `PlugIns/<name>.appex`, a real folder."""
    plugins = app / "PlugIns"
    found = sorted(entry for entry in plugins.iterdir() if entry.name.lower().endswith(".appex")) if plugins.is_dir() and not plugins.is_symlink() else []
    if len(found) != 1:
        raise AppleError(f"Exactly one widget extension is expected in PlugIns; found {len(found)}.")
    extension = found[0]
    if extension.is_symlink() or not extension.is_dir() or not SAFE_EXTENSION_NAME.fullmatch(extension.name):
        raise AppleError("The widget extension is a link, a file or an unexpected name, not a folder of its own.")
    return extension


def check_app(app: Path, bundle: str, build: str, extension: str | None = None) -> None:
    allowed: frozenset[str] = frozenset()
    if extension is not None:
        allowed = frozenset({os.path.join(str(app), "PlugIns", extension_of(app).name)})
    check_content(app, allowed)  # first: Info.plist itself must not be a link to somewhere else
    info = read_plist(app / "Info.plist")
    if info.get("CFBundleIdentifier") != bundle:
        raise AppleError(f"The app does not carry the identifier {bundle}.")
    if info.get("CFBundleVersion") != build:
        raise AppleError(f"The app does not carry the build number {build}.")
    if extension is not None:
        inside = read_plist(extension_of(app) / "Info.plist")
        if inside.get("CFBundleIdentifier") != extension:
            raise AppleError(f"The widget extension does not carry the identifier {extension}.")
        if inside.get("CFBundleVersion") != build:
            raise AppleError(f"The widget extension does not carry the build number {build}.")
        if inside.get("CFBundleShortVersionString") != info.get("CFBundleShortVersionString"):
            raise AppleError("The widget extension does not carry the app's version.")


def archive_app(archive: Path, bundle: str, build: str, extension: str | None = None) -> Path:
    """The app of an Xcode archive, once it is known to be the one that was asked for."""
    app = only_app(archive, "Products", "Applications")
    check_app(app, bundle, build, extension)
    # Xcode exports the app this file names. When it names none, Xcode refuses the archive by itself.
    description = archive / "Info.plist"
    properties = read_plist(description).get("ApplicationProperties", {}) if description.is_file() else {}
    named = properties.get("ApplicationPath") if isinstance(properties, dict) else None
    if named is not None and named != f"Applications/{app.name}":
        raise AppleError("The archive points at another app than the one it holds.")
    return app


def payload_app(folder: Path, bundle: str, build: str, extension: str | None = None) -> Path:
    """The app of an unpacked .ipa, once it is known to be the one that was asked for."""
    app = only_app(folder, "Payload")
    check_app(app, bundle, build, extension)
    return app


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("what", choices=["archive", "signed"])
    parser.add_argument("path")
    parser.add_argument("--bundle", required=True)
    parser.add_argument("--build", required=True)
    parser.add_argument("--extension", help="the identifier of the one widget extension the app may hold (D80)")
    args = parser.parse_args()
    besides = f" and its widget extension {args.extension}" if args.extension else ""

    if args.what == "signed":
        payload_app(Path(args.path), args.bundle, args.build, args.extension)
        print(f"The signed app carries {args.bundle}, build {args.build}{besides}, and nothing else that runs.")
        return 0
    archive = Path(args.path)
    app = archive_app(archive, args.bundle, args.build, args.extension)
    if os.environ.get("GITHUB_ENV"):
        with open(os.environ["GITHUB_ENV"], "a", encoding="utf-8") as stream:
            stream.write(f"ARCHIVE={archive}\nAPP_IN_ARCHIVE={app}\n")
            if args.extension:
                stream.write(f"EXTENSION_IN_ARCHIVE={extension_of(app)}\n")
    print(f"The archive holds one app, {args.bundle}, build {args.build}{besides}, and nothing else that runs.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except AppleError as error:
        sys.exit(fail(error))
    except Exception as error:  # no traceback: it could show a path of the machine
        sys.exit(fail(AppleError(f"Unexpected problem while checking the app ({type(error).__name__}).")))
