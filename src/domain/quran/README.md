# Données et structure du Coran

Vocabulaire commun (`types.ts`), structure du mushaf et intégrité du texte. Spécification :
`docs/specs/quran.md`. Origine et licence des données : `docs/DATA_SOURCES.md`.

TypeScript pur. Les données sont injectées : ce dossier ne lit aucun fichier. L'accès aux
fichiers générés est dans `src/data/quran`.

## Utilisation

```ts
import { quranRepository, quranStructure } from '@/data/quran';

// Structure : synchrone, calculée à partir de assets/data/structure.json.
const ref = quranStructure.verseRef('18:10'); // { surah: 18, verse: 10 }, vérifie que le verset existe
quranStructure.pageOfVerse(ref); // 294
quranStructure.hizbOfVerse(ref); // 30
quranStructure.juzOfPage(294); // 15
quranStructure.surahsOnPage(604); // [112, 113, 114]
quranStructure.hizbPageRanges(); // 60 × { hizb, firstPage, lastPage }, pour la progression

// Divisions, comme dans le mushaf : juz, hizb, ¼, ½, ¾ de hizb. Pas de huitièmes (D93).
quranStructure.divisionsOfVerse(ref); // { juz, hizb, quarter: 1..240, quarterInHizb, halfInHizb }
quranStructure.divisionStartsOnPage(42); // débuts de quart sur la page, avec leur nom de marge
quranStructure.lastMarkerAtVerse(ref); // dernier repère de marge passé : { mark, juz, hizb, ... }
quranStructure.lastMarkerAtPage(42); // le même, à la fin de la page
quranStructure.nextDivisionStart(ref); // prochain début de quart, null dans le dernier quart
quranStructure.hizbProgressAfterPage(42); // { hizb, quartersCompleted, halvesCompleted, hizbCompleted }

// Texte et pages : chargés à la demande.
const page = await quranRepository.getPage(294); // lignes, mots, fins de verset
const verse = await quranRepository.getVerse('18:10'); // uthmani par défaut
const minimal = await quranRepository.getVerse('18:10', 'uthmani-minimal');
const surah = await quranRepository.getSurahVerses(18);
```

## Règles à connaître

- **Le texte n'est jamais modifié ni normalisé.** Le texte uthmani est celui que publie le
  complexe du roi Fahd (version 0.18) : le signe ۞ est collé au premier mot de 199 versets,
  le signe ۩ au dernier mot de 15 versets.
- **Le texte uthmani s'affiche en Amiri Quran, et elle seule** (`fontFamily.quran`,
  `assets/fonts`, décision D53), à travers `quranDisplayText` (`src/ui/quran-display.ts`) : le
  Complexe encode quelques signes à sa façon, et ce tableau leur donne le point de code de la
  police. Remplacer le texte par une autre version demande de revoir ce tableau.
- **Couper un verset en mots : `splitVerseWords` uniquement.** Les mots sont séparés par une
  espace ordinaire ; la fonction refuse un texte qui donnerait un mot vide.
- **Deux textes, aucun en écriture simple.** `uthmani` est le texte du mushaf.
  `uthmani-minimal` est le texte « Uthmani Minimal » de Tanzil : même orthographe, moins de
  signes. L'écriture simple (imlâ'î) demande une autre source.
- **Trois mots du texte uthmani en valent deux** pour la mise en page et pour le texte de
  Tanzil (15:7, 27:20, 36:22) : l'éditeur les écrit sans espace. Ils comptent pour un mot.
  Détail dans `docs/DATA_SOURCES.md`.
- **Les pages du mushaf n'existent qu'en `uthmani`.** `getPage` ne prend pas d'écriture.
- **Hizb et juz d'une page** : ceux de son premier verset. Le hizb suivant peut commencer
  plus bas sur la page ; elle appartient alors aux deux plages de `hizbPageRanges()`.
- **Quarts de hizb** : 240, le premier de chaque hizb est son début. Nom de marge
  (`mark`) : `juz` (hizb impair), `hizb`, `quarter` (¼), `half` (½), `threeQuarters` (¾).
  La progression « après un verset » compte ce verset comme lu : le dernier verset d'un
  quart le termine.
- **Repères de marge** : `mark` donne le libellé du mushaf — `juz` → الجزء (numéro du juz),
  `hizb` → الحزب, `quarter` → ربع الحزب, `half` → نصف الحزب, `threeQuarters` → ثلاثة أرباع
  الحزب (numéro du hizb du repère). L'écriture du libellé appartient à l'interface.
- **Pas de huitièmes (thumun)** : le mushaf de Médine n'en marque pas ; décision du
  propriétaire (D93). Ne pas les calculer.
- **Entrée invalide** : `RangeError` (sourate 0, verset 300 de la sourate 1, page 605) ou
  `TypeError` (clé de verset mal formée). Rien n'est corrigé en silence.
- `parseVerseKey` vérifie la forme de la clé et la sourate. Seul `quranStructure.verseRef`
  sait combien de versets compte une sourate.

## Fichiers

| Fichier          | Rôle                                                    |
| ---------------- | ------------------------------------------------------- |
| `types.ts`       | Vocabulaire commun et interface `QuranRepository`       |
| `verse-key.ts`   | Lecture et écriture des clés de verset                  |
| `structure.ts`   | `createQuranStructure` : pages, hizb, juz, sourates     |
| `divisions.ts`   | Quart, moitié et nom de marge d'un quart de hizb        |
| `mushaf-page.ts` | De la mise en page stockée à la page affichée           |
| `words.ts`       | Découpage d'un verset en mots                           |
| `integrity.ts`   | Texte canonique dont `integrity.json` garde l'empreinte |
| `validation.ts`  | Gardes : numéros de sourate, de page, de hizb, de quart |
