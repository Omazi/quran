"""The pictures the iOS check takes, in one place.

    python3 tools/ci/screens.py plan     # one tab-separated line per picture (14 columns), read by ios-check.yml
    python3 tools/ci/screens.py names    # the file names

`.github/workflows/ios-check.yml` takes the pictures from this list; `tools/ci/publish-screens.py`
keeps from the artifact only the names this list gives, whatever else the artifact holds. The
screens are opened by launch arguments that only a build made for the check understands
(`src/features/screen-check`, docs/BUILD.md).

The 14 columns of `plan`: name (without .png), appearance, language, locale, screen, page, script,
seed, seconds to wait, hour, signal, timeout, variant (D155; since D161 only on the launches of
the second hair trial, `-` elsewhere), film (D156: `15x16` = one extra picture every 15 s, 16 of
them, for the screens that carry a film; `15x8` for the launches of a trial, D157, D158, D160,
D161; `-` otherwise). An empty field is written `-`.
"""

import sys

# The one text file of the crash hunt that may be published next to the pictures
# (tools/ci/crash-report.py writes it; publish-screens.py checks it). Its first line is
# "VERDICT: " and one of these words.
CRASH_REPORT = "crash-report.txt"
CRASH_VERDICTS = ("OK", "CRASH", "INCOMPLETE")

# D153: at each photograph of a screen with the home garden, the app writes a line on its ground
# (src/features/garden/garden3d/ground-check.ts: `ground <verdict> ...`, and `later ground ...` when
# it looked again); ios-check.yml gathers them, `<picture name>: <line>`, in this file, which
# publish-screens.py checks and publishes next to the pictures. D157: for a filmed launch, the last
# line on its first frames too (`frames ...`, ground-experiment.ts), copied once the film is over;
# D158: and the last line of its journal (`events ...`).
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

# ---- D155 : l'essai à variantes du sol manquant ------------------------------------------------
# Sur les photos du simulateur, l'île du jeune jardin flotte souvent sans son lac ni sa terre. Un
# passage coûte plus de deux heures : le même écran est photographié avec chaque façon de composer
# une image (`-screenCheckGroundVariant`, src/features/garden/garden3d/ground-experiment.ts), et la
# photo qui retrouve le sol dit la cause (le tableau des prédictions est dans docs/DECISIONS.md,
# D155). Version du contrôle seulement ; ces photos ne comptent pas parmi les écrans de l'appli.
# (écran, graine, sol attendu.)
GROUND_EXPERIMENT_SCREENS = [
    ("jeune-hizb-1", "first-hizb", "le lac"),
    ("jeune-jour-1", "day-one", "la terre nue"),
]
# (nom dans la photo, variante de l'appli, ce qu'elle essaie.) Le témoin aux deux bouts.
GROUND_VARIANTS = [
    ("normal", "normal", "le chemin de l'appli (témoin)"),
    ("one-pass", "one-pass", "le jardin seul, d'un trait, sans la passe du ciel"),
    ("depth-state", "depth-state", "l'état de profondeur remis dans le GL avant l'effacement"),
    ("clear-depth-stencil", "clear-depth-stencil", "profondeur et pochoir effacés ensemble"),
    ("reset-state", "reset-state", "la remise à zéro complète de three.js entre les deux passes"),
    ("partial-reset", "partial-reset", "la remise à zéro arrêtée en route, comme la sonde (contrôle)"),
    ("opaque-ground", "opaque-ground", "le sol opaque"),
    ("blend-replace", "blend-replace", "le sol transparent, écrit sans mélange"),
    ("double-side", "double-side", "le sol jamais caché par les faces arrière"),
    ("near-back", "near-back", "aucun triangle du sol coupé par les plans de la caméra"),
    ("old-camera", "old-camera", "la caméra et le plan du sol d'avant D152"),
    ("normal-fin", "normal", "le chemin de l'appli, à la fin (témoin)"),
]
# ---- fin du bloc D155 -----------------------------------------------------------------------------
# D156 : ces 24 photos ont donné leur réponse et ne sont plus au plan (`build()` n'appelle plus
# `ground_experiment()`) ; les tables ci-dessus restent jusqu'au ménage complet de l'essai.

# ---- D156 : le film de l'ouverture du jardin ------------------------------------------------------
# Sur le simulateur le jardin 3D se dessine très lentement ; au contrôle de 3454b1a6, la photo prise
# avant le repos montrait l'île sans son lac. Pour deux lancements du jardin (le premier lancement
# rempli, à froid ; le lancement anglais, à chaud), le contrôle prend en plus une capture toutes les
# FILM[0] secondes, FILM[1] fois, à partir du lancement : `essai-film-<écran>-<SSS>.png` (SSS = les
# secondes, sur trois chiffres). Ce ne sont pas des écrans de l'appli (le préfixe `essai-` les sort
# de APP_EXPECTED).
FILM = (15, 16)  # (pas en secondes, nombre d'images)
FILM_GROUP = "Le film de l'ouverture du jardin (D156)"
# D157 : le film du lancement anglais (à chaud) sort du plan ; celui du premier lancement reste.
# ---- fin du bloc D156 -----------------------------------------------------------------------------

# ---- D157 : l'essai de l'eau du lac ---------------------------------------------------------------
# Sur le simulateur, l'île 3D du jardin mûr reste deux minutes sans son lac alors que la scène le
# tient. L'eau est un miroir dont le reflet est redessiné en plein milieu du rendu du jardin. Le même
# accueil (l'histoire de démonstration, en français, clair, de jour, comme `ecran-jardin-fr-clair`)
# est lancé dix-sept fois, chaque fois avec une façon de dessiner le reflet
# (`-screenCheckGroundVariant`, src/features/garden/garden3d/ground-experiment.ts), filmé
# WATER_FILM[0] s × WATER_FILM[1] et photographié au repos. Plusieurs lancements par variante, en
# alternance, parce que le défaut va et vient : une dérive dans le temps ne se confond pas avec une
# variante. Le tableau des prédictions est dans docs/DECISIONS.md, D157. Pas des écrans de l'appli.
WATER_FILM = (15, 8)  # (pas en secondes, nombre d'images) : 120 s
# (variante de l'appli, ce qu'elle essaie, en français simple)
WATER_VARIANTS = {
    "normal": "le chemin de l'appli (témoin)",
    "no-reflection": "sans reflet : l'eau ne redessine jamais son miroir",
    "reflection-first": "le reflet dessiné à part, avant le ciel et le jardin",
    "reflection-8bit": "le reflet dans une cible de 8 bits par canal, au lieu de demi-flottants",
    "blend-replace": "l'eau écrite sans mélange (si elle paraît tôt, son alpha est nul)",
}
WATER_ORDER = [
    "normal",
    "no-reflection",
    "reflection-first",
    "reflection-8bit",
    "blend-replace",
    "normal",
    "no-reflection",
    "reflection-first",
    "reflection-8bit",
    "normal",
    "no-reflection",
    "reflection-first",
    "reflection-8bit",
    "blend-replace",
    "normal",
    "no-reflection",
    "reflection-first",
]
WATER_GROUP = "L'essai de l'eau du lac (D157)"
# D158 : ces 17 lancements ont donné leur réponse (le reflet n'y est pour rien) et ne sont plus au
# plan (`build()` n'appelle plus `water_trial()`) ; les tables restent jusqu'au ménage de l'essai.
# ---- fin du bloc D157 -----------------------------------------------------------------------------

# ---- D158 : la première image du jardin et le lac -------------------------------------------------
# Au contrôle de c09f8c84, les 14 lancements dont le lac 3D était là dès la première capture 3D
# commençaient tous par l'image fixe d'avant la mesure de la pièce ; les 4 sans lac, par une image
# fixe déjà mesurée. La 1re image du contexte GL est-elle partie avant ou après que l'accueil a mesuré
# sa pièce ? Le même accueil que D157 est lancé dix-huit fois, chaque fois avec une façon de faire
# (`-screenCheckGroundVariant`, src/features/garden/garden3d/ground-experiment.ts) : le témoin ; le
# mauvais ordre forcé (la première image attend que l'accueil soit mesuré) ; puis, toujours dans cet
# ordre, une seule chose changée. Deux ou trois lancements par variante, en alternance. Filmé
# FIRST_FRAME_FILM[0] s × FIRST_FRAME_FILM[1] et photographié au repos. Le tableau des prédictions
# est dans docs/DECISIONS.md, D158. Pas des écrans de l'appli.
FIRST_FRAME_FILM = (15, 8)  # (pas en secondes, nombre d'images) : 120 s
# (variante de l'appli, ce qu'elle essaie, en français simple)
FIRST_FRAME_VARIANTS = {
    "normal": "le chemin de l'appli (témoin)",
    "settled-first": "la première image attend que l'accueil soit mesuré (le mauvais ordre, forcé)",
    "settled-first-errors": "même ordre forcé, les erreurs du GL lues juste avant et juste après le dessin du sol",
    "settled-ground-later": "même ordre forcé, le sol absent de la première image et dessiné dès la deuxième",
    "settled-heal-camera": "même ordre forcé, puis à la 3e image la caméra renvoyée à l'eau (un cheveu plus large une image)",
    "settled-heal-uniforms": "même ordre forcé, puis à la 3e image tous les réglages de l'eau et de la terre renvoyés",
    "settled-heal-dispose": "même ordre forcé, puis à la 3e image les matières de l'eau et de la terre refaites",
}
# Deux tours des sept, puis un troisième des quatre essayées trois fois : 18 lancements. `normal`,
# `settled-first-errors` et `settled-heal-dispose` deux fois chacune.
FIRST_FRAME_ORDER = list(FIRST_FRAME_VARIANTS) * 2 + [
    "settled-first",
    "settled-ground-later",
    "settled-heal-camera",
    "settled-heal-uniforms",
]
FIRST_FRAME_GROUP = "L'essai de la première image (D158)"
# D160 : ces 18 lancements ont donné leur réponse (le lac revient avec une image au cadre un cheveu
# plus large) et ne sont plus au plan (`build()` n'appelle plus `first_frame_trial()`) ; les tables
# restent jusqu'au ménage de l'essai.
# ---- fin du bloc D158 -----------------------------------------------------------------------------

# ---- D160 : le cheveu de la caméra, dans l'appli --------------------------------------------------
# Depuis D160, l'appli élargit le cadre de sa caméra d'un cheveu pendant une image (la 2e de chaque
# contexte GL, et celle qui suit le premier dessin d'une autre sorte de sol), ce que
# `settled-heal-camera` avait fait revenir au simulateur. La preuve : le mauvais ordre forcé avec le
# cheveu de l'appli (`settled-first` : le lac doit être là dès la première capture 3D), le même
# ordre avec le cheveu coupé (`settled-first-no-nudge`, le témoin : le lac doit y manquer), et le
# chemin de l'appli (`normal`). Trois, trois et deux lancements, en alternance, filmés
# HAIR_FILM[0] s × HAIR_FILM[1] et photographiés au repos. Le tableau des prédictions est dans
# docs/DECISIONS.md, D160. Pas des écrans de l'appli.
HAIR_FILM = (15, 8)  # (pas en secondes, nombre d'images) : 120 s
# (variante de l'appli, ce qu'elle essaie, en français simple)
HAIR_VARIANTS = {
    "settled-first": "la première image attend que l'accueil soit mesuré (le mauvais ordre, forcé), avec le cheveu de l'appli",
    "settled-first-no-nudge": "même ordre forcé, le cheveu de l'appli coupé (le témoin : le lac devrait y manquer)",
    "normal": "le chemin de l'appli, avec son cheveu",
}
# Deux tours des trois, puis un troisième des deux variantes à l'ordre forcé : 8 lancements.
HAIR_ORDER = list(HAIR_VARIANTS) * 2 + ["settled-first", "settled-first-no-nudge"]
HAIR_GROUP = "L'essai du cheveu de la caméra (D160)"
# D161 : ces 8 lancements ont donné leur réponse (le lac 1 fois sur 3 avec l'ordre forcé et le
# cheveu) et ne sont plus au plan (`build()` n'appelle plus `hair_trial()`) ; les tables restent
# jusqu'au ménage de l'essai.
# ---- fin du bloc D160 -----------------------------------------------------------------------------

# ---- D161 : le cheveu porté pour de bon, et d'autres façons de le porter --------------------------
# Depuis D161, l'appli porte le cheveu dès la 2e image dessinée d'un contexte GL, pour de bon (le
# seul cas toujours bon : un changement de cadre tout de suite, qui reste). Tous les lancements
# forcent le mauvais ordre (la première image attend que l'accueil soit mesuré), puis portent le
# cheveu d'une façon : celle de l'appli (`settled-first`), à la 2e image seulement, à la 3e
# seulement, une image sur deux pendant les 40 premières, ou jamais (le témoin). Quatorze
# lancements, en alternance, filmés HAIR2_FILM[0] s × HAIR2_FILM[1] et photographiés au repos. Le
# tableau des prédictions est dans docs/DECISIONS.md, D161. Pas des écrans de l'appli.
HAIR2_FILM = (15, 8)  # (pas en secondes, nombre d'images) : 120 s
# (variante de l'appli, ce qu'elle essaie, en français simple)
HAIR2_VARIANTS = {
    "settled-first": "la première image attend que l'accueil soit mesuré (le mauvais ordre, forcé), avec le cheveu de l'appli, porté dès la 2e image et pour de bon",
    "settled-hair-once-2": "même ordre forcé, le cheveu de l'appli coupé ; un cheveu à la 2e image seulement, retiré à la 3e",
    "settled-hair-once-3": "même ordre forcé, le cheveu de l'appli coupé ; un cheveu à la 3e image seulement, retiré à la 4e",
    "settled-hair-window": "même ordre forcé, le cheveu de l'appli coupé ; un cheveu une image sur deux pendant les 40 premières (le cadre change à chaque image)",
    "settled-first-no-nudge": "même ordre forcé, jamais de cheveu (le témoin : le lac devrait y manquer)",
}
# Deux tours des cinq, puis un troisième de trois, puis l'appli : 4, 3, 2, 3 et 2 lancements.
HAIR2_ORDER = list(HAIR2_VARIANTS) * 2 + [
    "settled-first",
    "settled-hair-once-2",
    "settled-hair-window",
    "settled-first",
]
HAIR2_GROUP = "L'essai du cheveu, deuxième tour (D161)"
# ---- fin du bloc D161 -----------------------------------------------------------------------------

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
        variant=None,
        slug=None,
        film=None,
        trial=None,
    ):
        self.name, self.label, self.group = name, label, group
        # D155: the way the frames of the home garden are composed (`-screenCheckGroundVariant`),
        # for the photographs of the experiment on the missing ground only; None everywhere else.
        self.variant, self.slug = variant, slug
        # D156: None, or (step in seconds, number of pictures) of the film taken from the launch.
        self.film = film
        # D157, D158, D160, D161: a launch of a trial ("water": the lake's reflection;
        # "first-frame": the order of the first frame; "hair", "hair2": the camera's hair), its
        # variant the way it is drawn; not D155's experiment.
        self.trial = trial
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
    def experiment(self):
        # D155's experiment on the ground (out of the plan since D156).
        return self.variant is not None and self.trial is None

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

    def ground_experiment():
        # D155: by day, in French, light: the same screen with each variant.
        for screen, seed, ground in GROUND_EXPERIMENT_SCREENS:
            group = f"L'essai du sol (D155) : {screen}, {ground}"
            for slug, variant, label in GROUND_VARIANTS:
                shots.append(
                    Shot(
                        f"essai-sol-{screen}-{slug}.png",
                        label,
                        group,
                        "light",
                        "fr",
                        "garden",
                        seed=seed,
                        wait=5,
                        hour=DAY_HOUR,
                        variant=variant,
                        slug=slug,
                    )
                )

    def water_trial():
        # D157: the ripe garden of the demonstration, as `ecran-jardin-fr-clair`, with each way of
        # drawing the water's reflection, the variants alternating.
        slug, label, screen, page, script, wait = FILLED_SCREENS[0]
        counted: dict[str, int] = {}
        for launch, variant in enumerate(WATER_ORDER, start=1):
            counted[variant] = counted.get(variant, 0) + 1
            what = WATER_VARIANTS[variant]
            shots.append(
                Shot(
                    f"essai-eau-{variant}-{counted[variant]}.png",
                    f"{label} au repos, {what}",
                    f"{WATER_GROUP}, lancement {launch} sur {len(WATER_ORDER)} : {what}",
                    "light",
                    "fr",
                    screen,
                    seed="demo",
                    wait=wait,
                    hour=DAY_HOUR,
                    variant=variant,
                    film=WATER_FILM,
                    trial="water",
                )
            )

    def first_frame_trial():
        # D158: the ripe garden of the demonstration, as `ecran-jardin-fr-clair`, with each way of
        # ordering or curing the first frame of its GL context, the variants alternating.
        _slug, label, screen, _page, _script, wait = FILLED_SCREENS[0]
        counted: dict[str, int] = {}
        for launch, variant in enumerate(FIRST_FRAME_ORDER, start=1):
            counted[variant] = counted.get(variant, 0) + 1
            what = FIRST_FRAME_VARIANTS[variant]
            shots.append(
                Shot(
                    f"essai-premiere-{variant}-{counted[variant]}.png",
                    f"{label} au repos, {what}",
                    f"{FIRST_FRAME_GROUP}, lancement {launch} sur {len(FIRST_FRAME_ORDER)} : {what}",
                    "light",
                    "fr",
                    screen,
                    seed="demo",
                    wait=wait,
                    hour=DAY_HOUR,
                    variant=variant,
                    film=FIRST_FRAME_FILM,
                    trial="first-frame",
                )
            )

    def hair_trial():
        # D160: the ripe garden of the demonstration, as `ecran-jardin-fr-clair`, with the app's
        # hair in the wrong order, the hair cut in the same order, and the app's path, alternating.
        _slug, label, screen, _page, _script, wait = FILLED_SCREENS[0]
        counted: dict[str, int] = {}
        for launch, variant in enumerate(HAIR_ORDER, start=1):
            counted[variant] = counted.get(variant, 0) + 1
            what = HAIR_VARIANTS[variant]
            shots.append(
                Shot(
                    f"essai-cheveu-{variant}-{counted[variant]}.png",
                    f"{label} au repos, {what}",
                    f"{HAIR_GROUP}, lancement {launch} sur {len(HAIR_ORDER)} : {what}",
                    "light",
                    "fr",
                    screen,
                    seed="demo",
                    wait=wait,
                    hour=DAY_HOUR,
                    variant=variant,
                    film=HAIR_FILM,
                    trial="hair",
                )
            )

    def hair2_trial():
        # D161: the ripe garden of the demonstration, as `ecran-jardin-fr-clair`, the wrong order
        # forced in every launch, the hair worn each way in turn.
        _slug, label, screen, _page, _script, wait = FILLED_SCREENS[0]
        counted: dict[str, int] = {}
        for launch, variant in enumerate(HAIR2_ORDER, start=1):
            counted[variant] = counted.get(variant, 0) + 1
            what = HAIR2_VARIANTS[variant]
            shots.append(
                Shot(
                    f"essai-cheveu2-{variant}-{counted[variant]}.png",
                    f"{label} au repos, {what}",
                    f"{HAIR2_GROUP}, lancement {launch} sur {len(HAIR2_ORDER)} : {what}",
                    "light",
                    "fr",
                    screen,
                    seed="demo",
                    wait=wait,
                    hour=DAY_HOUR,
                    variant=variant,
                    film=HAIR2_FILM,
                    trial="hair2",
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
    # D161: where the demonstration's history is set, in French, light, by day (in the place of
    # D160's hair_trial(), D158's first_frame_trial() and D157's water_trial(), out of the plan:
    # the functions stay).
    hair2_trial()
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
    at_night("fr", "light")
    # Each of these sets its own history.
    young_garden("fr", "light")
    # D156: no ground_experiment() any more: its 24 photographs gave their answer (the function stays).
    moments("fr", "light")
    goal_reached("fr", "light")
    # Last: the drought history replaces the demonstration's, and nothing after it needs that one.
    in_a_drought("fr", "light")
    return shots


SHOTS = build()
EXPECTED = {shot.name: f"{shot.label} ({_how(shot.language, shot.look)})" for shot in SHOTS}
# D156: the pictures of the films come after the screens, each with its own label and group (D157,
# D158: a launch of a trial keeps its film in its own group).
FILM_GROUPS = {}
for _shot in SHOTS:
    for _name, _label in _shot.film_frames():
        EXPECTED[_name] = f"{_label} ({_how(_shot.language, _shot.look)})"
        FILM_GROUPS[_name] = _shot.group if _shot.trial is not None else FILM_GROUP
# D157, D158: the heading said once before the launches of each trial.
TRIAL_GROUPS = {
    "water": WATER_GROUP,
    "first-frame": FIRST_FRAME_GROUP,
    "hair": HAIR_GROUP,
    "hair2": HAIR2_GROUP,
}
# The screens of the app, without the photographs of the experiment and of the film (the prefix `essai-`).
APP_EXPECTED = {name: label for name, label in EXPECTED.items() if not name.startswith("essai-")}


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
            shot.variant or "",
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
