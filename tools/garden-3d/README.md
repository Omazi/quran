# Le jardin en 3D : la cuisson du modèle

Fabrique `assets/models/garden/level-1/garden.glb`, le jardin du niveau 1 que l'appli fait
tourner (décision D40, `src/features/garden/garden3d`).

    python3 -I tools/garden-3d/bake.py [--source /home/claude/gen/garden3d]

Le dossier source contient les packs de modèles (`packs/`) et leurs textures préparées
(`tool/cache/`), ceux qui ont servi aux images du jardin (D35) ; il n'est pas dans le dépôt.
Il faut Python avec Playwright et son Chromium : les chargeurs FBX et glTF de three.js ont
besoin d'un navigateur. Rien des packs n'est exécuté, ils sont seulement lus.

## Ce que fait l'outil

`bake-scene.js` reprend le constructeur des images (`garden.js` de l'outil des images : mêmes
modèles, même aménagement `source/layout.json`, même pack `source/pack.json`, même matière, même
dessèchement) et l'exécute pour chacune des 732 étapes du jardin (0 à 60 éléments, 3 niveaux
d'eau, 4 états du feuillage), sans rien dessiner : chaque morceau est noté avec les étapes où il
paraît (`lib/visibility.mjs`). Les morceaux sont ensuite fusionnés par matière, ou dessinés par
instances quand un même modèle revient plusieurs fois (arbres, fleurs, herbes, murs), puis écrits
dans un GLB standard (`lib/glb.mjs`) : positions quantifiées (KHR_mesh_quantization), instances
(EXT_mesh_gpu_instancing), textures en pixels bruts (pas d'image à décoder sur le téléphone),
étapes de chaque morceau dans les `extras`. Le JSON est en ASCII seul.

Le fichier contient aussi des pièces hors étapes, que l'appli place elle-même (`PROPS`) : la butte
de terre et la pousse d'un arbre qui commence (D44), nœuds marqués `extras.prop`.

L'appli lit ce fichier sans chargeur glTF (`garden3d/glb.ts`, `garden3d/garden-model.ts`) :
montrer une étape, c'est choisir des plages de triangles et des instances.

## Les objets Higgsfield (jardins v2, D60)

Fontaines, pavillons, portes, lanternes, ponts, tente, moulin, abris : `source/hf-objects/`
(`mapping.json`, `make_packs.py`) dit quel modèle Higgsfield prend la place de quel modèle du kit.
`bake.py` les prend par défaut ; `--kit` cuit les kits seuls (les jardins d'avant). Leurs GLB sont
dans le dossier source (`packs/hf-objects/`), hors du dépôt. Une fontaine est d'une seule pièce,
son eau peinte dans sa texture : son matériau est marqué `drains`, et l'appli la vide avec l'eau
du jardin.

## Vérifier

- `npx jest tools/garden-3d` : l'encodage des étapes et l'écriture du GLB, la couverture du sol, le
  vrai sol (`soil-tool.test.js`) et la règle de pose (`ground-tool.test.js`).
- `npx jest src/features/garden/garden3d` : la lecture du fichier livré, ce que chaque étape
  montre (terre nue, arbres nus, couleurs de l'eau), le nombre de dessins.
- À l'œil : l'export web de l'appli et la comparaison avec les images (rapport de D40).

## Ce qui entoure les modèles

Trois choses sont calculées par l'outil, sans modèle ni texture : la tranche du sol
(`slabSidesGeometry`, une coupe de terre aux couleurs dans les sommets : un seul dessin), la
profondeur de l'eau (`waterLayers` : hauts-fonds, eau, milieu plus sombre) et la couverture du sol
(`lib/cover.mjs` choisit les places, toujours les mêmes pour un même aménagement ; `coverTemplates`
fait les touffes, les fleurs, les cailloux et les brins secs, dessinés par instances). Le « look »
d'un niveau (`look` dans son aménagement, `levels/make_levels.py`) est écrit dans
`extras.garden.look` ; l'appli le lit dans `garden3d/garden-look.ts`.

`render-scene.js` sait aussi dessiner le jardin vivant de l'accueil à une heure donnée
(`window.living`), pour regarder la lumière du matin, du soir et de la nuit sans téléphone.

## Le vrai sol du niveau 1 (D116)

`lib/soil.mjs` calcule le sol du premier jardin, sans modèle ni image : le grain de la terre (une
texture de 256 × 256 répétée tous les 2,25 m), le dessus du terrain (allées battues plus claires,
ombre au pied de la bordure), la terre des quatre futurs parterres ratissée en sillons (du vrai
relief, tous les 40 cm, dont le sens tourne d'un parterre à l'autre), les mottes, les cailloux, la
bordure en pierres posées, et la terre fraîche d'un parterre. Il sert quand l'aménagement a un bloc
`soil` (`source/layout.json`) ; sans lui, l'outil cuit le terrain d'avant, à l'octet près.

La terre ratissée d'un parterre s'en va quand le parterre arrive, avec ses mottes. Elle ne dépasse
jamais 5 cm : la terre du parterre (6 cm) la recouvre.

**Les sillons trop fins.** Des lignes fines et parallèles scintillent quand le jardin tourne ou se
penche. Chaque sommet d'un parterre ratissé dit, dans la quatrième valeur de sa couleur, la clarté
du ton uni de l'endroit (0 ailleurs : pas de sillon) ; la matière de la terre dit l'écart des
sillons et la teinte de ce ton (`extras.soil` : `furrows`, `even`). L'appli s'en sert pour fondre
les sillons vers ce ton quand ils feraient moins de cinq pixels (`look-three.ts`, `lookSoil`).

**Une chose se tient sur le sol qui était là à son arrivée** (`lib/ground.mjs`) : le premier arbre,
planté avant son parterre, garde le pied dans la terre quand le parterre se pose autour de lui.
C'est la même pièce avant et après : le parterre ne le soulève pas et ne le fait pas repousser.

    python3 -I tools/garden-3d/bake.py --layout <autre layout.json>

cuit un autre aménagement sans toucher à celui du dépôt (un essai d'ordre ou de sol).

    python3 -I tools/garden-3d/shimmer.py [--out <dossier>]

mesure le scintillement des parterres ratissés : la scène de l'appli dessine quelques images du
jardin qui tourne (0,03 degré par image), à la densité du téléphone puis trois fois plus fin, et
l'outil compare, dans les parterres, ce qui change d'une image à l'autre. Un rapport voisin de 1
ou plus petit : calme ; bien au-dessus : des lignes qui bougent. Ne remplace pas un iPhone.

## Regarder le jardin de l'accueil sans téléphone (D111)

    python3 -I tools/garden-3d/home.py --out <dossier> [--jobs jobs.json] [--only nom,nom]

`home.py` dessine le jardin **vivant** de l'accueil avec la scène de l'appli elle-même
(`home-scene.js`, `lib/app-modules.mjs`) : dans le cadre d'un téléphone (`stageFrameFor`),
sous le ciel d'une heure, avec l'élément qui pousse, le plan d'or, l'anneau de lumière et l'eau du
jour. Sans `--jobs`, les états de « L'eau d'abord » (jour 1 ; 1, 3, 6, 10 et 11 pages ; hizb 3
terminé ; jeune jardin à sec) et du premier arbre (D116 : hizb 2 à dix pages, hizb 2 terminé), de
jour et de nuit. Seul le jardin est dessiné : les mots et le
verre de l'accueil sont des vues React Native. Rien de ce que l'outil écrit n'est livré.
