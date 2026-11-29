# Objets Higgsfield des jardins

Décision du propriétaire (27 novembre 2026) : Higgsfield pour les objets seulement (fontaines,
pavillons, portes, lanternes, ponts, tente, moulin, abris), jamais pour les arbres. Jardins validés
avec ces objets le 28 novembre 2026 (« jardins v2 », D60) : ils sont cuits dans les sept jardins.

- `mapping.json` : par niveau, le rôle du pack remplacé, le modèle du kit qu'il remplace et le modèle
  Higgsfield. Le jardin de nuit allume ses lampes (`glow`) ; les pavillons gardent la largeur de
  l'ancien (`fit: w`), sans dépasser une hauteur quand le cadre des images l'exige (`hmax`, le dôme
  du niveau 1) ; l'eau d'une fontaine est peinte dans sa texture, l'appli la vide à la sécheresse
  (`water`) ; une lanterne, large de quelques pixels, a une texture de 128 px (`textureSize`).
- `higgsfield-jobs.json` : la demande de chaque image et les numéros des tâches Higgsfield (image et
  3D), pour retrouver ou refaire un modèle sans payer deux fois.
- `make_packs.py` : `pack_of(niveau)` donne le pack du niveau avec ses objets remplacés ; `bake.py`
  s'en sert par défaut (`--kit` pour les kits seuls). `make_packs.py <dossier>` écrit ces packs pour
  les regarder.

Les GLB (26 fichiers, 9,6 Mo) sont rangés avec les kits dans le dossier source, hors du dépôt :
`packs/hf-objects/level-N/<nom>.glb`, réduits (lanternes 3 500 triangles ; fontaines, ponts et
portes 5 000 ; le reste 10 000 au plus ; sommets soudés), texture JPEG 512 px (cuite à 256 px, 128
pour les lanternes). Licence : `assets/models/garden/NOTICE.txt`.
