# Jannatuk : le mouvement de l'accueil vivant dans l'appli (MOTION)

Valeurs reprises de la maquette validée (`/home/claude/mockups-wow/js/app.js` : `toReader`,
`fromReader`, `growOnReturn`, `toListen`, `fromListen`, `toFriend`). Elles sont écrites dans le code
à un seul endroit chacune : `src/features/home/transitions/timeline.ts` (`HOME_TRANSITIONS`,
`CURVES`), `src/features/garden/garden3d/config.ts` (`GARDEN_3D.glide`, `HOME_PASSAGE`). Changer
l'un, c'est changer l'autre.

Durées en millisecondes. Courbes : `ease-out` = `cubic-bezier(0.23, 1, 0.32, 1)` ;
`ease-in-out` = `cubic-bezier(0.77, 0, 0.175, 1)` ; `drawer` = `cubic-bezier(0.32, 0.72, 0, 1)`.

## Règles communes

- **Interruptible** : tout est une valeur Reanimated animée sur le fil de l'interface ; un nouvel
  ordre repart de la valeur affichée (skill `animate`, « interruptible » ; `motion.md › Let people
cancel motion`). Un toucher pendant l'ouverture renvoie la page ou la rosace dans son bouton et
  n'ouvre rien ; un toucher sur le jardin pendant le quart de tour l'arrête et n'ouvre rien.
- **Réduire les animations** : chaque passage devient un fondu de 220 (la couleur de l'écran qui
  s'ouvre monte sur l'accueil), le jardin ne tourne pas, la caméra ne glisse pas.
- **60 images/s** : seules `transform`, `opacity` et le cadre d'une seule vue sans enfant à mettre
  en page bougent (la page qui monte) ; le jardin bouge par sa caméra, dans la boucle 3D.
- **Élément partagé compatible avec Expo Router** : l'accueil dessine le passage par-dessus
  lui-même, puis ouvre l'écran suivant sans animation du système (`?via=home` →
  `animation: 'none'`), dont la première image est la même ; au retour, l'accueil rejoue le passage
  à l'envers.

## 1. Accueil → lecteur (« Lire et arroser », images 10 à 13)

| Étape                                   | Valeur                                                                                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| La page naît du bouton, en verre dépoli | cadre du bouton → écran entier, 680 après 60, `drawer` ; coins 26 → 56                                                                   |
| Le verre devient papier                 | opacité du papier `0,2 + 0,8 × max(0, (t − 0,5) / 0,5)²`                                                                                 |
| Le lecteur s'ouvre                      | à la fin, sans animation du système, sur le même papier                                                                                  |
| Le texte monte                          | 26 points → 0, opacité 0 → 1, 620 après 200, `ease-out` (le lecteur monte d'un bloc ; la maquette décale ses six premières lignes de 50) |
| Retour                                  | la page redevient verre (`1 − 0,72 × e`) et rentre dans le bouton, 520 après 120, `drawer`                                               |
| Réduire les animations                  | fondu de 220 du papier, à l'aller et au retour                                                                                           |

## 2. Accueil → écoute (« Reconnaître », images 30 à 33)

| Étape                                                  | Valeur                                                                                                                                                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le fond de l'écoute s'ouvre en cercle depuis le bouton | 720 (sur les 860 du passage), `ease-out` ; rayon final : coin le plus loin + 20 ; part de la taille de la rosace du bouton, jamais de zéro                                                         |
| La rosace grandit jusqu'à sa place                     | 860, `ease-in-out` ; de 10,5 points de rayon à celui de `rosetteFrame` ; trajet en arc, 30 points au-dessus de la ligne droite à mi-chemin ; un huitième de tour (45°), elle retombe sur elle-même |
| L'écoute s'ouvre                                       | à la fin, sans animation du système, rosace à la même place                                                                                                                                        |
| Retour                                                 | le cercle se referme et la rosace rentre dans le bouton, 640 après 120, `ease-in-out`                                                                                                              |
| Réduire les animations                                 | fondu de 220                                                                                                                                                                                       |

## 3. Accueil → jardin d'un proche (le raccourci sous le titre, images 40 à 42)

| Étape                       | Valeur                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------- |
| Le haut de l'écran s'écarte | 260 (comme pour le glissé du retour)                                               |
| Le jardin tourne d'un quart | 2000, `ease-in-out`                                                                |
| La vague de lumière         | une onde part du bassin au début du quart de tour (l'onde de la pousse, au centre) |
| Le jardin du proche s'ouvre | à la fin du quart de tour                                                          |
| Retour sur l'accueil        | le jardin reprend sa vue d'avant, d'un coup (le jardin du proche était devant)     |
| Réduire les animations      | ouverture directe                                                                  |

## 4. Le retour vers l'arbre (déjà en place, images 24 et 25)

| Étape        | Appli                                             | Maquette                      |
| ------------ | ------------------------------------------------- | ----------------------------- |
| Vers l'arbre | 800, `ease-in-out`, zoom 1,9                      | 1000, `ease-in-out`, zoom 1,9 |
| La pousse    | sa durée, 1100 au plus, puis 150                  | 1700 en tout après l'arrivée  |
| Retour       | 600, `ease-out`                                   | 600, `ease-out`               |
| Un toucher   | l'arbre prend sa taille, la caméra revient en 450 | idem                          |

Vérifié par les tests de `garden-surface-living.test.ts` (2,5 s environ du début à la fin). L'écart
de durée avec la maquette (environ 0,9 s de moins) est laissé tel quel : signalé, pas changé.
