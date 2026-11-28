# Compte : inscription, connexion, prénom (maquette validée, construite le 28 novembre 2026)

**Décisions du propriétaire (28 novembre 2026)** : « Plus tard » gardé ; mot de passe de 8
caractères au moins ; pseudo en lettres latines seulement (a à z, 0 à 9, « . », « _ », d'abord une
lettre, 3 à 20), aussi en arabe ; pseudo modifiable à tout moment (Réglages) ; genre demandé après
l'inscription seulement s'il est inconnu, avec la ligne d'exemple. Pour le reste, les
recommandations de cette page.

**Construit** : `src/features/account` (le parcours), `src/data/auth` (Supabase Auth),
`src/data/social/account-profile.ts` (le pseudo), `src/domain/account` (les règles),
`supabase/migrations/20261128120000_profile_pseudo.sql` (pas appliquée). Les photos de l'appli
rendue pour le web, à côté de celles de la maquette : `rendu-web/` (`tools/shoot-app.py`). Sur le
web, l'arabe n'est pas en miroir (react-native-web n'a pas de mise en page de droite à gauche) et le
jardin derrière est l'image d'un jardin neuf, pas le jardin 3D de l'accueil. Rien n'a tourné sur
un iPhone.

_Ce qui suit est la maquette telle qu'elle a été présentée._

**Rien n'était construit dans l'appli** : règle du propriétaire, la maquette d'abord. Cette page
prolonge la maquette « wow » validée (`/home/claude/mockups-wow`, écrans 73 et 74) : même monde,
même verre, mêmes couleurs, mêmes polices.

**Pour voir :** ouvrir `index.html` dans Chrome, Safari ou Edge (aucun serveur, aucun Internet).
À gauche, la liste des états, Jour / Nuit, Français / العربية. Les boutons de l'iPhone marchent :
on peut faire tout le parcours au doigt. Les images sont dans `shots/` (393 × 852 points, 2x) :
`shots/fr-jour/`, `shots/fr-nuit/`, `shots/ar-jour/`, `shots/ar-nuit/`, et une planche par
dossier (`00-planche.png`).

## Ce que demande le propriétaire

- Après la présentation, le bouton vert ouvre l'écran d'inscription / connexion : « Continuer avec
  Apple » (noir), « Continuer avec Google », et l'e-mail avec un **mot de passe** (plus de code).
- Les deux modes, « S'inscrire » et « Se connecter ».
- « Mot de passe oublié » : l'e-mail, « Vérifie ta boîte », puis le lien ouvre « Nouveau mot de
  passe » dans l'appli.
- Les erreurs : mauvais mot de passe, e-mail déjà utilisé, mot de passe trop faible, pas de réseau.
- Les chargements.
- Le profil : le prénom, un pseudo unique pour les proches (demande ajoutée le 27 novembre) ; le genre, s'il n'est pas déjà demandé : il ne l'est
  pas dans la présentation (`src/domain/shared/gender.ts`, la question vit sur l'onglet Profil),
  donc il est ici.
- Jour et nuit ; français et arabe (de droite à gauche).

## Le plan de design (avant de dessiner)

**Sujet.** Une personne vient de planter son jardin (fin de la présentation). Le compte n'est pas
une formalité : c'est ce qui garde **ce** jardin et ce qui le montre à ses proches. Donc le jardin
reste là, vivant, au-dessus du verre, avec la graine qui luit au centre de la terre nue.

**Couleurs** (celles de la maquette wow ; une seule nouvelle, le rouge des erreurs) :

| Rôle                  | Jour                    | Nuit                                                   |
| --------------------- | ----------------------- | ------------------------------------------------------ |
| Encre                 | `#1D2A23`               | `#F1EADB`                                              |
| Encre douce           | `#4F5A54`               | `#B8BFBA`                                              |
| Action (bouton plein) | `#1F5C45`               | `#2E7A5B` (libellé blanc) ; `#7FCCA6` pour un mot vert |
| Or (étoile, graine)   | `#8F611A`               | `#D9A441`                                              |
| Verre épais           | `rgba(255,253,248,.86)` | `rgba(30,30,36,.84)`                                   |
| Erreur (nouveau)      | `#A8322A`               | `#FF9C8F`                                              |

**Polices.** Titres : Fraunces demi-gras (français), Amiri gras (arabe, comme les titres arabes
de l'appli, `POLISH-CHECKLIST.md`). Le reste : San Francisco sur l'iPhone ; ici Inter (français)
et IBM Plex Sans Arabic (arabe), qui la remplacent sur cette machine.

**Mise en page.** Une seule surface : un grand panneau de verre posé en bas, rayon 38, marges 8
(celles de la feuille validée). Il grandit avec l'étape ; quand le clavier monte, il va jusque sous
la barre d'état et le bouton principal reste au-dessus du clavier. Texte aligné au début de la
ligne (à gauche en français, à droite en arabe), jamais centré, sauf l'enveloppe de « Vérifie ta
boîte ».

```
┌──────────────────────┐   ┌──────────────────────┐
│ 13:00          ▂▄▆ ▭ │   │ 13:00          ▂▄▆ ▭ │
│        ☀             │   │╭────────────────────╮│
│     ◇ terre nue ◇    │   ││ ‹   [S'inscrire|Se ]││
│    ◇   · graine   ◇  │   ││ Crée ton compte     ││
│╭────────────────────╮│   ││ [ e-mail          ] ││
││ ✶                  ││   ││ [ mot de passe  👁 ] ││
││ Ton jardin est prêt││   ││ ▬▬▬ ▬▬▬ ▭▭▭  Correct ││
││ [  Apple (noir)  ] ││   ││ [ Créer mon compte ]││
││ [  Google        ] ││   │╰────────────────────╯│
││ [  e-mail        ] ││   │┌────────────────────┐│
││ Déjà un compte ?   ││   ││      clavier       ││
││      Plus tard     ││   │└────────────────────┘│
│╰────────────────────╯│   └──────────────────────┘
```

**Principes.**

1. Le jardin est la seule chose forte. Le verre, les boutons et le texte restent calmes.
2. Un écran, une décision. Le titre et le bouton disent seuls où l'on est (ux-writing › PACE).
3. Les erreurs disent ce qui s'est passé et quoi faire, à l'endroit du problème, sans s'excuser.
4. Rien ne se perd : une erreur garde ce qui a été tapé ; « e-mail déjà utilisé » propose de se
   connecter avec la même adresse.
5. Le système d'abord : boutons Apple et Google selon leurs règles, trousseau iCloud (« mot de
   passe fort »), clavier e-mail, champs reconnus par le remplissage automatique.

**Relu contre les tics « générés » (frontend-design).** Pas d'étiquette en capitales au-dessus des
titres, pas de « A · B · C », pas de flèche ajoutée aux boutons, pas de numérotation d'étapes qui
ne sert à rien. Le fond crème et la serif ne sont pas un défaut par défaut ici : c'est l'identité
validée (Fraunces, verre crème) ; l'accent est le vert forêt de la charte, pas une terre cuite.
Ce que j'ai changé après relecture : j'avais prévu une barre « étape 1 sur 3 » en haut du
panneau ; retirée (trois étapes courtes, le titre suffit).

## Les états (23, chacun en 4 versions : fr-jour, fr-nuit, ar-jour, ar-nuit)

| N°  | État                        | Ce qu'on voit                                                                                                                                                                                                      |
| --- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01  | Choisir comment continuer   | « Ton jardin est prêt. » (texte validé), Apple noir (blanc la nuit, règle d'Apple), Google blanc (sombre la nuit, règle de Google), « Continuer avec un e-mail », « Déjà un compte ? Se connecter », « Plus tard » |
| 02  | Apple : chargement          | Au retour de la feuille d'Apple : le bouton Apple tourne, les autres s'effacent                                                                                                                                    |
| 03  | S'inscrire, vide            | Segments « S'inscrire / Se connecter », e-mail, mot de passe avec l'œil, la règle (8 caractères, un chiffre ou un symbole), bouton éteint                                                                          |
| 04  | S'inscrire, saisie          | Clavier levé, « Mot de passe fort » du trousseau iCloud, jauge « Solide », bouton au-dessus du clavier                                                                                                             |
| 05  | Création du compte          | Champs et segments éteints, « Création du compte… » qui tourne                                                                                                                                                     |
| 06  | E-mail déjà utilisé         | Champ en rouge, « Cette adresse a déjà un compte. » et « Se connecter avec cette adresse » (garde l'adresse)                                                                                                       |
| 07  | Mot de passe trop faible    | Jauge rouge « Trop faible », la règle en rouge, bouton éteint                                                                                                                                                      |
| 08  | Se connecter                | « Te revoilà. », « Mot de passe oublié ? » sous le champ                                                                                                                                                           |
| 09  | Connexion en cours          | « Connexion… »                                                                                                                                                                                                     |
| 10  | Mauvais mot de passe        | « L'e-mail ou le mot de passe ne correspond pas. » (voir la note plus bas)                                                                                                                                         |
| 11  | Pas de réseau               | Encadré « Pas de connexion à Internet », ce qui a été tapé est gardé, bouton « Réessayer »                                                                                                                         |
| 12  | Mot de passe oublié         | L'adresse (reprise du formulaire), « Envoyer le lien »                                                                                                                                                             |
| 13  | Envoi du lien               | « Envoi du lien… »                                                                                                                                                                                                 |
| 14  | Vérifie ta boîte            | L'enveloppe scellée de l'étoile dorée, l'adresse, « Ouvrir Mail », « Renvoyer le lien dans 0:45 », les indésirables                                                                                                |
| 15  | Nouveau mot de passe        | Ouvert par le lien (l'appli s'ouvre dessus), clavier levé, jauge, « Enregistrer »                                                                                                                                  |
| 16  | Le lien a expiré            | Enveloppe grise, « Recevoir un nouveau lien », « Retour à la connexion »                                                                                                                                           |
| 17  | Profil : pseudo libre       | Titre « Ce que verront tes proches », l'aperçu (initiale, prénom, `@pseudo`, petit jardin), le prénom et le pseudo dans un même groupe, coche verte, « @omar.b est libre. », la règle, « Continuer » allumé        |
| 18  | Profil : vérification       | Pendant la question au serveur (après une courte pause de frappe) : l'indicateur tourne, « Vérification… », bouton éteint                                                                                          |
| 19  | Profil : pseudo déjà pris   | « @omar est déjà pris. Ceux-ci sont libres : » et trois suggestions qu'on touche (@omar.b, @omar_27, @omar.jardin)                                                                                                 |
| 20  | Profil : caractère interdit | « Le tiret « - » n'est pas permis. Seulement a à z, 0 à 9, « . » ou « _ ». » (vérifié sur le téléphone, sans appel au serveur)                                                                                     |
| 21  | Profil : trop court         | « Encore un caractère : 3 au moins. »                                                                                                                                                                              |
| 22  | Le genre                    | Les mots validés de la carte du Profil (la ligne douce qui dit pourquoi : « Pour s'adresser à toi correctement »), plus un exemple : « Tu t'es arrêté » ou « Tu t'es arrêtée » ; sautée si le genre est déjà connu |
| 23  | Fini                        | Le panneau descend : le jardin, et « Ton jardin est sauvegardé »                                                                                                                                                   |

Parcours : 01 → Apple ou Google → 17 (profil) → 22 (genre) → 23. 01 → e-mail → 03/04 → 05 → 17 →
22 → 23. « Se connecter » → 08 → 23 (le prénom, le pseudo et le genre reviennent avec le compte). « Plus tard » → le
jardin, sans message (le compte anonyme du téléphone continue de garder la progression).

## Ce que le propriétaire doit trancher

1. **« Plus tard »** : gardé (il était dans la feuille validée). Apple refuse les applis qui
   obligent à créer un compte pour une fonction qui n'en a pas besoin (règle 5.1.1 de l'App Store)
   et le téléphone a déjà son compte anonyme. D'accord pour le garder ?
2. **Le genre ici** : il quitte alors la carte du Profil pour ceux qui l'ont donné à l'inscription
   (la carte se cache d'elle-même une fois la réponse donnée). D'accord ?
3. **La règle du mot de passe** : 8 caractères au moins, avec un chiffre ou un symbole. Supabase
   accepte 6 par défaut ; le réglage est dans le tableau de bord (gratuit).
4. **Un écran ou une feuille** : dessiné comme un grand panneau de verre posé sur le jardin, qui
   monte jusqu'en haut quand le clavier sort. Le jardin et la graine restent visibles au-dessus.
5. **L'exemple sous la question du genre** (« Tu t'es arrêté / arrêtée ») : nouveau, à garder ?
6. **Le pseudo en lettres latines seulement** (a à z, 0 à 9, « . », « _ »), aussi pour l'arabe :
   c'est ce qui évite les pseudos qui se ressemblent à l'œil (lettres arabes de même forme, lettres
   latines et cyrilliques identiques) et ce que tapent tous les claviers. Le prénom, lui, s'écrit
   dans n'importe quelle écriture. D'accord ? Pour un prénom arabe, la première proposition de
   pseudo demande une petite translittération (« عمر » → « omar »), sinon le champ part vide.
7. **Changer de pseudo plus tard** : permis dans les réglages ? Avec un délai (par exemple une fois
   par mois) pour qu'un proche ne perde pas la trace ?
8. **Le genre déjà connu** : la présentation ne le demande pas (il vit sur l'onglet Profil). Si la
   personne l'a déjà donné (onglet Profil avant l'inscription, ou compte retrouvé), l'étape 22 est
   sautée et la valeur gardée.

## Notes pour la construction (après le « oui »)

- **« Mauvais mot de passe »** : Supabase répond la même chose pour une adresse inconnue et pour un
  mauvais mot de passe (pour ne pas révéler qui a un compte). Le message dit donc « L'e-mail ou le
  mot de passe ne correspond pas. », pas « Mauvais mot de passe ».
- **« E-mail déjà utilisé »** : à l'inscription, on attache l'e-mail et le mot de passe au compte
  anonyme du téléphone (mêmes proches, même progression, `docs/AUTH-SETUP.md`) ; Supabase refuse
  alors une adresse qui a déjà un compte. C'est cet état.
- **Le lien du mot de passe** ouvre `quranapp://…` (déjà dans les adresses de retour de Supabase)
  et l'appli montre l'état 15. Un lien de Supabase vaut une heure par défaut et ne sert qu'une
  fois : état 16. Le modèle d'e-mail « Reset password » est à écrire en français et en arabe.
- **Le pseudo** : règle vérifiée d'abord sur le téléphone (instantané, aucun appel), puis
  disponibilité demandée au serveur 400 ms après la dernière touche (état 18). Entre la
  vérification et l'enregistrement, quelqu'un peut le prendre : l'enregistrement peut donc encore
  répondre « déjà pris », et l'écran revient à l'état 19. Besoins en données plus bas.
- **Apple ne donne le prénom qu'à la première connexion** : il pré-remplit l'état 17 ; sinon, champ
  vide. Google le donne toujours.
- **Champs** : `textContentType` e-mail, `newPassword` (inscription, déclenche le mot de passe fort
  d'iCloud), `password` (connexion), `givenName` (prénom).
- **Les segments** font 34 points de haut, comme le contrôle d'iOS : l'appli utilisera le contrôle
  du système (zone de toucher élargie).

## Besoins en données (une migration à écrire et à relire ; rien n'est appliqué)

- `public.profiles.pseudo text` : vide au début (comptes existants et comptes anonymes), puis
  obligatoire pour qui a un vrai compte. Gardé en minuscules ; contrôle
  `pseudo ~ '^[a-z][a-z0-9._]{2,19}$'` (3 à 20 caractères, d'abord une lettre).
- Unicité sans tenir compte de la casse : `create unique index profiles_pseudo_lower_key on
public.profiles (lower(pseudo)) where pseudo is not null`.
- Une liste de pseudos réservés (jannatuk, admin, support, moderation…), refusés comme « pris ».
- Une fonction `check_pseudo(p text)` qui répond `available`, `taken`, `invalid` ou `reserved`,
  limitée en nombre d'appels par compte et par minute (comme `search_attempts`), refusée aux
  comptes anonymes ; et une fonction qui propose trois pseudos libres à partir d'une base (état 19)
  pour ne pas multiplier les appels.
- L'enregistrement (`grant update (pseudo)` ou une fonction `set_pseudo`) traduit le refus de
  l'index unique en `pseudo_taken`.
- Plus tard : `pseudo` dans `get_public_profiles` et la recherche des proches par pseudo exact.
- À savoir : dire « libre » ou « pris » révèle qu'un pseudo existe. C'est le propre d'un pseudo
  public ; la limite d'appels empêche d'en faire la liste.
- Déjà là : `display_name` (le prénom, 30 caractères au plus, toute écriture) et `gender`
  (migration `20261126120000_profile_gender.sql`, pas encore appliquée au projet).

## Ce qui est vérifié, et ce qui ne l'est pas

- **Contrôle de finition** (`docs/design/POLISH-CHECKLIST.md`) : `python3 tools/shoot.py` passe
  chaque état des 4 versions par l'outil du dépôt (`tools/design-qa/audit.py`, centrage mesuré
  sur les pixels, troncatures, zones de toucher) et par un contrôle propre à cette maquette : aucun
  texte, bouton, champ ou icône ne chevauche un autre, ne sort de l'écran, ne frôle le bord du
  panneau (8 points au moins) ni ne passe sous le clavier. Résultat : `shots/audit.txt`.
- Défauts trouvés puis corrigés : l'initiale arabe « ع » de l'avatar, 1,1 point trop haute (bande
  des lettres) ; les libellés arabes des boutons 1,8 point trop bas dans la police de remplacement ;
  au profil, le bouton passé sous le clavier (suggestions sur deux lignes, panneau trop haut), le
  libellé et la valeur d'une ligne sur deux lignes de base, la règle arabe dont l'ordre des
  symboles se mélangeait (réécrite avec des mots, plages latines isolées). Corrigés aussi après relecture des images : l'enveloppe qui n'était pas centrée, un
  mot seul en fin de paragraphe, une citation coupée en deux lignes, « Plus tard » qui affichait
  « Ton jardin est sauvegardé ».
- **« À voir »** restants, expliqués : le texte en police système est dessiné ici en Inter et IBM
  Plex Sans Arabic (San Francisco n'existe pas sur cette machine) : sa place exacte se lira sur
  les photos de l'iPhone ; les touches du clavier (dessin d'appoint, pas une pièce de l'appli) ;
  les segments de 34 points (plus haut).
- **Pas vérifié** : rien n'a tourné sur un iPhone. Le flou du verre imite Liquid Glass. Le clavier
  arabe est approché (disposition d'iOS non relevée touche par touche). Les contrastes du texte sur
  le verre n'ont pas été recalculés un par un (même verre et mêmes couleurs que la maquette wow).

## Autocritique (avant de montrer)

Question : est-ce que ça tient à côté d'une appli primée en 2026 ? Ma réponse : oui pour le
parcours et la finition, avec deux réserves.

- Ce qui tient : le jardin planté reste au-dessus de tout (on sait ce que le compte protège), un
  seul verre pour tous les états, les boutons Apple et Google conformes à leurs règles, des erreurs
  à l'endroit du problème qui proposent la suite, rien de ce qui a été tapé ne se perd, l'arabe en
  miroir complet (barre d'état comprise) et mesuré.
- Réserve 1 : l'état « Fini » est sobre (le jardin et un message). Dans l'appli, l'accueil validé
  (maquette wow, écran 01) apparaît à ce moment ; il n'est pas redessiné ici.
- Réserve 2 : les formulaires sont des formulaires. Le moment « signature » reste le jardin
  au-dessus et l'enveloppe scellée de l'étoile ; je n'ai pas ajouté d'effet de plus (règle :
  une seule chose forte).

## Fichiers

- `index.html`, `css/compte.css`, `js/compte.js` : la maquette.
- `img/jardin-jour.jpg`, `img/jardin-nuit.jpg` : le vrai jardin 3D (terre nue), rendu depuis la
  maquette wow par `tools/garden_backdrops.py`.
- `fonts/` : Fraunces, Inter, IBM Plex Sans Arabic, Amiri (toutes sous licence OFL ou équivalente,
  textes à côté).
- `tools/shoot.py` : les photos, les planches et le contrôle.
