# Spécification — les jardins des niveaux 2 à 7

Décision du propriétaire (D23, D46, 26 novembre 2026) : six vrais jardins, un par niveau, chacun
d'un style et d'un aménagement totalement différents, le même pour tout le monde : oasis (2),
verger au bord de l'eau (3), jardin de montagne (4), cerisiers en fleurs (5), pinède et
clairière (6), jardin de nuit (7). Le niveau 1 (cour à fontaine) ne change pas.

## Ce que chaque jardin respecte

- **Les 60 étapes du catalogue** (`src/domain/garden/catalog.ts`), dans le même ordre, avec les
  mêmes identifiants et les mêmes types : ce que l'appli dit d'une étape (« Les canaux », « Un
  grenadier ») reste vrai à l'écran, chaque style le dessine à sa façon (les « canaux » de l'oasis
  sont sa source et son bassin ; ceux du verger, sa rivière). L'eau d'abord, puis les allées et le
  sol, les plantes, et les points forts à la fin (pavillon, cascade, pleine floraison).
- Oiseaux (3 étapes) et papillons : aucun modèle dans les packs, comme au niveau 1 : ces quatre
  étapes ne montrent rien. Les noms des arbres suivent le catalogue (le cycle des espèces), pas
  leur dessin : un « grenadier » du jardin de cerisiers est un cerisier. Au niveau 1, depuis D118, le
  nom est celui de l'arbre dessiné (un test le garde) ; aux niveaux 2 à 7, un nom par niveau reste
  à décider avec le second lot (D118, question 3).
- Même caméra isométrique, même cadre (1170 × 816), même lumière que le niveau 1 ; le jardin de
  nuit a sa propre lumière (lune), lue dans le fichier, et des matières qui luisent (lanternes,
  fleurs blanches, lumière au sol).
- Mêmes mécaniques : pousse page par page (tronc et feuillage séparés), sécheresse (l'eau baisse
  puis disparaît, les pelouses jaunissent, les arbres perdent leurs feuilles, les éléments
  s'effacent), reprise, fondu des bords et zoom, images de repli (sec par étape et par
  feuillage, eau en calque, éléments découpés pour la pousse).

## Le rendu : la lumière, l'air, le sol (27 novembre 2026)

Demande du propriétaire : des jardins « dignes de 2027 ». Les modèles restent ceux de D22 (CC0) ;
ce qui change est tout ce qui les entoure. Aucun skill du registre ne traite de la lumière d'une
scène 3D : ces choix sont des **jugements** (règle 2 de `docs/design/SKILLS.md`), faits en
regardant les rendus avant et après, et à valider par le propriétaire sur un iPhone.

- **Un « look » par jardin** (`garden3d/garden-look.ts`, écrit dans le fichier du jardin par
  l'outil) : le soleil plus fort et la lumière du ciel plus faible et plus froide (les ombres se
  lisent et prennent la couleur du ciel), un liseré de lumière sur ce qui se détourne de l'œil, une
  brume qui éloigne le fond du jardin, un étalonnage (contraste, saturation, teinte des ombres et
  des lumières). Chaque style a son air : or du désert, matin clair du verger, air froid de la
  montagne, rose du printemps, brume du sous-bois, bleu de la nuit. Le niveau 1 a le look du jour.
  Sur l'accueil, la lumière de l'heure reste celle de la maquette validée : le look la façonne le
  jour et la laisse telle quelle la nuit ; la brume prend la couleur de l'horizon.
- **La sécheresse a son humeur** : l'air se charge de poussière chaude et les couleurs passent vers
  l'ambre, avec l'état du feuillage. Triste, et beau quand même.
- **Le sol vit** : touffes d'herbe et fleurs sauvages sur chaque pelouse (elles arrivent avec la
  pelouse, par plaques et par traînées, jaunissent avec elle, les fleurs fanent), une floraison
  bien plus large à la dernière étape, cailloux et brins secs sur la terre nue (ceux qu'une pelouse
  recouvre partent quand elle arrive). Calculé par `tools/garden-3d/lib/cover.mjs`, dessiné par
  instances : sept dessins de plus au plus, aucune ombre portée. Quand une pelouse pousse, ses
  touffes sortent une à une depuis leur pied, toutes celles d'un même modèle en un seul dessin.
- **L'eau a une profondeur** : hauts-fonds clairs le long de la rive, milieu plus sombre, reflets
  courts ; sur l'accueil, l'eau des niveaux 2 à 7 bouge aussi (houle lente, éclats).
- **La tranche du sol** : une coupe de terre (lèvre, terre sombre, terre, socle en retrait, pierres
  prises dedans), aux lignes qui ondulent, à la place d'une boîte unie. Même hauteur, même cadre.
- **Les compositions** : arbres plus généreux partout (limités par le haut du cadre) ; la pinède a
  des pins bien plus hauts, un sous-bois (fougères, buissons, rochers, avec les étapes des fleurs)
  et des rochers présents dès la terre nue ; les lanternes de nuit jettent une lumière douce.

Deuxième passe (27 novembre 2026, après l'accord du propriétaire sur la direction) :

- **Ce qui est posé sur le sol s'y tient** : une ombre douce au pied de chaque arbre, buisson,
  mur, lampe ou pavillon (un seul dessin de plus par jardin), et, dans la matière même, un pied
  plus sombre qui s'éclaircit en montant : les feuillages prennent du volume, les murs un bas.
- **Les grandes surfaces ont une matière**, dessinée par le shader depuis la place de chaque pixel,
  sans texture, et adoucie là où elle serait plus fine qu'un pixel : joints et pierres du dallage
  (cour du niveau 1, allées de l'oasis, pierre de la nuit), assises des murs de terrasse de la
  montagne, rides du sable de l'oasis.
- **Les pins et les palmiers ne se dépouillent plus** : en sécheresse leurs aiguilles et leurs
  palmes restent et brunissent. Nus, leurs modèles étaient des poteaux noirs. Les feuillus perdent
  toujours leurs feuilles (les étapes de la sécheresse se lisent comme avant).
- **Oasis** : un fourré autour de l'eau (roseaux, buissons, plantes basses, avec les étapes des
  fleurs), du grès qui affleure au pied des dunes dès la terre nue, des palmiers plus grands.
- **Verger** : les berges de la rivière prennent leurs roseaux et leurs buissons avec les fleurs.
- **Montagne** : des rochers dressés sur les deux flancs, présents dès la première page.
- **Nuit** : un halo de lumière autour de chaque lanterne, une flaque de clair de lune sous chaque
  arbre à fleurs blanches (dès qu'il est planté : le jardin a de la lumière avant ses lanternes),
  une pierre plus sombre pour que ces lumières se voient.
- **Pinède** : plus aucun grand arbre entre la passerelle et l'œil.
- **Niveau 1** : plates-bandes bien plus fournies ; il reste à 80 dessins (deux sortes de touffes de
  fleurs au lieu de trois, pour payer l'ombre au pied).

Ce qui ne change pas : les 60 étapes et leurs identifiants, la pousse, la sécheresse, la reprise,
la caméra, le cadre, le format des paquets. La couverture du sol pousse avec sa pelouse comme une
chose construite (chaque touffe depuis son pied) : une pelouse reste une pelouse qu'on pose.

**Pas vérifié** : rien n'a tourné sur un iPhone (D24). Le coût en plus est estimé, pas mesuré.

## Jardins v2 validés (28 novembre 2026, D60)

Le propriétaire a validé cette passe pour tous les jardins, avec un ajout, et les objets
Higgsfield :

- **Les pins brunissent** : en sécheresse, les aiguilles des conifères passent du vert à l'olive
  puis à la rouille, palier par palier avec le feuillage (`isConiferFoliage`, `garden-three.ts`).
  Les palmiers gardent leurs palmes couleur paille.
- **Les objets sont ceux de Higgsfield** (fontaines, pavillons, portes, lanternes, ponts, tente,
  moulin, abris ; jamais d'arbre) : `tools/garden-3d/source/hf-objects/`, cuits par défaut.
- **L'eau peinte d'une fontaine se vide** avec l'eau du jardin (matériau `drains`) : la fontaine
  est d'une seule pièce, on ne peut pas lui retirer son eau comme à celle du kit.
- **Pas d'ombre au pied d'une fleur fanée en entier** ; le dôme du niveau 1 tient dans le cadre.
- Les images de repli du niveau 1, les paquets des niveaux 2 à 7 et les jardins dans la brume de
  « Mes jardins » sont redessinés par la scène de l'appli avec tout cela.

Poids, mémoire et ce qui n'est pas vérifié : D60.

## Outils

`tools/garden-3d/levels/make_levels.py` (les six aménagements) → `bake.py --level N` (le GLB, avec
les objets Higgsfield du niveau) → `render.py set --level N` (les images, dessinées par la scène 3D
de l'appli elle-même) → `tools/garden-pictures/growth-sprites.py --level N` (les éléments
découpés) → `pack.mjs` (un paquet par niveau et le manifeste) → `tools/garden-pictures/mist.py`
(les jardins à venir de « Mes jardins », lavés une fois). `render.py check --level N` fait une
planche à regarder.

Le niveau 1, lui, est dans l'appli : `bake.py` → `render.py set --level 1 --out <dossier>` →
`tools/garden-pictures/build.mjs --source <dossier> --framed` → `growth-sprites.py` (puis
`prettier --write` sur sa table) → `rise-layers.py` → `water-steps.py` (les images de la première
eau, D111) → `render.py onboarding --level 1 --out assets/images/onboarding` →
`intro-pictures.py` (les images de la présentation) → `npm run widgets:build` (la terre nue du
widget) → `npm run licences:build`. Rien de tout cela ne se retouche à la main.

## Le vrai sol et le nouvel ordre (D116, 5 décembre 2026)

- **L'ordre du début est le même pour les sept jardins** (une seule liste, `catalog.ts`) : l'eau,
  le premier arbre, le premier parterre, le dallage, le deuxième parterre. Les six aménagements
  (`source/level-N/layout.json`) suivent ce catalogue ; seules leurs lignes de catalogue ont
  changé, pas la place des choses.
- **Le vrai sol n'existe que pour le niveau 1** (`lib/soil.mjs`, bloc `soil` de
  `source/layout.json`). Les six autres jardins gardent leur terre d'avant, avec le grain calculé
  par le shader (D111) ; leur sol est un second lot, avec ses maquettes.
- **Les six paquets publiés n'ont pas été refaits** : ils dessinent encore l'ancien ordre. Le
  manifeste (`src/data/garden-art/garden-art.json`) n'a pas été touché, parce qu'un manifeste
  qui nomme des paquets pas encore publiés sur la branche `garden-art` couperait les six jardins.
  Tant qu'ils ne sont pas refaits et publiés, un jardin des niveaux 2 à 7 qui a de 1 à 4 hizb
  finis montre en 3D l'élément de l'ancien ordre pendant que l'appli nomme celui du nouveau.
  Les six jardins cuits avec le nouvel ordre ont été regardés (cinq premières étapes de chacun) :
  ils se cuisent, rien n'est cassé, mais le premier arbre y est planté où il l'était, parfois loin
  de l'eau (verger, montagne, cerisiers, pinède) : à reprendre avec le second lot.

## Téléchargement à la demande

Avec leurs images, les six jardins pèsent environ 186 Mo (128 avant la v2, D60) : ils ne sont pas
dans l'appli. Le paquet
d'un niveau (`level-N.gardenpack` : GLB, images, découpes, mention des licences) est téléchargé la
première fois qu'un écran montre ce jardin (l'accueil au niveau atteint, la célébration, « Mes
jardins », le jardin d'un proche dont le niveau est visible), depuis la branche `garden-art` du
dépôt du propriétaire (comme le modèle de voix, D42). Il est vérifié (taille et SHA-256 du
manifeste `src/data/garden-art/garden-art.json`) avant d'être dépaqueté dans les documents de
l'appli, puis gardé. Un proche qui cache son niveau montre le jardin du niveau 1 : le style dirait
le niveau.

**Depuis D162 (14 décembre 2026) : jamais un autre jardin à la place du bon.** L'image du niveau 1
teintée ne remplace plus rien. Chaque niveau a aussi son **modèle 3D seul** (`level-N.glb`, 4 à
6 Mo, les mêmes octets que le `garden.glb` du paquet), publié à côté du paquet, avec sa taille et
son SHA-256 dans le manifeste (`levels.N.model`) :

- la page d'un proche et la visionneuse d'un badge ne prennent que le modèle (les images seulement
  si le paquet est déjà sur le téléphone) ; l'accueil et le profil prennent le modèle d'abord, puis
  le paquet pour les images (image fixe, widget) ;
- tant que rien n'est là : « Le jardin de Mostapha arrive » (ou « Ton jardin arrive ») sous
  l'indicateur d'activité ; si rien ne peut venir : « Jardin pas encore téléchargé » et
  « Réessayer » ;
- si le modèle seul ne répond pas (pas encore publié, adresse en panne), le paquet entier sert ;
- un seul téléchargement à la fois, un modèle avant les paquets qui attendent ;
- le dépaquetage va par lots de 8 fichiers, avec une pause entre eux, et reprend là où il s'était
  arrêté (le paquet vérifié reste dans le cache jusqu'au dernier fichier, `progress.json`) ;
- en tâche de fond, une fois par niveau : les modèles des niveaux des proches dès que leur liste est
  connue, le modèle du niveau suivant à partir du hizb 50 de la khatma en cours ;
- **les vignettes (D163)** : les cartes des proches, les badges, « Mes jardins » et toute
  vignette (`GardenThumb`) dessinent un jardin des niveaux 2 à 7 avec un petit jeu d'images
  livré avec l'appli (`assets/images/garden/thumbs/`, `tools/garden-pictures/garden-thumbs.py`) :
  13 étapes échantillonnées (l'appli prend la plus proche), les quatre états du feuillage et les
  deux eaux de chacune, 500 pixels de large. Aucune vignette ne télécharge de paquet. Le
  propriétaire voit son propre jardin en grand (« Mes jardins », profil, feuille d'un hizb fini)
  avec les images de son paquet quand elles sont sur le téléphone.

Le téléchargement se fait en Wi-Fi comme en données mobiles (décision
du propriétaire, 27 novembre 2026, prise sur environ 20 Mo par jardin, une seule fois ; depuis la v2 un
jardin pèse 25 à 37 Mo : à confirmer, D60).

**Pas vérifié** : le téléchargement sur un iPhone (aucun iPhone ici, D24), et l'adresse elle-même
tant que la branche `garden-art` n'est pas poussée par le propriétaire.
