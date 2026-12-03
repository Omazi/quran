# Écouter un récitant (`src/domain/audio`)

Le cœur d'« Écouter » (D102), sans écran. Spécification : [`docs/specs/recitations.md`](../../../docs/specs/recitations.md)
(17 règles ; chaque test porte le numéro de sa règle). Les écrans sont dans `src/features/recitations` (D103).

- `reciters.ts` : les neuf récitants retenus (arabe, Hafs), leur dossier EveryAyah (six connus,
  trois à confirmer), l'adresse d'un enregistrement, la mention obligatoire.
- `listening-queue.ts` : la file verset par verset, la basmala avant le verset 1, suivant et précédent.
- `repeat-plan.ts` : Répéter pour mémoriser (passage, fois par verset, fois pour le tout ou sans
  fin, silence pour redire), étape par étape ; le résumé et la durée estimée.
- `word-timings.ts` : lecture des minutages compacts (quran-align, CC BY 4.0) et le mot en cours.
- `downloads.ts` : chemins du stockage privé, état d'une sourate, effacement, Wi-Fi, place.
- `listening-range.ts` : où l'écoute s'arrête (page, sourate, jamais) et la vitesse (D103).

Le module ne lit rien et n'appelle pas l'horloge : les nombres de versets, la position du son,
l'état du réseau et la place libre sont donnés par l'appelant. Le téléphone (lecteur expo-audio,
fichiers expo-file-system, minutages embarqués, drapeau `recitations`) est dans `src/data/audio`.

Écouter n'arrose pas le jardin (D82) : rien ici ne touche au journal de lecture.
