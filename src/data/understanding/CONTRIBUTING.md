# Résumés « Comprendre ce passage » : note pour l'équipe et les relecteurs

Décision : [D56](../../../docs/DECISIONS.md). Fichier à remplir : [`entries.ts`](entries.ts).
Règles appliquées par le code : [`src/domain/understanding`](../../domain/understanding/README.md).

## Ce que l'appli montre, et quand

- Une entrée n'apparaît que si **`reviewed: true`**, avec le **nom du relecteur** et la **date de
  relecture**, au moins une **référence complète**, et le résumé (et le titre, pour un récit) écrit
  **dans la langue de l'interface**. Sinon l'écran dit « Ce résumé est en cours de relecture. ». Il ne
  montre jamais un texte non relu, ni un texte dans une autre langue que celle choisie.
- Une entrée non relue peut être enregistrée dans le fichier (brouillon) : elle ne s'affiche pas.
  `reviewer` et `reviewedOn` restent alors à `null`.
- Les tests refusent une entrée mal formée (versets hors de la sourate, référence incomplète,
  relecture sans nom ni date…). Le test « ship empty » doit être modifié dans le même commit que les
  premières entrées relues, avec le nom du relecteur dans le message du commit.

## Le format d'une entrée

```ts
{
  id: 'revelation-18',                     // unique : sujet, sourate, versets
  topic: 'revelation',                     // 'revelation' (pourquoi elle est descendue) ou 'story'
  scope: { surah: 18, verses: 'whole-surah' },   // ou { surah: 18, verses: { first: 9, last: 26 } }
  title: null,                             // récit : { fr: '…', en: '…', ar: '…' } ; sinon null
  summary: {                               // un tableau de paragraphes par langue écrite
    fr: ['Premier paragraphe.', 'Deuxième paragraphe.'],
    ar: ['…'],
  },
  references: [
    { work: 'Asbâb an-nuzûl', author: 'al-Wâhidî', edition: 'Éditeur, ville, année, éditeur scientifique',
      volume: null, pages: '291' },
  ],
  reviewed: false,                         // true seulement quand la personne qualifiée a relu
  reviewer: null,                          // son nom, tel qu'il doit s'afficher
  reviewedOn: null,                        // 'AAAA-MM-JJ'
}
```

- **Portée** : une entrée par sourate (`'whole-surah'`) ou par plage de versets. Quand plusieurs
  entrées contiennent le verset reconnu, l'appli prend la plus étroite.
- **Où commence et où finit un récit** : une donnée à prendre dans la source (par exemple les
  titres de récits d'Ibn Kathîr), jamais à décider nous-mêmes.

## Ce qu'on écrit

1. **Le résumé est le nôtre** : écrit par l'équipe à partir du texte arabe des sources classiques
   (al-Wâhidî, _Asbâb an-nuzûl_ ; Ibn Kathîr, _Tafsîr al-Qur'ân al-'azîm_). On ne recopie ni une
   traduction publiée, ni un site, ni un livre moderne (droits d'auteur : voir
   `docs/DATA_SOURCES.md` et le rapport des sources du 28 novembre 2026).
2. **La référence est exacte** : l'ouvrage, l'auteur, l'**édition imprimée nommée** (éditeur, ville,
   année, éditeur scientifique), le tome s'il y en a, la ou les pages. Une référence sans édition
   nommée est refusée.
3. **Un récit discuté** (chaîne faible, récit venu des gens du Livre…) est dit tel dans le résumé, ou
   laissé de côté. La personne qualifiée décide.
4. **Le texte du Coran n'est jamais recopié dans un résumé** : l'écran montre les versets eux-mêmes,
   tirés de la couche de données.
5. **Les trois langues** : le français d'abord ; l'anglais et l'arabe peuvent suivre. Chaque langue
   ajoutée après la relecture repasse par la personne qualifiée (remettre `reviewed: false` en
   attendant).

## La relecture

La personne qualifiée (nom à venir) lit le résumé à côté de la source, vérifie la référence et la
plage de versets, puis passe `reviewed` à `true` et remplit `reviewer` et `reviewedOn`. Personne
d'autre ne remplit ces trois champs.
