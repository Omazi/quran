# Lire pour un défunt (`src/features/memorial`)

Maquette validée : `docs/design/lire-pour-un-defunt` (branche `work/defunt-mockup`), huit écrans ;
décision D59 ; écarts 213 à 225 de `docs/design/SKILLS.md`. Règles : `src/domain/memorial`.

| Écran de la maquette                                   | Route                          | Fichier                   |
| ------------------------------------------------------ | ------------------------------ | ------------------------- |
| Entrée « Pour un défunt » (Proches, sous « Ensemble ») | `/(tabs)/friends`              | `memorial-entry.tsx`      |
| 1. Présentation                                        | `/memorial`                    | `intro-screen.tsx`        |
| (Son prénom, il ou elle)                               | `/memorial/new`                | `name-screen.tsx`         |
| 2. Son jardin est né, inviter                          | `/memorial/<id>/born`          | `born-screen.tsx`         |
| 3. Choisis ta part                                     | `/memorial/<id>/choose`        | `choose-screen.tsx`       |
| 4, 5. La khatma (jour, nuit) ; 8. Les 30 juz sont lus  | `/memorial/<id>`               | `khatma-screen.tsx`       |
| 6. Lire sa part, dédiée                                | `/reader/<page>?memorial=<id>` | `use-memorial-reading.ts` |
| 7. Douas                                               | `/memorial/<id>/duas`          | `duas-screen.tsx`         |
| Lien d'invitation                                      | `/khatma/<CODE>`               | `memorial-pages.tsx`      |

- **Sans serveur** (« ne cache rien », comme les Proches, D33) : une khatma créée vit sur ce
  téléphone (`memorial-store.ts`, clé `memorial.khatmas.v1`) et « Son jardin est né » le dit ; un
  lien vers une khatma d'un autre téléphone ouvre une page calme qui le dit. Les khatmas de
  démonstration `demo-abdallah` et `demo-abdallah-complete` (marquées « Exemple ») ne sont listées
  nulle part : le contrôle des écrans et les tests les ouvrent par leur adresse.
- **Textes** : les versets sont lus dans les données du Coran (`use-quotes.ts`), coupés à des mots
  entiers (`quotes.ts`) ; leurs sens y sont des brouillons `validated: false`, jamais affichés.
  La formule رَحِمَهُ / رَحِمَهَا اللَّهُ s'accorde au genre du défunt (`memorial.json`, `rahma_*`).
- **Ciel** (`memorial-sky.ts`) : aube le matin, crépuscule l'après-midi et au coucher, nuit le soir et
  en mode sombre ; la lumière du jardin est celle du ciel de l'accueil à l'heure de cette humeur.
- **Photos** : `tools/memorial-shots/shoot.py` (export web, Playwright).

## Pas fait

Dépôt Supabase (les fonctions existent dans la migration, pas le client) ; rappels ; « Qui lit
quoi » ; sourate dédiée seule ; douas de la Sunna ; naissance et fin animées ; menu « … » ; QR code
de l'invitation (le partage du système porte le lien et le code).
