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

## La feuille d'un verset, « Comprendre » (D99)

- `verse-sheet.ts` : quelles parties la feuille montre. `verseSheetParts` choisit, dans la langue de
  l'interface, le sens (une traduction ; en arabe, un tafsir court à la place, sinon rien) puis le
  tafsir (seulement dans la langue de l'interface). `verseSheetBlocks` garde les parties qui ont un
  texte pour ce verset, sans toucher au texte. `canOpenVerseSheet` : le drapeau, et au moins une
  partie. Les éditions et leurs fichiers sont dans `src/data/understanding` (`editions.ts`,
  `commentary-repository.ts`).
