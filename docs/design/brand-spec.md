# Charte de design

Méthode : protocole « brand-spec » du skill SwiftUI Design et mode « amélioration » du
skill Apple Design (étapes 1 à 3). Voir [SKILLS.md](SKILLS.md).

## 1. Le sujet

- **Produit** : une appli de Coran gratuite. Lire fait pousser un jardin ; ne pas lire le
  dessèche.
- **Public** : des musulmans de tous âges, en français, en anglais et en arabe ; beaucoup
  ouvrent l'appli une ou deux minutes, chaque jour.
- **Rôle de l'interface** : s'effacer devant deux contenus, la page du mushaf et le
  jardin. Tout le reste est du système.
- **Signature** : le jardin. C'est le seul endroit où l'on met 120 % d'effort
  (SwiftUI Design, étape 4). Depuis D35, il s'affiche en images rendues à partir des modèles
  3D choisis par le propriétaire (D22), pas dessinées en code (D12 reste vrai). Il court d'un
  bord à l'autre de l'écran, sans cadre. Une image absente donne l'emplacement neutre et
  nommé.

## 2. Direction : les maquettes validées

**Règle du propriétaire (25 novembre 2026, D39) : les maquettes validées de `docs/design/` sont la
référence visuelle.** Les skills de design restent la méthode ; quand une maquette contredit une
règle d'Apple ou cette charte, la maquette l'emporte et l'écart est inscrit dans
[SKILLS.md](SKILLS.md), où le propriétaire tranche au cas par cas. On ne dessine rien « de tête ».

| Choix               | Décision du propriétaire                                                                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Référence           | Les maquettes d'abord (`accueil`, `soif`, `mort`, `nouveau`, `khatm`, `mushaf`, `visite`, `bienvenue`, `voix`) ; la charte complète ce qu'elles ne montrent pas         |
| Couleur d'action    | Vert forêt `#1F5C45` dans toute l'appli ; la nuit, `#2E7A5B` pour tout bouton plein (libellé blanc), `#7FCCA6` pour un mot ou un symbole vert. Bleu d'eau = l'eau seule |
| Titres              | Fraunces demi-gras (embarquée, OFL) ; San Francisco pour le reste ; New York pour le seul titre de l'écran d'écoute                                                     |
| Nuit                | « Crépuscule » : ciel sombre et chaud, cartes sombres et chaudes ; valeurs dérivées des maquettes et mesurées                                                           |
| Surfaces et boutons | Cartes blanches arrondies avec l'ombre douce des maquettes (de jour) ; boutons en capsule dessinés (`ActionButton`)                                                     |
| Pièces du système   | Gardées là où elles ne changent pas l'apparence : onglets, barres de navigation, menus, feuilles d'action, interrupteurs, champs, sélecteurs                            |
| Écoute              | L'écran de reconnaissance garde la rosace validée (D27, D29)                                                                                                            |
| Lancement           | « La page enluminée » (D140) : le papier `#F4F0E6` (`#171512` en sombre), un médaillon d'or autour du nom à l'encre, l'eau qui boit la page : écarts 253 et 500         |
| Jardin              | Vraie 3D qu'on fait tourner (D4) ; les images de D35 pour les vignettes et en repli                                                                                     |

**Un seul système de design.** Toutes les valeurs vivent dans `src/ui/tokens.ts` : la palette
unique `palette` (un rôle, une valeur ; sombre et contraste élevé compris), les dégradés
`backdropGradients`, les ombres `elevation`, les mesures `pieceSizes`, `radius`, `readerShapes`,
`listeningShape`. Les écrans les lisent par `useColors()` (couleurs dynamiques sur iOS) ou
`useColorValues()` (valeurs simples pour SVG et dégradés), et se composent des pièces partagées de
`src/ui/components` (`Card`, `ActionButton`, `Avatar`, `ProgressThread` « le fil d'eau » (D88),
`ProgressRing`, `ContentState`, `SectionHeader`, `Pill`, `IconTile`…). Une nouvelle pièce va dans `src/ui`, pas dans une
fonctionnalité.

Historique : la charte avait proposé trois directions (A, l'eau, système d'abord ; B, le mushaf,
crème et or ; C, la nuit) et appliquait A. Les maquettes validées l'ont remplacée ; les tableaux de
la section 3 restent pour les rôles que la palette n'a pas (papier et encre du mushaf, ornements,
eau de la rosace, couleurs système).

## 3. Jetons (direction A)

### Couleurs

Fonds, textes, séparateurs et remplissages : **couleurs sémantiques d'iOS**
(`dark-mode.md › Dark Mode colors`, `color.md › System colors`), jamais leurs valeurs en
dur. Elles suivent seules le mode sombre et le contraste élevé. Pas de réglage
d'apparence dans l'appli (`dark-mode.md › Best practices`).

**Depuis D74 (30 novembre 2026), les couleurs de l'appli sont les rôles du système de design
de la refonte complète** (`design-system.jpg`, `prototype/css/tokens.css`) : 51 au départ, 56 depuis
D88 (refonte « award » : la lueur et les crans du fil d'eau, le bord éclairé du verre, le mot dit et
l'encre du mot attendu ; la carte passe au blanc chaud), 58 depuis D91 (le rouge sombre de la barre
d'écoute quand un mot attend d'être redit), 60 depuis D106 (l'audit des couleurs du 3 décembre 2026,
validé le 4 : `inkFaint` pour les glyphes seuls, `goldOnSky` pour l'or sur un ciel, un seul noir chaud
la nuit, un troisième niveau de mots lisible, cinq teintes de proches prises au jardin), au lieu de 165. Trois
terres, une eau : chaque écran est sur le ciel, sur le papier ou dans l'eau profonde ; toute
progression est de l'eau ; un seul vert agit (`action`, un bouton plein par écran) ; l'or est
l'encre et la récompense, jamais un bouton. Une couleur, un seul sens (`color.md › Best
practices`). Dans le code : `colorRoles` (`src/ui/tokens.ts`) ; les anciens noms restent des alias
dépréciés de leur rôle (`deprecatedColorAliases`) le temps de migrer les écrans, et les valeurs
propres à une scène ou à une marque (le ciel d'un écran, la page de nuit du premier lancement, les
boutons Google et Apple) sont dans `decorColors`, à ranger écran par écran. Chaque texte tient
4,5:1 sur les fonds où il est posé (`palette.test.ts`).

| Rôle                | Groupe          | Jour                        | Nuit                        | Sert à                                                                             |
| ------------------- | --------------- | --------------------------- | --------------------------- | ---------------------------------------------------------------------------------- |
| `canvas`            | Grounds         | `#F4F0E6`                   | `#171512`                   | The page under the cards (Papier). One warm black at night (D106).                 |
| `paper`             | Grounds         | `#FBF7EC`                   | `#1D1A16`                   | The reading surface: the mushaf page, a verse card.                                |
| `card`              | Grounds         | `#FFFDF8`                   | `#24211C`                   | A card, a group of rows.                                                           |
| `inset`             | Grounds         | `#EBE5D5`                   | `#2E2A24`                   | A field, a track, a well inside a card: 1.10:1 on the page.                        |
| `deep`              | Grounds         | `#0B3C44`                   | `#0B3C44`                   | The deep water: the app listens (launch, first night, listening). Always dark.     |
| `deep2`             | Grounds         | `#072C33`                   | `#072C33`                   |                                                                                    |
| `ink`               | Words           | `#1D2A23`                   | `#F1EADB`                   | Titles and text: green-black.                                                      |
| `ink2`              | Words           | `#4B5650`                   | `#B5AEA0`                   | Secondary text, group titles: 6.7:1 on canvas.                                     |
| `ink3`              | Words           | `#626B65`                   | `#9A9386`                   | Notes, group footers: 4.8:1 on canvas, 5.4:1 on a card; never on `inset`.          |
| `inkFaint`          | Words           | `#8C948F`                   | `#6F695F`                   | Chevrons, padlocks, glyphs switched off (the `ink3` of before D106): never a word. |
| `onDeep`            | Words           | `#F6FBF9`                   | `#F6FBF9`                   | Words on the deep water.                                                           |
| `onDeep2`           | Words           | `#BFD6D3`                   | `#BFD6D3`                   | Secondary words on the deep water: 8.6:1.                                          |
| `action`            | Action          | `#1F5C45`                   | `#2E7A5B`                   |                                                                                    |
| `onAction`          | Action          | `#FFFFFF`                   | `#FFFFFF`                   |                                                                                    |
| `actionInk`         | Action          | `#1F5C45`                   | `#86D2AC`                   | Green words and symbols.                                                           |
| `actionTonal`       | Action          | `#E2ECE5`                   | `#1F382D`                   | The quiet button.                                                                  |
| `actionPress`       | Action          | `#17493A`                   | `#256349`                   | The filled button while pressed.                                                   |
| `water`             | Water           | `#17606F`                   | `#6CCAD8`                   | Water in words: 5.2:1 on canvas.                                                   |
| `waterFill`         | Water           | `#3FA7B5`                   | `#4FB8C6`                   | Water as a shape (the gauge's fill).                                               |
| `waterLight`        | Water           | `#8BE3EE`                   | `#8BE3EE`                   | The lit lip of the water.                                                          |
| `waterTrack`        | Water           | `rgba(29, 107, 123, 0.16)`  | `rgba(108, 202, 216, 0.18)` | The empty channel.                                                                 |
| `waterGlow`         | Water           | `rgba(96, 214, 228, 0.55)`  | `rgba(96, 214, 228, 0.55)`  | The soft light the water gives around it.                                          |
| `threadNotch`       | Water           | `rgba(24, 38, 31, 0.28)`    | `rgba(255, 255, 255, 0.4)`  | A notch of the thread, one per step.                                               |
| `goldInk`           | Gold            | `#86590F`                   | `#D9A441`                   | Gold words on paper: 5.3:1.                                                        |
| `goldOnSky`         | Gold            | `#6E4A12`                   | `#F6E2B8`                   | Gold words on a sky (khatma, dead garden): 5.4:1 on the low sunset (D106).         |
| `goldLine`          | Gold            | `#CE9A3C`                   | `#D9A441`                   | Ornament lines: a decoration that carries no information.                          |
| `goldLight`         | Gold            | `#F3DCA2`                   | `#F3DCA2`                   | Gold ink on the night and on the deep water.                                       |
| `goldA`             | Gold            | `#F1D388`                   | `#F1D388`                   | The three golds of the medallion, light to deep.                                   |
| `goldB`             | Gold            | `#C7A05A`                   | `#C7A05A`                   |                                                                                    |
| `goldC`             | Gold            | `#9D7526`                   | `#9D7526`                   |                                                                                    |
| `thirst`            | States          | `#7F4D18`                   | `#E8B27A`                   | Drought, in words.                                                                 |
| `thirstFill`        | States          | `#FBEBD3`                   | `#33261A`                   |                                                                                    |
| `danger`            | States          | `#A8322A`                   | `#FF9C8F`                   | Error, removal.                                                                    |
| `dangerFill`        | States          | `rgba(168, 50, 42, 0.08)`   | `rgba(255, 156, 143, 0.10)` |                                                                                    |
| `ok`                | States          | `#1F6B4A`                   | `#63C794`                   | Success.                                                                           |
| `hairline`          | Lines and veils | `rgba(29, 42, 35, 0.10)`    | `rgba(241, 234, 219, 0.11)` |                                                                                    |
| `hairlineStrong`    | Lines and veils | `rgba(29, 42, 35, 0.18)`    | `rgba(241, 234, 219, 0.2)`  |                                                                                    |
| `scrim`             | Lines and veils | `rgba(22, 28, 24, 0.38)`    | `rgba(0, 0, 0, 0.56)`       |                                                                                    |
| `glass`             | Glass           | `rgba(255, 253, 248, 0.74)` | `rgba(26, 28, 34, 0.66)`    | Bars, the garden's bubble, the mini player.                                        |
| `glassStrong`       | Glass           | `rgba(255, 253, 248, 0.88)` | `rgba(26, 28, 34, 0.86)`    |                                                                                    |
| `glassEdge`         | Glass           | `rgba(255, 255, 255, 0.28)` | `rgba(255, 255, 255, 0.06)` | The faint edge all around the glass.                                               |
| `glassRim`          | Glass           | `rgba(255, 255, 255, 0.85)` | `rgba(255, 255, 255, 0.22)` | The lit rim along the top of the glass.                                            |
| `glassInk`          | Glass           | `#1D2A23`                   | `#F1EADB`                   | Words on the glass.                                                                |
| `glassInk2`         | Glass           | `#4A554F`                   | `#B9C0BB`                   |                                                                                    |
| `glassWell`         | Glass           | `rgba(29, 42, 35, 0.07)`    | `rgba(241, 234, 219, 0.09)` | A well on the glass: a field, a round button.                                      |
| `avatar1`           | People          | `#2F6F56`                   | `#2F6F56`                   | The person's own colour; friends' tints: leaf (D106).                              |
| `avatar2`           | People          | `#256F80`                   | `#256F80`                   | Water.                                                                             |
| `avatar3`           | People          | `#9A5A1E`                   | `#9A5A1E`                   | Clay.                                                                              |
| `avatar4`           | People          | `#7A4A6B`                   | `#7A4A6B`                   | Fig.                                                                               |
| `avatar5`           | People          | `#4B5A8A`                   | `#4B5A8A`                   | Dusk.                                                                              |
| `followSaid`        | Reading aids    | `#1F5C45`                   | `#86D2AC`                   | A word said right turns green.                                                     |
| `followNow`         | Reading aids    | `#F1DFB4`                   | `#4A3D20`                   | The word being listened for: a pool of light.                                      |
| `followNowLight`    | Reading aids    | `rgba(230, 174, 56, 1)`     | `rgba(247, 214, 140, 0.78)` | The light the word recited lies in (D146).                                         |
| `followNowInk`      | Reading aids    | `#11201A`                   | `#FFF7E8`                   | Its ink in that light: the ink, a shade denser.                                    |
| `followMiss`        | Reading aids    | `#A8322A`                   | `#FF9C8F`                   | The word to say again, always underlined.                                          |
| `followMissFill`    | Reading aids    | `#F8DEDC`                   | `#4A2522`                   |                                                                                    |
| `followNext`        | Reading aids    | `#B4B1AA`                   | `#5F5B53`                   | Words still to come.                                                               |
| `followMissBar`     | Reading aids    | `#8E3229`                   | `#7E2B24`                   | The listening bar while a word waits to be said again (D91).                       |
| `followMissBarDeep` | Reading aids    | `#6B211B`                   | `#5C1C17`                   | Its bottom.                                                                        |
| `threadOnPage`      | Reading aids    | `rgba(63, 167, 181, 0.46)`  | `rgba(79, 184, 198, 0.42)`  | The water thread on the mushaf's page, quiet (D146).                               |
| `threadTrackOnPage` | Reading aids    | `rgba(29, 42, 35, 0.06)`    | `rgba(241, 234, 219, 0.07)` | Its track there.                                                                   |
| `phon`              | Reading aids    | `#45504A`                   | `#C9C2B2`                   | The phonetic line, and its sounds to take care of.                                 |
| `phonHard`          | Reading aids    | `#7C5109`                   | `#DCAE55`                   |                                                                                    |

Sur le ciel de nuit et sur l'eau profonde, quelques rôles changent de valeur (`onNightSkyColors`,
`onDeepColors`, colonnes « Sur le ciel de nuit » et « Sur l'eau profonde » du système de design).

Contraste élevé (`color.md › Best practices` : les couleurs doivent tenir en clair, en
sombre et en contraste augmenté) : quand la personne active « augmenter le contraste »,
ces rôles passent à ces valeurs ; leurs alias suivent.

| Rôle         | Jour      | Nuit      |
| ------------ | --------- | --------- |
| `ink2`       | `#454D48` | `#D3CCBD` |
| `ink3`       | `#4B5650` | `#B5AEA0` |
| `inkFaint`   | `#626B65` | `#9A9386` |
| `action`     | `#16443A` | `#1F5A43` |
| `actionInk`  | `#16443A` | `#A6E0C2` |
| `water`      | `#18525F` | `#9BE0EA` |
| `thirst`     | `#663E14` | `#F5CB9E` |
| `ok`         | `#164F36` | `#8FE0B4` |
| `goldInk`    | `#6A470F` | `#EBC272` |
| `goldLine`   | `#6A470F` | `#EBC272` |
| `followSaid` | `#16443A` | `#A6E0C2` |
| `followMiss` | `#8A241D` | `#FFC2BA` |

Soif et alerte : orange système, pour l'icône et la jauge seulement ; le mot qui
l'accompagne reste dans la couleur du texte, parce que l'orange n'est pas assez lisible
sur fond clair (`accessibility.md › Vision`). Action destructive : rouge système. Aucune information
ne passe par la couleur seule (`accessibility.md › Vision`) : toujours une
icône et un mot avec.

Depuis D106, un interrupteur allumé prend ce même vert (`action`), sur iOS comme ailleurs, au lieu du
vert du système (2,2:1 sur une carte, et deux verts côte à côte). Dans les listes posées sur le papier
(apparence « jardin »), les gris du système laissent la place aux niveaux de l'appli : titres de
groupe, valeurs et sous-titres en `ink2`, notes en `ink3`, chevrons en `inkFaint`. Sous une barre
flottante, ce qui défile s'éteint dans la couleur de sa page (`EdgeVeil`) ; la nuit, un ciel se fond
dans la page sur 150 points (`skyFadeLength`).

L'action est verte depuis D39 (le vert forêt des maquettes) et le reste avec D74 ; l'eau ne dit
plus que la progression de la lecture. L'écart avec `tab-bars.md` et `color.md › Liquid Glass
color` (un accent distinct du contenu) est au registre (écarts 75 et 97).

### Typographie

**Depuis D74 (30 novembre 2026), le système de design de la refonte complète fait foi**
(`/home/claude/gen/ui-complet/design-system.jpg`, `prototype/css/tokens.css`). Deux familles
(`typography.md` ; SwiftUI Design, règles 1 et 5) : **Fraunces** (demi-gras, embarquée, licence
OFL) pour les quatre titres et le chiffre « hero », **San Francisco** pour le reste ; Amiri Quran pour le Coran. Treize
styles d'interface (25 avant D74, douze jusqu'à D97), chacun avec sa taille, son interligne, sa graisse et son approche
(plus le texte est grand, plus l'approche se resserre ; jamais d'approche sur l'arabe). Tous
suivent la taille de texte de la personne, sauf les onglets (le « grand afficheur » du système les
agrandit). L'emphase est le style en demi-gras (`emphasized`), pas un autre style.

| Style       | Taille / interligne                  | Usage                                        |
| ----------- | ------------------------------------ | -------------------------------------------- |
| Hero        | 64 / 68, demi-gras, Fraunces, −2,5 % | Le chiffre d'un moment : « 15 / 15 » (D97)   |
| Display     | 40 / 44, demi-gras, Fraunces, −2,2 % | Le mot d'un moment : « Khatma terminée »     |
| Large Title | 34 / 40, demi-gras, Fraunces, −2 %   | Titre d'écran                                |
| Title 1     | 28 / 34, demi-gras, Fraunces, −1,6 % | Message d'un écran ou d'une feuille          |
| Title 2     | 22 / 28, demi-gras, Fraunces, −1 %   | Titre de page, de groupe                     |
| Title 3     | 20 / 25, demi-gras                   | Chiffre lu d'abord : « 16 837 versets lus »  |
| Headline    | 17 / 22, demi-gras                   | Libellé important, libellé d'un bouton       |
| Body        | 17 / 23                              | Texte                                        |
| Callout     | 16 / 21                              | Texte d'appoint                              |
| Subhead     | 15 / 20                              | Texte secondaire                             |
| Footnote    | 13 / 18                              | Notes                                        |
| Caption     | 12 / 16, moyen                       | Les plus petits mots lus : « pages du jour » |
| Tab         | 11 / 13, moyen                       | Libellés des onglets, taille fixe            |

**Titres en arabe (D106, réponse 2 du propriétaire, 4 décembre 2026).** Fraunces n'a pas de glyphe
arabe : en arabe (interface de droite à gauche, ou mots arabes), les quatre titres passent en **Amiri
Bold** (`arabicTitleStyles`), la police qui écrit déjà les noms des sourates, embarquée et sous licence
OFL. Le naskh d'Amiri a un œil plus petit que Fraunces : chaque titre monte d'un cran (maquette de
l'audit, `kit.css`), sans approche, sur les mêmes rampes Dynamic Type. Son interligne est celui de
la maquette (D127 : 1,3, et 1,2 pour le grand titre), plus bas que la police (1,758 fois la taille) :
aucune lettre n'est coupée, car le titre reçoit en haut et en bas la place de son encre, reprise par
une marge négative (D125), et sur iPhone il est posé là où la maquette le pose (D127). Aux tailles de
texte d'accessibilité, il prend la ligne de la police (D122), car deux lignes d'un titre pouvaient
s'y toucher sur une largeur étroite. Sur iPhone, un titre (latin ou arabe) ne laisse pas un mot seul
sur sa dernière ligne (coupe `push-out`, D127). Le chiffre « hero » reste en Fraunces : il écrit des
chiffres.

| Style arabe | Taille / interligne  | Aux tailles d'accessibilité |
| ----------- | -------------------- | --------------------------- |
| Display     | 40 / 52, gras, Amiri | 40 / 71                     |
| Large Title | 43 / 52, gras, Amiri | 43 / 76                     |
| Title 1     | 35 / 46, gras, Amiri | 35 / 62                     |
| Title 2     | 27 / 35, gras, Amiri | 27 / 48                     |

**Les autres textes en Amiri Bold (D123)** : noms de sourate en or, noms des récitants, la doua
d'une khatma terminée, les cartouches. Ils gardent l'interligne de leur maquette (par exemple 19 / 26
pour un récitant, 20 / 30 pour une rangée de sourate) et passent tous par `AmiriBoldText` : le
texte reçoit en haut et en bas la place que son encre demande, reprise par une marge négative, de
sorte que rien ne bouge et qu'aucune lettre n'est coupée sur un iPhone. Sur iPhone, un texte dont la
ligne est plus basse que la police descend de la moitié du manque, là où la maquette le pose (D127).

Les anciens noms (`displayTitle`, `figure`, `pillTitle`, `subheadEmphasized`,
`footnoteEmphasized`, `calloutEmphasized`, `memorialName`, `cellNumber`) restent comme alias
dépréciés le temps de migrer les écrans. Minimum 11 points, pas de graisse fine
(`typography.md › Ensuring legibility`).

### Espacement, formes, cibles

Pas de 4 sur une grille de 8 : 4, 8, 12, 16, 20, 24, 32, 48. **Une seule marge d'écran : 20
points.** Quatre rayons : 12 (champ, pastille), 20 (carte), 28 (feuille), capsule. Bouton
principal : 54 points de haut, pleine largeur moins les marges, en bas, un par écran ; bouton
compact 44 ; champ et ligne 52 ; bouton rond de verre 44. Cibles de 44 × 44 points, 12 points entre
deux contrôles (`accessibility.md › Mobility`).

### Matière

**Le décor du lecteur, « la page reliée » (D148).** Quatre valeurs de décor, dans `decorColors` et
non dans les rôles : elles n'appartiennent qu'à cette scène. Le texte n'y est jamais posé, sauf sur
le cuir, où il prend les encres de nuit (le cuir est sombre dans les deux apparences).

| Décor                | Jour      | Nuit      | Sert à                                              |
| -------------------- | --------- | --------- | --------------------------------------------------- |
| `readerSurround`     | `#D8CDB6` | `#0B0907` | Le pourtour sous les feuilles, en haut (sa lumière) |
| `readerSurroundDeep` | `#C6B99E` | `#070605` | Le même pourtour, au bord de sa lumière             |
| `readerLeather`      | `#2B2118` | `#120E0A` | La reliure de cuir, en haut                         |
| `readerLeatherDeep`  | `#1E1710` | `#0A0806` | La reliure, au pied de l'écran                      |

La feuille elle-même est le papier du lecteur (`readerPage` : `#FCF8EE` → `#F6F0E0` le jour,
`#211C16` → `#1A1611` la nuit) ; le jadwal, le bandeau et la tranche prennent l'or des filets
(`goldLine`), le nom de sourate et les numéros l'or des mots (`goldInk`). Contrastes mesurés sur le
rendu (texte rendu transparent, pire pixel du fond) : encre du Coran 13,4:1 le jour, 14,1:1 la nuit ;
or des numéros 5,5:1 et 7,5:1 ; nom dans le bandeau 5,2:1 et 6,2:1 ; folio 4,8:1 et 5,9:1 ; glyphes de
tête 7,2:1 et 7,7:1 ; « sur 5 pages » sur le cuir 7,3:1 et 8,8:1 ; « Réciter » or sur le cuir 6,4:1 et
7,9:1.

Liquid Glass sur la couche qui flotte seulement (onglets, barres, bouton posé sur le
contenu), jamais sur le contenu (`liquid-glass.md › Where the material belongs`). Un bouton
coloré par écran, deux au plus (`liquid-glass.md › Review checklist`). Les composants système prennent la matière
tout seuls : on ne l'ajoute à la main que sur un contrôle flottant maison, avec un repli
opaque quand « réduire la transparence » est actif.

### Mouvement

Depuis D74 : trois courbes (sortie `0.23, 1, 0.32, 1` ; va-et-vient `0.77, 0, 0.175, 1` ; feuille
`0.32, 0.72, 0, 1`), trois ressorts (interface 1,0 / 0,35 s ; feuille 0,86 / 0,5 s ; après un élan
0,8 / 0,4 s), cinq durées (appui 120 ms, petit 200, standard 280, feuille 500, le jardin qui pousse
2,1 s), une gravité (600 points/s²), dans `motion` (`src/ui/tokens.ts`). Avec « réduire les
animations », un glissement devient un fondu de 0,2 s.

Un seul moment orchestré : le jardin qui change quand on tourne une page du premier
lancement ou qu'on valide une lecture. Bref, annulable, coupé par « réduire les
animations » (`motion.md › Best practices`). Rien d'autre que les animations du système.

### Icônes et images

SF Symbols, de la graisse du texte voisin (`sf-symbols.md › Weights and scales`). Pas d'emoji, pas
d'illustration dessinée en code. Le jardin est la seule image : des rendus de modèles 3D (D35). L'icône de l'appli est le nom calligraphié (plus bas, « Icône »). Image manquante = emplacement
neutre et nommé.

### Voix

Phrases courtes, tutoiement, verbes simples, jamais de reproche. Un bouton dit ce qu'il
fait et garde le même nom tout le long (Apple Design, angle 5). Majuscules : en français,
en début de phrase seulement ; en anglais, celles des titres pour les boutons et les titres de
navigation, comme le système (`buttons.md › Content`). Depuis D119, les titres de l'accueil
(« Your garden is thirsty », « A pomegranate tree is growing ») sont en casse de phrase : ce sont
des phrases, et Apple demande un seul style par type d'élément (`writing.md › Best practices`).

### Icône

Décision D38, version 6. Sources : `app-icons.md` (Apple Design : `› Design`, `› Layer design`,
`› Icon shape`, `› Visual effects`, `› Appearances`), skill Frontend design (une seule idée forte),
et le choix du propriétaire du 25 novembre 2026 : le mot جنتك en calligraphie, d'où sort une pousse
ou de l'eau. Fichiers produits par `tools/app-icon/make_icon.py` (contours du mot :
`tools/app-icon/word.svg`).

**L'idée.** Le nom, جنتك, en nastaliq. Le long trait montant du kaf traverse l'icône et finit en
feuille : le mot fait pousser le jardin. Les points des lettres sont de l'eau, de sa couleur. Les
lettres sont celles de la police Gulzar (licence OFL), mises en forme par HarfBuzz, sans retouche :
ni redessinées, ni déformées, points gardés, lecture de droite à gauche. Le kaf final est le kaf
arabe (ك) : son petit signe intérieur (la « sharta ») vient de Noto Nastaliq Urdu (OFL), au trait
de Gulzar ; choix du propriétaire, 25 novembre 2026 (D38). La feuille part de
l'intérieur de la fin du trait, qui s'y prolonge ; elle cache la pointe du trait (le levé de la
plume), rien d'autre.

Pourquoi le nastaliq : c'est la seule écriture essayée dont un trait de lettre monte comme une tige
(le trait du kaf), et son mot tient dans un carré, donc reste grand à 29 pixels. Les points de
Gulzar ont déjà une forme de goutte.

**Couleurs, par rôle** (les mêmes en apparence claire et sombre, sauf le fond).

| Rôle           | Où         | Valeur                                                                                              |
| -------------- | ---------- | --------------------------------------------------------------------------------------------------- |
| Eau (fond)     | Fond       | Eau profonde `#0B3C44` → `#05222A` (choix du propriétaire) ; apparence sombre `#072C33` → `#02151A` |
| Lettres        | Le mot     | `#F6FBF9`, blanc froid (ni papier, ni crème)                                                        |
| Eau (`accent`) | Les points | `#8FE0EA`, la valeur de l'`accent` en sombre et contraste élevé                                     |
| Jardin         | La feuille | `#8FDB6B`, un vert jeune, plus jaune que l'eau pour ne pas se confondre avec les points (écart 51)  |

Aucun reflet, aucune ombre, aucun dégradé dans les couches : le système les fait
(`app-icons.md › Visual effects`).

**Couches** (`assets/expo.icon`, format Icon Composer, `app-icons.md › Layer design` : préférer
le vectoriel, texte converti en contours). Le fond est le dégradé d'Icon Composer lui-même (clair et
sombre). Trois groupes, chacun une couche PNG d'une seule couleur, tirée des formes vectorielles (l'actool de Xcode 26.6 plante sur des couches SVG), du dessus vers le dessous : la
feuille, l'eau (translucidité 0,3), le mot. En teinté et en transparent, l'eau est à 70 % pour rester
d'un ton plus clair que le mot et la feuille.

**Composition** (`app-icons.md › Icon shape` : contenu centré). La boîte du mot et de la feuille
fait 78 % du côté ; centrée, puis déplacée de 2,5 % vers la gauche et 3 % vers le haut, à mi-chemin
de son centre de masse (le jim et les points pèsent en bas à droite). Le point le plus proche d'un
coin reste loin du masque. À 29 pixels : la masse du mot, son grand trait et une tache verte au bout.
Sur Android, tout le mot tient dans le cercle de sécurité de 66 dp (31,7 dp du centre).

**Écran de lancement** : une couleur unie, sans logo (`launching.md › Launch screens`) : le papier
`#F4F0E6`, le noir chaud `#171512` en sombre, la première image de l'animation (D140) ;
`splash-icon.png` existe mais n'est pas affiché.

**Écarté, et pourquoi** (aperçus : voir D38) :

- Versions 1 à 5 : le plan du jardin (une fleur autour de l'étoile générique), la parcelle en
  vectoriel (une puce électronique), l'arbre sur une île (une icône de jeu mobile), l'arbre au
  ruisseau en rendu 3D (un brocoli d'un coup d'œil, éclairage dans l'image).
- Pour la version 6, quatre écritures : le roqaa (Aref Ruqaa) avec une pousse sur la hampe du kaf
  (la boucle du kaf et sa feuille font une pomme) ; le coufique (Reem Kufi), feuille au bout du biseau
  du kaf (un mot très large : un trait à 29 pixels) ; le naskh (Amiri), l'eau dans la coupe du kaf
  final (élégant, mais un mot-logo dans un carré, l'eau invisible en petit) ; le nastaliq, retenu.
- Sur le nastaliq : deux feuilles en V, ou une feuille de plus plus bas (en une seule teinte,
  elles font une boucle qui se lit comme une lettre de plus, « م ») ; une feuille dressée (une
  flamme, une torche) ; une feuille posée sur la pointe du trait (en équilibre sur une aiguille,
  collée).

## 4. Ce qui manque encore

- Le jardin en vraie 3D qu'on fait tourner et le jardin d'un proche à visiter (D4, D39), en
  cours par un autre agent ; les images de D35 restent pour les vignettes et en repli.
  Les jardins des autres niveaux (D23). Le jardin en images est celui du niveau 1.
- La présentation du texte du Coran : à revoir avec le propriétaire.
- Version iPad (largeur « regular ») : lot ultérieur ; le lot 1 vise l'iPhone.

## 5. Critique du plan

Apple Design, étape 3 : « aurais-je produit ce même plan pour un autre produit ? »

- La première version (fond crème, vert, or, serif embarqué) : **oui**. C'est le défaut du
  genre, et l'un des trois looks que le skill signale. Écartée.
- La direction A tient à ce produit par deux choix : l'accent est l'eau, parce que lire
  c'est arroser ; et l'interface n'a presque pas de couleur, pour que le jardin soit la
  seule chose colorée à l'écran. Une autre appli de Coran n'aurait aucune raison de faire
  ces deux choix.
- Ce qu'on retire (« enlève un accessoire ») : l'or hors du mushaf, les cartes ombrées, la
  police d'affichage embarquée.

Révision du 25 novembre 2026 (D39) : le propriétaire a validé des maquettes qui reprennent ce que
cette critique retirait (crème, vert, Fraunces, cartes ombrées, bouton dessiné). Elles font foi ;
ce qui les distingue du « look générique » tient au jardin, à l'eau qui garde son sens et à la
calligraphie de l'icône. La critique reste ici comme trace du raisonnement.
