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

- `npx jest tools/garden-3d` : l'encodage des étapes et l'écriture du GLB.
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

## Regarder le jardin de l'accueil sans téléphone (D111)

    python3 -I tools/garden-3d/home.py --out <dossier> [--jobs jobs.json] [--only nom,nom]

`home.py` dessine le jardin **vivant** de l'accueil avec la scène de l'appli elle-même
(`home-scene.js`, `lib/app-modules.mjs … growth`) : dans le cadre d'un téléphone (`stageFrameFor`),
sous le ciel d'une heure, avec l'élément qui pousse, le plan d'or, l'anneau de lumière et l'eau du
jour. Sans `--jobs`, les états de « L'eau d'abord » (jour 1 ; 1, 3, 6, 10 et 11 pages ; hizb 3
terminé ; jeune jardin à sec), de jour et de nuit. Seul le jardin est dessiné : les mots et le
verre de l'accueil sont des vues React Native. Rien de ce que l'outil écrit n'est livré.
