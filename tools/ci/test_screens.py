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
            if shot.guard:
                self.assertEqual(shot.name, "garde-cheveu-jardin-fr-clair.png")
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

    def test_the_retired_trials_leave_no_table_no_shot_and_no_picture(self):
        # D164: the trials of D155, D157, D158, D160 and D161 gave their answers; their tables,
        # their launches and their pictures are gone (the decisions stay in docs/DECISIONS.md).
        for table in (
            "GROUND_EXPERIMENT_SCREENS",
            "GROUND_VARIANTS",
            "WATER_FILM",
            "WATER_VARIANTS",
            "WATER_ORDER",
            "WATER_GROUP",
            "FIRST_FRAME_FILM",
            "FIRST_FRAME_VARIANTS",
            "FIRST_FRAME_ORDER",
            "FIRST_FRAME_GROUP",
            "HAIR_FILM",
            "HAIR_VARIANTS",
            "HAIR_ORDER",
            "HAIR_GROUP",
            "HAIR2_FILM",
            "HAIR2_VARIANTS",
            "HAIR2_ORDER",
            "HAIR2_GROUP",
            "TRIAL_GROUPS",
        ):
            self.assertFalse(hasattr(screens, table), table)
        for prefix in ("essai-sol-", "essai-eau-", "essai-premiere-", "essai-cheveu-", "essai-cheveu2-"):
            self.assertFalse([name for name in screens.EXPECTED if prefix in name], prefix)
        for shot in screens.SHOTS:
            for attribute in ("variant", "slug", "trial", "experiment"):
                self.assertFalse(hasattr(shot, attribute), attribute)

    def test_the_plan_has_the_guard_as_its_thirteenth_field_and_only_on_the_guard_launch(self):
        rows = [line.split("\t") for line in screens.plan().splitlines()]
        self.assertEqual({len(row) for row in rows}, {14})
        self.assertEqual([row[0] for row in rows if row[12] != "-"], ["garde-cheveu-jardin-fr-clair"])
        self.assertEqual({row[12] for row in rows}, {"-", "hair"})
        # The words the app and the workflow read for it.
        parse = (HERE.parent.parent / "src/features/screen-check/parse.ts").read_text(encoding="utf-8")
        self.assertIn("hairGuard: 'screenCheckHairGuard'", parse)
        self.assertNotIn("screenCheckGroundVariant", parse)
        workflow = (HERE.parent.parent / ".github/workflows/ios-check.yml").read_text(encoding="utf-8")
        self.assertIn('[ "$guard" = "-" ] || args+=(-screenCheckHairGuard 1)', workflow)
        self.assertNotIn("screenCheckGroundVariant", workflow)

    def test_the_hair_guard_is_one_filmed_launch_of_the_ripe_garden_after_the_first_one(self):
        # D164: what `settled-first` was in D161, kept as a guard against the loss of the lake: the
        # home's ripe garden (the demonstration's history, French, light, by day, as
        # `ecran-jardin-fr-clair`), its first frame held until the home has settled and its flat
        # ground left out, so that only the 3D shows the lake; filmed 15 s x 8, photographed at rest.
        guards = [shot for shot in screens.SHOTS if shot.guard]
        self.assertEqual(len(guards), 1)
        guard = guards[0]
        jardin = next(shot for shot in screens.SHOTS if shot.name == "ecran-jardin-fr-clair.png")
        self.assertEqual((guard.look, guard.language, guard.screen), ("light", "fr", jardin.screen))
        self.assertEqual((guard.seed, guard.hour, guard.wait), (jardin.seed, jardin.hour, jardin.wait))
        self.assertEqual(guard.film, (15, 8))
        self.assertEqual(guard.signal, "rest")
        self.assertEqual(guard.timeout, screens.REST_TIMEOUT)
        self.assertEqual(guard.group, screens.GUARD_GROUP)
        self.assertIn("garde-fou", screens.GUARD_GROUP)
        # Before the drought's history replaces the demonstration's, after the garden it copies.
        order = [shot.name for shot in screens.SHOTS]
        self.assertLess(order.index("ecran-jardin-fr-clair.png"), order.index(guard.name))
        self.assertLess(order.index(guard.name), order.index("ecran-jardin-sec-fr-clair.png"))
        # Its film, in its own group; the pictures of the guard are not screens of the app.
        film = [name for name in screens.EXPECTED if name.startswith("essai-film-garde-")]
        self.assertEqual(film, [f"essai-film-garde-cheveu-jardin-fr-clair-{seconds:03d}.png" for seconds in range(15, 121, 15)])
        self.assertEqual({screens.FILM_GROUPS[name] for name in film}, {screens.GUARD_GROUP})
        rows = {line.split("\t")[0]: line.split("\t") for line in screens.plan().splitlines()}
        self.assertEqual(rows["garde-cheveu-jardin-fr-clair"][12:], ["hair", "15x8"])
        self.assertEqual(len(rows), 128 + 1)
        # 128 screens of the app (D162: the friend's garden turned, twice; D165: the lake's bed, 4).
        self.assertFalse([name for name in screens.APP_EXPECTED if name.startswith(("essai-", "garde-"))])
        self.assertEqual(len(screens.APP_EXPECTED), 128)
        self.assertEqual(len(screens.SHOTS), 128 + 1)
        # The long film (16), the film of the flat bed (D165: 4), the guard's picture and its film (1 + 8).
        self.assertEqual(len(screens.EXPECTED) - len(screens.APP_EXPECTED), 16 + 4 + 1 + 8)

    def test_the_long_opening_film_is_the_first_filled_launch_only(self):
        # D156: the home garden of the first filled launch (cold), one picture every 15 s from 15 s
        # to 240 s after the launch. D157: the warm English one leaves the plan.
        rows = [line.split("\t") for line in screens.plan().splitlines()]
        filmed = [row for row in rows if row[13] == "15x16"]
        self.assertEqual([row[0] for row in filmed], ["ecran-jardin-fr-clair"])
        expected = [f"essai-film-ecran-jardin-fr-clair-{seconds:03d}.png" for seconds in range(15, 241, 15)]
        self.assertEqual(len(expected), 16)
        for name in expected:
            self.assertIn(name, screens.EXPECTED)
        self.assertEqual(
            [name for name in screens.EXPECTED if name.startswith("essai-film-ecran-jardin-fr-clair-")], expected
        )
        self.assertIn("Film de l'ouverture : Jardin (accueil), à 45 s", screens.EXPECTED["essai-film-ecran-jardin-fr-clair-045.png"])
        self.assertEqual({screens.FILM_GROUPS[name] for name in expected}, {"Le film de l'ouverture du jardin (D156)"})

    def test_films_the_flat_bed_before_the_3d_once(self):
        # D165: the flat bed (react-native-svg: patterns, masks) is only seen before the 3D garden,
        # which the photographs taken at rest never show. One screen of the lake's bed is filmed from
        # its launch, one picture every 15 s, four of them: the young garden left dry, at dawn (the
        # ripples of the bare bed in a light that shows them).
        rows = [line.split("\t") for line in screens.plan().splitlines()]
        filmed = [row for row in rows if row[13] not in ("-", "15x16") and not row[0].startswith("garde-")]
        self.assertEqual([(row[0], row[13]) for row in filmed], [("ecran-jeune-a-sec-aube-fr-clair", "15x4")])
        expected = [f"essai-film-ecran-jeune-a-sec-aube-fr-clair-{seconds:03d}.png" for seconds in (15, 30, 45, 60)]
        self.assertEqual(
            [name for name in screens.EXPECTED if name.startswith("essai-film-ecran-jeune-")], expected
        )
        for name in expected:
            self.assertEqual(screens.FILM_GROUPS[name].split(" (")[0], screens.LAKE_BED_GROUP.split(" (")[0])
        self.assertNotIn("essai-film-ecran-jardin-en-clair-240.png", screens.EXPECTED)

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
        # D165: the lake's dry bed at night and at sunset come after them, with the same history.
        self.assertEqual(
            [shot.name for shot in screens.SHOTS if shot.seed == "drought"],
            [
                dry.name,
                profile.name,
                "ecran-jardin-sec-nuit-fr-clair.png",
                "ecran-jardin-sec-coucher-fr-clair.png",
            ],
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

    def test_the_workflow_ends_a_filmed_launch_once_its_film_is_over_and_copies_no_trial_lines(self):
        # D164: after the film, before `terminate`, nothing more is copied (the lines `frames` and
        # `events` of the trials are gone); the ground's line of the photograph is copied before.
        workflow = (HERE.parent.parent / ".github/workflows/ios-check.yml").read_text(encoding="utf-8")
        step = workflow[workflow.index("wait \"$film_pid\"") : workflow.index('xcrun simctl terminate "$SIM_UDID" com.omazi.quran || true\n          }')]
        self.assertNotIn("for kind in", step)
        self.assertNotIn("frames", step)
        self.assertNotIn("events", step)
        self.assertIn(f"build/crash/{screens.GROUND_NOTES}", workflow)
        self.assertIn("timeout-minutes: 185", workflow)
        self.assertNotIn("timeout-minutes: 210", workflow)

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
        self.assertIn("read -r name look lang locale screen page script seed wait hour signal timeout guard film", workflow)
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
        # D165: the lake's bed, four more (the Arabic one with the Arabic screens: no new switch).
        self.assertEqual(len(screens.APP_EXPECTED), 97 + 6 + 1 + 3 + 4 + 2 + 5 + 4 + 2 + 4)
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
        # D153, D155, D164: at each photograph of a garden, the app writes a line on its ground (the
        # ground asked, what the scene holds, the frames drawn with it, the errors; no reading of
        # the screen: the photograph says whether the ground is there); the check gathers them in
        # screen-notes.txt, published next to the pictures.
        young = "ecran-jeune-hizb-1-fr-clair"
        late = "ecran-jardin-fr-clair"
        notes = (
            f"{young}: ground in-scene expected=lake scene=lake in-scene=yes frames=6 gl=1282 shader=- three=- 4822 ms\n"
            f"{late}: ground in-scene expected=lake frames=9 gl=- shader=- three=-"
            " rest=not-yet home=calm garden=moving(ready:yes,loaded:no) 70120 ms\n"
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
        self.assertIn(f"`{young}` : **in-scene**, 6 images, erreurs GL : 1282", readme)
        self.assertIn(f"`{late}` : **in-scene**, 9 images", readme)
        self.assertIn("pas au repos : home=calm garden=moving(ready:yes,loaded:no)", readme)
        # The fields of the trials are no longer summed up.
        self.assertNotIn("dernière image", readme)
        self.assertNotIn("erreurs GL par étape", readme)
        self.assertNotIn("essai du sol", readme)
        self.assertIn(f"Images : 1 sur {len(screens.APP_EXPECTED)}", readme)

    def test_keeps_the_friend_garden_lines_apart_from_the_ground(self):
        # D162: a friend's page says what its garden waited for; not a line on a ground.
        friend = "ecran-proche-jardin-fr-clair"
        turned = "ecran-proche-jardin-tourne-fr-sombre"
        notes = (
            f"{friend}: friend-garden level=3 art=model art-ready=2310ms page-open=14022ms 14100 ms\n"
            f"{turned}: no friend-garden line\n"
            "ecran-jardin-fr-clair: ground in-scene expected=lake frames=9 4822 ms\n"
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

    def test_keeps_the_hair_guard_with_its_film_in_a_group_of_its_own_and_says_what_to_look_at(self):
        # D164: the guard of the hair (D161): its picture at rest and its film in a group of their
        # own, one sentence on what is looked at there, and what the app said of its ground at rest;
        # it is not counted with the app's screens, nor in the summary of their ground.
        name = "garde-cheveu-jardin-fr-clair"
        film = [f"essai-film-{name}-{seconds:03d}.png" for seconds in (15, 120)]
        notes = (
            f"{name}: ground in-scene expected=lake scene=lake in-scene=yes frames=6 gl=- shader=- three=-"
            " guard-held=5230ms guard-contexts=1 98000 ms\n"
            "ecran-jardin-fr-clair: ground in-scene expected=lake frames=6 gl=- shader=- three=-\n"
        )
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
        heading = f"## {screens.GUARD_GROUP}\n"
        self.assertIn(heading, readme)
        section = readme[readme.index(heading) :]
        section = section[: section.index("</table>")]
        self.assertEqual(readme.count(heading), 1)
        # One sentence on what is looked at: the 3D lake must be there at the end.
        self.assertIn("le lac 3D doit être là à la fin", section)
        for picture in [f"{name}.png", *film]:
            self.assertIn(f'src="{picture}"', section)
        # D166: what the guard held, from its own line: the proof that the first frame waited.
        self.assertIn("À la photo : **in-scene**, 6 images, première image retenue 5,2 s", section)
        # The app's count: only the app's picture, its ground line summed up as before.
        self.assertIn("1 en scène, 0 hors scène, 0 sans ligne", readme)
        self.assertIn("`ecran-jardin-fr-clair` : **in-scene**", readme)
        self.assertNotIn(f"`{name}` : **in-scene**", readme.replace(section, ""))
        self.assertIn(f"Images : 1 sur {len(screens.APP_EXPECTED)}", readme)
        missing = readme[readme.index("## Images manquantes") :]
        self.assertNotIn("essai-", missing)
        self.assertNotIn("garde-", missing)

    def test_the_guard_says_so_when_its_picture_is_there_without_a_ground_line(self):
        result, _, readme = self.run_publish({"garde-cheveu-jardin-fr-clair.png": png(), "ecran-jardin-fr-clair.png": png()})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("À la photo : pas de ligne sur le sol.", readme)

    def test_the_guard_says_when_its_first_frame_was_still_held_or_never_asked(self):
        # D166: its line may be the one written while the rest is long in coming.
        name = "garde-cheveu-jardin-fr-clair"
        for fields, said in (
            ("guard-held=no guard-holding=61000ms guard-contexts=1", "première image encore retenue (61,0 s)"),
            ("guard-held=- guard-contexts=0", "première image jamais demandée"),
        ):
            notes = f"{name}: ground no-gl expected=lake scene=- frames=0 gl=- shader=- three=- {fields} rest=not-yet home=calm garden=moving 98000 ms\n"
            result, _, readme = self.run_publish(
                {f"{name}.png": png(), "ecran-jardin-fr-clair.png": png(), screens.GROUND_NOTES: notes.encode()}
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertIn(f"À la photo : **no-gl**, 0 images, {said}", readme)

    def test_refuses_ground_notes_of_an_unexpected_shape(self):
        # Data from a job that ran third-party tools: a line that is not the app's is refused whole.
        for notes in (
            "ecran-jardin-fr-clair: ground in-scene `rm -rf`\n",
            "not-a-picture: ground in-scene expected=lake\n",
            "ecran-jardin-fr-clair: <img src=x onerror=alert(1)>\n",
            "ecran-jardin-fr-clair: ground in-scene \x1b[31m\n",
            "ecran-jardin-fr-clair: later ground in-scene expected=lake\n",
            # D164: the lines of the trials (`frames`, `events`) are no longer the app's.
            "ecran-jardin-fr-clair: frames variant=normal ctx=1\n",
            "ecran-jardin-fr-clair: events variant=normal n=1 e=ctx@40.0\n",
            "essai-eau-normal-1: ground in-scene expected=lake\n",
        ):
            result, kept, readme = self.run_publish(
                {"ecran-jardin-fr-clair.png": png(), screens.GROUND_NOTES: notes.encode()}
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertNotIn(screens.GROUND_NOTES, kept, notes)
            self.assertNotIn("Le sol du jardin", readme)

    def test_the_total_allowed_holds_every_listed_picture(self):
        # D157: 291 pictures listed; D161: 264; D162: 266 (the friend's garden turned, light and
        # dark); D164: 149 (the 14 launches of the hair trial leave, one guard launch and its film
        # of 8 stay); D165: 157 (four screens of the lake's bed, and the film of its flat bed, 4). Even if
        # the films were not halved
        # (`sips` failing in silence), at about 2 MB each (the size the cap was set from) none would
        # be refused for the total.
        self.assertEqual(len(screens.EXPECTED), 157)
        self.assertGreaterEqual(publish.MAX_TOTAL_BYTES, len(screens.EXPECTED) * 2 * 1024 * 1024)

    def test_keeps_a_halved_picture_of_a_film(self):
        # D157: the films' pictures are halved on the Mac (`sips -Z 1311`): 603 x 1311 for an iPhone's 1206 x 2622.
        name = "essai-film-garde-cheveu-jardin-fr-clair-015.png"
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


class LakeBedScreensTest(unittest.TestCase):
    """D165: four screens to judge the lake's bed, each from its own history, at its own hour."""

    def test_the_four_screens_of_the_lake_bed(self):
        shots = {shot.name: shot for shot in screens.SHOTS}
        expected = {
            "ecran-jeune-a-sec-nuit-ar-clair.png": ("young-left", "ar", "22"),
            "ecran-jeune-a-sec-aube-fr-clair.png": ("young-left", "fr", "07:05"),
            "ecran-jardin-sec-nuit-fr-clair.png": ("drought", "fr", "22"),
            "ecran-jardin-sec-coucher-fr-clair.png": ("drought", "fr", "16:25"),
        }
        for name, (seed, language, hour) in expected.items():
            self.assertIn(name, screens.APP_EXPECTED)
            shot = shots[name]
            self.assertEqual((shot.seed, shot.language, shot.hour, shot.screen), (seed, language, hour, "garden"))
            self.assertEqual(shot.look, "light")

    def test_the_drought_comes_last(self):
        # The drought's history replaces the demonstration's: nothing after it may need that one.
        order = [shot.name for shot in screens.SHOTS]
        last_other = max(i for i, shot in enumerate(screens.SHOTS) if shot.seed not in ("drought",))
        first_drought = min(i for i, shot in enumerate(screens.SHOTS) if shot.seed == "drought")
        self.assertGreater(first_drought, last_other)
        self.assertEqual(order[-1], "ecran-jardin-sec-coucher-fr-clair.png")

    def test_the_hours_are_ones_the_app_reads(self):
        # `parseCheckHour` takes HH or HH:MM only.
        import re

        for _slug, _label, _seed, _language, hour in screens.LAKE_BED_SCREENS:
            self.assertRegex(hour, re.compile(r"^\d{2}(:\d{2})?$"))
