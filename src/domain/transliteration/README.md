# Phonétique

Spécification : [docs/specs/transliteration.md](../../../docs/specs/transliteration.md), décision
D58. TypeScript pur, sans données : il lit le texte uthmani qu'on lui donne. Tout passe par
`index.ts`.

Chemin d'un verset : `letters.ts` (lettres et signes, tatweel résolu) → `word-rules.ts` (sons d'un
mot) → `verse-rules.ts` (liens entre mots, arrêt, lettres séparées, exceptions) → `spelling.ts`
(lettres latines, FR ou EN) et `word-details.ts` (syllabes, sons à soigner).

- **Ajouter une exception** : une entrée dans `exceptions.ts`, avec la place du mot et son arabe
  copié du texte (le test vérifie les deux), statut `to-review` tant qu'elle n'est pas relue.
- **Relire** : le dossier de relecture (`gen/phonetique-relecture.md`, hors dépôt) liste un
  échantillon et toutes les exceptions ; une entrée relue passe à `reviewed`.
- Le prototype Python d'origine (hors dépôt) a servi de référence : sur les 77 430 mots, les
  écarts restants sont des corrections voulues (voir D58).
