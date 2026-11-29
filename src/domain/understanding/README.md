# `domain/understanding` : « Comprendre ce passage »

Décision : [D56](../../../docs/DECISIONS.md). L'écran qui suit un passage reconnu montre la fiche de
la sourate et quatre choix : lire depuis le passage, lire toute la sourate, pourquoi elle est
descendue (asbâb an-nuzûl), l'histoire liée au passage.

- `surah-facts.ts` : la fiche de la sourate, **seulement** ce que donne `structure.json` (noms,
  mecquoise ou médinoise, nombre de versets, pages). Le sens du nom et l'ordre de révélation n'ont
  pas encore de source relue dans l'appli : ils ne sont pas affichés. `readingPlace` : la page où le
  lecteur s'ouvre pour un verset, et le verset à amener à la ligne de lecture (aucun quand il
  ouvre la page, qui s'ouvre alors en haut).
- `entry-rules.ts` : les règles des résumés écrits par l'équipe. `entryProblems` dit ce qui empêche
  une entrée d'être livrée ; `isShownIn` ne montre une entrée que relue, sans problème, et écrite dans
  la langue de l'interface ; `findUnderstanding` choisit l'entrée la plus étroite qui contient le
  verset, sinon « en cours de relecture ». Jamais de texte inventé.
- Les entrées elles-mêmes vivent dans `src/data/understanding/entries.ts` (vide à la livraison),
  avec la note pour les relecteurs `src/data/understanding/CONTRIBUTING.md`. Les entrées de
  `__fixtures__/` sont des **fixtures de test** marquées `[FIXTURE]`, jamais livrées.
