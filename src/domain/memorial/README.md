# Khatma pour un défunt (`src/domain/memorial`)

« Lire pour un défunt » (D59, maquette `docs/design/lire-pour-un-defunt` validée le 28 novembre 2026) : des proches se partagent une khatma lue pour une personne décédée.

## Règles

1. **Les parts sont les 60 hizb.** Un juz est ses deux hizb pris ensemble (`takeJuz`) ; si un autre
   lecteur en tient la moitié, seule la moitié libre est prise. Une part tenue par un autre est
   refusée (`part-taken`) ; une personne qui n'est pas lectrice ne prend rien (`not-a-reader`) ;
   une khatma terminée ne se partage plus (`khatma-complete`).
2. **Une page compte une fois**, dans chacun des hizb de la personne qui la contiennent (une page
   peut finir un hizb et commencer le suivant), au jour de sa première lecture. Une page hors de
   ses parts ne change rien.
3. **La khatma est terminée** le jour où la dernière page manquante est lue.
4. **Le jardin du souvenir** naît à l'étape 8 et grandit avec les pages lues (604 pages pour les
   52 étapes restantes) ; il atteint l'étape 60 le jour de la fin, et ne fane jamais.
5. **Le prénom** : espaces repliés, 1 à 40 caractères ; **le code d'invitation** : six caractères
   sans ceux qui se confondent (0/O, 1/I).

Les pages de chaque hizb sont données par l'appelant (`quranStructure.hizbPageRanges()`), comme le
jour : le module ne lit rien. Le serveur applique les mêmes règles
(`supabase/migrations/20261128180000_memorial_khatma.sql`, non appliquée).

## API

`createMemorialKhatma`, `joinMemorialKhatma`, `takeJuz`, `takeHizb`, `recordMemorialPage` ;
`juzCellsOf`, `hizbCellsOf`, `memorialProgressOf`, `myPartsOf`, `readersWhoReadOn`, `completionOf`,
`memorialGardenStep` ; `parseMemorialKhatmas`, `serializeMemorialKhatmas`. Tests : `__tests__/`.
