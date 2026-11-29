# Jannatuk : apprendre par cœur (« le prof »), maquette animée du 27 novembre 2026

**Pour voir :** double-clique sur `index.html` (Chrome, Safari ou Edge sur un ordinateur). Tout est
dans le dossier, sans serveur ni Internet. À gauche, le panneau : chaque parcours, le temps de la
récitation (curseur), jour ou nuit, français ou arabe, genre (non dit, homme, femme), étiquettes
son et vibration, réduire les animations, réduire la transparence. À droite, l'iPhone (393 × 852).

`shots/` : chaque écran et les moments clés, en 393 × 852 à 2x. `00-planche.png` montre la page
entière avec le panneau.

**Rien n'est écrit à la main.** Le texte vient des données de l'appli (`assets/data/verses`,
uthmani pour la page, imla'i pour ce que « dit » le moteur simulé). Les trous, les mauvais choix,
les suites et les versets proposés sortent du code de l'appli (`src/domain/memorize`, graine 2026).
La récitation de la maquette est une suite de mots entendus et de silences passée **dans les vraies
règles** : chaque mot qui apparaît, l'indice, le mot rouge, la fin et le score sont la réponse des
règles, image par image (`tools/build-data.ts` → `js/data.js`).

## Décisions du propriétaire (27 novembre 2026, maquette approuvée)

- **Construit dans l'appli**, derrière le drapeau `memorize` (app.json). Il est **activé** pendant
  que le propriétaire teste (« ne cache rien du tout ») : la section « Mémoriser » est dans
  l'onglet Coran.
- **Une récitation de mémoire n'arrose pas le jardin.** Rien dans ce mode ne change la khatma ni
  le jardin (D8 inchangé). La ligne « Ton jardin est arrosé » et la goutte sont retirées.
- **Un mot faux reste rouge et la récitation continue** ; le rouge s'efface quand le mot est redit.
- La suite ne demande que les **2 à 4 mots suivants** ; chaque étape s'ouvre à **80 %** de la
  précédente ; le score s'affiche « 27 mots sur 29 » avec l'anneau du pourcentage ; titre arabe
  « الحفظ », en attente de relecture.
- Les étiquettes violettes « vibration / son » sont propres à la maquette (désactivées par défaut).

Les sections plus bas qui parlent d'arroser le jardin décrivent la première version de la maquette.

## L'idée en une phrase

Une sourate, un chemin de cinq étapes de plus en plus dures, jusqu'à la page blanche qui **s'écrit
sous ta voix** : chaque mot récité apparaît à sa place, écrit de droite à gauche comme par un
calame (le mot se précise, une lueur d'or court au bout de la plume).

## Les écrans

| #   | Écran                     | Ce qu'on voit                                                                                                                                                                                                                                                                                                                                                                                                   | Images                  |
| --- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| 0   | **Choisir une sourate**   | « Apprendre par cœur », la sourate en cours (Al-Fatiha, étape 4 sur 5, les cinq étoiles du chemin, « Continuer »), puis de courtes sourates pour commencer.                                                                                                                                                                                                                                                     | `01`, `40`              |
| 1   | **Le chemin**             | Le cartouche de la sourate, puis les cinq étapes reliées par un fil d'or : faites (étoile d'or pleine, « Fait »), en cours (étoile verte qui respire, une carte « Continuer »), à venir (pâle). L'étoile est celle des quarts de hizb, géométrie validée.                                                                                                                                                       | `02`, `33`              |
| 2   | **Étape 1 : lire**        | La sourate entière, comme dans le lecteur ; « Écouter » et « C'est lu ».                                                                                                                                                                                                                                                                                                                                        | `03`                    |
| 3   | **Étape 2 : compléter**   | Un verset, un mot remplacé par une case dorée qui clignote doucement ; quatre mots en verre. Juste : le mot vole de sa puce jusqu'à la case, s'y écrit à l'encre, un trait d'or le souligne puis s'efface, « Juste », les puces descendent, le verset suivant monte. Faux : la puce tremble, rose, vibration légère, elle s'éteint ; au deuxième faux, le bon mot s'allume et va seul à sa place (compté faux). | `04` à `07`, `32`       |
| 4   | **Étape 3 : la suite**    | Le début du verset, une traîne pointillée. « Dire la suite » : la barre verte d'écoute monte et chaque mot reconnu s'écrit à sa place ; « C'est la suite ». Si le moteur n'est pas sûr, pas de verdict : « Je n'ai pas bien entendu. Choisis la suite : » et quatre suites en verre. « Choisir parmi les réponses » ouvre ces mêmes cartes.                                                                     | `08` à `11`, `43`       |
| 5   | **Étape 4 : quel verset** | Le verset 4, une étoile, puis la place du suivant ; quatre versets en verre. Juste : les autres s'effacent, la carte glisse à sa place, le verset s'écrit, son médaillon apparaît.                                                                                                                                                                                                                              | `12`, `13`              |
| 6   | **Étape 5 : de mémoire**  | Page blanche : seulement le cartouche « سورة الفاتحة » et « Sourate Al-Fatiha », « C'est à toi. » (« Prêt ? », « Prête ? »), « Commencer ». Puis la barre verte « J'écoute », le compteur 0/29, et les mots qui s'écrivent. Voir les règles plus bas.                                                                                                                                                           | `20` à `27`, `30`, `41` |
| 7   | **Fin**                   | La dernière aya se scelle de son médaillon ; la carte monte : l'anneau du score (93 %), « 27 mots sur 29 sans aide », « À revoir » (chaque mot dans son verset, « Soufflé » ou « Repris »), une goutte tombe dans « Ton jardin est arrosé pour aujourd'hui », « Revoir ces 2 mots » et « Réciter encore ».                                                                                                      | `28`, `29`, `31`, `42`  |

## Les règles de la récitation de mémoire (code : `src/domain/memorize/recital.ts`)

Le principe de toute l'appli : **un mot rouge à tort est pire qu'une erreur ratée.** Donc un
changement en mieux se fait au premier signe, un changement en pire seulement sur preuve.

1. **Un mot reconnu apparaît** à sa place, à l'encre (`isSameWordHeard`, la tolérance du suivi).
   Un mot **proche** (l'orthographe du moteur, ou un bout du mot : `isCloseToWord`), deux mots dits
   comme un seul (idgham : « مِنَّاسِ » pour « مِنَ ٱلنَّاسِ »), une voyelle longue tenue (madd :
   « نَسْتَعِيييينُ ») apparaissent aussi (D70). Les mots de la lecture pas encore confirmée
   apparaissent aussitôt (`previewRecital`), sans rouge ni vibration.
2. **Le mot rouge** (décision du propriétaire : le bon mot apparaît en rouge pour qu'on le reprenne,
   avec une vibration « impact léger ») ne vient que sur preuve. Est une preuve un mot **nettement
   autre** (`isClearlyOtherWord`), **qui est un mot du Coran** (le moteur invente des mots à partir
   de ce qu'il entend mal : un mot inventé ne prouve rien), d'au moins trois lettres, qui n'est pas
   un morceau des mots voisins coupés autrement par la lecture (« إِيَّا كَنَا عَضُدُ » pour
   « إِيَّاكَ نَعۡبُدُ »), et seulement quand la lecture est comprise (le mot d'avant correspondait
   au texte ; des mots inventés juste avant ou après retirent le soupçon), D70. Alors :
   - deux preuves d'affilée à la même place ;
   - ou une preuve **puis un silence de 1,5 s** (on l'a dit et on attend), le silence ne comptant
     pas tant qu'une voix est entendue ;
   - ou une preuve dite à la place du mot, **puis les mots suivants** : le mot reste rouge
     derrière, et s'efface dès qu'on le redit.
     La barre dit « Redis ce mot : … ». La place n'avance pas tant que le mot rouge n'est pas redit.
3. **Jamais rouge** : un mot proche (bruit de transcription), un bout de mot, la ta'awwudh ou la
   basmala dites avant le premier mot, un passage repris depuis le début du verset (élan) ou le
   verset d'avant redit, même long (D70), un mot faux aussitôt corrigé par le bon (lapsus réparé :
   rien n'est compté), un mot d'un peu plus loin (le lecteur y est, le moteur a sauté les mots
   entre).
4. **Mot passé sans être entendu** : si les deux mots d'après sont reconnus sans rien de faux à sa
   place, ou si un mot d'un peu plus loin suit des mots inventés, ou si une phrase que le texte
   dit deux fois n'est écrite qu'une fois par le moteur (« لَيۡلَةُ ٱلۡقَدۡرِ », 97:2-3), il apparaît en
   encre pâle, ni rouge ni compté faux (le moteur saute des mots). Il ne compte pas dans le score
   « sans aide ».
5. **Hésitation** : après 3 s de silence (comptées depuis que la voix s'est tue, jamais pendant
   une voyelle tenue : `recitalSilence`, D70), la première lettre du mot apparaît en or (le mot est
   entier, seul son début est montré : `firstLetterShare`, entre 20 et 50 % du mot) ; la barre dit
   « Prends ton temps. ». Après 7 s, le mot entier apparaît très pâle : il comptera « soufflé ».
   La première lettre seule ne compte pas comme une aide.
6. **Le rouge s'efface** quand le mot est redit : le rouge passe à l'encre en 520 ms, le fond rose
   se dissout, une ride d'eau s'élargit sous le mot (l'eau du jardin lave l'encre).
7. **La fin** : score = mots récités sans aide ni rouge / tous les mots. « À revoir » = chaque mot
   devenu rouge (« Repris ») ou soufflé (« Soufflé »), dans son verset. La sourate est « tenue »
   à 90 % et plus, sans rien à revoir.
8. **Le jardin** : une récitation **arrivée au dernier mot** arrose le jardin du jour, quel que soit
   le score (l'effort compte). Ce n'est pas une page lue : la khatma n'avance pas. À trancher (D8),
   voir les questions.

## Les exercices (code : `src/domain/memorize/exercises.ts`, `distractors.ts`)

- **Mauvais choix d'un trou** : des mots de la **même sourate** d'abord, puis d'ailleurs (ici le
  début d'Al-Baqara) ; d'une longueur proche (2 lettres d'écart au plus) ; de la même forme (avec
  l'article si la réponse l'a) ; jamais un mot que le moteur ou l'œil pourrait confondre avec la
  réponse ; jamais deux fois le même. Le trou tombe dans un mot de 3 lettres ou plus.
- **La suite** : le verset est coupé en deux ; les autres choix sont les fins des autres versets,
  jamais le même texte (sourates à refrain). À voix haute : « juste » quand chaque mot de la suite
  est entendu dans l'ordre ; « faux » seulement sur preuve (deux mots nettement autres, aucun de la
  suite) ; sinon « pas sûr », et les choix s'ouvrent.
- **Quel verset** : le verset qui suit, parmi des versets de longueur proche ; jamais un verset de
  même texte que la réponse, ni celui qu'on vient de montrer.
- **Le chemin** : une étape s'ouvre quand la précédente atteint 80 %.

## Le mouvement (valeurs à reprendre dans l'appli)

Courbes de la maquette wow : `ease-out` = `cubic-bezier(0.23, 1, 0.32, 1)`, `drawer` =
`cubic-bezier(0.32, 0.72, 0, 1)`. Durées sous 0,5 s pour tout retour d'un geste (`animation-patterns`).

| Moment                        | Valeur                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| Un mot s'écrit (calame)       | 460 ms, `ease-out` : masque de droite à gauche, flou 2,2 → 0 pt, lueur d'or au bout (opacité en sinus) |
| Médaillon d'une aya           | 120 ms après le dernier mot, 500 ms, échelle 0,6 → 1                                                   |
| Première lettre / mot soufflé | 600 ms / 700 ms, `ease-out`, jusqu'à 70 % / 30 % d'opacité                                             |
| Mot rouge                     | fond rose 300 ms (0,9 → 1) ; frémissement 220 ms, 2,5 pt, sur l'image de la vibration                  |
| Rouge repris                  | couleur 520 ms ; ride d'eau 760 ms, × 8, opacité 0,6 → 0                                               |
| Le mot vole jusqu'au trou     | 460 ms, `drawer`, échelle 1,15 à l'arrivée, puis l'écriture (460 ms) et le trait d'or (600 ms)         |
| Mauvais choix                 | tremblement 360 ms (−6, +5, −3 pt)                                                                     |
| Écrans                        | 460 ms, `drawer`, le suivant vient du bord de fin (de gauche en arabe), le précédent recule de 28 %    |
| Carte de fin                  | 520 ms, `drawer` ; anneau 1,1 s ; goutte 620 ms en chute libre, ride 800 ms                            |
| Réduire les animations        | les mots apparaissent en fondu de 180 ms ; ni vol, ni tremblement, ni ride, ni goutte                  |

**Sons et vibrations** (étiquettes violettes, palette D48) : vibration « impact léger » au mot rouge
et au mauvais choix ; « succès » à une bonne réponse et à la fin ; son « goutte » quand le jardin est
arrosé. Rien d'autre : un retour à chaque mot fatiguerait (règle « utilité »).

## Ce qui est vérifié, et ce qui ne l'est pas

- **Vérifié** : les règles sont testées (`src/domain/memorize`, 67 tests ; chaque règle de sûreté du
  mot rouge a été « cassée » exprès pour voir son test échouer) ; la maquette s'ouvre sans erreur
  dans Chromium (Playwright) ; chaque image de `shots/` a été regardée, puis corrigée (noms collés
  aux nombres de versets, médaillon seul sur sa ligne, cercle d'eau trop lourd, pourcentage cassé,
  bouton coupé, nom en double en arabe).
- **Contrastes** (calculés) : rouge sur rose 5,15:1 le jour, 6,04:1 la nuit ; or des médaillons
  4,87:1 / 7,61:1 ; texte de la barre verte 5,01:1. Les indices sont pâles **exprès** (écart 169).
- **Pas vérifié** : rien n'a tourné sur un iPhone ; aucun vrai micro (la récitation est simulée,
  mais passée dans les vraies règles) ; les seuils (3 s, 7 s, 1,5 s, deux mots) n'ont pas été
  essayés avec de vraies personnes ni avec le moteur Whisper ; les sons n'existent pas (seulement
  leurs étiquettes) ; les vibrations sont indiquées, pas jouées. Le texte d'interface s'affiche en
  Inter ici, en SF Pro sur iPhone ; le flou du verre imite Liquid Glass. Le texte arabe de
  l'interface n'a pas été relu par un arabophone.

## Sources et licences

| Élément                 | Source                                                                       | Licence                                           |
| ----------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| Texte du Coran          | `assets/data/verses` de l'appli (uthmani, imla'i), par `tools/build-data.ts` | Données de l'appli, voir `assets/data/NOTICE.txt` |
| Fraunces SemiBold       | copie de la maquette wow                                                     | OFL, `fonts/Fraunces-OFL.txt`                     |
| Amiri Quran             | copie de la maquette wow                                                     | OFL, `fonts/AmiriQuran-OFL.txt`                   |
| Inter (repli de SF Pro) | copie de la maquette wow                                                     | OFL, `fonts/Inter-LICENSE.txt`                    |
| Étoile à huit branches  | géométrie de `rosette-geometry.ts`, recopiée                                 | Code du projet                                    |

Aucune dépendance ajoutée à l'appli. La police KFGQPC de l'appli n'est pas reprise (sa licence n'en
permet pas la diffusion) : quelques signes peuvent différer légèrement de l'appli.

## Refaire les données et les images

```
npx jest --testMatch '<rootDir>/docs/design/le-prof/tools/build-data.ts'   # js/data.js, depuis la racine du dépôt
python3 docs/design/le-prof/tools/shoot.py                                 # toutes les images
python3 docs/design/le-prof/tools/shoot.py memoire fin                     # celles dont le nom contient ces mots
```

## Centrage optique (mesuré, 27 novembre 2026)

Chaque libellé (cartouche, boutons, puces, cartes, pastilles, étoiles, anneau, mots à revoir, fond
rose du mot rouge) est centré sur **l'encre de ses glyphes**, pas sur sa boîte de ligne : estimation
par les mesures des glyphes (`centerInk` dans `js/prof.js`), puis correction mesurée sur les pixels
rendus (`js/optical.js`, écrit par `python3 tools/measure.py --calibrate`). `python3 tools/measure.py`
vérifie : 55 libellés sur 13 écrans, écart haut/bas de 1 px au plus à 2x, aucun chevauchement.

Le cartouche passe à 70 points (filet intérieur de 50) avec le nom en 26 points : en Amiri Quran,
« سُورَةُ ٱلْفَاتِحَةِ » avec ses signes mesure environ 1,6 em de haut, il ne pouvait pas tenir dans
le filet de 32 points de l'ancien cadre. Dans l'appli, le même centrage demandera une mesure de la
police sur l'iPhone : React Native ne donne pas la boîte des glyphes.
