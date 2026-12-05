# Spécification — le jardin en images (premier lancement et accueil)

Demande du propriétaire, 24 novembre 2026, après la première installation : « Mets le jardin
comme il doit ressembler. » Jusqu'ici `GardenScene` affichait un emplacement neutre (D12).
Décision D35 : en attendant un moteur 3D sur le téléphone (D4), le jardin s'affiche en
**images calculées à l'avance** à partir des modèles 3D que le propriétaire a choisis (D22 :
plantes Quaternius, architecture Kenney). Ce ne sont pas des dessins faits en code : D12
reste vrai.

Tout ce document applique [la règle des skills](../design/SKILLS.md) et
[la charte](../design/brand-spec.md) : les lire d'abord.

## Périmètre

`src/features/garden/**`, le rendu de scène du premier lancement dans
`src/features/onboarding/**` (le strict nécessaire pour y montrer le jardin),
`assets/images/garden/**`, `tools/garden-pictures/**`. Les règles du jardin
(`src/domain/garden`) ne changent pas : l'écran ne décide rien, il montre un `GardenState`.

## 1. Les images

Rendues hors du dépôt (`/home/claude/gen/garden3d`, script `tool/render_app.py`), avec une
seule caméra : deux états se superposent exactement.

- **Le jardin à sec**, `base/hNN-fF.webp` : `NN` = nombre d'éléments visibles, de 00 à 60
  (les premiers du catalogue) ; `F` = feuillage, de 0 à 3 : 0 en pleine feuille, 1 herbe et
  fleurs ternies, 2 la moitié des arbres nus, 3 tous les arbres nus et les fleurs fanées.
  `h00-f3` est la terre morte. 244 images.
- **L'eau**, `water/hNN-fF-wW.webp` : ce que l'eau change, à poser sur l'image à sec. `W` =
  1 eau basse, 2 l'eau coule. Un jardin sans canal n'a pas d'image d'eau. 488 images au
  plus.
- Rendues en 1200 × 900, fond transparent : l'image se pose sur le fond du système, clair ou
  sombre. Le rendu laisse environ 16 % de vide en haut : l'outil **recoupe toutes les
  images** (sèches et d'eau) à la même boîte, l'union de ce que dessine l'ensemble du jeu,
  plus une marge égale de 16 pixels sur les quatre côtés. Toutes gardent donc la même taille
  (1170 × 816) et se superposent toujours exactement ; l'outil écrit cette taille avec la
  table des images, et l'appli la lit de là.

## 2. De l'état du jardin à l'image

Une fonction pure, testée, dans `src/features/garden` : `gardenPicture(state)`.

| Ce que dit `GardenState`             | Ce qu'on montre                                                    |
| ------------------------------------ | ------------------------------------------------------------------ |
| `visibleElements.length`             | `NN`                                                               |
| `droughtDays` 0 à 2                  | feuillage 0                                                        |
| `droughtDays` 3 à 5                  | feuillage 1                                                        |
| `droughtDays` 6 à 7                  | feuillage 2                                                        |
| `droughtDays` 8 et plus              | feuillage 3                                                        |
| `water` : coule, immobile, à sec     | eau 2, eau 1, pas d'eau                                            |
| aucun élément visible et jardin mort | `h00-f3`                                                           |
| `nextElement` avec sa croissance     | l'élément découpé (`grow/eNN.webp`), plus petit, par paliers (D44) |

Le premier hizb fait exception (D111, « L'eau d'abord ») : tant qu'il n'est pas fini, la terre nue
(`h00-f0`) reçoit l'image de ses pages lues, `first-water/pNN.webp` (1 à 10 : le bassin plein, puis
l'eau un dixième plus loin à chaque page, le reste du lit tracé en terre creusée), et non la petite
croix. `tools/garden-pictures/water-steps.py` les tire des images livrées (les canaux de `h01-f0`
et leur eau `h01-f0-w2`) ; `firstWaterPage` (`garden-picture.ts`) dit laquelle montrer. Les widgets
la reçoivent à la place de l'eau.

Depuis D116 les images du niveau 1 sont celles du vrai sol et du nouvel ordre (le premier arbre
au hizb 2), dessinées par la scène de l'appli ; l'image d'eau d'une étape porte aussi la terre que
l'eau mouille (D111), que les images d'avant n'avaient pas. La table des images nomme le jeu
(`GARDEN_PICTURE_SET` : huit chiffres tirés du contenu des images, écrits par l'outil) et la clé
d'un jardin le porte (`level-1-<jeu>`, `level-N-<début du SHA-256 du paquet>`) : les widgets gardent
chaque image sous son nom et ne recopient jamais par-dessus, donc des images redessinées doivent
porter un autre nom, sinon l'ancien jardin reste dans les widgets après une mise à jour.

Les seuils viennent de la configuration du jardin et de `docs/specs/garden.md`, « Ce qu'on
voit, étape par étape » : ils ne sont pas recopiés en dur. L'élément qui pousse ne se dessine
pas en transparence (une image à moitié transparente faisait un fantôme) ; depuis D44 il est posé
sur le jardin dès sa première page comptée, entier mais plus petit, depuis son pied, un palier par
étape de sa croissance (`GrowingSprite`). Une image
absente du jeu donne l'emplacement neutre, jamais une image cassée ni une erreur.

## 3. À l'écran

- `GardenScene` reste le seul point d'entrée du jardin (D12). Il reçoit un `GardenState` et
  une taille. L'image garde ses proportions et tient entière dans l'espace donné.
- Son libellé d'accessibilité ne change pas : il dit l'état en mots.
- **On ne passe jamais d'un coup d'un état à un autre** (D26) : entre deux états, un fondu ;
  si l'état saute plusieurs étapes (retour après une absence, lecture qui fait remonter le
  jardin), on passe par les images intermédiaires, dans l'ordre, la reprise plus vite que le
  dessèchement. Le jardin sèche dans l'ordre : l'eau, les feuilles, les éléments. Il revient
  dans l'ordre : **l'eau d'abord**, puis les feuilles, puis les éléments. Avec « réduire les animations », on montre l'état final.
- Premier lancement : chaque page de jardin montre l'image de son état, calculé par
  `previewGardenState`. Les pages qui présentent une autre fonctionnalité gardent leur
  emplacement.
- Seules les images utiles à l'état en cours sont chargées.

## 4. L'outil

`tools/garden-pictures` : recoupe les images rendues (une seule boîte pour tout le jeu), les
écrit dans `assets/images/garden/level-1/`, vérifie que le jeu est complet, que les noms sont
ceux attendus et que toutes les images ont la même taille, et écrit la table des images que
l'appli charge, avec cette taille. La lecture des pixels est faite par `pixels.py` (Python et
Pillow, sur la machine de celui qui régénère ; ce n'est pas une dépendance de l'appli) ; le
calcul de la boîte est en JavaScript, testé. Les rendus sont en WebP avec perte (qualité 80) :
la découpe les réécrit en qualité 84, la perte en plus est à peine visible. Il s'arrête sur un jeu incomplet. Un `NOTICE.txt` à côté des
images dit d'où viennent les modèles et sous quelle licence (CC0 pour les deux, lu sur les
pages des auteurs ; les fichiers ont été pris sur des miroirs GitHub : voir
`/home/claude/gen/garden3d/NOTES.md`).

## 5. Limites à dire

- Le jardin ne tourne pas : ce sont des images. La visite en 3D du jardin d'un proche
  demande le moteur 3D (D4). **Depuis D40**, l'accueil et la page d'un proche montrent le
  jardin en 3D (`GardenView3D`), qui choisit son étape avec la même fonction (`gardenStage`) et
  retombe sur ces images tant qu'il charge ou s'il échoue ; les vignettes restent des images.
- Un seul jardin, celui du niveau 1. Les jardins des autres niveaux (D23) n'existent pas
  encore.
- Les images ajoutent une vingtaine de mégaoctets à l'appli.
- Oiseaux, papillons, treille et pupitre n'ont de modèle dans aucun des deux packs : ces
  éléments du catalogue ne se voient pas.

## 6. Tests et vérification

- `gardenPicture` : chaque ligne du tableau, les bornes de chaque seuil, la terre morte, aucun
  élément à moitié poussé, le jeu d'images incomplet. `pictureSteps` : l'ordre du
  dessèchement et celui de la reprise.
- L'outil : la boîte de découpe (union, marge égale, marge réduite près d'un bord) et la
  découpe d'images synthétiques (même taille pour toutes, alignement conservé).
- Rendu de `GardenScene` : les couches attendues pour quelques états, avec et sans
  « réduire les animations ».
- Le premier lancement montre une image de jardin sur chaque page de jardin.
- `npm run check` ; `npx expo export --platform ios --output-dir <dossier temporaire>`.
- L'aspect réel sur iPhone n'est **pas vérifié** ici. L'écran passe la revue de design avant
  d'être montré au propriétaire (D28).
