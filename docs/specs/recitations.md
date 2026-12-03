# Spécification — Écouter un récitant (cœur, sans écran)

Périmètre : `src/domain/audio` (pur), `src/data/audio` (lecteur `expo-audio`, fichiers
`expo-file-system`, minutages embarqués, drapeau). Décision : D102. Maquette validée :
« Comprendre et Écouter » du 2 décembre 2026 (partie Écouter : `reciters`, `listen-play`,
`listen-verse`, `player`, `repeat`, `listen-repeat`, `downloads`, `listen-offline`).

Source du son : **EveryAyah** (`https://everyayah.com`), choix du propriétaire du 3 décembre 2026,
sans licence publiée (exception assumée, voir D102). Minutages mot à mot : **quran-align** de
Collin Fair, CC BY 4.0, calés sur les fichiers d'EveryAyah.

## Règles

1. **Seulement le Coran récité en arabe, lecture de Hafs.** Aucune traduction lue, aucun audio
   en français ou en anglais, même si la source en propose. Le catalogue le vérifie.
2. **Neuf récitants retenus**, dans cet ordre : Maher Al-Muaiqly, Abdul Rahman Al-Sudais, Saud
   Al-Shuraim, Mishary Rashid Alafasy, Mahmoud Khalil Al-Husary, Mohamed Siddiq Al-Minshawi, Abdul
   Basit Abdul Samad, Saad Al-Ghamdi, Yasser Al-Dosari. Un récitant est **prêt** seulement si son
   dossier EveryAyah est connu ; sinon il est **à confirmer** et n'est jamais proposé.
3. **L'adresse d'un enregistrement** est `https://everyayah.com/data/<dossier>/<SSSAAA>.mp3`
   (sourate et verset sur trois chiffres). Aucune autre adresse : aucun fichier n'est copié dans
   le dépôt, sur GitHub ou dans Supabase.
4. **La file d'écoute** va verset par verset, de `from` à `to` inclus, d'une sourate à la suivante.
   Avant le verset 1 de chaque sourate, sauf la 1 et la 9, vient la **basmala** (l'enregistrement
   1:1) : les fichiers du verset 1 d'EveryAyah ne la contiennent pas (les minutages le montrent :
   le premier mot commence avant 1,3 s). `from` après `to`, ou un verset qui n'existe pas : erreur.
5. **Départ, suivant, précédent.** Partir du verset 1 d'une sourate (sauf 1 et 9) commence par sa
   basmala. « Suivant » passe à l'élément suivant ; « Précédent » revient au verset d'avant (la
   basmala est sautée). Aux deux bouts, rien ne change.
6. **Répéter pour mémoriser** (maquette `repeat`) : un passage dans **une** sourate (`from` ≤ `to`) ;
   chaque verset de 1 à 10 fois (choix 1, 3, 5, 10) ; le passage entier de 1 à 3 fois ou sans fin.
   Ordre : à chaque tour du passage, chaque verset est écouté N fois de suite. Si « Me laisser le
   temps de redire » est allumé (par défaut), un **silence de la durée de l'écoute** suit chaque
   écoute. Le résumé donne le nombre de versets, le total d'écoutes (ou « sans fin ») et une durée
   estimée quand la durée de chaque verset est connue.
7. **Minutages** : un fichier par récitant et par sourate, chargé à la demande ; un fichier mal
   formé est refusé (erreur), jamais corrigé en silence. Les temps sont ceux de l'enregistrement
   du verset.
8. **Le mot en cours** est celui du dernier segment commencé ; il reste allumé jusqu'au segment
   suivant, et après la fin. Avant le premier mot, sans minutage, ou si les minutages désignent
   plus de mots que le verset affiché, c'est le **verset entier** (« verset suivi »). Pendant la
   basmala, aucun verset n'est allumé.
9. **Téléchargements** : seulement dans le stockage privé de l'appli, sous
   `recitations/<récitant>/` ; tout autre chemin est refusé. L'état d'une sourate se déduit des
   fichiers présents et de la tâche en cours. Tout est **effaçable** : une sourate, un récitant,
   tout. La basmala (1:1) reste tant qu'une sourate téléchargée de ce récitant en a besoin.
10. **Wi-Fi seulement**, allumé par défaut : sur le réseau mobile, on attend le Wi-Fi ; hors
    connexion, rien ne part.
11. **Source de lecture** : le fichier téléchargé s'il est là ; sinon le flux, si l'on est en ligne ;
    sinon « indisponible » (la bulle `listen-offline`).
12. **Place** : un téléchargement ne commence pas s'il laisserait moins de la réserve libre
    (`DOWNLOAD_FREE_SPACE_RESERVE_BYTES`) ; on dit combien il manque.
13. **Mention obligatoire** : « EveryAyah » et le nom du récitant, partout où l'on écoute ; pour un
    récitant suivi au mot, l'attribution CC BY de quran-align (auteur, licence, lien, changement).
14. **Écouter n'arrose pas** (D82) : le module ne touche ni au journal de lecture ni au jardin.
15. **Drapeau** `expo.extra.features.recitations` : fermé tant qu'il n'est pas un vrai `true`.
    Aujourd'hui il est absent de `app.json` : rien n'est visible.
