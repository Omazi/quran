"""Checks the Apple side before a first send, and registers the app's identifier if it is missing.

    python3 tools/apple/prepare.py --bundle com.omazi.quran --name "Jannatuk" \
        --widgets com.omazi.quran.widgets

Three things are looked at, in the order they are needed:
  1. the API key answers;
  2. the identifier (App ID) exists on the developer account; it is registered when it does not;
  3. the app's record exists in App Store Connect. Apple gives no way to create it from a
     script: the owner creates it once, by hand (docs/TESTFLIGHT.md says how).

  4. with --widgets (D80): the widget extension's identifier exists, and it and the app's both have
     the App Groups capability. Apple gives no API to create an App Group or to give it to an
     identifier: the owner does it once, by hand (docs/BUILD.md, « Les widgets »). Until then the
     run stops here, with the list of what is missing, instead of failing later at the signing.

The result is written to the job summary and, as `app_record=yes|no`, to the step's outputs.
Never creates, changes or removes a certificate, a profile or another app's identifier.
"""

from __future__ import annotations

import argparse
import os
import sys

from asc import AppleError, Connect, fail


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--bundle", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--widgets", help="the widget extension's identifier (D80)")
    args = parser.parse_args()

    connect = Connect()
    lines = []

    found = connect.call("GET", f"/bundleIds?filter[identifier]={args.bundle}&limit=200").get("data", [])
    bundle = next((b for b in found if b["attributes"]["identifier"] == args.bundle), None)
    lines.append("- Clé Apple : elle répond.")
    if bundle is None:
        connect.call(
            "POST",
            "/bundleIds",
            {"data": {"type": "bundleIds", "attributes": {"identifier": args.bundle, "name": args.name, "platform": "IOS"}}},
        )
        lines.append(f"- Identifiant `{args.bundle}` : il n'existait pas, il vient d'être enregistré.")
    else:
        lines.append(f"- Identifiant `{args.bundle}` : déjà enregistré.")

    apps = connect.call("GET", f"/apps?filter[bundleId]={args.bundle}&limit=5").get("data", [])
    record = any(a["attributes"].get("bundleId") == args.bundle for a in apps)
    if record:
        lines.append("- Fiche de l'appli dans App Store Connect : elle existe. L'envoi peut partir.")
    else:
        lines.append("- Fiche de l'appli dans App Store Connect : **elle n'existe pas encore**. Le propriétaire doit la créer (docs/TESTFLIGHT.md), puis l'envoi peut partir.")

    missing = widget_problems(connect, args.bundle, args.widgets) if args.widgets else []
    if missing:
        lines.append("- **Widgets : il manque un réglage chez Apple** (docs/BUILD.md, « Les widgets ») :")
        lines.extend(f"  - {problem}" for problem in missing)
    elif args.widgets:
        lines.append(f"- Widgets : `{args.widgets}` existe, et lui comme l'appli ont la capacité App Groups.")

    print("\n".join(lines))
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as stream:
            stream.write("## Côté Apple, avant l'envoi\n\n" + "\n".join(lines) + "\n")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as stream:
            stream.write(f"app_record={'yes' if record else 'no'}\n")
    if missing:
        raise AppleError(
            "The widgets need a one-time setting in Apple Developer: " + " ".join(missing) + " See docs/BUILD.md, « Les widgets »."
        )
    return 0


def has_app_groups(connect: Connect, bundle_id: str) -> bool:
    capabilities = connect.call("GET", f"/bundleIds/{bundle_id}/bundleIdCapabilities?limit=200").get("data", [])
    return any(c.get("attributes", {}).get("capabilityType") == "APP_GROUPS" for c in capabilities)


def widget_problems(connect: Connect, app: str, widgets: str) -> list[str]:
    """What the owner still has to do in Apple Developer for the widgets, in his words. Nothing is changed."""
    problems = []
    found = connect.call("GET", f"/bundleIds?filter[identifier]={app}&limit=200").get("data", [])
    app_bundle = next((b for b in found if b["attributes"]["identifier"] == app), None)
    if app_bundle is not None and not has_app_groups(connect, app_bundle["id"]):
        problems.append(f"L'identifiant `{app}` n'a pas la capacité App Groups.")
    found = connect.call("GET", f"/bundleIds?filter[identifier]={widgets}&limit=200").get("data", [])
    widget_bundle = next((b for b in found if b["attributes"]["identifier"] == widgets), None)
    if widget_bundle is None:
        problems.append(f"L'identifiant `{widgets}` n'existe pas.")
    elif not has_app_groups(connect, widget_bundle["id"]):
        problems.append(f"L'identifiant `{widgets}` n'a pas la capacité App Groups.")
    return problems


if __name__ == "__main__":
    try:
        sys.exit(main())
    except AppleError as error:
        sys.exit(fail(error))
    except Exception as error:  # no traceback: it could show an argument or an address
        sys.exit(fail(AppleError(f"Unexpected problem ({type(error).__name__}).")))
