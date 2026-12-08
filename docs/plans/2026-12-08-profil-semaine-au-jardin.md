# Profil « La semaine au jardin » (D134) : plan de construction de l'écran

> J'utilise le skill `writing-plans` pour écrire ce plan. Chaque tâche suit `test-driven-development` :
> le test d'abord, vu en échec, puis le code.

**But :** remplacer le Profil actuel par l'écran de la maquette validée du 8 décembre 2026, dans tous
ses états.

**Architecture :** un module pur du domaine dit ce que la période a fait pousser et le jardin d'un
soir ; le modèle des statistiques du Profil donne, pour chaque dalle, ses pages et ses hasanat ; un
composant `WaterCanal` de `src/ui` dessine le canal et porte le geste et le réglage ajustable de
VoiceOver ; un contrôle natif `MenuPicker` (menu du système sur iPhone) choisit la période ;
l'écran de `src/features/profile` compose le tout autour de `GardenPortrait` (contrat avec l'agent
« portrait »).

**Outils :** Expo SDK 58, React Native 0.88, react-native-svg, react-native-gesture-handler 3,
reanimated 4, Expo UI (`Menu`, `Picker`), i18next. Aucune dépendance nouvelle.

**Maquette (fait foi) :** `/home/claude/gen/profil-v2/` (`planche-avant-apres-fr.jpg`,
`planche-etats.jpg`, `rendus/`, `proto/`, `recommandation.md`, `questions.md`,
`contrat-construction.md`).

## Contraintes globales

- Le domaine reste pur (aucun import React, Expo, stockage) ; la date est un paramètre.
- Aucune couleur, taille, durée ou rayon en dur dans `src/features` : jetons nouveaux pour le Profil
  seulement dans `src/ui/tokens.ts` ; le garde des jetons ne grossit pas.
- Trois langues (fr, en, ar en miroir) ; phrases nouvelles reprises de `questions.md` mot pour mot ;
  chiffres latins partout (écart 25).
- Clair et sombre, grand texte (mise en page empilée dès `fontScale` 1,3), 375 × 667, VoiceOver,
  « Réduire les animations » (rien que des fondus).
- Ne pas toucher `src/features/garden/**` (sauf `garden-portrait.tsx` provisoire), ni
  `src/features/home/**`, ni le lancement.
- Rien d'inachevé visible.

## Points d'attention (non couverts par la maquette)

1. Une période sans lecture (aujourd'hui, avant de lire) : pas de « Meilleur jour », la phrase
   « Rien de neuf encore : … » et « Pas encore de lecture sur cette période ».
2. Un jour sans page sous le doigt : « Jeudi 3 décembre · Pas de lecture », aucune lueur.
3. Plus de six nouveautés (« Ce mois-ci », « Depuis le début ») : « 14 nouveautés, dont … », les
   deux plus récentes nommées et touchables, toutes en lueur.
4. Le jour de la fin d'une khatma, avant la première page de la suivante : le jardin nu du niveau
   suivant (comme le Profil d'aujourd'hui), la phrase sur le premier élément qui attend.
5. L'arabe : canal, jours, bande et interrupteur en miroir ; le doigt va de droite à gauche.

---

### Tâche 1 : ce que la période a fait pousser (domaine)

**Fichiers :** `src/domain/period-growth/{index.ts,period-growth.ts,README.md}`,
`src/domain/period-growth/__tests__/period-growth.test.ts`.

**Produit :**

```ts
interface GardenArrival { readonly hizb: number; readonly element: GardenElement; readonly date: LocalDate }
interface PeriodGrowth {
  readonly khatm: number;                          // la khatma du jardin en cours
  readonly arrivals: readonly GardenArrival[];     // hizb terminés dans [from, to], du plus ancien au plus récent
  readonly next: { readonly element: GardenElement; readonly pagesLeft: number } | null;
}
getPeriodGrowth(input: { journal; hizbPageRanges; khatm; from; to; catalog? }): PeriodGrowth
gardenOnEvening(input: { journal; hizbPageRanges; khatm; day }): { hizbDone: number; pagesInHizb: number }
```

Tests : les hizb 19 à 24 terminés dans la semaine donnent l'olivier, la fontaine, le figuier, les
fleurs, le cyprès et les sources ; un hizb terminé avant la période n'y est pas ; la date d'un hizb
est celle de sa dernière page lue (pages lues dans le désordre) ; `next` = l'oranger, 7 pages ; une
khatma complète : `next` nul ; journal vide : les canaux, toutes les pages du hizb 1 ; `from > to` :
`RangeError` ; le jardin d'un soir ne compte que les pages lues jusqu'à ce jour.

### Tâche 2 : le modèle des statistiques par dalle

**Fichiers :** `src/features/profile/stats-model.ts`, `use-profile-stats.ts`, leurs tests.

Chaque dalle (`ChartBar`) porte `pages` et `hasanat` ; le meilleur jour suit les hasanat ; plus de
« chiffre suivi » (`metric`, `selectMetric` disparaissent : les faits ne se touchent plus,
question 2). Tests : semaine de la démonstration ; le meilleur, le premier de deux égaux ; les jours
à venir ; douze mois.

### Tâche 3 : les mots (trois langues) et la phrase des nouveautés

**Fichiers :** `src/i18n/locales/{fr,en,ar}/profile.json`, `src/features/profile/new-things.ts`,
`__tests__/new-things.test.ts`.

`newThingsSentence(arrivals, next, t)` rend des morceaux `{ text, elementId? }` : un à six noms
(« Six nouveautés : un olivier, la fontaine, … et des sources. ») ; au-delà, « 14 nouveautés, dont
… » ; aucun, « Rien de neuf encore : l'oranger t'attend, encore 7 pages. » Les noms « dans une
phrase » des 26 genres d'éléments, en trois langues.

### Tâche 4 : le canal (`src/ui/components/water-canal.tsx`)

Rives de pierre fines, sans cadre, bouts fondus ; l'eau s'élargit avec les pages ; aujourd'hui ouvert
jusqu'à la goutte ; l'étoile d'or du meilleur jour ; une dalle choisie éclairée, les autres pâlies ;
miroir en arabe ; `slotAt(x, width, count, rtl)` pur ; le geste (appui, glisse, levé) ; VoiceOver :
`accessibilityRole="adjustable"`, `increment` / `decrement`, la valeur dite par l'écran. Tests :
largeur de l'eau, goutte, étoile, miroir, choix d'une dalle, actions ajustables.

### Tâche 5 : le menu de la période (`MenuPicker`, contrôle natif)

iPhone : `Menu` d'Expo UI avec un `Picker` (coche sur le choix) et pour libellé le titre en Fraunces
(Amiri Bold en arabe) et `chevron.up.chevron.down` ; ailleurs : le même titre, qui ouvre une liste
des quatre choix. Tests : `native-default`, `native-ios`.

### Tâche 6 : l'écran

En-tête (ciel de l'heure, prénom, niveau sur une ligne, réglages en verre), portrait, menu, phrase
aux mots soulignés (boutons qui éclairent tant que le doigt reste posé), canal, ligne du doigt,
hasanat et meilleur jour, faits, source, bande « Tes jardins » (jardin en cours puis six ciels
numérotés, fin estimée), « Montrer mon niveau », premier jour. Tests : chaque état, VoiceOver,
miroir, grand texte, petit écran, sombre.

### Tâche 7 : `GardenPortrait` provisoire (commit à part, remplacé à la fusion)

### Tâche 8 : le contrôle des écrans

État de contrôle `week` (la semaine remplie jusqu'à aujourd'hui, quel que soit le jour) ; le doigt
sur mardi ; le premier jour ; `tools/ci/screens.py` et ses tests.

### Tâche 9 : planches « maquette / construit » (export web), registre des écarts, D134
