"""Tests of the list of pictures and of the publishing script. Run: python3 -m unittest tools/ci/test_screens.py"""

import importlib.util
import pathlib
import re
import struct
import subprocess
import sys
import tempfile
import unittest
import zlib

HERE = pathlib.Path(__file__).resolve().parent


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


screens = load("screens", "screens.py")
publish = load("publish", "publish-screens.py")


def png(width=4, height=4):
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + b"\x00\x00\x00" * width for _ in range(height))
    return (
        publish.PNG_SIGNATURE
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw))
        + chunk(b"IEND", b"")
    )


class ListTest(unittest.TestCase):
    def test_names_are_unique_and_follow_the_pattern(self):
        names = [shot.name for shot in screens.SHOTS]
        self.assertEqual(len(names), len(set(names)))
        for shot in screens.SHOTS:
            if shot.trial is not None:
                self.assertRegex(
                    shot.name,
                    r"^essai-cheveu2-(settled-first|settled-hair-once-2|settled-hair-once-3|settled-hair-window|settled-first-no-nudge)-[1-4]\.png$",
                )
                continue
            self.assertRegex(shot.name, r"^(intro|ecran)-[a-z0-9-]+-(fr|en|ar)-(clair|sombre)\.png$")

    def test_the_friend_garden_is_photographed_then_photographed_turned(self):
        # D162: the owner saw a friend's first garden in the place of their own, which did not
        # turn. The page is photographed once the friend's own garden is drawn in 3D, then turned.
        by_name = {shot.name: shot for shot in screens.SHOTS}
        for look in ("clair", "sombre"):
            still = by_name[f"ecran-proche-jardin-fr-{look}.png"]
            turned = by_name[f"ecran-proche-jardin-tourne-fr-{look}.png"]
            self.assertEqual((still.screen, still.page, still.seed), ("friend", None, "demo"))
            self.assertEqual((turned.screen, turned.page, turned.seed), ("friend", 2, "demo"))
            row = [line.split("\t") for line in screens.plan().splitlines() if line.startswith(turned.name[:-4] + "\t")]
            self.assertEqual(row[0][5], "2")
            self.assertEqual(row[0][10], "rest")

    def test_the_ground_experiment_is_out_of_the_plan_but_its_tables_stay(self):
        # D156: the 24 photographs of D155's experiment gave their answer; the plan no longer holds
        # them, nor does the list of names. Its tables stay until the full clean-up: the app's tests
        # (src/features/garden/garden3d/__tests__/ground-experiment*.test.ts) cross-check them.
        self.assertFalse([shot for shot in screens.SHOTS if shot.experiment])
        self.assertFalse([name for name in screens.EXPECTED if name.startswith("essai-sol-")])
        for line in screens.plan().splitlines():
            self.assertNotIn("essai-sol", line)
        app = (HERE.parent.parent / "src/features/garden/garden3d/ground-experiment.ts").read_text(encoding="utf-8")
        block = app[app.index("export const GROUND_VARIANTS = [") : app.index("] as const;")]
        known = re.findall(r"'([a-z0-9-]+)'", block)
        # D157 adds three variants to the app's list, after D155's; D158 six more; D160 one; D161 three.
        self.assertEqual([variant for _, variant, _ in screens.GROUND_VARIANTS], known[:11] + ["normal"])
        self.assertEqual(known[11:14], ["no-reflection", "reflection-first", "reflection-8bit"])
        self.assertEqual(
            known[14:],
            [
                "settled-first",
                "settled-first-errors",
                "settled-ground-later",
                "settled-heal-camera",
                "settled-heal-uniforms",
                "settled-heal-dispose",
                "settled-first-no-nudge",
                "settled-hair-once-2",
                "settled-hair-once-3",
                "settled-hair-window",
            ],
        )
        # Every variant the plans name is one the app knows.
        self.assertLessEqual(
            set(screens.WATER_VARIANTS)
            | set(screens.FIRST_FRAME_VARIANTS)
            | set(screens.HAIR_VARIANTS)
            | set(screens.HAIR2_VARIANTS),
            set(known),
        )
        self.assertEqual(len(screens.GROUND_EXPERIMENT_SCREENS), 2)

    def test_only_the_second_hair_trial_carries_a_variant_and_the_variant_is_still_the_thirteenth_field(self):
        rows = [line.split("\t") for line in screens.plan().splitlines()]
        self.assertEqual({len(row) for row in rows}, {14})
        self.assertEqual({row[12] for row in rows if not row[0].startswith("essai-cheveu2-")}, {"-"})
        self.assertTrue(all(shot.variant is None for shot in screens.SHOTS if shot.trial is None))
        self.assertEqual([row[12] for row in rows if row[0].startswith("essai-cheveu2-")], screens.HAIR2_ORDER)
        parse = (HERE.parent.parent / "src/features/screen-check/parse.ts").read_text(encoding="utf-8")
        self.assertIn("groundVariant: 'screenCheckGroundVariant'", parse)
        workflow = (HERE.parent.parent / ".github/workflows/ios-check.yml").read_text(encoding="utf-8")
        self.assertIn("-screenCheckGroundVariant", workflow)

    def test_the_long_opening_film_is_the_first_filled_launch_only(self):
        # D156: the home garden of the first filled launch (cold), one picture every 15 s from 15 s
        # to 240 s after the launch. D157: the warm English one leaves the plan.
        rows = [line.split("\t") for line in screens.plan().splitlines()]
        filmed = [row for row in rows if row[13] != "-" and not row[0].startswith("essai-cheveu2-")]
        self.assertEqual([row[0] for row in filmed], ["ecran-jardin-fr-clair"])
        self.assertEqual({row[13] for row in filmed}, {"15x16"})
        expected = [f"essai-film-ecran-jardin-fr-clair-{seconds:03d}.png" for seconds in range(15, 241, 15)]
        self.assertEqual(len(expected), 16)
        for name in expected:
            self.assertIn(name, screens.EXPECTED)
        self.assertEqual([name for name in screens.EXPECTED if name.startswith("essai-film-ecran-")], expected)
        self.assertIn("Film de l'ouverture : Jardin (accueil), à 45 s", screens.EXPECTED["essai-film-ecran-jardin-fr-clair-045.png"])
        self.assertEqual({screens.FILM_GROUPS[name] for name in expected}, {"Le film de l'ouverture du jardin (D156)"})
        self.assertNotIn("essai-film-ecran-jardin-en-clair-240.png", screens.EXPECTED)

    def test_the_water_trial_is_out_of_the_plan_but_its_tables_stay(self):
        # D158: the 17 launches of D157 gave their answer (the reflection is not the cause); the
        # plan and the list of names no longer hold them. Their tables stay until the clean-up.
        self.assertFalse([shot for shot in screens.SHOTS if shot.trial == "water"])
        self.assertFalse([name for name in screens.EXPECTED if "essai-eau-" in name])
        self.assertEqual(len(screens.WATER_ORDER), 17)
        self.assertLessEqual(set(screens.WATER_ORDER), set(screens.WATER_VARIANTS))

    def test_the_first_frame_trial_is_out_of_the_plan_but_its_tables_stay(self):
        # D160: the 18 launches of D158 gave their answer (the lake comes back with one frame a hair
        # wider); the plan and the list of names no longer hold them. Their tables stay until the
        # clean-up.
        self.assertFalse([shot for shot in screens.SHOTS if shot.trial == "first-frame"])
        self.assertFalse([name for name in screens.EXPECTED if "essai-premiere-" in name])
        self.assertEqual(len(screens.FIRST_FRAME_ORDER), 18)
        self.assertLessEqual(set(screens.FIRST_FRAME_ORDER), set(screens.FIRST_FRAME_VARIANTS))

    def test_the_first_hair_trial_is_out_of_the_plan_but_its_tables_stay(self):
        # D161: the 8 launches of D160 gave their answer (the lake 1 time in 3 with the wrong order
        # forced and the hair); the plan and the list of names no longer hold them. Their tables
        # stay until the clean-up.
        self.assertFalse([shot for shot in screens.SHOTS if shot.trial == "hair"])
        self.assertFalse([name for name in screens.EXPECTED if "essai-cheveu-" in name])
        self.assertEqual(len(screens.HAIR_ORDER), 8)
        self.assertLessEqual(set(screens.HAIR_ORDER), set(screens.HAIR_VARIANTS))

    def test_the_second_hair_trial_is_fourteen_filmed_launches_of_the_ripe_garden_alternating_the_variants(self):
        # D161: the home's ripe garden (the demonstration's history, French, light, by day, as
        # `ecran-jardin-fr-clair` and D160's launches), the wrong order forced in all of them: the
        # app's hair (worn for good from the 2nd frame), the hair at the 2nd frame only, at the 3rd
        # only, one frame in two for 40 frames, and never (the control); alternating, filmed
        # 15 s x 8 and waited for at rest like the others.
        variants = [
            "settled-first",
            "settled-hair-once-2",
            "settled-hair-once-3",
            "settled-hair-window",
            "settled-first-no-nudge",
        ]
        self.assertEqual(list(screens.HAIR2_VARIANTS), variants)
        self.assertEqual(
            screens.HAIR2_ORDER,
            variants + variants + ["settled-first", "settled-hair-once-2", "settled-hair-window", "settled-first"],
        )
        counts = {variant: screens.HAIR2_ORDER.count(variant) for variant in variants}
        self.assertEqual(
            counts,
            {
                "settled-first": 4,
                "settled-hair-once-2": 3,
                "settled-hair-once-3": 2,
                "settled-hair-window": 3,
                "settled-first-no-nudge": 2,
            },
        )
        # Never the same variant twice in a row.
        self.assertTrue(all(a != b for a, b in zip(screens.HAIR2_ORDER, screens.HAIR2_ORDER[1:])))
        trials = [shot for shot in screens.SHOTS if shot.trial == "hair2"]
        seen: dict[str, int] = {}
        names = []
        for variant in screens.HAIR2_ORDER:
            seen[variant] = seen.get(variant, 0) + 1
            names.append(f"essai-cheveu2-{variant}-{seen[variant]}.png")
        self.assertEqual([shot.name for shot in trials], names)
        jardin = next(shot for shot in screens.SHOTS if shot.name == "ecran-jardin-fr-clair.png")
        for shot in trials:
            self.assertEqual((shot.look, shot.language, shot.screen), ("light", "fr", jardin.screen))
            self.assertEqual((shot.seed, shot.hour, shot.wait), (jardin.seed, jardin.hour, jardin.wait))
            self.assertEqual(shot.film, (15, 8))
            self.assertEqual(shot.timeout, screens.REST_TIMEOUT)
            self.assertFalse(shot.experiment)
        # Placed where D160's launches were: after the first filled launch, before the drought's
        # history replaces the demonstration's.
        order = [shot.name for shot in screens.SHOTS]
        self.assertLess(order.index("ecran-jardin-fr-clair.png"), order.index(names[0]))
        self.assertLess(order.index(names[-1]), order.index("ecran-jardin-sec-fr-clair.png"))
        # Each launch a group of its own, in plain French; its film in the same group.
        groups = [shot.group for shot in trials]
        self.assertEqual(len(set(groups)), 14)
        self.assertTrue(groups[0].startswith("L'essai du cheveu, deuxième tour (D161), lancement 1 sur 14 : "))
        self.assertIn("le cheveu de l'appli", groups[0])
        self.assertIn("à la 2e image seulement", groups[1])
        self.assertIn("à la 3e image seulement", groups[2])
        self.assertIn("une image sur deux", groups[3])
        self.assertIn("le témoin", groups[4])
        film = [name for name in screens.EXPECTED if name.startswith("essai-film-essai-cheveu2-")]
        self.assertEqual(len(film), 14 * 8)
        self.assertIn("essai-film-essai-cheveu2-settled-first-4-120.png", film)
        self.assertEqual(screens.FILM_GROUPS["essai-film-essai-cheveu2-settled-first-1-015.png"], groups[0])
        rows = {line.split("\t")[0]: line.split("\t") for line in screens.plan().splitlines()}
        self.assertEqual(rows["essai-cheveu2-settled-hair-window-3"][12:], ["settled-hair-window", "15x8"])
        self.assertEqual(len(rows), 124 + 14)
        # Not screens of the app: still 124 of those (D162: the friend's garden turned, twice).
        self.assertFalse([name for name in screens.APP_EXPECTED if name.startswith("essai-")])
        self.assertEqual(len(screens.APP_EXPECTED), 124)
        self.assertEqual(len(screens.SHOTS), 124 + 14)
        self.assertEqual(len(screens.EXPECTED) - len(screens.APP_EXPECTED), 16 + 14 + 14 * 8)

    def test_every_moment_of_the_first_day_is_photographed_in_french_and_arabic(self):
        # D150: the home tells the first day; each resting moment is a picture of its own.
        for language in ("fr", "ar"):
            for page, slug, _ in screens.FIRST_DAY_SCREENS:
                self.assertIn(f"intro-{page:02d}-{slug}-{language}-clair.png", screens.EXPECTED)
        for page, slug, _ in screens.FIRST_DAY_SCREENS:
            self.assertIn(f"intro-{page:02d}-{slug}-fr-sombre.png", screens.EXPECTED)
        self.assertEqual(
            [slug for _, slug, _ in screens.FIRST_DAY_SCREENS],
            ["terre", "eau", "pousse", "soif", "objectif"],
        )
        first_day = [shot for shot in screens.SHOTS if shot.screen == "first-day"]
        self.assertTrue(all(shot.signal == "rest" and shot.hour == screens.DAY_HOUR for shot in first_day))

    def test_the_eleven_pages_are_still_walked_once_the_app_is_filled(self):
        # Réglages › Revoir la présentation keeps the eleven pages (D113).
        for suffix in ("fr-clair", "fr-sombre", "ar-clair"):
            for page in range(1, screens.REPLAY_PAGES + 1):
                self.assertIn(f"intro-revue-{page:02d}-{suffix}.png", screens.EXPECTED)
        replays = [shot for shot in screens.SHOTS if shot.name.startswith("intro-revue-")]
        self.assertTrue(all(shot.seed == "demo" for shot in replays))

    def test_the_introduction_is_photographed_before_the_app_is_filled(self):
        histories = ("demo", "gardens", "drought")
        seeded = [i for i, shot in enumerate(screens.SHOTS) if shot.seed in histories]
        first_launch = [
            i for i, shot in enumerate(screens.SHOTS) if shot.screen == "first-day" and shot.seed not in histories
        ]
        self.assertLess(max(first_launch), min(seeded))

    def test_the_levels_and_badges_are_photographed_with_the_gardens_history(self):
        for slug in ("profil-badges", "mes-jardins", "khatma-terminee"):
            for look in ("clair", "sombre"):
                self.assertIn(f"ecran-{slug}-fr-{look}.png", screens.EXPECTED)
        gardens = [shot for shot in screens.SHOTS if shot.screen in ("gardens", "khatma")]
        self.assertTrue(gardens)
        self.assertTrue(all(shot.seed == "gardens" for shot in gardens))
        lines = [line.split("\t") for line in screens.plan().splitlines()]
        self.assertIn("gardens", {fields[7] for fields in lines})
        self.assertIn("demo", {fields[7] for fields in lines})

    def test_the_profile_is_photographed_with_its_week_filled_whatever_the_day(self):
        # D134: the week of the profile ends on the last Sunday (`-screenCheckSeed week`), so that
        # a check run on a Monday still shows a week filled from its Monday.
        by_name = {shot.name: shot for shot in screens.SHOTS}
        for name in ("ecran-profil-fr-clair.png", "ecran-profil-fr-sombre.png", "ecran-profil-ar-clair.png"):
            shot = by_name[name]
            self.assertEqual((shot.screen, shot.seed, shot.page, shot.hour), ("profile", "week", None, "10"))
        tuesday = by_name["ecran-profil-doigt-mardi-fr-clair.png"]
        self.assertEqual((tuesday.screen, tuesday.seed, tuesday.page), ("profile", "week", 2))
        first = by_name["ecran-profil-premier-jour-fr-clair.png"]
        self.assertEqual((first.screen, first.seed, first.page), ("profile", "day-one", None))
        # The words the app reads (src/features/screen-check/parse.ts).
        parse = (HERE.parent.parent / "src/features/screen-check/parse.ts").read_text(encoding="utf-8")
        self.assertIn("export const CHECK_WEEK_SEED = 'week';", parse)
        self.assertIn("'day-one': 'bare-earth'", parse)

    def test_the_dry_garden_is_photographed_last_with_the_drought_history(self):
        by_name = {shot.name: shot for shot in screens.SHOTS}
        dry = by_name["ecran-jardin-sec-fr-clair.png"]
        self.assertEqual((dry.screen, dry.seed, dry.hour), ("garden", "drought", "10"))
        # D142: the profile's portrait thirsts too, with the same history, right after it.
        profile = by_name["ecran-profil-sec-fr-clair.png"]
        self.assertEqual((profile.screen, profile.seed, profile.hour), ("profile", "drought", "10"))
        # The histories are set, not added: nothing after the drought counts on the demonstration's.
        self.assertIs(screens.SHOTS[-1], profile)
        self.assertEqual(
            [shot.name for shot in screens.SHOTS if shot.seed == "drought"],
            [dry.name, profile.name],
        )

    def test_the_young_garden_is_photographed_in_its_eight_states_by_day_and_by_night(self):
        # « L'eau d'abord » (D111): day one, one page, six pages, the first hizb finished, the
        # young garden left four days, and left fourteen (D115: the young garden waiting, not the
        # dead earth); then the first tree growing, and standing (D116: « un arbre au bord de
        # l'eau »), each with its own history, in the light and at night.
        by_name = {shot.name: shot for shot in screens.SHOTS}
        seeds = {
            "jeune-jour-1": "day-one",
            "jeune-1-page": "first-page",
            "jeune-6-pages": "six-pages",
            "jeune-hizb-1": "first-hizb",
            "jeune-a-sec": "young-left",
            "jeune-14-jours": "young-dry",
            "jeune-arbre-pousse": "tree-growing",
            "jeune-arbre": "first-tree",
        }
        self.assertEqual(len(screens.YOUNG_GARDEN_SCREENS), len(seeds))
        for slug, seed in seeds.items():
            day = by_name[f"ecran-{slug}-fr-clair.png"]
            night = by_name[f"ecran-{slug}-nuit-fr-clair.png"]
            self.assertEqual((day.screen, day.seed, day.hour), ("garden", seed, "10"), slug)
            self.assertEqual((night.screen, night.seed, night.hour), ("garden", seed, "22"), slug)
        # Before the drought, which stays last.
        self.assertEqual(screens.SHOTS[-1].seed, "drought")

    def test_the_day_goal_reached_is_photographed_with_its_own_history(self):
        # D142: « Objectif atteint », the thread gold, the green stepped back behind a glass button.
        by_name = {shot.name: shot for shot in screens.SHOTS}
        goal = by_name["ecran-jardin-objectif-fr-clair.png"]
        self.assertEqual((goal.screen, goal.seed, goal.hour), ("garden", "goal", "10"))
        parse = (HERE.parent.parent / "src/features/screen-check/parse.ts").read_text(encoding="utf-8")
        self.assertIn("goal: 'goal-reached'", parse)
        self.assertIn("CHECK_DAY_SEEDS", parse)

    def test_the_home_and_the_reader_are_photographed_by_day_and_by_night(self):
        by_name = {shot.name: shot for shot in screens.SHOTS}
        for name in ("ecran-jardin-fr-clair.png", "ecran-lecteur-uthmani-fr-clair.png", "ecran-lecteur-simple-fr-clair.png"):
            self.assertEqual(by_name[name].hour, "10", name)
        for name in ("ecran-jardin-nuit-fr-clair.png", "ecran-lecteur-uthmani-nuit-fr-clair.png"):
            self.assertEqual(by_name[name].hour, "22", name)
            self.assertEqual(by_name[name].look, "light")
        # Nothing is left to the clock of the machine once the app is filled.
        self.assertTrue(all(shot.hour for shot in screens.SHOTS if shot.seed))

    def test_the_hour_travels_as_the_tenth_field_and_reads_like_the_app_parses_it(self):
        for line in screens.plan().splitlines():
            hour = line.split("\t")[9]
            self.assertRegex(hour, r"^(-|([01]?[0-9]|2[0-3])(:[0-5][0-9])?)$")

    def test_plan_has_fourteen_fields_without_empty_ones(self):
        for line in screens.plan().splitlines():
            fields = line.split("\t")
            self.assertEqual(len(fields), 14)
            self.assertTrue(all(fields))
            self.assertRegex(fields[0], r"^[a-z0-9-]+$")

    def test_the_home_garden_is_photographed_when_the_app_says_it_is_at_rest(self):
        # D117: not after a wait chosen in advance. The pictures of 5 December 2026 fell in the
        # middle of moments, or before the garden was drawn (ten seconds a frame on the simulator).
        gardens = [shot for shot in screens.SHOTS if shot.screen == "garden"]
        self.assertTrue(gardens)
        for shot in gardens:
            self.assertIn(shot.signal, ("rest", "moment"), shot.name)
        # The profile draws a garden too (its portrait, D133) and prepares its figures: its pictures
        # of 8 December 2026, taken after ten seconds, showed the wheel of the figures and the still
        # picture standing in for the garden. It says when it is at rest, as the home does.
        profiles = [shot for shot in screens.SHOTS if shot.screen == "profile"]
        self.assertGreaterEqual(len(profiles), 8)
        for shot in profiles:
            self.assertEqual(shot.signal, "rest", shot.name)
            self.assertEqual(shot.timeout, screens.REST_TIMEOUT, shot.name)
        # D162: a friend's page too, once the friend's own garden is drawn, with a longer wait.
        friends = [shot for shot in screens.SHOTS if shot.screen == "friend"]
        self.assertEqual(len(friends), 4)
        for shot in friends:
            self.assertEqual(shot.signal, "rest", shot.name)
            self.assertEqual(shot.timeout, screens.FRIEND_REST_TIMEOUT, shot.name)
        # Every other screen keeps its wait.
        for shot in screens.SHOTS:
            if shot.screen not in ("garden", "profile", "first-day", "friend"):
                self.assertIsNone(shot.signal, shot.name)
        for line in screens.plan().splitlines():
            fields = line.split("\t")
            signal, timeout, wait = fields[10], fields[11], fields[8]
            self.assertIn(signal, ("-", "rest", "moment"))
            self.assertRegex(timeout, r"^[0-9]+$")
            if signal == "-":
                self.assertEqual(timeout, wait)
            else:
                # The longest the check waits for the app's word: well over a slow first frame.
                self.assertGreaterEqual(int(timeout), 60)
                self.assertIn(fields[4], screens.SAYS_ITS_REST)

    def test_the_first_water_is_photographed_as_a_moment_held_by_day_and_by_night(self):
        # « La première eau » (D111): a picture wanted of the moment itself, apart from the
        # pictures of the states at rest.
        by_name = {shot.name: shot for shot in screens.SHOTS}
        day = by_name["ecran-jeune-premiere-eau-fr-clair.png"]
        night = by_name["ecran-jeune-premiere-eau-nuit-fr-clair.png"]
        self.assertEqual((day.screen, day.seed, day.hour, day.signal), ("garden", "first-water", "10", "moment"))
        self.assertEqual((night.screen, night.seed, night.hour, night.signal), ("garden", "first-water", "22", "moment"))
        moments = [shot for shot in screens.SHOTS if shot.signal == "moment"]
        self.assertEqual(
            {shot.seed for shot in moments}, {"first-water", "launch-name", "launch-clouds", "launch-arrival"}
        )
        # Its state at rest is photographed too, from its own seed.
        self.assertEqual(by_name["ecran-jeune-1-page-fr-clair.png"].signal, "rest")
        self.assertEqual(screens.SHOTS[-1].seed, "drought")

    def test_the_entrance_is_photographed_held_at_its_instants_by_day_and_by_night(self):
        # « On descend dans le jardin » (D149): the app holds the descent at the instant its seed
        # names and says so (`moment launch-clouds`), over the demonstration's garden: the name in
        # the mist, the clouds opening, the arrival; by day in the light appearance, at night in
        # the dark one (the launch screen follows the appearance, the clouds the hour).
        by_name = {shot.name: shot for shot in screens.SHOTS}
        expected = {}
        for moment, seed in (("nom", "launch-name"), ("nuages", "launch-clouds"), ("arrivee", "launch-arrival")):
            expected[f"ecran-lancement-{moment}-fr-clair.png"] = ("light", seed, screens.DAY_HOUR)
            expected[f"ecran-lancement-{moment}-nuit-fr-sombre.png"] = ("dark", seed, screens.NIGHT_HOUR)
        launches = {shot.name for shot in screens.SHOTS if shot.seed and shot.seed.startswith("launch-")}
        self.assertEqual(launches, set(expected))
        for name, (look, seed, hour) in expected.items():
            shot = by_name[name]
            self.assertEqual((shot.look, shot.seed, shot.screen, shot.signal), (look, seed, "garden", "moment"))
            self.assertEqual(shot.hour, hour)
            self.assertEqual(shot.timeout, screens.MOMENT_TIMEOUT)
        # The app knows each seed (src/features/screen-check/parse.ts, CHECK_LAUNCH_SEEDS).
        parse = (HERE.parent.parent / "src/features/screen-check/parse.ts").read_text(encoding="utf-8")
        for _, seed, _ in expected.values():
            self.assertIn(f"'{seed}':", parse)

    def test_the_workflow_copies_the_last_frames_and_events_lines_of_a_filmed_launch_before_ending_it(self):
        # D157: after the film, before `terminate`, the last `frames …` line of the state file;
        # D158: and the last `events …` line, each on its own.
        workflow = (HERE.parent.parent / ".github/workflows/ios-check.yml").read_text(encoding="utf-8")
        step = workflow[workflow.index("wait \"$film_pid\"") : workflow.index('xcrun simctl terminate "$SIM_UDID" com.omazi.quran || true\n          }')]
        self.assertIn("for kind in frames events; do", step)
        self.assertIn("grep -E \"^$kind \" \"$state\"", step)
        self.assertIn("tail -n 1", step)
        self.assertIn("cut -c1-1500", step)
        self.assertIn(f"build/crash/{screens.GROUND_NOTES}", step)
        self.assertIn("timeout-minutes: 210", workflow)

    def test_the_workflow_halves_the_pictures_of_the_films_only_once_all_are_taken(self):
        # D157: the films' pictures, 1311 px on their long side (half an iPhone's), the others whole.
        workflow = (HERE.parent.parent / ".github/workflows/ios-check.yml").read_text(encoding="utf-8")
        loop_end = workflow.index("done < build/screens-plan.tsv")
        count = workflow.index("ls -la build/screens | tail -n +2 | wc -l")
        between = workflow[loop_end:count]
        self.assertIn("for f in build/screens/essai-film-*.png; do", between)
        self.assertIn('sips -Z 1311 "$f" >/dev/null 2>&1 || true', between)
        self.assertEqual(workflow.count("sips -Z"), 1)

    def test_the_workflow_reads_the_fourteen_fields_and_waits_with_the_script(self):
        workflow = (HERE.parent.parent / ".github/workflows/ios-check.yml").read_text(encoding="utf-8")
        self.assertIn("read -r name look lang locale screen page script seed wait hour signal timeout variant film", workflow)
        self.assertIn("tools/ci/wait-screen.py", workflow)
        self.assertIn(screens.STATE_FILE, workflow)

    def test_the_state_file_is_the_one_the_app_writes(self):
        app = (HERE.parent.parent / "src/features/screen-check/rest-signal.tsx").read_text(encoding="utf-8")
        self.assertIn(f"STATE_FILE = '{screens.STATE_FILE}'", app)

    def test_the_texts_in_amiri_bold_are_photographed_with_their_tall_letters(self):
        # D123: on iOS the top of a line shorter than Amiri Bold was cut (the madda of « آل عمران »
        # in a row of the Coran tab); only the simulator shows it, the web never cuts.
        by_name = {shot.name: shot for shot in screens.SHOTS}
        coran = by_name["ecran-coran-reprendre-fr-clair.png"]
        # « Reprendre » on Al-An'am, page 128: « الأنعام » in gold, its hamza on the alif. The gold
        # name is only written beside a Latin name: in Arabic the card's title is the name.
        self.assertEqual((coran.screen, coran.page, coran.seed, coran.hour), ("quran", 128, "demo", "10"))
        expected = {
            "ecran-recitants-ar-clair.png": ("reciters", None),
            "ecran-lecteur-audio-ar-clair.png": ("player", None),
            # « سورة الأنعام » at the top of page 128, and the bar of « Écouter » with its name.
            "ecran-lecteur-ecoute-ar-clair.png": ("reader-listening", 128),
        }
        for name, (screen, page) in expected.items():
            shot = by_name[name]
            self.assertEqual((shot.screen, shot.page, shot.seed, shot.language), (screen, page, "demo", "ar"), name)
        for name in [*expected, coran.name]:
            # Not the home screen: they keep a wait in seconds, a short one.
            self.assertIsNone(by_name[name].signal, name)
            self.assertLessEqual(by_name[name].timeout, screens.DEFAULT_WAIT + 4, name)
        # The 97 pictures of before, and no new switch of language (the app restarts on each). D134:
        # the profile in Arabic, the finger on Tuesday and the first day (three more). D140: the
        # launch held at its instants (four more, in French, with no new switch of language).
        # D142: the day's goal reached, and the profile of a thirsty garden (two more, in French).
        # D148: the meeting of two sheets and the binding during « Écouter », in French by day and
        # at night, and the mirrored sheet in Arabic (five more, no new switch of language).
        # D150: the first day's five moments in place of the four pages and the water back, and
        # all five in English too (four more, no new switch of language). D155: the photographs of
        # the experiment on the ground are not screens of the app (in French, no new switch).
        # D162: the friend's garden turned, in French, light and dark (two more, no new switch).
        self.assertEqual(len(screens.APP_EXPECTED), 97 + 6 + 1 + 3 + 4 + 2 + 5 + 4 + 2)
        switches = sum(
            1
            for before, after in zip(screens.SHOTS, screens.SHOTS[1:])
            if before.language != after.language and "ar" in (before.language, after.language)
        )
        self.assertEqual(switches, 4)

    def test_an_arabic_title_with_stacked_signs_is_photographed(self):
        # D125: « لم يُحمَّل النموذج الصوتي », a damma and a shadda over a letter, in an Arabic title
        # of AppText (title1): the listening screen when the speech model does not load.
        shot = {shot.name: shot for shot in screens.SHOTS}["ecran-ecoute-echec-ar-clair.png"]
        self.assertEqual((shot.screen, shot.seed, shot.language, shot.signal), ("listening-failed", "demo", "ar", None))
        self.assertLessEqual(shot.timeout, screens.DEFAULT_WAIT + 4)

    def test_the_bound_page_is_photographed_where_its_sheets_meet_and_while_a_reciter_reads(self):
        # D148, « la page reliée »: the web cannot show the gilt edge on the right in Arabic nor the
        # safe areas round the binding; the simulator can.
        by_name = {shot.name: shot for shot in screens.SHOTS}
        for look in ("clair", "sombre"):
            junction = by_name[f"ecran-lecteur-jonction-fr-{look}.png"]
            self.assertEqual((junction.screen, junction.page, junction.seed), ("reader-junction", 3, "demo"))
            binding = by_name[f"ecran-lecteur-reliure-ecoute-fr-{look}.png"]
            self.assertEqual((binding.screen, binding.page, binding.seed), ("reader-listening", 3, "demo"))
        mirrored = by_name["ecran-lecteur-uthmani-ar-clair.png"]
        self.assertEqual((mirrored.screen, mirrored.page, mirrored.language), ("reader", 3, "ar"))

    def test_the_labels_say_what_each_history_is(self):
        # D117: « six pages lues » with « 1 page sur 5 » on the screen read as a mistake; the
        # label says how the pages were read.
        self.assertIn("cinq hier, une aujourd'hui", screens.EXPECTED["ecran-jeune-6-pages-fr-clair.png"])


class PublishTest(unittest.TestCase):
    def run_publish(self, incoming_files):
        with tempfile.TemporaryDirectory() as tmp:
            incoming = pathlib.Path(tmp, "in")
            incoming.mkdir()
            for name, data in incoming_files.items():
                (incoming / name).write_bytes(data)
            out = pathlib.Path(tmp, "out")
            result = subprocess.run(
                [sys.executable, str(HERE / "publish-screens.py"), str(incoming), str(out), "--run", "1", "--sha", "abcdef1"],
                capture_output=True,
                text=True,
            )
            kept = sorted(p.name for p in out.glob("*")) if out.exists() else []
            readme = (out / "README.md").read_text(encoding="utf-8") if (out / "README.md").exists() else ""
            return result, kept, readme

    def test_keeps_only_listed_whole_pngs_and_captions_them(self):
        good = "intro-01-terre-fr-clair.png"
        result, kept, readme = self.run_publish(
            {
                good: png(),
                "intro-02-eau-fr-clair.png": png()[:-5],  # cut short
                "not-listed.png": png(),
                "sim-build.log": b"secret?",
            }
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(kept, ["README.md", good])
        self.assertIn(screens.EXPECTED[good], readme)
        self.assertIn("Images manquantes", readme)
        self.assertNotIn("not-listed", readme)

    def test_fails_when_nothing_is_valid(self):
        result, kept, _ = self.run_publish({"intro-01-terre-fr-clair.png": b"GIF89a"})
        self.assertEqual(result.returncode, 1)

    def test_keeps_the_ground_notes_of_the_listed_pictures_and_sums_them_up(self):
        # D153, D155: at each photograph of a garden, the app writes a line on its ground (no
        # reading of the screen any more: the photograph says whether the ground is there); the
        # check gathers them in screen-notes.txt, published next to the pictures.
        young = "ecran-jeune-hizb-1-fr-clair"
        late = "ecran-jardin-fr-clair"
        notes = (
            f"{young}: ground in-scene variant=normal expected=lake frames=6 since=2.4s last-frame=2712ms"
            " gl=- gl-steps=1.before:1282 shader=- three=- 4822 ms\n"
            f"{late}: ground in-scene variant=normal expected=lake frames=9 since=70.1s gl=- gl-steps=none"
            " shader=- three=- rest=not-yet home=calm garden=moving(ready:yes,loaded:no) 70120 ms\n"
            "ecran-jeune-jour-1-fr-clair: no ground line\n"
        )
        result, kept, readme = self.run_publish(
            {
                f"{young}.png": png(),
                screens.GROUND_NOTES: notes.encode(),
            }
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn(screens.GROUND_NOTES, kept)
        self.assertIn("Le sol du jardin", readme)
        self.assertIn("2 en scène, 0 hors scène, 1 sans ligne", readme)
        self.assertIn(f"`{young}` : **in-scene**, 6 images, dernière image 2712 ms, erreurs GL par étape : 1.before:1282", readme)
        self.assertIn(f"`{late}` : **in-scene**", readme)
        self.assertIn("pas au repos : home=calm garden=moving(ready:yes,loaded:no)", readme)
        # D156: nothing waits for the experiment's photographs any more.
        self.assertNotIn("essai du sol", readme)
        self.assertNotIn("essai-sol", readme)
        self.assertIn(f"Images : 1 sur {len(screens.APP_EXPECTED)}", readme)

    def test_keeps_the_friend_garden_lines_apart_from_the_ground(self):
        # D162: a friend's page says what its garden waited for; not a line on a ground.
        friend = "ecran-proche-jardin-fr-clair"
        turned = "ecran-proche-jardin-tourne-fr-sombre"
        notes = (
            f"{friend}: friend-garden level=3 art=model art-ready=2310ms page-open=14022ms 14100 ms\n"
            f"{turned}: no friend-garden line\n"
            "ecran-jardin-fr-clair: ground in-scene variant=normal expected=lake frames=9 4822 ms\n"
        )
        result, kept, readme = self.run_publish(
            {f"{friend}.png": png(), screens.GROUND_NOTES: notes.encode()}
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn(screens.GROUND_NOTES, kept)
        # The ground's count is of the gardens with a ground only.
        self.assertIn("**1 en scène, 0 hors scène, 0 sans ligne**", readme)
        self.assertIn("## Le jardin d'un proche (D162)", readme)
        self.assertIn(f"- `{friend}` : level=3 art=model art-ready=2310ms page-open=14022ms", readme)
        self.assertIn(f"- `{turned}` : pas de ligne", readme)

    def test_a_line_on_a_photograph_of_the_retired_ground_experiment_is_refused(self):
        notes = "essai-sol-jeune-jour-1-one-pass: ground in-scene variant=one-pass expected=bare frames=5\n"
        result, kept, _ = self.run_publish({"ecran-jardin-fr-clair.png": png(), screens.GROUND_NOTES: notes.encode()})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertNotIn(screens.GROUND_NOTES, kept)
        result, kept, _ = self.run_publish({"essai-sol-jeune-jour-1-one-pass.png": png(), "ecran-jardin-fr-clair.png": png()})
        self.assertEqual(kept, ["README.md", "ecran-jardin-fr-clair.png"])

    def test_keeps_the_pictures_of_the_film_in_a_group_of_their_own_outside_the_count_of_the_app(self):
        film = ["essai-film-ecran-jardin-fr-clair-015.png", "essai-film-ecran-jardin-fr-clair-240.png"]
        result, kept, readme = self.run_publish({"ecran-jardin-fr-clair.png": png(), **{name: png() for name in film}})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        for name in film:
            self.assertIn(name, kept)
            self.assertIn(f'src="{name}"', readme)
        self.assertIn("## Le film de l'ouverture du jardin (D156)", readme)
        self.assertIn(f"Images : 1 sur {len(screens.APP_EXPECTED)}", readme)
        # Missing film pictures are not listed among the missing screens of the app.
        missing = readme[readme.index("## Images manquantes") :]
        self.assertNotIn("essai-film", missing)

    def test_keeps_the_second_hair_trial_in_groups_of_its_own_with_its_frames_and_events_lines(self):
        # D158, D160, D161: each launch of the trial, its picture at rest and its film, in a group of
        # its own, with what its frames and its journal said (the hair frame by frame: `hair=0111…`;
        # each frame whose camera frame changed: `frame:2@…`, then `frame-more:<count>`); the lines
        # of the trial are not counted with the app's.
        name = "essai-cheveu2-settled-hair-window-2"
        frames = (
            "frames variant=settled-hair-window ctx=1 t0=38.2 n=9 reflect=111111111 t=5.0,51.1,58.0"
            " ground=WWWWWWWWW hair=010101010 kind=1:lake anchor=1:0.840/0.430 zoom=1:1.000 buf=1:1206x2622"
        )
        events = (
            "events variant=settled-hair-window n=40 e=ground:lake@12.0,anchor*2:0.840/0.430@12.1,ctx@38.2,"
            "hold@38.2,held:5.0@43.2,first-queued@43.3,first-shown@50.1,frame:2@50.1,frame:3@57.0,"
            "frame-more:30@120.3"
        )
        notes = (
            f"{name}: ground in-scene variant=settled-hair-window expected=lake frames=6 since=40.0s"
            " last-frame=6012ms gl=- gl-steps=1.garden.ground:1282 shader=- three=- 98000 ms\n"
            f"{name}: {frames} 121000 ms\n"
            f"{name}: {events} 121000 ms\n"
            "ecran-jardin-fr-clair: ground in-scene variant=normal expected=lake frames=6 gl-steps=none\n"
            "ecran-jardin-fr-clair: frames variant=normal ctx=1 t0=40.0 n=20 reflect=1 t=0.0\n"
            "ecran-jardin-fr-clair: events variant=normal n=1 e=ctx@40.0\n"
        )
        film = [f"essai-film-{name}-{seconds:03d}.png" for seconds in (15, 120)]
        result, kept, readme = self.run_publish(
            {
                f"{name}.png": png(),
                "ecran-jardin-fr-clair.png": png(),
                **{picture: png() for picture in film},
                screens.GROUND_NOTES: notes.encode(),
            }
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn(screens.GROUND_NOTES, kept)
        for picture in [f"{name}.png", *film]:
            self.assertIn(picture, kept)
        self.assertIn(f"## {screens.HAIR2_GROUP}\n", readme)
        intro = readme[readme.index(f"## {screens.HAIR2_GROUP}\n") :]
        self.assertIn("D161", intro[: intro.index("## ", 3)])
        self.assertIn("quatorze", intro[: intro.index("## ", 3)])
        heading = f"## {screens.HAIR2_GROUP}, lancement 9 sur 14 : {screens.HAIR2_VARIANTS['settled-hair-window']}"
        self.assertIn(heading, readme)
        section = readme[readme.index(heading) :]
        section = section[: section.index("</table>")]
        for picture in [f"{name}.png", *film]:
            self.assertIn(f'src="{picture}"', section)
        self.assertIn(f"`{frames} 121000 ms`", section)
        self.assertIn(f"`{events} 121000 ms`", section)
        self.assertIn("**in-scene**, 6 images", section)
        self.assertIn("1.garden.ground:1282", section)
        # The app's count: only the app's picture, its ground line summed up as before.
        self.assertIn("1 en scène, 0 hors scène, 0 sans ligne", readme)
        self.assertIn("`ecran-jardin-fr-clair` : **in-scene**", readme)
        self.assertIn(f"Images : 1 sur {len(screens.APP_EXPECTED)}", readme)
        missing = readme[readme.index("## Images manquantes") :]
        self.assertNotIn("essai-", missing)

    def test_refuses_ground_notes_of_an_unexpected_shape(self):
        # Data from a job that ran third-party tools: a line that is not the app's is refused whole.
        for notes in (
            "ecran-jardin-fr-clair: ground in-scene `rm -rf`\n",
            "not-a-picture: ground in-scene expected=lake\n",
            "ecran-jardin-fr-clair: <img src=x onerror=alert(1)>\n",
            "ecran-jardin-fr-clair: ground in-scene \x1b[31m\n",
            "ecran-jardin-fr-clair: later ground in-scene expected=lake\n",
            "ecran-jardin-fr-clair: frames variant=normal `id`\n",
            "ecran-jardin-fr-clair: framesx variant=normal\n",
            "ecran-jardin-fr-clair: events variant=normal e=<script>\n",
            "ecran-jardin-fr-clair: eventsx variant=normal\n",
            "essai-eau-normal-1: frames variant=normal ctx=1\n",
        ):
            result, kept, readme = self.run_publish(
                {"ecran-jardin-fr-clair.png": png(), screens.GROUND_NOTES: notes.encode()}
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertNotIn(screens.GROUND_NOTES, kept, notes)
            self.assertNotIn("Le sol du jardin", readme)

    def test_the_total_allowed_holds_every_listed_picture(self):
        # D157: 291 pictures listed (the films of the water trial among them); D158: 300 (18
        # launches of its trial for 17); D160: 210 (8 launches for 18); D161: 264 (14 launches for
        # 8); D162: 266 (the friend's garden turned, light and dark). Even if the films were not
        # halved (`sips` failing in silence), at about 2 MB each (the size the cap was set from)
        # none would be refused for the total.
        self.assertEqual(len(screens.EXPECTED), 266)
        self.assertGreaterEqual(publish.MAX_TOTAL_BYTES, len(screens.EXPECTED) * 2 * 1024 * 1024)

    def test_keeps_a_halved_picture_of_a_film(self):
        # D157: the films' pictures are halved on the Mac (`sips -Z 1311`): 603 x 1311 for an iPhone's 1206 x 2622.
        name = "essai-film-essai-cheveu2-settled-first-1-015.png"
        self.assertEqual(publish.png_size(png(603, 1311)), (603, 1311))
        result, kept, readme = self.run_publish({"ecran-jardin-fr-clair.png": png(), name: png(603, 1311)})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn(name, kept)
        self.assertIn(f"<code>{name}</code> 603×1311", readme)

    def test_png_size_refuses_trailing_bytes(self):
        self.assertEqual(publish.png_size(png(5, 6)), (5, 6))
        self.assertIsNone(publish.png_size(png() + b"x"))


if __name__ == "__main__":
    unittest.main()
