"""The pictures the iOS check takes, in one place.

    python3 tools/ci/screens.py plan     # one tab-separated line per picture (14 columns), read by ios-check.yml
    python3 tools/ci/screens.py names    # the file names

`.github/workflows/ios-check.yml` takes the pictures from this list; `tools/ci/publish-screens.py`
keeps from the artifact only the names this list gives, whatever else the artifact holds. The
screens are opened by launch arguments that only a build made for the check understands
(`src/features/screen-check`, docs/BUILD.md).

The 14 columns of `plan`: name (without .png), appearance, language, locale, screen, page, script,
seed, seconds to wait, hour, signal, timeout, guard (D164: `hair` on the one launch of the hair's
guard, `-` elsewhere), film (D156: `15x16` = one extra picture every 15 s, 16 of them, for the
screens that carry a film; `15x8` for the hair's guard; `15x4` for the flat bed, D165; `-` otherwise). An empty field is written
`-`.
"""

import sys

# The one text file of the crash hunt that may be published next to the pictures
# (tools/ci/crash-report.py writes it; publish-screens.py checks it). Its first line is
# "VERDICT: " and one of these words.
CRASH_REPORT = "crash-report.txt"
CRASH_VERDICTS = ("OK", "CRASH", "INCOMPLETE")

# D153: at each photograph of a screen with the home garden, the app writes a line on its ground
# (src/features/garden/garden3d/ground-check.ts: `ground <verdict> ...`); ios-check.yml gathers them, `<picture name>: <line>`, in this file, which
# publish-screens.py checks and publishes next to the pictures. D162: and, for a friend's page, the
# line on what its garden waited for (`friend-garden ...`).
GROUND_NOTES = "screen-notes.txt"

# Réglages › Revoir la présentation: the eleven pages (src/features/onboarding/pages.ts, D113). A
# test of the app (src/features/screen-check/__tests__/door.test.ts) fails when this is not the app's.
REPLAY_PAGES = 11

# ---- D150 : l'introduction du premier jour, racontée par l'accueil -------------------------------
# Plus de pages : l'accueil lui-même, au premier lancement (src/features/first-day). Chaque moment
# où l'histoire attend la personne est photographié, tenu (`-screenCheckGo first-day
# -screenCheckPage N`, src/features/screen-check/parse.ts FIRST_DAY_CHECK_RESTS, même ordre), et
# l'appli dit `rest` quand il est à l'écran. Les instants en mouvement (la goutte, l'eau qui remplit
# les canaux, le lac qui s'étend) ne sont pas photographiés. (page, slug, label.)
FIRST_DAY_SCREENS = [
    (1, "terre", "La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. »"),
    (2, "eau", "L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. »"),
    (3, "pousse", "Le temps : le doigt sur le fil au hizb 40, le jardin a poussé"),
    (4, "soif", "Le temps : doigt levé, 9 jours sans lecture, le jardin desséché"),
    (5, "objectif", "L’objectif : le jardin revenu au jour 1, la feuille de l’objectif"),
]
# ---- fin du bloc D150 ------------------------------------------------------------------------------

LANGUAGES = {
    "fr": ("fr_FR", "français"),
    "en": ("en_US", "anglais"),
    "ar": ("ar_SA", "arabe"),
}
LOOKS = {"light": ("clair", "mode clair"), "dark": ("sombre", "mode sombre")}

# Screens opened after the app is filled with its made-up history: (slug, label, launch screen,
# page, script, seconds to wait once it is open).
FILLED_SCREENS = [
    ("jardin", "Jardin (accueil)", "garden", None, None, 5),
    ("coran", "Onglet Coran", "quran", None, None, 0),
    ("lecteur-uthmani", "Lecteur, écriture uthmani, page 3", "reader", 3, "uthmani", 4),
    ("lecteur-simple", "Lecteur, écriture simple, page 3", "reader", 3, "imlaei", 4),
    # D148, « la page reliée »: where two sheets meet (the folio of page 3, the gap of the surround,
    # the band of page 4), and the leather binding carrying the bar of « Écouter ».
    (
        "lecteur-jonction",
        "Lecteur : la fin de la feuille de la page 3, son folio, la feuille de la page 4",
        "reader-junction",
        3,
        "uthmani",
        4,
    ),
    (
        "lecteur-reliure-ecoute",
        "Lecteur page 3 : la reliure de cuir porte la barre d'« Écouter »",
        "reader-listening",
        3,
        "uthmani",
        4,
    ),
    ("ecoute", "Écoute et reconnaissance (prête, micro éteint)", "listening", None, None, 2),
    ("proches", "Onglet Proches", "friends", None, None, 2),
    ("proche-jardin", "Jardin d'un proche (démonstration)", "friend", None, None, 2),
    # D162: the same garden turned by an eighth of a turn (`-screenCheckPage 2`), as a finger turns
    # it: the proof that it is the friend's own 3D garden (level 3, « Verger au bord de l'eau »).
    (
        "proche-jardin-tourne",
        "Jardin d'un proche, tourné d'un huitième de tour (démonstration)",
        "friend",
        2,
        None,
        2,
    ),
    ("reglages", "Réglages", "settings", None, None, 0),
]

# The names in Amiri Bold with tall letters (D123): on iOS the top of a line shorter than the font
# was cut (the madda of « آل عمران » in a row of the Coran tab); only the simulator shows it, the
# web never cuts. Opened with the demonstration's history, each once, in the language where the
# name is drawn in Amiri Bold: the gold name of « Reprendre » is only written beside a Latin name
# (in Arabic the card's title is the name, D122), the names of « Écouter » are Arabic in Arabic.
# Placed in the blocks of their language, so that the app restarts for no new language.
# (slug, label, language, screen, page, script, wait).
AMIRI_BOLD_SCREENS = [
    (
        "coran-reprendre",
        "Onglet Coran, « Reprendre » sur Al-An'am : « الأنعام » en or, la hamza sur l'alif",
        "fr",
        "quran",
        128,
        None,
        0,
    ),
    ("recitants", "Écouter : le mur des récitants, leurs noms en arabe", "ar", "reciters", None, None, 2),
    ("lecteur-audio", "Écouter : le lecteur, le grand nom du récitant", "ar", "player", None, None, 2),
    (
        "lecteur-ecoute",
        "Lecteur page 128 : « سورة الأنعام » et la barre d'écoute avec le nom du récitant",
        "ar",
        "reader-listening",
        128,
        "uthmani",
        4,
    ),
    # D125: an Arabic title of AppText with stacked signs (« لم يُحمَّل النموذج الصوتي », a damma
    # and a shadda over a letter): the listening screen when the speech model does not load.
    (
        "ecoute-echec",
        "Écoute : le modèle vocal ne se charge pas, titre « لم يُحمَّل النموذج الصوتي »",
        "ar",
        "listening-failed",
        None,
        None,
        2,
    ),
]

# The profile « La semaine au jardin » (D134), each with its own history: the demonstration with
# its week ending on the last Sunday (`-screenCheckSeed week`), so that its week is filled from
# Monday whatever the day the check runs (a Monday showed one day); the finger held on Tuesday
# (`-screenCheckPage 2`: the second day of the canal); the first day (the young garden's « day-one »,
# nothing read). (slug, label, page, seed, seconds to wait once it is open.)
PROFILE_SCREENS = [
    ("profil", "Profil : la semaine au jardin (semaine finie dimanche dernier)", None, "week", 1),
    ("profil-doigt-mardi", "Profil : le doigt sur mardi, la fontaine et le jardin de mardi soir", 2, "week", 1),
    ("profil-premier-jour", "Profil : le premier jour, rien de lu, la terre nue", None, "day-one", 1),
]

# Screens of the levels and badges (D46), opened after the app is filled with the gardens history
# (one khatma completed, the next under way: -screenCheckSeed gardens). Same fields.
GARDEN_SCREENS = [
    ("profil-badges", "Profil : niveau, jardin en cours, badges", "profile", None, None, 1),
    ("mes-jardins", "Mes jardins (chemin des niveaux)", "gardens", None, None, 1),
    ("khatma-terminee", "Khatma terminée (célébration)", "khatma", None, None, 3),
]

# The dry garden (garden v2, D60): the home after ten days without reading (-screenCheckSeed
# drought), where the phone's own GL must show the water gone, the bare broadleaves and the brown
# pines. Same fields.
DROUGHT_SCREENS = [
    ("jardin-sec", "Jardin (accueil) en sécheresse, dix jours sans lecture", "garden", None, None, 5),
    # D142 : le portrait d'aujourd'hui montre la soif quand le jardin a soif (décision D139,
    # point D133-2). Ici, avec l'histoire de la sécheresse, qui est la dernière de la liste.
    ("profil-sec", "Profil : le jardin a soif, le portrait d'aujourd'hui jaunit", "profile", None, None, 1),
]

# The young garden of « L'eau d'abord » (D111, D115) and its first tree (D116): the home in its
# eight first states, each from its own made-up history (-screenCheckSeed:
# src/features/screen-check/parse.ts CHECK_YOUNG_SEEDS), in the light and at night.
# (slug, label, seed, seconds to wait once it is open).
YOUNG_GARDEN_SCREENS = [
    ("jeune-jour-1", "Jardin : jour 1, avant de lire", "day-one", 5),
    ("jeune-1-page", "Jardin : une page lue aujourd'hui, le bassin plein", "first-page", 5),
    # D117: each label says how the pages were read, so that the count of the day reads right.
    ("jeune-6-pages", "Jardin : six pages lues (cinq hier, une aujourd'hui), l'eau avance", "six-pages", 5),
    (
        "jeune-hizb-1",
        "Jardin : hizb 1 terminé aujourd'hui (onze pages en trois jours), l'eau aux quatre bouts",
        "first-hizb",
        5,
    ),
    ("jeune-a-sec", "Jardin : jeune jardin laissé quatre jours", "young-left", 5),
    # D115: fourteen days, dead for the garden module; the screen is the young garden waiting.
    ("jeune-14-jours", "Jardin : jeune jardin laissé quatorze jours, l'eau t'attend", "young-dry", 5),
    # D116: the first tree right after the water, on the real soil, the whole island.
    ("jeune-arbre-pousse", "Jardin : le premier arbre pousse, hizb 2, dix pages sur onze", "tree-growing", 5),
    ("jeune-arbre", "Jardin : le premier arbre, hizb 2 terminé", "first-tree", 5),
]

# L'objectif du jour atteint (D142, maquette « accueil v2 », huitième état) : « Objectif atteint »
# au début de la ligne du jour, le fil d'eau en or, et le vert qui s'efface derrière un bouton de
# verre. Sa propre histoire (-screenCheckSeed goal : parse.ts CHECK_YOUNG_SEEDS).
# (slug, label, seed, secondes d'attente une fois ouvert).
GOAL_SCREENS = [
    ("jardin-objectif", "Jardin (accueil) : objectif du jour atteint, le fil d'or", "goal", 5),
]

# ---- D156 : le film de l'ouverture du jardin ------------------------------------------------------
# Sur le simulateur le jardin 3D se dessine très lentement ; au contrôle de 3454b1a6, la photo prise
# avant le repos montrait l'île sans son lac. Pour un lancement du jardin (le premier lancement
# rempli, à froid), le contrôle prend en plus une capture toutes les FILM[0] secondes, FILM[1] fois,
# à partir du lancement : `essai-film-<écran>-<SSS>.png` (SSS = les secondes, sur trois chiffres).
# Ce ne sont pas des écrans de l'appli (le préfixe `essai-` les sort de APP_EXPECTED).
FILM = (15, 16)  # (pas en secondes, nombre d'images)
FILM_GROUP = "Le film de l'ouverture du jardin (D156)"
# ---- fin du bloc D156 -----------------------------------------------------------------------------

# ---- D164 : le garde-fou du cheveu de la caméra ---------------------------------------------------
# D161 : sur le simulateur, le lac 3D du jardin mûr manquait quand la première image du contexte GL
# partait avant que l'accueil ait mesuré sa pièce ; l'appli porte donc le cheveu de sa caméra dès la
# 2e image (`GARDEN_3D.cameraHair`, garden-three.ts), ce qui l'a ramené 26 fois sur 26. Ce lancement
# le garde : le même accueil que `ecran-jardin-fr-clair`, mais dans le cas provoqué (la première
# image attend que le cadre de l'accueil n'ait plus bougé depuis 5 s) et sans le sol à plat de
# D159 sous la 3D (`-screenCheckHairGuard 1`), pour que seul le GL montre le lac. Filmé GUARD_FILM[0]
# s × GUARD_FILM[1] et photographié au repos : le lac 3D doit y être à la fin. Pas un écran de
# l'appli (le préfixe `garde-` le sort de APP_EXPECTED).
GUARD_FILM = (15, 8)  # (pas en secondes, nombre d'images) : 120 s
GUARD_GROUP = "Le garde-fou du cheveu de la caméra (D161, D164)"
GUARD_NAME = "garde-cheveu-jardin-fr-clair.png"
# ---- fin du bloc D164 -----------------------------------------------------------------------------

# ---- D165 : le lit du lac (le sol sans eau) --------------------------------------------------------
# Ce qu'il faut pour juger le lit du lac de l'accueil (maquette « sol-nuit » validée le 15 décembre
# 2026) au-delà des écrans de nuit déjà au plan (jeune jardin, premier jour, l'eau avance) : le
# jardin mûr qui se dessèche de nuit (craquelures, ciel de nuit), l'écran exact du signalement du
# propriétaire (jeune jardin à sec, de nuit, en arabe), un coucher sur terre sèche et une aube sur la
# terre nue. La machine de CI est en UTC (lieu de repli 30° N 0°) : en décembre 16 h 25 y donne le
# ciel de 18 h 12 de la maquette et 7 h 05 celui de 6 h 20 (un mois plus tard, une dizaine de minutes
# de moins : à revoir si le contrôle tourne loin de décembre). (slug, label, seed, langue, heure.)
LAKE_BED_SCREENS = [
    ("jeune-a-sec-nuit", "Jardin : jeune jardin à sec, de nuit, 22 h (le signalement du 14 décembre)", "young-left", "ar", "22"),
    ("jeune-a-sec-aube", "Jardin : jeune jardin à sec, à l'aube (ciel de 6 h 20)", "young-left", "fr", "07:05"),
    ("jardin-sec-nuit", "Jardin (accueil) en sécheresse, de nuit, 22 h : le lit craquelé", "drought", "fr", "22"),
    ("jardin-sec-coucher", "Jardin (accueil) en sécheresse, au coucher (ciel de 18 h 12)", "drought", "fr", "16:25"),
]
LAKE_BED_GROUP = "Le lit du lac, le sol sans eau (D165)"
# Le lit à plat (react-native-svg : motifs et masques) ne se voit qu'avant le jardin 3D, ce que les
# photos prises au repos ne montrent jamais. Un écran du lit est donc filmé depuis son lancement,
# BED_FILM[0] s × BED_FILM[1] : le jeune jardin à sec à l'aube (les rides de la terre nue, dans une
# lumière qui les montre). Environ une minute de contrôle en plus.
BED_FILM = (15, 4)  # (pas en secondes, nombre d'images)
BED_FILM_SCREEN = "jeune-a-sec-aube"
# ---- fin du bloc D165 -----------------------------------------------------------------------------

# The moments photographed while they happen (D117), apart from the states at rest: the history
# is left as if its moment had not been seen yet (-screenCheckSeed: parse.ts CHECK_MOMENT_SEEDS),
# the app plays it and holds its garden at the moment's heart, then says so.
# (slug, label, seed).
MOMENT_SCREENS = [
    (
        "jeune-premiere-eau",
        "Jardin : « La première eau », le bassin se remplit, la vague de lumière sur le plan (moment tenu)",
        "first-water",
    ),
]

# --- D149, the entrance « On descend dans le jardin » (a block of its own) -----------------------
# Held at an instant over the demonstration's garden (-screenCheckSeed launch-…:
# src/features/screen-check/parse.ts CHECK_LAUNCH_SEEDS); the app says `moment launch-…` once that
# instant is on the screen. By day in the light appearance, at night in the dark one: the launch
# screen follows the appearance, the clouds the hour. The check's build skips the entrance in front
# of every other screen. (slug, label, seed.)
LAUNCH_SCREENS = [
    ("lancement-nom", "Entrée : la brume et le nom en or (0,36 s, tenu)", "launch-name"),
    ("lancement-nuages", "Entrée : les nuages s'ouvrent sur le jardin (0,72 s, tenu)", "launch-clouds"),
    (
        "lancement-arrivee",
        "Entrée : la goutte touche la fontaine, les mots de l'accueil arrivent (1,3 s, tenu)",
        "launch-arrival",
    ),
]
# --- end of D149 ---------------------------------------------------------------------------------

# The home screen says when it can be photographed (D117): the app writes a line in this file of
# its own folder (src/features/screen-check/rest-signal.tsx), `rest` once the screen and its garden
# are at rest, `moment ...` once a moment asked is held. The check waits for that word
# (tools/ci/wait-screen.py) instead of a number of seconds: the pictures of 5 December 2026 fell in
# the middle of moments, or before the garden was drawn (a frame takes ten seconds on the
# simulator). If the word never comes the picture is taken at the timeout, and the log says so.
STATE_FILE = "screen-check-state.txt"
# The screens that say it: the home (D117) and the profile, which draws the garden's portrait and
# prepares its figures (D134; its pictures of 8 December 2026, taken after ten seconds, showed the
# wheel of the figures and the still picture standing in for the garden).
# D162: and a friend's page, once the friend's own garden (level 3 for Mostapha) is drawn in 3D: its
# picture of d337e2a1 showed the first garden, taken before the garden of level 3 was there.
SAYS_ITS_REST = ("garden", "profile", "first-day", "friend")
REST_TIMEOUT = 90  # seconds: the first frame of the garden, several times over
# A friend's garden is downloaded first (its model, about 6 MB; the whole pack of 37 MB if the model
# alone is not published), then drawn: the simulator's first frames take seconds each.
FRIEND_REST_TIMEOUT = 180
MOMENT_TIMEOUT = 150  # the first frame, the camera's glide, the drop, then the frame held

# The hour the sky of the home and the paper of the reader are pinned to (-screenCheckHour). Without
# it the photographs follow the clock of the CI machine, which runs at night. The dark appearance
# always gives the night sky and the night page, whatever the hour: the "nuit" shots below are the
# light appearance at night.
DAY_HOUR = "10"
NIGHT_HOUR = "22"

# Screens photographed at night, in the light appearance only: (slug, label, screen, page, script, wait).
NIGHT_SCREENS = [
    ("jardin-nuit", "Jardin (accueil) de nuit, 22 h", "garden", None, None, 5),
    ("lecteur-uthmani-nuit", "Lecteur, écriture uthmani, page 3, de nuit, 22 h", "reader", 3, "uthmani", 4),
]

DEFAULT_WAIT = 9  # seconds between the launch and the picture; "wait" adds to it


class Shot:
    # seed: the made-up history to fill the app with ("demo", "gardens", "drought", or one of the
    # young garden's: "day-one", "first-page"...), or None for a first launch.
    # hour: the hour to pin the sky and the paper to ("10", "22:30"), or None for the real clock.
    # signal: the word of the app the picture waits for ("rest", "moment"), or None for a wait in
    # seconds. The home screen (the garden) and the profile always say when they are at rest.
    def __init__(
        self,
        name,
        label,
        group,
        look,
        language,
        screen,
        page=None,
        script=None,
        seed=None,
        wait=0,
        hour=None,
        signal=None,
        guard=False,
        film=None,
    ):
        self.name, self.label, self.group = name, label, group
        # D164: the one launch of the hair's guard (`-screenCheckHairGuard 1`): the first frame held
        # until the home has settled, the flat ground left out; False everywhere else.
        self.guard = guard
        # D156: None, or (step in seconds, number of pictures) of the film taken from the launch.
        self.film = film
        self.look, self.language = look, language
        self.screen, self.page, self.script, self.seed, self.wait = screen, page, script, seed, wait
        self.hour = hour
        self.signal = signal if signal is not None else ("rest" if screen in SAYS_ITS_REST else None)

    def film_frames(self):
        """The (file name, label) of each picture of this screen's film, in time order."""
        if self.film is None:
            return []
        step, count = self.film
        stem = self.name[: -len(".png")]
        return [
            (f"essai-film-{stem}-{step * i:03d}.png", f"Film de l'ouverture : {self.label}, à {step * i} s")
            for i in range(1, count + 1)
        ]

    @property
    def timeout(self):
        # The longest the check waits before the picture: for the app's word, or its plain wait.
        if self.signal == "moment":
            return MOMENT_TIMEOUT
        if self.signal == "rest":
            return FRIEND_REST_TIMEOUT if self.screen == "friend" else REST_TIMEOUT
        return DEFAULT_WAIT + self.wait


def _suffix(language, look):
    return f"{language}-{LOOKS[look][0]}"


def _how(language, look):
    return f"{LANGUAGES[language][1]}, {LOOKS[look][1]}"


def build() -> list[Shot]:
    shots: list[Shot] = []

    def first_day(language, look):
        # D150: the first launch, the home telling the first day, at the hour of the home's pictures
        # (the story tells its own dawn and morning; the goal shows the home's sky of that hour).
        group = f"L'introduction du premier jour, racontée par l'accueil ({_how(language, look)})"
        for page, slug, label in FIRST_DAY_SCREENS:
            shots.append(
                Shot(
                    f"intro-{page:02d}-{slug}-{_suffix(language, look)}.png",
                    label,
                    group,
                    look,
                    language,
                    "first-day",
                    page=page,
                    hour=DAY_HOUR,
                )
            )

    def replay(language, look):
        # Once the app is filled, the introduction is the eleven pages of Réglages (D113).
        group = f"Présentation revue depuis Réglages ({_how(language, look)})"
        for page in range(1, REPLAY_PAGES + 1):
            shots.append(
                Shot(
                    f"intro-revue-{page:02d}-{_suffix(language, look)}.png",
                    f"Page {page} sur {REPLAY_PAGES}",
                    group,
                    look,
                    language,
                    "onboarding",
                    page=page,
                    seed="demo",
                    hour=DAY_HOUR,
                )
            )

    def filled(language, look, only=None):
        group = f"Écrans de l'appli ({_how(language, look)})"
        screens_and_seeds = [(entry, "demo") for entry in FILLED_SCREENS] + [
            (entry, "gardens") for entry in GARDEN_SCREENS
        ]
        for (slug, label, screen, page, script, wait), seed in screens_and_seeds:
            if only is not None and slug not in only:
                continue
            shots.append(
                Shot(
                    f"ecran-{slug}-{_suffix(language, look)}.png",
                    label,
                    group,
                    look,
                    language,
                    screen,
                    page=page,
                    script=script,
                    seed=seed,
                    wait=wait,
                    hour=DAY_HOUR,
                    # D156: the home garden of the first filled launch (D157: the English one no more).
                    film=FILM if slug == "jardin" and look == "light" and language == "fr" else None,
                )
            )

    def profile(language, look, only=None):
        group = f"Écrans de l'appli ({_how(language, look)})"
        for slug, label, page, seed, wait in PROFILE_SCREENS:
            if only is not None and slug not in only:
                continue
            shots.append(
                Shot(
                    f"ecran-{slug}-{_suffix(language, look)}.png",
                    label,
                    group,
                    look,
                    language,
                    "profile",
                    page=page,
                    seed=seed,
                    wait=wait,
                    hour=DAY_HOUR,
                )
            )

    def in_amiri_bold(language, look):
        group = f"Les noms en Amiri Bold, lettres hautes ({_how(language, look)})"
        for slug, label, in_language, screen, page, script, wait in AMIRI_BOLD_SCREENS:
            if in_language != language:
                continue
            shots.append(
                Shot(
                    f"ecran-{slug}-{_suffix(language, look)}.png",
                    label,
                    group,
                    look,
                    language,
                    screen,
                    page=page,
                    script=script,
                    seed="demo",
                    wait=wait,
                    hour=DAY_HOUR,
                )
            )

    def in_a_drought(language, look):
        group = f"Écrans de l'appli en sécheresse ({_how(language, look)})"
        for slug, label, screen, page, script, wait in DROUGHT_SCREENS:
            shots.append(
                Shot(
                    f"ecran-{slug}-{_suffix(language, look)}.png",
                    label,
                    group,
                    look,
                    language,
                    screen,
                    page=page,
                    script=script,
                    seed="drought",
                    wait=wait,
                    hour=DAY_HOUR,
                )
            )

    def at_night(language, look):
        group = f"Écrans de l'appli de nuit ({_how(language, look)})"
        for slug, label, screen, page, script, wait in NIGHT_SCREENS:
            shots.append(
                Shot(
                    f"ecran-{slug}-{_suffix(language, look)}.png",
                    label,
                    group,
                    look,
                    language,
                    screen,
                    page=page,
                    script=script,
                    seed="demo",
                    wait=wait,
                    hour=NIGHT_HOUR,
                )
            )

    def goal_reached(language, look):
        group = f"L'objectif du jour atteint ({_how(language, look)})"
        for slug, label, seed, wait in GOAL_SCREENS:
            shots.append(
                Shot(
                    f"ecran-{slug}-{_suffix(language, look)}.png",
                    label,
                    group,
                    look,
                    language,
                    "garden",
                    seed=seed,
                    wait=wait,
                    hour=DAY_HOUR,
                )
            )

    def young_garden(language, look):
        group = f"Le jeune jardin, « L'eau d'abord » ({_how(language, look)})"
        for slug, label, seed, wait in YOUNG_GARDEN_SCREENS:
            for tag, when, hour in (("", "de jour", DAY_HOUR), ("-nuit", "de nuit, 22 h", NIGHT_HOUR)):
                shots.append(
                    Shot(
                        f"ecran-{slug}{tag}-{_suffix(language, look)}.png",
                        f"{label}, {when}",
                        group,
                        look,
                        language,
                        "garden",
                        seed=seed,
                        wait=wait,
                        hour=hour,
                    )
                )

    def hair_guard():
        # D164: the ripe garden of the demonstration, as `ecran-jardin-fr-clair`, in the case that
        # lost its lake (the first frame held until the home has settled, no flat ground under the 3D).
        _slug, label, screen, _page, _script, wait = FILLED_SCREENS[0]
        shots.append(
            Shot(
                GUARD_NAME,
                f"{label} au repos, la première image retenue et sans sol à plat : le lac 3D seul",
                GUARD_GROUP,
                "light",
                "fr",
                screen,
                seed="demo",
                wait=wait,
                hour=DAY_HOUR,
                guard=True,
                film=GUARD_FILM,
            )
        )

    def lake_bed(seeds, languages):
        # D165: each from its own history; the drought's last of all (it replaces the demonstration's);
        # the Arabic one with the other Arabic screens (no new switch of language).
        for slug, label, seed, language, hour in LAKE_BED_SCREENS:
            if seed not in seeds or language not in languages:
                continue
            shots.append(
                Shot(
                    f"ecran-{slug}-{_suffix(language, 'light')}.png",
                    label,
                    f"{LAKE_BED_GROUP} ({_how(language, 'light')})",
                    "light",
                    language,
                    "garden",
                    seed=seed,
                    wait=5,
                    hour=hour,
                    film=BED_FILM if slug == BED_FILM_SCREEN else None,
                )
            )

    def moments(language, look):
        group = f"Les moments du jeune jardin ({_how(language, look)})"
        for slug, label, seed in MOMENT_SCREENS:
            for tag, when, hour in (("", "de jour", DAY_HOUR), ("-nuit", "de nuit, 22 h", NIGHT_HOUR)):
                shots.append(
                    Shot(
                        f"ecran-{slug}{tag}-{_suffix(language, look)}.png",
                        f"{label}, {when}",
                        group,
                        look,
                        language,
                        "garden",
                        seed=seed,
                        hour=hour,
                        signal="moment",
                    )
                )

    def launch(look):
        # D149: by day in the light appearance, at night in the dark one.
        night = look == "dark"
        group = f"L'entrée « On descend dans le jardin » ({_how('fr', look)})"
        for slug, label, seed in LAUNCH_SCREENS:
            shots.append(
                Shot(
                    f"ecran-{slug}{'-nuit' if night else ''}-{_suffix('fr', look)}.png",
                    f"{label}, {'de nuit, 22 h' if night else 'de jour'}",
                    group,
                    look,
                    "fr",
                    "garden",
                    seed=seed,
                    hour=NIGHT_HOUR if night else DAY_HOUR,
                    signal="moment",
                )
            )

    # The first day first (D150): once the app is filled, there is no first day any more.
    # Arabic comes before the filling too, so that it is photographed in its first-launch state.
    first_day("fr", "light")
    first_day("fr", "dark")
    first_day("en", "light")
    first_day("ar", "light")
    filled("fr", "light")
    # D164: where the demonstration's history is set, in French, light, by day.
    hair_guard()
    launch("light")
    profile("fr", "light")
    in_amiri_bold("fr", "light")
    replay("fr", "light")
    filled("fr", "dark")
    launch("dark")
    profile("fr", "dark", only={"profil"})
    replay("fr", "dark")
    filled("en", "light", only={"jardin"})
    # D148: the sheet mirrored in Arabic, its gilt edge on the right.
    filled("ar", "light", only={"jardin", "profil-badges", "lecteur-uthmani"})
    profile("ar", "light", only={"profil"})
    in_amiri_bold("ar", "light")
    replay("ar", "light")
    lake_bed({"young-left"}, {"ar"})
    at_night("fr", "light")
    # Each of these sets its own history.
    young_garden("fr", "light")
    lake_bed({"young-left"}, {"fr"})
    moments("fr", "light")
    goal_reached("fr", "light")
    # Last: the drought history replaces the demonstration's, and nothing after it needs that one.
    in_a_drought("fr", "light")
    lake_bed({"drought"}, {"fr"})
    return shots


SHOTS = build()
EXPECTED = {shot.name: f"{shot.label} ({_how(shot.language, shot.look)})" for shot in SHOTS}
# D156: the pictures of the films come after the screens, each with its own label and group (D164:
# the guard's film keeps its launch's group).
FILM_GROUPS = {}
for _shot in SHOTS:
    for _name, _label in _shot.film_frames():
        EXPECTED[_name] = f"{_label} ({_how(_shot.language, _shot.look)})"
        FILM_GROUPS[_name] = FILM_GROUP if _shot.film == FILM and not _shot.guard else _shot.group
# The screens of the app, without the guard's pictures (`garde-`) and the films' (`essai-`).
APP_EXPECTED = {name: label for name, label in EXPECTED.items() if not name.startswith(("essai-", "garde-"))}


def plan() -> str:
    lines = []
    for shot in SHOTS:
        locale = LANGUAGES[shot.language][0]
        fields = [
            shot.name[: -len(".png")],
            shot.look,
            shot.language,
            locale,
            shot.screen,
            "" if shot.page is None else str(shot.page),
            shot.script or "",
            shot.seed or "",
            str(DEFAULT_WAIT + shot.wait),
            shot.hour or "",
            shot.signal or "",
            str(shot.timeout),
            "hair" if shot.guard else "",
            "-" if shot.film is None else f"{shot.film[0]}x{shot.film[1]}",
        ]
        # An empty field would be swallowed by `read` with a tab separator: "-" says "none".
        lines.append("\t".join(field or "-" for field in fields))
    return "\n".join(lines)


if __name__ == "__main__":
    if sys.argv[1:] == ["plan"]:
        print(plan())
    elif sys.argv[1:] == ["names"]:
        print("\n".join(EXPECTED))
    else:
        print(__doc__)
        sys.exit(2)
