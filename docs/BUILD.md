# Compiler l'appli et l'installer sur un iPhone, sans Mac

Personne sur le projet n'a de Mac. L'appli se compile sur un Mac hébergé par GitHub (GitHub
Actions) et arrivera sur l'iPhone par TestFlight. Pas de compte Expo, pas de service de
compilation d'Expo (décision D24).

La méthode est celle de DishPlay, l'autre appli du propriétaire (`Omazi/dishplay3d`,
`docs/TESTFLIGHT.md`), qui compile, signe et envoie sur TestFlight de cette façon.

## Où on en est

| Étape                                | État                                                                |
| ------------------------------------ | ------------------------------------------------------------------- |
| Assembler le JavaScript pour iOS     | Vérifié le 24 novembre 2026 (1 605 modules, sans erreur)            |
| Générer le projet iOS natif          | Vérifié le 24 novembre 2026                                         |
| Compiler pour iPhone, sans signature | **Réussi** le 24 novembre 2026 sur un Mac de GitHub (19 min)        |
| Ouvrir l'appli dans le simulateur    | **Réussi** le même jour (44 min) ; images regardées (voir plus bas) |
| Signer et envoyer sur TestFlight     | **Réussi** le 25 novembre 2026 (version `20261125.136`)             |

Les deux premières lignes ont été vérifiées sous Linux (`npx expo export --platform ios`,
`npx expo prebuild --platform ios --no-install`). Tout le reste a besoin d'un Mac.

Première exécution complète : `a61b16d`, exécution 45484558341, dès l'ouverture du dépôt.
Les trois tâches sont vertes (tests 3 min, iPhone 19 min, simulateur 44 min). Deux points
restent ouverts :

- Les quatre images du premier écran sont dans l'artefact `ios-first-screen`, mais la
  session de travail de l'assistant n'a pas le droit de joindre l'hôte où GitHub range les
  artefacts (`*.blob.core.windows.net`). Le script `ios-screens.yml` les dépose donc sur la
  branche [`ci-screens`](https://github.com/Omazi/quran/tree/ci-screens), où elles se
  regardent depuis un téléphone (voir `SECURITY.md`, « Dépôt public »).
- Ce que montrent ces images (exécution 45484558341) : l'appli se lance, en français clair
  et sombre, en anglais et en arabe (mise en page inversée, point courant à droite). L'écran
  est l'aperçu des états du jardin ; l'image du jardin y est un rectangle gris, parce que le
  jardin n'a pas encore ses images. À corriger : en anglais, « Bare Earth » dans le titre et
  « Bare earth » dans l'image (corrigé par D119 : « Bare earth » partout).
- GitHub signale que `actions/upload-artifact` v4.6.2 vise Node 20, qui est déprécié : à
  remplacer par une version plus récente, épinglée de la même façon.

## La vérification de compilation

`.github/workflows/ios-check.yml`, à chaque push sur `main` ou à la main (Actions › iOS
check › Run workflow). Aucun secret, rien n'est envoyé à Apple.

- **iPhone build** : génère le projet iOS, installe les pods, compile pour iPhone sans
  signature, puis vérifie le contenu de l'appli (identifiant `com.omazi.quran`, JavaScript
  embarqué, police du Coran présente). C'est lui qui décide du résultat.
- **First screen** : compile pour le simulateur, ouvre l'appli sur chacun de ses écrans et en
  garde une image : les 16 pages de l'introduction (français clair et sombre, arabe clair, la
  première en anglais), puis, avec un jardin et des proches de démonstration, le jardin, l'onglet
  Coran, le lecteur (écriture uthmani et simple), l'écoute (prête, micro éteint), l'onglet Proches,
  le jardin d'un proche, le profil et les réglages (français clair et sombre), et le jardin en
  anglais et en arabe. La liste est `tools/ci/screens.py`. Les images sont dans l'artefact
  `ios-first-screen` de l'exécution, puis sur la branche `ci-screens`. Il ne bloque jamais : les
  images sont faites pour être regardées, et une image est prise même si un écran n'a pas pu
  s'ouvrir.

### Contrôle des écrans

Cette tâche compile l'appli avec `EXPO_PUBLIC_SCREEN_CHECK=1` (`ios-check.yml`, et nulle part
ailleurs : ni `testflight.yml`, ni `testflight-build.yml`, ni le workflow de DishPlay qui les
appelle ; un test de l'appli le vérifie). Cette version comprend des arguments de lancement
(`xcrun simctl launch … -screenCheckGo reader -screenCheckPage 3 -screenCheckScript imlaei
-screenCheckSeed demo`) qui ouvrent un écran précis, sautent l'animation de lancement et, avec
`demo`, remplissent l'appli (historique de lecture, temps passé, proches de démonstration
connectés) ; avec `gardens`, l'historique est une khatma terminée et la suivante en cours, pour le
niveau, les badges, « Mes jardins » (`-screenCheckGo gardens`) et la célébration
(`-screenCheckGo khatma`) (D46). Avec `drought`, c'est le jardin de la démonstration laissé dix jours
sans lecture (l'eau partie, les feuillus nus, les pins bruns : jardins v2, D60), photographié en
dernier (`ecran-jardin-sec-fr-clair`). `-screenCheckHour 10` (ou `22:30`) fixe l'heure du ciel de l'accueil et du papier
du lecteur — **seulement sous la forme `HH` ou `HH:MM`** : une heure décimale (`12.5`) est
refusée sans un mot et les photos sortent à l'heure de la machine (`parseCheckHour`) (`src/features/screen-check/pinned-clock.ts`), lue contre le soleil calculé (D51 ; la machine de CI est en UTC, lieu de repli 30° N 0°, où 10 h est le jour et 22 h la nuit toute l'année) : sans lui les photos suivraient l'horloge de la machine
de CI, donc la nuit ; `tools/ci/screens.py` photographie à 10 h, plus deux vues de nuit (22 h, mode clair). Le mode
sombre donne toujours le ciel et la page de nuit. L'adresse `/onboarding?page=N` (de 1 à 16) n'est lue que dans cette version. Sans la
variable, rien de cela n'existe dans le paquet (`src/features/screen-check/door.ts`) : les
arguments et le paramètre sont ignorés. L'écoute s'ouvre sans lancer le micro, comme pour tout
lien. Les pages de l'introduction se photographient avant le remplissage (ensuite l'introduction
n'est plus qu'une relecture) ; le nombre de pages est dans `tools/ci/screens.py`.

**L'accueil dit lui-même quand le photographier (D117).** Pour l'écran du jardin, le contrôle
n'attend plus un nombre de secondes : l'appli écrit une ligne dans `screen-check-state.txt`, dans
son dossier (`Documents`), et `tools/ci/wait-screen.py` l'attend. `rest` : l'accueil est calme
(aucun moment, aucun mot sur verre, le compte à jour) et son jardin est au repos, dessiné pour de
vrai. `moment first-water` : le lancement a demandé à voir « La première eau »
(`-screenCheckSeed first-water`) ; le jardin tourne alors sur une horloge que le contrôle arrête au
cœur du moment, et l'image est prise là. Si le mot ne vient pas (90 s pour `rest`, 150 s pour un
moment), la photo est prise quand même et le journal le dit. Les autres écrans gardent leur
attente en secondes.

**L'entrée a ses photos (D149).** Avec `-screenCheckSeed launch-name`, `launch-clouds` ou
`launch-arrival`, l'entrée « On descend dans le jardin » n'est plus sautée : elle joue sur le jardin
de la démonstration, attend que l'appli et son jardin au repos soient là (pas le jardin 3D : pendant
l'entrée, l'accueil montre l'image fixe, comme chez la personne), puis s'arrête à l'instant nommé
(la brume et le nom, 0,36 s ; les nuages qui s'ouvrent, 0,72 s ; l'arrivée, 1,3 s :
`CHECK_INSTANTS_MS` dans `entrance-timeline.ts`) et écrit `moment launch-clouds` (etc.) quand cet
instant est à l'écran. Photos : `ecran-lancement-nom-fr-clair`, `ecran-lancement-nuages-fr-clair`,
`ecran-lancement-arrivee-fr-clair` (de jour) et les mêmes en `-nuit-fr-sombre` (22 h). Pour l'export
web seulement, `screenCheckLaunchAt=800` (avec une de ces graines) tient l'entrée à n'importe quel
instant, en millisecondes. Le petit écran (375 × 667) n'existe pas sur ce simulateur : il ne se voit que sur
l'export web. iOS garde l'écran de lancement natif en cache : après un changement de sa couleur, le
voir demande de réinstaller l'appli. Chaque graine écrit aussi ce que le téléphone retient de son histoire (la
page où le bouton ouvre, la pousse déjà montrée, les moments déjà vus) : une histoire montre ce
que verrait une vraie personne dans cet état, quel que soit le lancement d'avant.

**Sans Mac : l'export web de cette version.** `EXPO_PUBLIC_SCREEN_CHECK=1 npx expo export
--platform web` donne une appli qui lit les mêmes demandes dans l'adresse de la page
(`/?screenCheckGo=garden&screenCheckSeed=young-left&screenCheckHour=22`), et garde les mêmes
lignes dans `globalThis.screenCheckState`. `tools/ci/web-screens.py <dist> <sortie>` y photographie
les mêmes états, dans l'ordre du plan et dans un seul profil de navigateur (comme le simulateur
garde une seule installation), avant de lancer le contrôle sur GitHub (1 h 40). Ce que le web ne montre pas : la barre d'état,
la barre d'onglets du système, et le dessin d'expo-gl (sur un téléphone, une image n'est que mise
en file pour le fil GL ; dans un navigateur elle est dessinée aussitôt).

**Le sol du jardin à chaque photo (D153, D155).** Juste avant son mot (`rest`, `moment …`),
l'accueil écrit une ligne sur le sol de son jardin : `ground <verdict> variant=normal expected=lake
scene=lake … frames=… since=… last-frame=… programs=… calls=… gl=… gl-steps=… shader=… three=…`.
Elle ne redessine rien et ne relit pas l'écran (la sonde de D153 le faisait et abîmait les photos,
D155) : c'est la photo qui dit si le sol est là. Le verdict : `in-scene` (la scène tient le sol
attendu, visible), `not-in-scene` (un autre sol, ou caché), `no-gl` (pas encore de contexte GL,
l'image fixe est à l'écran), `none` (pas de sol attendu). `gl=` : les erreurs du GL en attente ;
`gl-steps=` : celles lues après chaque étape des trois premières images de chaque contexte
(`before`, `sky`, `clear-depth`, `garden`, `fade`, `present`, et `reflection` pour la passe du
reflet de `reflection-first` ; par exemple `1.before:1282`), pour
savoir quelle étape lève l'erreur 1282 ; `variant=` : la façon dont l'image est composée (ci-dessous).
Quand le mot tarde (70 s pour un repos, 130 s pour un moment), la ligne est écrite quand même, suivie
de ce qui retient le repos (`rest=not-yet home=… garden=moving(picture:…,ready:…,loaded:…,revealed:…,still:…)`) :
le jardin mûr n'avait aucune ligne au passage `ecdfba8a`. Le contrôle iOS rassemble ces lignes dans
`screen-notes.txt`, publié avec les captures sur la branche `ci-screens`, résumé dans son README.
L'export web les donne aussi (`tools/ci/web-screens.py … --viewport 402x874`). Tout cela n'existe
que dans la version du contrôle.

**L'essai du sol (D155).** `-screenCheckGroundVariant <variante>` (`?screenCheckGroundVariant=` sur
le web) choisit comment chaque image de l'accueil est composée, dans la version du contrôle
seulement (`src/features/garden/garden3d/ground-experiment.ts`, importé par le seul
`rest-signal.tsx`) : `normal` (le chemin de l'appli, le témoin), `one-pass`, `depth-state`,
`clear-depth-stencil`, `reset-state`, `partial-reset`, `opaque-ground`, `blend-replace`,
`double-side`, `near-back`, `old-camera` (et, depuis D157, `no-reflection`, `reflection-first`,
`reflection-8bit` ; depuis D158, les `settled-…`, ci-dessous).
Le contrôle photographiait `jeune-hizb-1` (lac) et
`jeune-jour-1` (terre nue), de jour, en français, avec chacune, le témoin au début et à la fin :
`essai-sol-<écran>-<variante>.png`. Le tableau « variante × cause → sol attendu » est dans
`docs/DECISIONS.md` (D155). Depuis D156 ces 24 photos ne sont plus au plan du contrôle (elles ont
donné leur réponse) ; le code de l'essai reste dans l'appli jusqu'au ménage complet.

**Le film de l'ouverture du jardin (D156).** Le plan du contrôle a 14 colonnes ; la dernière, `film`,
vaut `15x16` (une capture toutes les 15 s, 16 fois) pour `ecran-jardin-fr-clair` (premier lancement
rempli, à froid ; depuis D157 le film de `ecran-jardin-en-clair` n'est plus au plan), `15x8` pour les
lancements d'un essai (D157, puis D158, ci-dessous), `-` ailleurs. Dès le lancement, l'étape
« Open the app on each screen… » prend en plus, en arrière-plan, `essai-film-<écran>-<SSS>.png`
(SSS : 015, 030 … en secondes), puis attend la fin du film avant de fermer l'appli ; l'attente normale
et la photo de l'écran ne changent pas. Ces images sont publiées dans leur propre groupe du README,
hors du compte des écrans de l'appli.

**L'essai de l'eau du lac (D157).** Trois variantes de plus pour `-screenCheckGroundVariant` :
`no-reflection` (l'eau ne redessine jamais son reflet), `reflection-first` (le reflet périmé est
dessiné dans sa propre passe, au début de l'image, avant le ciel et le jardin : plus de rendu
imbriqué) et `reflection-8bit` (le reflet imbriqué comme dans l'appli, dans une cible de 8 bits par
canal au lieu de demi-flottants). Le contrôle lance dix-sept fois l'accueil du jardin mûr (histoire
de démonstration, français, clair, 10 h), en alternant `normal`, `no-reflection`, `reflection-first`
(quatre fois chacune), `reflection-8bit` (trois fois) et `blend-replace` (deux fois) :
`essai-eau-<variante>-<n>.png`, chacun filmé 15 s × 8 et photographié au repos. Pour ses 60
premières images de chaque contexte GL, l'appli note le temps de chaque image depuis la première
demandée et si le reflet y a été redessiné, et écrit à chaque changement dans son fichier d'état `frames variant=… ctx=… t0=… n=… reflect=0110… t=0.0,6.1,…`
(`t0` : l'horloge de l'appli, en secondes, à la première image demandée au contexte). Pour un
lancement filmé, l'étape recopie la dernière de ces lignes dans `screen-notes.txt` une fois le film
fini, avant de fermer l'appli. Le README les montre sous chaque lancement. Une fois toutes les
photos prises, les images des films (`essai-film-*.png`) sont réduites de moitié sur le Mac
(`sips -Z 1311`, toujours en PNG, même nom) ; les autres restent en taille réelle. Depuis D158, ces
dix-sept lancements ne sont plus au plan (leurs tables restent dans `tools/ci/screens.py`).

**L'essai de la première image (D158).** Six variantes de plus pour `-screenCheckGroundVariant`.
`settled-first` : la première image de chaque contexte GL attend que le cadre de l'accueil n'ait
plus bougé depuis 5 s (`GARDEN_3D.groundCheck.settledMs`), l'ordre des lancements dont le lac
manquait. Les cinq autres font de même, puis changent une seule chose : `settled-first-errors` (les
erreurs du GL lues aussi autour du dessin du sol, voir plus bas) ; `settled-ground-later` (le sol
absent de la première image, dessiné dès la deuxième) ; à la 3e image
(`groundCheck.healFrame`), `settled-heal-camera` (le cadre de la caméra un cheveu plus large une
image : three.js renvoie la projection à chaque programme), `settled-heal-uniforms` (three.js oublie
ce qu'il croit avoir envoyé aux programmes de l'eau et de la terre, et renvoie tout) ou
`settled-heal-dispose` (les matières de l'eau et de la terre refaites). Le contrôle lance dix-huit
fois l'accueil du jardin mûr, comme pour D157 : deux tours des sept variantes, puis un troisième de
`settled-first`, `settled-ground-later`, `settled-heal-camera` et `settled-heal-uniforms` :
`essai-premiere-<variante>-<n>.png`, filmé 15 s × 8 et photographié au repos. La ligne `frames`
dit en plus, pour chaque image, le sol montré (`ground=WWW…` : `W` l'eau, `E` la terre, `-` rien) et
où changent la sorte du sol, le cadre de l'accueil, le zoom et le tampon (`anchor=1:0.940/0.470,2:…`).
Une ligne `events variant=… n=… e=ground:lake@12.0,anchor:…@12.1,ctx@38.2,first-queued@38.3,…`
dit ce que l'accueil a dit à son jardin et quand (même horloge que `t0`). Dans
`settled-first-errors` seulement, `gl-steps=` lit aussi les erreurs du GL juste avant le sol (`garden.before-ground`), après le reflet que l'eau dessine alors
(`garden.reflection`) et juste après le dessin du sol (`garden.ground`). Pour un lancement filmé,
l'étape recopie la dernière ligne `frames` et la dernière ligne `events` (1500 caractères au plus
chacune). Depuis D160, ces dix-huit lancements ne sont plus au plan (leurs tables et leurs variantes
restent jusqu'au ménage).

**L'essai du cheveu de la caméra (D160).** Depuis D160, l'appli elle-même élargit le cadre de la
caméra du jardin d'un cheveu (×(1+1e-4), `GARDEN_3D.cameraHair`) pendant une image : la 2e de chaque
contexte GL, et celle qui suit le premier dessin d'une autre sorte de sol (`garden-three.ts`
`setOrbit`, compté par `frameDrawn` que dit la surface de l'accueil). Une variante de plus pour
`-screenCheckGroundVariant` : `settled-first-no-nudge`, l'ordre forcé de `settled-first` avec ce
cheveu coupé (le témoin) ; `settled-first` garde l'ordre forcé avec le cheveu de l'appli. Le contrôle
lance huit fois l'accueil du jardin mûr, comme pour D158 : `settled-first`, `settled-first-no-nudge`,
`normal`, deux fois, puis `settled-first` et `settled-first-no-nudge` :
`essai-cheveu-<variante>-<n>.png`, filmé 15 s × 8 et photographié au repos. La ligne `events` dit
l'image du cheveu (`nudge:2@51.1`). Le tableau des prédictions est dans `docs/DECISIONS.md` (D160).
Depuis D161, ces huit lancements ne sont plus au plan (leurs tables restent jusqu'au ménage).

**Le deuxième tour de l'essai du cheveu (D161).** Depuis D161, l'appli porte le cheveu dès la 2e
image dessinée de chaque contexte GL, et le garde ; chaque vrai changement de sorte de sol le
retourne (porté → retiré, retiré → porté) à l'image qui suit le premier dessin du nouveau sol, pour
de bon. Trois variantes de plus pour `-screenCheckGroundVariant`, qui coupent le cheveu de l'appli
et le portent autrement, toutes dans l'ordre forcé de `settled-first` : `settled-hair-once-2` (à la
2e image seulement), `settled-hair-once-3` (à la 3e seulement), `settled-hair-window` (une image
sur deux pendant les 40 premières). Le contrôle lance quatorze fois l'accueil du jardin mûr, en
alternance : `settled-first` ×4, `settled-hair-once-2` ×3, `settled-hair-once-3` ×2,
`settled-hair-window` ×3, `settled-first-no-nudge` ×2 : `essai-cheveu2-<variante>-<n>.png`,
filmé 15 s × 8 et photographié au repos. La ligne `frames` dit le cheveu image par image
(`hair=0111…`) ; la ligne `events` dit chaque image où le cadre de la caméra change de valeur
(`frame:2@50.1`, dix au plus, puis `frame-more:<compte>`), à l'heure où l'image est composée. Le
`nudge:2@…` de D160 était daté après les lectures d'erreurs de l'image, donc une fois le fil GL
passé : à l'heure de l'image suivante. Le tableau des prédictions est dans `docs/DECISIONS.md` (D161).

### Diagnostic d'une fermeture (l'appli se ferme seule, sans journal)

Deux signalements du propriétaire, sur iPhone en version TestFlight : l'appli se ferme (1) sur le
jardin d'un proche après un pincement, « Encourager » et un défilement ; (2) en feuilletant
l'introduction du premier lancement jusqu'au bout. Aucun journal de plantage n'arrive au projet.
Trois outils, dans `src/features/diagnostics` :

- **Un écran d'erreur à la place d'une appli fermée** : une erreur d'affichage (JavaScript) ne
  ferme plus l'appli. Elle montre « Un problème est survenu. » et « Réessayer », avec le message,
  les premières lignes de la pile et celles des composants, en petit texte sélectionnable, et un
  bouton « Copier ou envoyer » (la feuille de partage du système, qui propose « Copier »).
  Un `DiagnosticBoundary` entoure la navigation de la racine, des onglets et des proches (c'est lui
  qui connaît les composants) ; chaque mise en page exporte aussi l'`ErrorBoundary` d'expo-router.
- **Un enregistreur d'erreur fatale** : une erreur JavaScript fatale est écrite tout de suite dans
  un petit fichier (`Documents/last-closure.json`, écriture synchrone, avant que le gestionnaire
  par défaut ne ferme l'appli) avec le message, la pile, l'écran ouvert, la version, le modèle de
  téléphone, les dernières erreurs de la console et une piste des 30 derniers écrans et gestes.
  Au lancement suivant, une feuille « L'app s'est fermée la dernière fois » montre ce qui a été noté,
  une seule fois ; la ligne « Dernière fermeture inattendue » des réglages (section Diagnostic) la
  garde jusqu'à « Effacer ». **Si l'appli s'est fermée sans qu'aucune feuille ne vienne, la cause
  n'est pas du JavaScript : c'est un plantage natif.** Rien n'est envoyé sans la personne.
- **Un journal de la session, pour les fermetures natives** (D52) : `Documents/last-session.json`,
  réécrit tout de suite à chaque écran, à chaque appel natif qui compte (contexte GL du jardin,
  capteur de mouvement, chargement du modèle vocal, GPU en retard), au passage en arrière-plan et
  toutes les 10 s (et, dans l'introduction, toutes les cinq pages où l'on s'arrête : les images
  montées, ce qu'elles pèsent décodées et les lecteurs de sons vivants, D66). Au lancement suivant, s'il dit encore « au premier plan » et qu'aucune erreur
  JavaScript n'a été notée, la feuille vient quand même, avec la mention « App closed without a
  JavaScript error », l'heure où l'appli était encore en vie et la piste. Rien ne vient si l'appli
  a été fermée en arrière-plan (iOS le fait sans prévenir). **Le rapport d'iOS lui-même** est sur
  le téléphone : Réglages › Confidentialité et sécurité › Analyses et améliorations › Données
  d'analyse, un fichier `Jannatuk-…` (plantage) ou `JetsamEvent-…` (mémoire) à l'heure de la
  fermeture ; il se partage depuis cet écran. Si iOS a proposé de partager des informations avec
  le développeur (TestFlight), le rapport est aussi dans App Store Connect (API « beta feedback
  crash submissions »).
- **La chasse au plantage dans le simulateur** (dernière étape de « First screen » dans
  `ios-check.yml`) : sur une installation neuve, la version de contrôle, lancée avec
  `-screenCheckGo garden -screenCheckAutoSwipe 1`, **joue d'abord le premier jour** que l'accueil
  raconte au premier lancement (D150, D152 : touche la terre, attend l'eau et le lac, court sur le
  fil du temps d'un bout à l'autre quatre fois, hizb par hizb, puis lâche au hizb 40, attend la
  sécheresse et l'objectif, choisit « 3 mois » sans rappel, car l'alerte du système ne peut pas
  être répondue dans le simulateur, puis « Créer mon jardin » ; par les fonctions que les gestes
  appellent ; ses lignes `first-day: …`, et le rapport donne le pic de mémoire entre
  `first-day: thread sweeps start` et `done` ; sur ce simulateur sans carte graphique, une image
  prend environ 2,7 s et tient le fil JavaScript : au-delà de 60 s, le doigt saute au bout de chaque
  aller). Ses attentes suivent l'histoire, pas une horloge (D155) : elle attend tant que l'histoire
  avance (sa phase, ses jours) ; un moment qui ne bouge plus pendant 60 s, ou qui dépasse ce qu'un
  lecteur pressé attendrait (150 s), elle appuie sur « Passer » comme lui, jusqu'à l'objectif, puis
  « Créer mon jardin », et l'écrit (`first-day: the drought drags, « Passer » …`). Puis, si
  l'introduction est finie, elle ouvre
  Réglages › Revoir la présentation et feuillette ses onze pages (sinon la route renvoie un premier
  lancement à l'accueil : elle l'écrit et passe au proche ; elle attend les pages tant qu'elles
  tournent, 3 minutes sans un pas au plus)
  (le code du pager que le doigt appelle, ressorts compris, d'abord calmement, puis assez vite pour
  attraper une page encore en train de glisser, puis 30 coups rapides en arrière et en avant,
  0,45 s d'écart, de la dernière page à la première : D66 ; le rapport donne le pic de mémoire
  pendant ces coups), remplit l'appli, ouvre le proche de démonstration,
  zoome et fait tourner son jardin 3D par son contrôleur, appuie sur « Encourager » et fait défiler
  la page. Elle ne fait **pas** de toucher : les reconnaisseurs de gestes natifs ne sont pas
  exercés (le simulateur de GitHub n'a pas d'outil de toucher sans XCUITest ni `idb`). L'appli note
  son avancement dans `Documents/auto-run-progress.txt` ; la tâche attend tant que ce fichier
  avance (fin à `auto-run: DONE`, à la mort du processus, ou après 5 minutes sans ligne nouvelle,
  25 au plus, D155), puis lit ce fichier, l'enregistrement
  de l'appli, les `.ips` (jusqu'à 2 minutes après la mort, dans `~/Library/Logs/DiagnosticReports`,
  `Retired/` et les dossiers de plantage du simulateur), le journal du simulateur **du processus
  lancé** (son pid, depuis le début de la course) et ce que launchd, RunningBoard et ReportCrash ont
  dit de sa fin (D69), écrit `CRASH`, `OK` ou `INCOMPLETE` dans le résumé de l'étape et met le tout
  dans l'artefact `ios-first-screen` (`build/crash/`). Le rapport texte `crash-report.txt` (`tools/ci/crash-report.py`),
  avec le texte des `.ips` (tous les fils), est aussi publié sur la branche `ci-screens`, sous un nom
  de la liste fixe de `tools/ci/screens.py`.
  Le code de la chasse n'existe que dans la version de contrôle (`door.ts`).
- **La preuve de la voix** (étape « Voice proof », juste avant la chasse) : quelques vraies
  récitations, téléchargées pendant la tâche depuis leur source et vérifiées par leur empreinte
  (`tools/ci/voice-clips.json`), sont copiées dans `Documents/voice-proof` de l'appli ; lancée avec
  `-screenCheckVoiceProof 1`, la version de contrôle les fait lire par le module natif à la place
  du micro (même convertisseur, mêmes morceaux, temps réel), puis par le vrai Whisper et la vraie
  recherche, et écrit le passage trouvé, quand, et la durée de chaque lecture. Ces lignes vont dans
  le résumé de l'étape et en tête de `crash-report.txt` (donc sur `ci-screens`). Détail et place
  pour les enregistrements du propriétaire : `docs/voice-test-clips.md`.

Un push ne lance les Mac que s'il touche à ce dont l'appli est faite (`src/`, `assets/`,
`modules/`, `app.json`, les dépendances, le script lui-même). La documentation seule ne
lance rien : une vérification prend environ 45 minutes de Mac.

Le Xcode utilisé est le plus récent installé sur la machine, hors versions bêta
(`tools/ci/select-xcode.sh`) ; le journal de chaque exécution dit lequel.

**Pourquoi le dépôt est public** : sur un dépôt privé, GitHub refusait de démarrer la moindre
machine (paiement ou plafond de dépense du compte). Sur un dépôt public, les machines
standard sont gratuites. Si le dépôt redevient privé, chaque compilation sur Mac compte dix
fois son temps dans le quota du compte : ne plus la lancer à chaque push.

## L'envoi sur TestFlight

Écrit le 24 novembre 2026, à la demande du propriétaire : voir `docs/TESTFLIGHT.md`. L'envoi
part du dépôt `dishplay3d`, qui détient déjà la clé Apple (D30). Le premier envoi a réussi :
la version `20261125.136` est dans TestFlight. La fiche de l'appli existe dans App Store
Connect, donc l'identifiant `com.omazi.quran` est maintenant définitif pour elle.

## Quoi regarder en premier sur l'iPhone

Liste tirée de la relecture design, dans l'ordre :

1. Premier lancement en mode clair : les pages remplissent-elles l'écran, les points de
   pagination s'affichent-ils, les interrupteurs et les sélecteurs d'heure répondent-ils ?
2. La dernière page : la note, le bouton, la demande d'autorisation du système, l'arrivée
   sur le jardin.
3. L'onglet Jardin : une seule zone qui défile ? La scène, les lignes et le bouton
   s'affichent-ils dans la liste ? Quelque chose passe-t-il sous la barre d'onglets ?
4. La même chose en mode sombre (le libellé du bouton principal doit rester lisible).
5. La taille de texte au maximum.
6. Le téléphone en arabe : redémarrage au premier lancement, onglets et pages en miroir.

## La reconnaissance vocale (D42)

Trois pièces natives entrent dans l'appli avec la reconnaissance vocale :

- **whisper.rn 0.7.4** (npm, MIT) : Whisper sur le téléphone (whisper.cpp 1.9.3, Metal sur
  iPhone). Module « Turbo » de React Native, relié automatiquement ; iOS 13 au minimum, l'appli
  vise iOS 16.4. Par défaut il apporte un `rnwhisper.xcframework` déjà compilé (3,5 Mo pour
  l'iPhone) : rien n'est compilé de whisper.cpp sur le Mac de GitHub.
- **`modules/voice-capture`** (module local de l'appli, Swift) : le micro, converti en 16 kHz.
  Relié automatiquement comme les autres modules de `modules/` (il n'est pas dans
  `expo.autolinking.exclude`). Voir son `README.md`.
- **Le modèle** `ggml-quran-base-q5_1.bin` (59,7 Mo, D49 ; avant : `ggml-quran-tiny-q8_0.bin`,
  43,5 Mo, manifeste gardé dans `voice-model.tiny.json`), copié dans l'appli par le plugin du module.

Vérifié sous Linux le 25 novembre 2026 (copie temporaire, `npx expo prebuild --platform ios
--no-install`) : le projet iOS contient le modèle (empreinte vérifiée) dans les ressources de la
cible, `NSMicrophoneUsageDescription` dans `Info.plist` (français) et dans les
`InfoPlist.strings` anglais, français et arabe ; l'autoliaison trouve `whisper.rn` et
`voice-capture`. **Pas vérifié** : la compilation par Xcode 26.6 (aucun Mac ici) ; la première
exécution de `ios-check.yml` ou de l'envoi TestFlight le dira. Points à regarder dans son journal
si elle échoue : `VoiceCaptureModule.swift` (jamais compilé), les en-têtes `RCTBridge+Private.h`
utilisés par whisper.rn pour installer ses fonctions JSI (présents dans React Native 0.88).

### La relecture tenue au texte (D49) : un correctif de whisper.rn

`patches/whisper.rn+0.7.4.patch`, appliqué par `patch-package` (MIT) à chaque `npm ci`
(`postinstall`), ajoute à whisper.rn une fonction JSI, `whisperReadHeld`, et lui fait compiler
`native/quran-decoding/quran-decoding.cpp` (C++17, seulement l'API publique de `whisper.h`) :
la même source que le banc de mesure (`tools/voice-bench`). Elle est compilée sur le Mac avec le
code JSI de whisper.rn (qui l'est toujours, même avec le `rnwhisper.xcframework` précompilé, dont
elle n'utilise que des fonctions exportées : vérifié par `llvm-nm`). Le chemin d'inclusion est
relatif (`../../../../native/...` depuis `node_modules/whisper.rn/cpp/jsi`) : `node_modules`
doit être à la racine du dépôt, comme dans la CI.

Vérifié sous Linux : le correctif s'applique (`patch-package` 8.0.1, copie neuve de whisper.rn
0.7.4) et le fichier corrigé passe `g++ -std=c++20 -fsyntax-only` avec les en-têtes JSI de
React Native. **Pas vérifié** : la compilation par Xcode. Sans la fonction (build sans le
correctif), l'appli ne fait que la recherche par les mots, comme avant.

Monter la version de whisper.rn demande de refaire le correctif (`npx patch-package whisper.rn`
après l'avoir réappliqué à la main).

### La sonde des modules Expo : un délai plus long (D151)

`patches/expo-modules-autolinking+58.1.0.patch`, appliqué lui aussi par `patch-package` à chaque
`npm ci`, change une seule valeur : le délai laissé à `ExpoModulesMacros scan-modules`, l'outil
qui cherche les classes `@ExpoModule` au début de la compilation iOS, passe de 5 à 60 secondes
(`moduleScanner`, dans `build/` et dans `src/`). Sur un Mac de GitHub lent, la sonde dépassait
ses 5 secondes ; la compilation continuait pendant une heure puis échouait avec « Scanning for
@ExpoModule classes didn't complete […] Build again to retry the scan » (contrôle iOS du
12 décembre 2026, commit `e36c7d0e`, travail « First screen »). Le délai est bien honoré par
l'outil : `expo-modules-macros` le passe tel quel à `execFile`. Si la sonde se bloque vraiment,
la compilation échoue de la même façon, 55 secondes plus tard.

Vérifié sous Linux : les deux correctifs s'appliquent à partir des fichiers d'origine
(`npx patch-package` : `expo-modules-autolinking@58.1.0 ✔`, `whisper.rn@0.7.4 ✔`).
**Pas vérifié** tant qu'un contrôle iOS n'a pas tourné avec lui. Monter la version d'Expo demande
de refaire ce correctif, ou de le retirer si Expo a allongé le délai.

### Le modèle de la voix

Le fichier n'est pas dans le dépôt. Pendant `npx expo prebuild`, le plugin
(`modules/voice-capture/app.plugin.js`) le télécharge à l'adresse de
`modules/voice-capture/voice-model.json`, vérifie sa taille et son SHA-256
(`ef01ab44…8b52`), le garde dans `node_modules/.cache/voice-model` et le place dans le projet
iOS. Un fichier qui ne correspond pas est refusé et la compilation s'arrête, avec l'adresse et la
raison. Le Mac de GitHub le télécharge à chaque compilation (59,7 Mo).

On voit qu'il est entré, à trois endroits :

- le journal de `expo prebuild` affiche `voice model ok: 59707625 acc1f03c…` une fois le fichier
  placé **et revérifié** dans `ios/<App>/` ; le plugin vérifie aussi que le projet Xcode le copie
  dans l'appli (« Copy Bundle Resources ») et arrête la compilation sinon ;
- après la compilation, `tools/ci/check-voice-model.sh` vérifie le fichier **dans l'appli
  construite** (taille et SHA-256), dans `ios-check.yml` et `testflight-build.yml` ;
- sur l'iPhone, Réglages → appui long sur « Version » : le diagnostic de la voix dit si le
  fichier est dans l'appli et sa taille, si Whisper l'a chargé, l'état du micro, le dernier
  niveau, la dernière transcription et la dernière erreur.

- Hors ligne : `VOICE_MODEL_FILE=/chemin/ggml-quran-base-q5_1.bin` (toujours vérifié).
- Derrière un proxy (la session de l'assistant) : `NODE_USE_ENV_PROXY=1`.
- Changer de modèle : nouveau fichier, nouvelle taille, nouvelle empreinte dans
  `voice-model.json`, et D42 à mettre à jour.

Le modèle est hébergé dans le dépôt du propriétaire, sur la branche `voice-model` de
`Omazi/quran` (hors de l'historique de `main`), décision du propriétaire du 25 novembre 2026 ;
la publication du tiers qui l'a converti (`mano270699/watazawwadu-models`, sans modification du
modèle de Tarteel, Apache-2.0) reste en seconde adresse. L'empreinte refuse tout fichier changé.

## Les widgets (D80)

« Mon jardin » (petit, moyen, grand ; écran verrouillé rond, rectangle et ligne ; StandBy) et
« Verset du jour » (petit, moyen). Ils sont écrits en Swift, dans `targets/widgets/`, et ajoutés
au projet Xcode généré par le plugin `@bacons/apple-targets` (MIT, outil de compilation
seulement : `devDependencies`). C'est une **deuxième cible** dans l'appli : une extension
`JannatukWidgets.appex`, identifiant `com.omazi.quran.widgets`, iOS 16.4 au minimum comme l'appli.

Comment ils marchent, en bref :

- L'appli écrit une « photo » de son état dans un dossier partagé avec les widgets, l'App Group
  `group.com.omazi.quran` : `widgets/snapshot.json` (aujourd'hui et les 21 jours suivants, calculés
  par le code de l'appli déjà testé, `src/features/widgets`) et les images du jardin
  (`widgets/pictures/`). Les widgets ne font que lire : **aucune règle du jardin n'est réécrite en
  Swift**. Puis elle demande à WidgetKit de redessiner (`modules/widget-bridge`).
- Le verset du jour vient d'une liste livrée avec le widget, `targets/widgets/verses-of-the-day.json`,
  construite depuis les données de l'appli par `npm run widgets:build` (liste **à valider** par le
  propriétaire).
- Les fichiers de `targets/widgets/` qui viennent de l'appli (couleurs des jetons, textes,
  polices, liste des versets, image de la terre nue) sont vérifiés par
  `src/features/widgets/__tests__/generated-files.test.ts` ; `npm run widgets:build` les réécrit.

### Ce que le propriétaire fait une seule fois chez Apple (10 minutes)

Apple ne permet pas de créer un App Group par script. Tant que ces trois étapes ne sont pas
faites, l'envoi TestFlight **s'arrête dès la première étape** (« Check the key, the identifier and
the app record ») avec la liste de ce qui manque, au lieu d'échouer plus tard à la signature.

Sur [developer.apple.com](https://developer.apple.com/account/resources/identifiers/list), menu
« Certificates, Identifiers & Profiles », puis « Identifiers » :

1. **Créer l'App Group.** Bouton « + », choisir « App Groups », « Continue ».
   Description : `Jannatuk widgets`. Identifier : `group.com.omazi.quran`. « Continue »,
   puis « Register ».
2. **Le donner à l'appli.** Dans la liste, ouvrir « Jannatuk » (`com.omazi.quran`). Cocher
   « App Groups », cliquer « Configure » (ou « Edit ») à côté, cocher `group.com.omazi.quran`,
   « Continue », puis « Save ». Apple prévient que les profils existants deviennent invalides :
   confirmer, c'est normal (le script en refait un tout seul).
3. **Créer l'identifiant des widgets.** Bouton « + », « App IDs », « Continue », « App »,
   « Continue ». Description : `Jannatuk Widgets`. Bundle ID : « Explicit »,
   `com.omazi.quran.widgets`. Dans la liste des capacités, cocher « App Groups ». « Continue »,
   « Register ». Puis rouvrir `com.omazi.quran.widgets`, « App Groups » › « Configure », cocher
   `group.com.omazi.quran`, « Save ».

Rien d'autre : **aucun nouveau secret**, aucun fichier à télécharger, rien à changer dans DishPlay.
Les deux profils de distribution (l'appli et les widgets) sont créés par le script avec le
certificat et la clé déjà rangés (`tools/apple/install-signing.py`).

Pour vérifier : lancer « Quran — TestFlight » depuis DishPlay en mode `prepare`. Le résumé dit
« Widgets : `com.omazi.quran.widgets` existe, et lui comme l'appli ont la capacité App Groups »,
ou la liste de ce qui manque. À la signature, le script vérifie aussi que chaque profil porte bien
`group.com.omazi.quran` (sinon : message clair, renvoi ici).

### Ce que la compilation vérifie

- `ios-check.yml` (iPhone build) compile l'appli **et** l'extension (l'appli dépend d'elle), puis
  vérifie qu'elle est dans l'appli : `PlugIns/JannatukWidgets.appex`, identifiant, point
  d'extension WidgetKit, iOS 16.4 minimum, et les fichiers qu'elle lit (liste des versets, image de
  la terre nue, deux polices). Un push sur `targets/` lance aussi la vérification.
- `testflight-build.yml` donne à l'extension le même numéro de construction que l'appli (Apple
  refuse sinon) et le vérifie ; `check-app.py` n'accepte qu'**une** extension, la nôtre ;
  l'appli signée est vérifiée : l'extension est signée pour son identifiant, et les deux portent
  l'App Group.

**Pas vérifié ici** (aucun Mac) : la compilation du Swift (la première exécution de
`ios-check.yml` le dira), l'apparence réelle des widgets, le teinté, le verre, StandBy, la mémoire
du widget, la signature à deux profils.

## Version d'essai et version publiée

Une compilation faite avec la variable `EXPO_PUBLIC_STATE_PREVIEW=1` affiche en bas de
l'onglet Jardin la section « Aperçu », qui fait passer le jardin d'un état à l'autre. La
version publiée se compile sans cette variable et ne contient pas cet aperçu
(`src/features/home/state-preview.ts`).

La même variable garde le moteur vocal simulé : `/listening?scenario=…` et
`/voice-follow?…&scenario=follow` rejouent un scénario, pour les tests et les captures. Sans
scénario, même une version d'essai écoute avec le vrai micro. La version publiée (TestFlight) n'a
que le vrai moteur (`src/features/listening/speech-engine-door.ts`).

## Ce qui n'est pas encore activé

- La copie de la progression dans iCloud : voir `docs/specs/backup.md`, « Activation ».
- La fiche de l'appli a été créée par le propriétaire. Le nom qu'elle porte chez Apple n'a pas
  été relu d'ici : à confirmer avec lui que c'est bien « Jannatuk » (D31).
