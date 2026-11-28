# Objets Higgsfield des jardins (pas encore cuits)

Décision du propriétaire (27 novembre 2026) : Higgsfield pour les objets seulement (fontaines,
pavillons, portes, lanternes, ponts, tente, moulin, abris), jamais pour les arbres.

- `mapping.json` : par niveau, le rôle du pack remplacé, le modèle du kit qu'il remplace et le modèle
  Higgsfield. Le jardin de nuit allume ses lampes (`glow`), les pavillons gardent la largeur de
  l'ancien (`fit: w`).
- `higgsfield-jobs.json` : la demande de chaque image et les numéros des tâches Higgsfield (image et
  3D), pour retrouver ou refaire un modèle sans payer deux fois.
- `make_packs.py <dossier>` écrit un pack par niveau (copie du pack du niveau, objets remplacés) ;
  la cuisson se fait ensuite avec `bake.py --level N --pack <dossier>/level-N.json`.

Les GLB (26 fichiers, 9,6 Mo) sont rangés avec les kits dans le dossier source, hors du dépôt :
`packs/hf-objects/level-N/<nom>.glb`, réduits (lanternes 3 500 triangles ; fontaines, ponts et portes 5 000 ; le reste 10 000 au plus ; sommets soudés), texture JPEG 512 px
(cuite à 256 px). Licence : `assets/models/garden/NOTICE.txt`.
