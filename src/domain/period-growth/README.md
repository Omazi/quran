# Ce que la période a fait pousser (`domain/period-growth`)

Pour le Profil « La semaine au jardin » (D134) : la phrase des nouveautés et le jardin d'un soir
sous le doigt.

- `getPeriodGrowth` : les éléments du jardin de la khatma demandée dont le hizb s'est terminé entre
  deux jours (inclus), du plus ancien au plus récent, et l'élément qui pousse maintenant avec ses
  pages restantes (nul quand la khatma est complète).
- `gardenOnEvening` : le jardin de cette khatma à la fin d'un jour (hizb terminés, pages du hizb en
  cours), pour le portrait du jardin.

Règles reprises, rien d'inventé : un hizb est terminé le jour de la plus récente de ses pages
(règle 10 de `specs/khatm.md`) ; le n-ième hizb terminé apporte le n-ième élément du catalogue
(`domain/garden/catalog.ts`), quel que soit son numéro dans le mushaf. Le jour est un paramètre.
