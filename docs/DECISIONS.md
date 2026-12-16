# Décisions techniques

Chaque entrée : le choix, la raison, ce qui le ferait changer.

## D1 — Expo SDK 58, une seule base de code

React Native 0.88, iOS 27 et Android. Appareils visés : à partir de l'iPhone X (iOS 16).
_Changerait si_ une fonction native indispensable n'était pas atteignable par module Expo.

## D2 — Domaine en TypeScript pur, dépendances vers l'intérieur

Les règles (progression, jardin, reconnaissance) se testent sans téléphone et survivent à
un changement d'interface ou de stockage. Vérifié par ESLint.

## D3 — Données du Coran en fichiers JSON générés, pas de base SQLite pour le lot 1

Le lot 1 ne fait que lire des pages et des versets : des fichiers JSON découpés et chargés
à la demande suffisent, marchent partout (Expo Go, web, tests) et n'ajoutent aucun module
natif. L'accès passe par `QuranRepository`.
_Changerait si_ on ajoute recherche plein texte, annotations ou traductions multiples :
on implémentera alors la même interface avec SQLite.

## D4 — Moteur 3D du jardin : react-native-filament envisagé, à valider sur appareil

expo-gl exécute les appels graphiques sur le fil JavaScript, risqué sur un iPhone X.
Filament rend sur un fil séparé et lit les fichiers GLB. Tant que le test sur appareil
n'est pas fait, le jardin est décrit par `GardenState` (domaine) et affiché par un
composant remplaçable.

## D5 — Reconnaissance vocale sur l'appareil, moteur derrière une interface

whisper.rn avec un modèle spécialisé Coran. L'audio ne quitte pas le téléphone. La
recherche de versets et le suivi mot à mot sont dans le domaine, indépendants du moteur.

## D6 — Police du mushaf

Amiri Quran (licence OFL) pendant le développement. Les polices QPC du complexe du roi Fahd
demandent une autorisation : à obtenir avant publication. Le choix de police est isolé
dans le système de design.

## D7 — Backend branché plus tard

Le lot 1 fonctionne entièrement hors ligne, sans compte. Supabase arrive au lot 3, derrière
des interfaces de dépôt, avec des règles d'accès par ligne (RLS) dès la première table.

## D8 — Seules les nouvelles pages comptent

Relire une page déjà lue dans la khatma en cours ne compte ni pour l'objectif, ni pour
arroser le jardin, ni pour la série. Décision produit : sinon on entretient son jardin en
relisant toujours la même page. Le lecteur n'enregistre une page qu'après un temps de
lecture minimal (règle précisée avec l'interface).

## D9 — Un jardin par khatma, un badge par khatma terminée

Chaque khatma fait pousser un jardin différent (variante déterministe : thème et graine).
Terminer une khatma donne un badge qui porte la vignette du jardin complet ; la khatma
suivante repart d'une terre nue. Le profil montre les badges et le jardin en cours.

## D10 — L'objectif du jour appartient à l'utilisateur ; le jardin avance au hizb

L'utilisateur fixe librement son objectif quotidien. Le jardin gagne un élément à chaque
hizb terminé ; entre deux hizb, l'élément suivant pousse au fil des pages lues.

## D11 — iOS d'abord, composants natifs, règles d'Apple

L'interface suit les Human Interface Guidelines (édition 2026) et utilise les composants
du système par Expo UI et les onglets natifs. Android suivra sur la même base : chaque
contrôle natif a une variante par défaut. Typographie système (San Francisco, New York),
SF Symbols, Liquid Glass réservé aux éléments flottants.

## D12 — Pas de jardin dessiné en code

Les jardins dessinés en code ont tous été refusés, et le skill SwiftUI Design l'interdit
(principe 4 : un emplacement neutre vaut mieux qu'une mauvaise image). À l'écran, le
jardin passe par un seul composant, `GardenScene`, qui ne reçoit qu'un `GardenState`. Au
lot 1, il affiche un emplacement neutre et l'état en clair. Le vrai jardin sera fait de
modèles 3D ; **leur provenance et leur style restent à décider avec le propriétaire**.

## D13 — Rappels par notifications locales

Aucun serveur : le plan des rappels est calculé sur le téléphone à partir de l'état du
jardin, puis programmé localement. L'autorisation est demandée à la fin du premier
lancement, après explication. Programmation, déclencheurs et toucher d'une notification :
[specs/reminders.md](specs/reminders.md), « Programmation ».

## D14 — Les skills d'abord

Pour l'interface, on suit les skills de design demandés par le propriétaire. On ne s'en
écarte que pour faire mieux, et l'écart est écrit. Règle et registre :
[design/SKILLS.md](design/SKILLS.md).

## D15 — Direction visuelle « L'eau », en attente de choix

Fonds et textes du système, accent bleu d'eau, titres en New York, clair et sombre.
Trois directions sont décrites dans [design/brand-spec.md](design/brand-spec.md) ; le
propriétaire choisit.

## D16 — La progression survit au changement de téléphone et à la réinstallation

Décision du propriétaire. Android : sauvegarde automatique de Google. iOS : le stockage de
l'appli est inclus dans les sauvegardes, et une copie du journal est gardée dans iCloud
pour le cas « supprimer puis réinstaller », que la sauvegarde d'iOS ne couvre pas. Les
comptes (lot 3) prendront le relais entre plateformes. Voir
[specs/backup.md](specs/backup.md).

## D17 — Édition du mushaf : 1441 H

Décision du propriétaire (24 novembre 2026) : l'appli suit la mise en page de l'édition de
1441 H, celle des données actuelles. 25 pages y diffèrent du mushaf de Médine classique ;
elles restent à comparer à un exemplaire imprimé de cette édition avant toute sortie.

## D18 — Compilation dans le cloud, installation par TestFlight

Le propriétaire a un compte développeur Apple et pas de Mac. Les compilations iOS se font
par Expo EAS, l'installation sur son iPhone par TestFlight.

Le moyen de compiler est remplacé par D24 ; l'installation par TestFlight reste.

## D19 — Police du Coran : Hafs du Complexe du roi Fahd, telle quelle

Décision du propriétaire (24 novembre 2026). Le texte uthmani emploie des signes dont le
dessin n'est juste que dans cette police. Elle est gratuite ; le Complexe interdit de la
modifier et de la vendre, et ne dit rien de son intégration dans une appli. On l'intègre
sans la modifier, dans une appli gratuite, avec la mention du Complexe dans les crédits.
Amiri Quran (D6) n'est plus utilisée pour le texte uthmani.

**Remplacée par D53 (27 novembre 2026)** : la police du Complexe n'est plus livrée ; le texte
uthmani s'affiche en Amiri Quran.

## D20 — Rythme du jardin et nouvelle khatma : confirmés

Décisions du propriétaire (24 novembre 2026). Un jour de lecture retire trois jours de
sécheresse : lire un jour sur quatre garde le jardin en vie. La première page lue après
une khatma terminée lance le nouveau jardin, sans confirmation.

## D21 — Texte du Coran : celui du Complexe du roi Fahd, avec sa police

Décision du propriétaire (24 novembre 2026), après comparaison des rendus. Aucune version
de la police ne correspondait exactement au texte d'origine (venu d'un tiers, il différait
du texte du Complexe en 1 120 endroits). On prend donc le texte publié par le Complexe et
sa police dans la **même version** (0.18) : ils correspondent par construction. Ne jamais
mélanger les versions : l'encodage de certains signes a changé de l'une à l'autre.
**Depuis D53**, le texte reste celui du Complexe (0.18), mais sa police n'est plus livrée.

## D22 — Modèles du jardin : packs libres, plantes Quaternius stylisé et architecture Kenney

Décision du propriétaire (24 novembre 2026), après comparaison de rendus : le mélange des
plantes du Stylized Nature MegaKit de Quaternius et de l'architecture des kits de Kenney.
Les deux sont annoncés en CC0 par leurs auteurs. Les copies utilisées pour les essais
viennent de dépôts GitHub tiers : **avant toute sortie, les remplacer par les
téléchargements officiels** et garder la preuve de leur licence. D12 reste vrai : aucun
jardin n'est dessiné en code.

## D23 — Un jardin par niveau

Décisions du propriétaire (24 novembre 2026). Chaque khatma terminée fait passer au niveau
suivant, et chaque niveau a son propre jardin, au style et à l'aménagement totalement
différents. **Le jardin d'un niveau est le même pour tout le monde** : on reconnaît le
niveau de quelqu'un à son jardin. Styles retenus : cour à fontaine, oasis, verger au bord
de l'eau, jardin de montagne, cerisiers en fleurs, pinède et clairière, jardin de nuit,
île sur un lac (huit styles pour sept jardins prévus à la première version : à trancher
sur images). Au-delà du dernier jardin, les jardins reviennent en attendant que des mises
à jour en ajoutent. Le niveau et le jardin sont visibles par les proches par défaut ; un
réglage permet de les cacher.

Conséquence pour le code : la variante du jardin ne dépend plus que du numéro de khatma
(plus de graine propre à l'utilisateur), et chaque jardin a son propre catalogue de 60
éléments.

## D24 — Compilation sur les Mac de GitHub, dépôt public, pas de compte Expo

Décisions du propriétaire (24 novembre 2026).

- **Pas de compte Expo.** Il ne veut pas avoir à gérer ce service : on n'utilise pas la
  compilation dans le cloud d'Expo (EAS). L'appli reste écrite avec Expo (un seul code pour
  iPhone et Android, D1) : c'est l'outil, pas le service.
- **Compilation sur un Mac hébergé par GitHub** (GitHub Actions), comme pour son autre appli,
  DishPlay (`Omazi/dishplay3d`), dont on reprend la méthode et les scripts : signature avec le
  certificat de distribution du compte, envoi par une clé de l'API App Store Connect, valeurs
  rangées dans les secrets GitHub. La clé et le certificat valent pour tout le compte Apple,
  donc pour cette appli aussi ; seuls la fiche de l'appli et son profil lui sont propres.
- **Le dépôt devient public.** Sur un dépôt privé, GitHub refusait de démarrer la moindre
  machine (paiement ou plafond de dépense du compte) ; sur un dépôt public, les machines
  standard sont gratuites. Conséquence : tout ce qui est poussé est lisible par tous. Voir
  `docs/SECURITY.md`, « Dépôt public ».
- **Le déploiement sur TestFlight viendra plus tard**, à son signal. D'ici là, chaque push
  est compilé pour iPhone, sans signature (`docs/BUILD.md`).

## D25 — Prénoms d'exemple

Décision du propriétaire (24 novembre 2026). Partout où l'appli ou ses images montrent des
proches d'exemple (premier lancement, page des proches, captures pour les boutiques), les
prénoms sont **Omar, Mustapha, Sarah et Taghread** (تغريد). Iman et Bilal, utilisés dans
l'ancien prototype, ne le sont plus.

## D26 — Le jardin sèche et revit par étapes, sous les yeux

Exigence du propriétaire (24 novembre 2026), sur l'animation : le dessèchement ne se montre
jamais d'un coup. On voit d'abord l'eau partir, puis les arbres perdre leurs feuilles, et
ainsi de suite jusqu'à la terre morte. À la reprise de la lecture, le jardin revient lui
aussi par étapes, plus vite qu'il n'a séché. Les règles (`specs/garden.md`) le font déjà :
quatorze jours pour mourir, cinq jours de lecture pour revenir d'une terre morte. Ce que
chaque étape doit montrer est écrit dans `specs/garden.md`, « Ce qu'on voit, étape par
étape ».

## D27 — L'écran d'écoute : au niveau de Shazam

Exigence du propriétaire (24 novembre 2026) : il n'a pas aimé le fond de la page de
détection du prototype. L'écran qui reconnaît un passage du Coran doit être aussi beau que
celui de Shazam, qu'il donne comme niveau à atteindre. On ne copie ni son dessin ni sa
marque ; on vise la même force : un seul geste, un écran entier qui écoute, un résultat qui
arrive avec évidence. Les écarts aux règles d'Apple que cela demande s'inscrivent au
registre de `design/SKILLS.md`.

## D28 — On ne présente que ce qu'on juge soi-même premium

Règle du propriétaire (24 novembre 2026), après deux séries d'écrans d'écoute qu'il a
refusées et que nous avions nous-mêmes jugées insuffisantes une fois la question posée.
Tant qu'un design est moche ou seulement correct, on ne le lui montre pas et on ne lui
demande pas son avis : on se corrige d'abord. Le détail est dans `design/SKILLS.md`,
règle 6.

## D29 — L'écran d'écoute en sombre : le même dessin, aux valeurs de nuit

**Validé par le propriétaire le 24 novembre 2026** (« Oui »). Proposition de l'architecte,
montrée après la revue de design indépendante (8, 8, 7, 7, 7 sur 10 ; un premier passage
avait échoué à 6 sur la finition : or trop fort, voile laiteux, points lumineux aux
jointures). La rosace en clair est validée (D27, feuille de route). Sa première version sombre (fond vert
sombre, étoile dorée, forte lueur) n'a pas plu. Deux palettes inventées ensuite, « Encre »
et « Lapis », sont retirées : elles sortaient de la charte.

Le mode sombre n'est pas un second thème à choisir. C'est le même dessin, avec la valeur
de nuit de chacune des quatre couleurs de l'appli (`design/brand-spec.md`, section 3) :
papier `#1B1915`, encre `#EFE8D8`, eau `#5CC8D6` (l'étoile du cœur prend la valeur de
contraste élevé `#8FE0EA`), or `#D9A441`. La lumière reste sur les lignes et grandit avec
la voix ; l'intérieur des cases reste net.

- Pas de réglage d'apparence dans l'appli : l'écran suit le réglage du téléphone
  (`dark-mode.md › Best practices`).
- Chaque couleur a sa valeur claire et sa valeur sombre, qui n'est pas une inversion
  (`dark-mode.md › Dark Mode colors`).
- Les lignes gardent le rang qu'elles ont en clair : l'étoile du cœur d'abord, l'étoile
  extérieure ensuite, l'or en filigrane. Contrastes sur le papier sombre, en silence puis
  avec la voix : cœur 7,70:1 puis 10,46:1 ; étoile extérieure 4,52:1 puis 5,89:1 ; or
  2,67:1 puis 3,25:1. L'or est un ornement, pas une information : en clair il est à
  1,9:1. Titre 14,38:1 ; bord du bouton « Arrêter » 3,13:1 (`accessibility.md › Vision`).
- En silence, un pétale discret part toutes les deux secondes environ : l'écran dit qu'il
  écoute même quand personne ne récite. Avec « réduire les animations », il ne part pas.
- Reste à faire en natif (revue de design) : une branche « augmenter le contraste » avec
  les valeurs prévues par la charte (`#8FE0EA`, `#EBC272`) ; avec « réduire les
  animations », aucun pétale ne grandit, la voix n'agit que sur la lumière des lignes.

## D30 — L'envoi sur TestFlight part du dépôt DishPlay

Décision du propriétaire, 24 novembre 2026. Il veut installer l'appli depuis TestFlight sans
avoir à retrouver sa clé Apple. Cette clé est déjà enregistrée dans le dépôt
`Omazi/dishplay3d`, et GitHub ne permet pas de copier un secret d'un dépôt à l'autre. À la
question « je peux faire partir l'envoi depuis le dépôt DishPlay ? », il a répondu : « Oui,
si tu me garantis que rien ne va être mélangé, cassé. »

Ce qui lui a été garanti, et qui borne donc ce qu'on a le droit de faire :

- aucun fichier existant de DishPlay n'est modifié ; un seul fichier y est ajouté, qui
  appelle le script de ce dépôt-ci ;
- l'appli Coran a son identifiant et sa fiche ; ses versions ne peuvent pas arriver dans
  celle de DishPlay ;
- aucun certificat n'est créé ni supprimé ;
- l'ajout ne déclenche aucun envoi ni aucune vérification de DishPlay (le fichier se pousse
  avec `[skip ci]` : voir `TESTFLIGHT.md`) ;
- retirer ce fichier ramène à l'état d'avant.

Ce qui ne lui a pas été garanti : que cela marche du premier coup.

Ce que la relecture de sécurité du 24 novembre 2026 a ajouté, et qu'il doit savoir : le
fichier de DishPlay suit la branche `main` de ce dépôt-ci. Qui peut écrire sur cette branche
décide donc de ce qui tournera avec la clé Apple au prochain lancement. Le figer sur un
commit demanderait de modifier DishPlay à chaque version de l'appli Coran ; ce n'est pas le
choix retenu. Les réglages qui ferment cette porte sont listés dans `SECURITY.md`.

D24 reste vrai pour le reste (pas de compte Expo, compilation sur les Mac de GitHub). Détail :
`TESTFLIGHT.md`.

## D31 — Le nom de l'appli : Jannatuk (جنتك)

Décision du propriétaire, 24 novembre 2026, après une longue recherche (« Utilise le »).
جنتك veut dire « ton jardin » : en arabe, le même mot, _janna_, désigne le jardin et le
Paradis. C'est le jardin de l'appli, celui qui pousse hizb après hizb. Comme tout contenu
religieux, ce sens reste à faire confirmer par une personne qualifiée.

- **Vérifié** (recherche sur le web, 24 novembre 2026) : aucune appli de l'App Store portant
  exactement ce nom n'a été trouvée.
- **Risque connu, accepté par le propriétaire** : trois applis ont un nom voisin (« Jannaty »,
  « Jannati - جنَّتْي », « جنتي: القران الكريم »). Apple peut refuser un nom trop proche d'un
  autre.
- **Pas vérifié** : que le nom est libre auprès d'Apple (seul le formulaire d'App Store Connect
  le dit) ; qu'aucune marque déposée ne porte ce nom.

Ce qui porte le nom : le nom affiché de l'appli (`app.json`), les textes (`appName` : Jannatuk
en français et en anglais, جنتك en arabe), le libellé de l'identifiant chez Apple. Sur l'écran
d'accueil du téléphone, le nom est « Jannatuk » dans toutes les langues pour l'instant.

Ce qui ne le porte pas, exprès : l'identifiant `com.omazi.quran`, le nom du dépôt, le `slug`
et le schéma de lien (`quranapp`). Ils sont neutres, personne ne les voit, et ils survivent
ainsi à un changement de nom.
_Changerait si_ Apple refuse le nom : on en choisit un autre, seul le nom affiché bouge.

## D32 — La langue : celle du téléphone, modifiable dans les réglages

Décision du propriétaire, 24 novembre 2026, après la première installation. L'appli ne
demande pas la langue au premier lancement : elle prend celle du téléphone (français,
anglais ou arabe ; à défaut, la langue de repli de l'appli). La personne peut en changer
ensuite depuis les réglages de l'appli.

## D33 — Comptes et proches : d'abord sur de fausses données

Décision du propriétaire, 24 novembre 2026 : il créera le projet Supabase plus tard. En
attendant, l'inscription et les proches fonctionnent sur de fausses données, et tout ce qui
ne dépend pas du serveur est prêt : les modèles, les règles, les interfaces, les tables et
leurs règles d'accès. Détail : `specs/social.md`. Le jour où le serveur existe, on écrit une
seconde mise en œuvre des mêmes interfaces ; aucun écran ne change.
_Changerait si_ le propriétaire choisit un autre serveur que Supabase : seules les tables et
cette seconde mise en œuvre seraient à refaire.

## D34 — Après la première installation : l'ordre du travail

Le 24 novembre 2026, le propriétaire a installé la première version par TestFlight et l'a
jugée vide : pas de Coran, pas de jardin, pas d'écoute, pas d'inscription ni de proches. Il
a demandé que tout avance en parallèle. Ordre de ce qui lui sera montré : le lecteur du
Coran (`specs/reader.md`), le jardin en images dans le premier lancement et l'accueil,
l'écran d'écoute (`specs/listening.md`), puis l'inscription et les proches
(`specs/social.md`). Aucune nouvelle version ne lui est envoyée avant qu'un écran complet
ait passé la revue de design (D28).

## D35 — Le jardin en images calculées à l'avance, en attendant le moteur 3D

> **Révisé par D39 (25 novembre 2026)** : le jardin sera en vraie 3D, qu'on peut faire tourner
> (D4) ; ces images ne servent plus qu'aux vignettes et de repli.

Décidé par l'architecte le 24 novembre 2026, pour répondre à la demande du propriétaire
(« mets le jardin comme il doit ressembler ») sans attendre l'essai du moteur 3D sur
téléphone (D4), qui n'a pas eu lieu. Le jardin du niveau 1 est rendu hors de l'appli avec
les modèles choisis (D22), sous une seule caméra : une image par nombre d'éléments et par
état du feuillage, l'eau à part. `GardenScene` choisit l'image d'après le `GardenState`
(`specs/garden-pictures.md`).

Ce que cela donne : le jardin se voit, il pousse élément par élément, il sèche et revit par
étapes (D26). Ce que cela ne donne pas : faire tourner le jardin, visiter en 3D celui d'un
proche, les jardins des autres niveaux (D23). **À dire au propriétaire.**

Licence des modèles, lue le 24 novembre 2026 sur les pages des auteurs : Quaternius,
« Ultimate Stylized Nature Pack », CC0 (quaternius.com/packs/ultimatestylizednature.html) ;
Kenney, CC0 (fichier de licence du kit). Les fichiers utilisés viennent de miroirs GitHub,
pas des sites des auteurs, que cette machine ne peut pas joindre : à retélécharger à la
source avant une publication sur l'App Store.
Précisions du 25 novembre 2026 (architecte, après la revue de design) : un élément
n'apparaît que lorsque son hizb est terminé (plus d'image à moitié transparente : elle
faisait un fantôme) ; à la reprise, l'eau revient d'abord, puis les feuilles, puis les
éléments ; les images sont recoupées à la même boîte (`specs/garden-pictures.md`). La terre
morte reste une terre morte.
_Changerait si_ le moteur 3D est validé sur téléphone : `GardenScene` est le seul composant
à remplacer.

## D36 — Trois façons d'ajouter un proche ; groupes ouverts aux noms et aux pages

Décision du propriétaire, 25 novembre 2026, sur les points laissés ouverts par `specs/social.md`.

1. **Ajouter un proche de trois façons** : le code d'invitation (existait), la **recherche par
   nom** et le **scan d'un QR code**. Le QR porte le code sous forme de lien
   `quranapp://invite/<CODE>` (le schéma `quranapp` est celui d'`app.json`) : le scanner revient à
   taper le code, avec les mêmes règles (règle 6). La recherche est la règle 11.
2. **Groupes : tout membre voit les noms et les pages de tous les membres** (le classement, règle 9),
   amis ou non. Accepté tel que la spec l'écrit.
3. **Ajouter quelqu'un à un groupe ne demande pas son accord.** Accepté tel que la spec l'écrit
   (règle 8) ; la personne peut partir à tout moment.

Recherche et vie privée. Le principe est « le moins de données possible » (`docs/SECURITY.md`) : un
résultat de recherche ne montre que le **nom** et la **relation** (ami, demande envoyée ou reçue,
rien), jamais le jardin, le niveau ni une date. Un inconnu pouvait déjà lire un nom, mais **en
connaissant l'identifiant** (`get_public_profiles`, un `uuid` aléatoire que l'on n'obtient que par
un groupe, un code ou une demande). La recherche change cela : un nom devient **trouvable sans
identifiant**, par les premières lettres. C'est donc une exposition nouvelle, pas seulement un
usage de l'ancienne ; elle est bornée : 2 caractères au moins, début de mot seulement, 20
résultats, 30 recherches par minute et par compte, jamais soi-même ni une personne bloquée dans un
sens ou dans l'autre. Reste le moissonnage lent par des comptes jetables : la limite de création
de comptes de Supabase est à régler (non vérifié).

**Réglage « Être trouvé par mon nom » : pas pour l'instant.** Le propriétaire a jugé qu'il n'est
pas nécessaire (25 novembre 2026). Option pour plus tard : une colonne `profiles.discoverable`
(vrai par défaut) et un filtre dans `search_profiles` qui cache un inconnu mais pas un ami ni une
demande en attente ; le code et le QR fonctionneraient toujours. Sans ce réglage, toute personne
dont le nom correspond est trouvable (hors blocages) : c'est l'exposition décrite ci-dessus.

## D37 — Les compteurs de lecture : hasanat, versets, mots, temps passé

Demande du propriétaire, 25 novembre 2026 (le compteur de hasanat, dès le 24) : afficher le
nombre de hasanat, de versets lus, de mots lus et le temps passé dans l'appli, **pour le
prochain déploiement**, dans une section remarquable, joliment présentée. Les proches voient,
sur le profil de l'autre, ses mots lus, ses versets lus et ses hasanat.

Ce qui est décidé (détail : `specs/stats.md`) :

- Tout se déduit du journal de lecture et des données du mushaf : rien n'est saisi à la main.
  Relire dans la même khatma ne compte pas (D8) ; relire dans une khatma suivante compte.
- Un verset compte quand tous ses mots sont sur des pages lues de la même khatma.
- Les **hasanat sont une estimation** : lettres lues × 10, d'après le hadith rapporté par
  Ibn Mas'ûd (Sunan at-Tirmidhî n° 2910). L'écran le dit toujours, avec la source, et dit
  qu'Allah seul connaît la récompense.
- La règle des lettres (module `domain/stats`, fichier `letters.ts`) compte les lettres
  **écrites** dans le texte uthmani de l'appli, sans les voyelles, la shadda, l'alif suscrit ni
  les petites lettres. Avec les données actuelles : 77 430 mots, 325 882 lettres, 6 236 versets
  pour une khatma complète.
- Le temps passé (dans l'appli, et dans le lecteur) est compté au premier plan, par jour
  local, dans le magasin ; il est sauvegardé avec la progression. Il n'est pas publié aux
  proches.

**À faire valider par une personne qualifiée avant le déploiement** : la règle des lettres (les
savants comptent de plusieurs façons : alif suscrit, shadda, hamza sur tatweel), le facteur dix
et la formulation de l'écran. Tant que ce n'est pas validé, l'écran garde le mot « estimation ».
_Changerait si_ la personne qualifiée retient une autre règle : seul `letters.ts` change, avec
ses tests ; les totaux de contrôle sont alors à relire.

## D38 — L'icône de l'appli : le nom en calligraphie, dont le trait finit en feuille

Proposée le 25 novembre 2026 (développeur d'interface). Version 6. **Le choix final revient au
propriétaire.**

Historique court : version 1, le plan du jardin (une fleur autour de l'étoile générique) ; 2, la
parcelle en vectoriel (une puce électronique) ; 3 et 4, l'arbre sur une île en 3D (une icône de jeu
mobile) ; 5, l'arbre au bord d'un ruisseau en rendu 3D (un brocoli d'un coup d'œil, l'éclairage dans
l'image). Toutes écartées en revue de design. Pour la version 6, le propriétaire a choisi la
direction : le mot جنتك en calligraphie, d'où sort une pousse ou de l'eau, propre à l'appli.

Ce que montre l'icône : جنتك en nastaliq (police Gulzar, licence OFL), blanc sur une eau profonde.
Le long trait du kaf traverse l'icône et finit en feuille verte ; les points des lettres sont de
l'eau. Le mot fait pousser le jardin. Détail, couleurs, couches, pistes écartées :
`design/brand-spec.md`, « Icône ».

- **Fichiers** : `assets/expo.icon` (format Icon Composer : fond en dégradé clair et sombre, trois
  couches PNG d'une couleur, tirées des formes vectorielles (actool de Xcode 26.6 plantait sur des couches SVG), feuille, eau, mot ; déjà désigné par `ios.icon`),
  `assets/images/icon.png` (1024, opaque, coins carrés), les trois couches Android, `favicon.png`,
  `splash-icon.png`. Tous sortent de `tools/app-icon/make_icon.py`, à l'identique d'une fois sur
  l'autre, à partir des contours du mot, `tools/app-icon/word.svg` (HarfBuzz et fontTools,
  `make_icon.py --outline`). La couleur de secours de l'icône Android (`app.json`) devient
  l'`accent`, `#0E6B78`. La version 5 et sa scène 3D restent dans l'historique git (commit
  `c3e0467`).
- **Écran de lancement** : inchangé, une couleur unie, sans logo (`launching.md › Launch screens`).
  Depuis le 25 novembre 2026 (demande du propriétaire, écart 115) : la couleur unie reste l'écran natif,
  puis la marque s'anime par-dessus (`src/features/launch`) avant de se fondre dans le premier écran.
- **Licences** : Gulzar, SIL Open Font License 1.1, qui permet tout usage, commercial compris ; la
  police n'est ni dans le dépôt ni dans l'appli, seuls les contours du mot y sont. Avis complet :
  `tools/app-icon/NOTICE.txt`. Outils non livrés : uharfbuzz (Apache-2.0), fontTools (MIT),
  rsvg-convert (LGPL, lancé comme programme à part), Pillow, numpy.
- **Vérifié** : aperçus à 1024, 180, 60 et 29 pixels, apparences claire et sombre, écrans
  d'accueil, approximations du teinté et du transparent, masques Android (rond, monochrome) ;
  silhouettes d'une seule teinte relues pour les lectures parasites (lettre en trop, flamme) ; deux
  exécutions de l'outil donnent les mêmes fichiers ; `icon.json` valide selon un schéma non
  officiel du format ; `npx expo config` lit l'icône et `npx expo prebuild` (copie temporaire)
  copie le paquet `expo.icon` et ses couches SVG dans le projet iOS et produit les icônes Android.
- **Pas vérifié** : le rendu réel d'iOS 26 (verre, reflets, versions teintée et transparente
  calculées par le système) et la lecture des couches SVG par Icon Composer et `actool` ; il faut
  un Mac ou un iPhone (D24). À regarder sur la prochaine version TestFlight.
- **À faire confirmer par une personne qualifiée** (calligraphe ou lecteur arabe exigeant) : que le
  mot se lit bien جنتك ; que le kaf final à la manière persane (ک, sans son petit signe intérieur),
  forme ordinaire du nastaliq, convient pour un mot arabe ; que la feuille sur la fin du trait ne
  gêne pas. Comme le nom lui-même (D31).
- **Risques connus** : du texte dans une icône, ce qu'Apple déconseille hors marque
  (`app-icons.md › Design` ; écart 51 de `design/SKILLS.md`) ; un lecteur non arabophone y voit un
  signe calligraphique et une feuille, pas un mot.
- **Choix du propriétaire (25 novembre 2026)** : le kaf final arabe (ك), avec son petit signe
  intérieur, la « sharta » du nastaliq, prise dans Noto Nastaliq Urdu (OFL), dont la propre mise en
  forme l'ajoute au kaf final d'un texte arabe ; les lettres de Gulzar restent les mêmes. Et le fond
  d'eau profonde en apparence par défaut (il a préféré celui de l'apparence sombre), l'apparence
  sombre d'un cran plus profonde ; couleur de repli Android `#0B3C44`. Contours dans
  `tools/app-icon/word-arabic.svg`, provenance dans `NOTICE.txt` ; réglages `KAF` et `FIELD_STYLE`
  en tête de `make_icon.py`.

_Changerait si_ le propriétaire préfère une autre écriture ou une autre couleur, ou si le rendu sur
iPhone déçoit : les réglages sont en tête de `make_icon.py`, et on relance l'outil.

## D39 — Les maquettes validées sont la référence visuelle

Décidé par le propriétaire le 25 novembre 2026. Les maquettes validées de `docs/design/`
(`accueil.png`, `soif.png`, `mort.png`, `nouveau.png`, `khatm.png`, `mushaf.png`, `visite.png`,
`bienvenue.png`, `voix.png`) font foi pour l'apparence. Les skills de design restent la méthode
(accessibilité, Dynamic Type, VoiceOver, cibles de 44 points, arabe en miroir, mouvement réduit) ;
quand une maquette contredit une règle d'Apple ou la charte, la maquette l'emporte, et l'écart est
inscrit dans `design/SKILLS.md` pour que le propriétaire tranche au cas par cas.

Décisions qui en découlent :

- **Couleur d'action : vert forêt `#1F5C45`** dans toute l'appli (boutons pleins, capsules, micro
  du lecteur, bouton proéminent du système, onglet choisi, liens). La nuit, un seul vert pour tout
  bouton plein, `#2E7A5B` avec un libellé blanc (5,18:1) ; les mots et symboles verts la nuit
  prennent `#7FCCA6`. Le bleu d'eau ne sert plus qu'à ce qui veut dire « eau » (arrosage, anneau,
  goutte).
- **Titres en Fraunces** (demi-gras, embarquée, licence OFL, `assets/fonts`), comme sur les
  maquettes. New York ne reste qu'au titre de l'écran d'écoute.
- **Nuit « crépuscule »** : un ciel sombre et chaud, des cartes sombres et chaudes ; les maquettes
  n'ont pas de version sombre, les valeurs sont dérivées et mesurées (4,5:1 pour le texte).
- **Cartes blanches arrondies avec l'ombre douce des maquettes** (de jour), **boutons en capsule
  dessinés** : on revient sur les « écarts corrigés » qui les avaient retirés.
- **Les pièces du système restent là où elles ne changent pas l'apparence** : barre d'onglets,
  barres de navigation, menus, feuilles d'action, interrupteurs, champs de texte, sélecteurs.
- **L'écran de reconnaissance de l'écoute garde la rosace validée** (D27, D29) : il n'est pas
  redessiné.
- **Un seul système de design** (25 novembre 2026, architecte, en application de cette règle) : une
  palette unique (`palette` dans `src/ui/tokens.ts`) au lieu de quatre (accueil, lecteur, Proches,
  suivi de la voix) ; un rôle, une valeur. Les composants partagés de `src/ui` (`Card`,
  `ActionButton`, `Avatar`, `DottedProgress`, `ProgressRing`, `SectionHeader`) servent à tous les
  onglets ; l'onglet Proches n'a plus de kit à lui pour ces pièces.
- **Écran de lancement : la marque calligraphique** (`assets/images/splash-mark.png`, tirée des
  couches de l'icône) sur l'eau profonde `#0B3C44`, `#072C33` en sombre. Demande du propriétaire,
  contre `launching.md › Launch screens` (pas de marque sur l'écran de lancement) : écart 115.
  Remplace la ligne « Écran de lancement » de D38. Depuis, l'écran natif est de couleur unie et la
  marque s'anime par-dessus (`src/features/launch`) ; ses couleurs sont les rôles `launch…` de la
  palette.
- **Le jardin sera en vraie 3D et pourra tourner** (pincer, glisser), comme décidé au départ (D4).
  Un autre agent le construit. Les images calculées à l'avance de D35 ne servent plus qu'aux
  vignettes (cartes des proches, « Jardins voisins ») et de repli quand la 3D n'est pas disponible.

_Changerait si_ le propriétaire valide de nouvelles maquettes, ou tranche autrement un des écarts
inscrits dans le registre.

## D40 — Le jardin en vraie 3D : expo-gl et three.js, un modèle cuit à l'avance

Exigence du propriétaire (25 novembre 2026) : « Le jardin on avait dit 3D et donc on doit pouvoir
le tourner », comme sur `design/visite.png` (« Glisse pour tourner, pince pour zoomer »). Proposé
par le développeur d'interface le 25 novembre 2026 ; remplace D35 pour le grand jardin de
l'accueil et la page d'un proche. Les images de D35 restent pour les vignettes (cartes des
proches, jardins voisins, profil, premier lancement, khatma terminée) et comme repli.

**Le moteur : expo-gl 58 et three.js 0.187, pas react-native-filament (D4).** Ce qui a été
vérifié le 25 novembre 2026 :

- react-native-filament 1.11.0 (MIT, dernière version du 27 mai 2026) : 343 Mo une fois
  installé ; demande un second moteur de worklets (`react-native-worklets-core`) à côté de celui
  de l'appli ; tickets ouverts sur Expo et la nouvelle architecture (plantage NSException avec
  Expo 54, module `Worklets` introuvable, chemins `file://` mal lus sur iOS) ; le dessèchement
  des plantes demanderait une matière Filament compilée hors ligne (`matc`) ; et rien ne s'en voit
  sur Linux, donc rien ne se vérifie ici.
- expo-gl 58.0.4 (MIT, version choisie par `npx expo install` pour le SDK 58) ; three 0.187.0
  (MIT), la version qui a rendu les images : mêmes matières, même ombre, même dessèchement, donc
  au repos le jardin 3D est l'image. Le rendu web d'expo-gl se photographie dans Chromium sans
  écran : tout ce qui suit a été regardé.
- La crainte de D4 (expo-gl dessine sur le fil JavaScript) est réduite, pas supprimée : on ne
  dessine que quand quelque chose bouge (geste, glissement, nouvelle étape ; zéro image en 3 s
  d'immobilité, mesuré) ; peu de dessins (43 pour le jardin au hizb 24, 74 pour le jardin
  complet, contre 1 par modèle placé sans fusion) ; les ombres ne sont recalculées qu'au
  changement d'étape (le soleil ne bouge pas avec la caméra) ; three.js n'est chargé qu'avec le
  premier contexte GL.

**Le modèle : cuit à l'avance, un seul fichier.** `tools/garden-3d` exécute le constructeur des
images (`garden.js`) pour les 732 étapes du jardin (60 éléments, 3 niveaux d'eau, 4 états du
feuillage) et note chaque morceau avec les étapes où il paraît ; les morceaux sont fusionnés par
matière (23 maillages) ou dessinés par instances quand un modèle revient (53 maillages : arbres,
fleurs, herbes, murs). Le fichier, `assets/models/garden/level-1/garden.glb`, est un GLB standard
(positions quantifiées, instances `EXT_mesh_gpu_instancing`), avec les textures en pixels bruts :
le téléphone ne décode aucune image et ne lit aucun FBX ; l'appli lit le fichier sans chargeur
glTF ni `TextDecoder` (`garden3d/glb.ts`). Montrer une étape, c'est choisir des plages de
triangles et des instances. 82 600 triangles stockés, 236 000 dessinés pour le jardin complet.

**Poids.** Le modèle : 4,9 Mo (dont 2,1 Mo de textures), 1,65 Mo compressé (gzip -9, ordre de
grandeur du paquet de l'appli). three.js : environ 0,7 Mo de JavaScript minifié. Les images de D35
(21 Mo) restent.

**Ce que fait le jardin** (`GardenView3D`, `specs/garden-pictures.md` pour l'étape montrée) :
même cadrage que les images par défaut ; glisser tourne autour de l'axe vertical, le bord du
jardin sous le doigt, avec élan qui ralentit comme une liste et qu'un toucher arrête ; une
légère inclinaison bornée (22° à 58°, le cadre s'élargit pour garder tout le jardin) ; pincer
zoome de 1 à 2,5 autour des doigts ; toucher deux fois zoome, ou revient à la vue de départ ;
« réduire les animations » : pas d'élan ni de glissement ; VoiceOver : une seule image, décrite
comme avant, avec trois actions (tourner à gauche, à droite, revenir) ; une consigne au premier
usage, retirée pour de bon dès le premier geste. Tant que le modèle charge, ou si le GL échoue,
l'image reste : jamais de cadre vide.

**Vérifié** : tests (lecture du fichier livré, étapes montrées, caméra, gestes et glissements
avec une horloge de test, repli sur l'image) ; export web regardé dans Chromium (accueil et page
d'un proche, angle par défaut, tourné de 90°, incliné, zoomé, fané, mourant, terre morte, clair
et sombre) ; comparaison à l'image de la même étape : contours superposés, écart moyen de 5 sur
255 pour les états secs (textures réduites, tachetures de la terre) ; `npx expo export --platform
ios` contient le GLB.

**Pas vérifié** : la fluidité et la mémoire sur un iPhone (aucun iPhone ni Mac ici, D24) ; les
textures téléversées par expo-gl en `Uint8Array`, les ombres (textures de profondeur de WebGL 2)
et la transparence du fond sur iOS ; Android. expo-gl dessine à la définition native de l'écran
(3x sur iPhone) : la limite de densité ne s'applique qu'au web. Si l'iPhone peine, réglages
dans l'ordre : `light.shadow.mapSize`, puis les ombres, puis `msaaSamples` du `GLView`.

**Licences** : expo-gl, three, expo-asset, expo-file-system : MIT (`NOTICE.txt`). Modèles :
Quaternius et Kenney, CC0, pris sur des miroirs GitHub : **à retélécharger chez les auteurs et à
recuire avant l'App Store** (`assets/models/garden/NOTICE.txt`, comme D22 et D35).

_Changerait si_ le premier essai sur iPhone est saccadé : le modèle cuit reste valable (GLB
standard) pour un autre moteur, Filament compris ; seuls `garden-three.ts` et
`garden-renderer.ts` changent.

## D41 — Lecture en défilement vertical, deux écritures

Décision du propriétaire (25 novembre 2026). Le Coran ne s'affiche plus comme un livre : pas de
pages qu'on tourne, pas de cadre doré. Le lecteur est **un défilement vertical continu** du
texte, et il propose **deux écritures**, « Uthmani | Simple », comme la barre du bas de la
maquette `mushaf.png`. Détail : `specs/reader.md`, sections 2, 3 et 9.

- **Le modèle des 604 pages ne change pas.** Le défilement est fait d'une section par page du
  mushaf ; une page commence toujours par un nouveau verset dans l'édition de l'appli (vérifié
  pour les 604 pages), donc une section contient exactement les versets de sa page. Khatma,
  jardin, hizb et statistiques (D37) comptent les mêmes pages.
- **Compter une page** : sa section a été à l'écran le temps que la page demande, en tout (temps
  partagé entre les sections visibles selon leur place), sa première et sa dernière ligne ont été
  vues, et rien ne compte pendant qu'on lance le texte (plus de 1,5 écran par seconde). Une seule
  fois ; la khatma décide du reste (D8). La pastille vient quand le temps est atteint, sans attendre de
  quitter la page. Seuils : jugement, **à confirmer par le propriétaire** sur un iPhone.
- **Suite du 25 novembre 2026 (propriétaire)** : le temps demandé suit la page, 0,2 s par mot
  de la page du mushaf, 8 s au moins (`requiredReadingSeconds`, module khatma ; page médiane
  ≈ 26 s) ; il **s'additionne** d'un passage à l'autre, en quittant le lecteur et en revenant
  (gardé en mémoire tant que l'appli tourne, pas sur l'appareil) ; une **ligne d'eau** discrète
  sous le titre montre qu'une page est en train de compter, puis une goutte « cette page
  comptera » ; l'écran **reste allumé** dans le lecteur (`expo-keep-awake`, MIT, version
  choisie par `npx expo install`), rendu à la veille en arrière-plan et en quittant le lecteur.
- **Micro vert = suivi de la récitation** (propriétaire, 25 novembre 2026) : dans le lecteur, depuis
  le verset à la ligne de lecture, avec le vrai moteur (D42) ; mot récité en or, mot à relire en
  rouge sur rose, défilement qui garde la ligne courante à la ligne de lecture, barre verte de
  voix.png ; une page suivie en entière par la voix compte comme lue (une fois, règles D8).
  L'écran d'essai `/voice-follow` est retiré : son adresse ouvre le lecteur en suivi. La
  reconnaissance de passage s'ouvre depuis l'onglet Coran (bouton à côté du titre).
- **Écriture uthmani** : texte et police du Complexe, version 0.18 (D19, D21), inchangés. Police
  remplacée par Amiri Quran depuis D53.
- **Écriture simple** : la colonne `aya_text_emlaey` du **même fichier** du Complexe
  (`hafsData_v18.json`, déjà dans `tools/quran-data/sources`, même empreinte), copiée sans aucun
  changement dans `assets/data/verses/imlaei.json` : 6 236 versets, 77 491 mots, empreinte
  SHA-256 du texte canonique `177f2aeabdbde65193126fc402af2700cc81df7288eae9869e469a31dc493d6a`,
  vérifiée par `data:verify` et les tests. Licence : celle des données uthmani du même fichier,
  déjà acceptée par D19 et D21 (aucune clause de partage à l'identique, d'usage non commercial ni
  GPL). Police : Amiri Regular, SIL Open Font License 1.1, d'un paquet déjà livré
  (`@expo-google-fonts/amiri`) ; aucune dépendance nouvelle.
- **Ce texte n'a pas de voyelles.** Le Complexe le publie « pour la recherche » (notes de version
  du fichier). Écartées : Tanzil « Simple » (voyellé, CC BY 3.0 en copie conforme, mais la FAQ de
  tanzil.net le dit « for non-commercial purposes », et le site est inaccessible ici pour relire
  ses conditions), le fichier `ara-quransimple.json` des jeux d'essai (origine inconnue), les
  données de quran.com et de Tarteel QUL (conditions non lisibles ici). **Décision du
  propriétaire** (25 novembre 2026, sur la question posée) : garder l'écriture simple telle
  qu'elle est livrée, le texte imlâ'î du Complexe, sans voyelles.
- **Taille du texte** : elle suit Dynamic Type, multipliée par un réglage du lecteur à cinq crans
  (écart 110). Le zoom de la page (écart 34) est retiré.
- **Mémorisé** : l'écriture et la taille (`settings.readerScript`, `settings.readerTextSize`,
  document de stockage version 6, migration de la version 5) ; la page de reprise reste
  `lastOpenedPage`, à la page près.
- **Liste** : `FlatList` de React Native (pas de dépendance nouvelle ; FlashList, licence MIT,
  demanderait l'accord de l'architecte et n'est pas nécessaire tant qu'un iPhone X défile bien).

_Changerait si_ le propriétaire préfère une écriture simple voyellée (il faut alors une source dont
la licence passe sa règle), une reprise au verset près, ou si le défilement n'est pas fluide sur un
iPhone X (FlashList, avec l'accord de l'architecte).

## D42 — La voix reconnue sur l'iPhone : Whisper tiny spécialisé Coran, dans l'appli

Décidé le 25 novembre 2026 (développeur, branche `work/voice-engine`), dans le cadre de D5. Le
micro du lecteur ne faisait rien dans TestFlight : seul le moteur simulé existait, et il est
retiré des versions publiées. Le vrai moteur est maintenant derrière la même interface
(`SpeechEngine`) ; les écrans n'ont pas changé.

**Le moteur** : whisper.rn 0.7.4 (MIT ; whisper.cpp 1.9.3, Metal sur iPhone, module « Turbo »
compatible nouvelle architecture, sans plugin Expo propre) avec le modèle
`tarteel-ai/whisper-tiny-ar-quran` (Tarteel, Whisper tiny affiné sur la récitation du Coran,
Apache-2.0), converti en GGML et quantifié q8_0 : **43,5 Mo**. Le micro est un module local de
l'appli (`modules/voice-capture`, Swift, AVAudioEngine converti en 16 kHz) : whisper.rn 0.7 n'a
plus d'enregistrement intégré, et le module « audio-pcm-stream » qu'il propose est un module de
l'ancien pont de React Native (cible iOS 8). Le côté JavaScript est `src/data/speech` : la voix
découpée en phrases par son niveau, chaque phrase relue toutes les 1,2 s, un mot donné quand deux
lectures de suite s'accordent (le reste à la pause), jamais de silence donné à Whisper (il écrit
des mots sur du silence : mesuré, un mot inventé sur un enregistrement muet).

**Pourquoi tiny et pas base** : sur le même enregistrement (36:1–5, 28,6 s), tiny et base
(`whisper-base-ar-quran`, q5_1, 59,7 Mo) écrivent le même texte, base avec une faute de plus
(« يسسس ») ; l'encodeur de base est environ 4 fois plus lent (11,9 s contre 3,2 s ici). Le temps
compte plus : la récitation doit avancer pendant qu'on lit.

**Pourquoi pas la reconnaissance d'Apple** (`SFSpeechRecognizer`, arabe sur l'appareil) : modèle
généraliste d'arabe moderne, pas de mesure possible ici sans iPhone ; le modèle affiné sur le
Coran était l'hypothèse de D5 et les mesures ci-dessous la soutiennent. Autre piste vue et non
retenue : les moteurs Zipformer/ONNX récents (paquets 0.1 sur npm, licences de modèles à
vérifier) ; à regarder si Whisper déçoit sur l'iPhone.

**Livraison du modèle : dans l'appli, pas téléchargé au premier usage.** 43,5 Mo laissent l'appli
bien sous la limite de téléchargement en données mobiles (200 Mo) ; la reconnaissance marche hors
ligne dès l'installation ; aucun écran de téléchargement à dessiner, aucun serveur, aucune
connexion à l'usage. Le fichier n'est pas dans le dépôt : le plugin du module le télécharge
pendant `expo prebuild` et vérifie sa taille et son SHA-256 (`ef01ab44…8b52`) ; un fichier
différent arrête la compilation (`docs/BUILD.md`, « Le modèle de la voix »).

**Licences** (lues dans les fichiers, `NOTICE.txt`) : whisper.rn MIT ; whisper.cpp et ggml MIT ;
safe-buffer, buffer, base64-js MIT ; ieee754 BSD-3-Clause ; Whisper d'OpenAI MIT ; le modèle de
Tarteel Apache-2.0, d'après le fichier LICENSE de la publication qui le convertit et la NOTICE
d'une seconde conversion indépendante. **La fiche du modèle sur huggingface.co n'a pas pu être
ouverte** depuis la session (hôte refusé) : à vérifier une fois, en un clic.

**Ce qui a été mesuré** (whisper.cpp 1.9.6 compilé sous Linux, CPU, 2 cœurs partagés ; greedy,
arabe ; transcriptions passées dans la recherche du domaine) :

- **Lecteurs ordinaires** : 28 personnes différentes, enregistrées au téléphone, avec leurs
  fautes, récitant 83:1–3 (jeu de données de Faraj Elahjal, licence permissive, lecture de
  Qalun). Les mots arrivant un à un comme sur l'écran : **passage trouvé pour 19 sur 28 (68 %)**
  sur l'enregistrement entier (10 à 25 s), **14 sur 28** dans les 10 premières secondes ; **jamais
  un autre passage**. Les 9 autres : « rien trouvé », dit honnêtement. Trouvé en général après 3 à
  6 mots. Avant l'ajustement ci-dessous : 16 sur 28.
- **Récitant professionnel** (36:1–5, lent, provenance de l'enregistrement inconnue : mesure
  locale seulement, rien gardé) : trouvé à 10 s dans les six conditions essayées (propre, bruit
  rose, bande téléphone, ralenti de 15 %, écho, 24 dB plus bas). Une fenêtre isolée de 5 s ne
  suffit pas : elle ne contient qu'un à trois mots d'une récitation lente, sous le minimum de
  trois mots de la recherche.
- **Temps** : sur cette machine chargée par d'autres travaux (charge 13 à 24 sur 2 cœurs), 5,3 à
  30 s par fenêtre de 5 s (3,6 s de calcul au mieux). **Sans valeur pour l'iPhone**, qui utilise
  Metal : le temps réel sur le téléphone reste à mesurer.

**Ajustements du domaine (avec tests)** : `searchHeardWords` cherche aussi les 8 derniers mots
seuls quand tous les mots ne trouvent rien (le bruit d'une isti'adha mal entendue ne cache plus la
suite) ; sur 400 suites de 14 mots tirées au hasard du vocabulaire du Coran, aucune fenêtre de 8
mots n'a été trouvée (une fenêtre de 6 l'a été une fois : d'où 8). Le suivi mot à mot compare avec
la tolérance de la recherche (`isSameWordHeard`) et ne marque plus en rouge un mot répété. Les
28 transcriptions sont dans les tests (`src/domain/listening/__fixtures__/ordinary-readers.ts`).

**Seulement vérifiable sur l'iPhone** : la compilation du module Swift et de whisper.rn par
Xcode 26.6 ; l'alerte du micro et ses textes ; la qualité du micro de l'iPhone (meilleure que les
enregistrements téléphoniques mesurés, parfois en 8 kHz) ; le temps de chaque relecture avec
Metal ; la mémoire ; la reprise après un appel ; le seuil de voix (`minSpeechDb`, réglé sans
iPhone) dans une pièce bruyante.

**Décisions pour le propriétaire** :

1. **Héberger le modèle chez lui.** L'adresse actuelle est la publication GitHub d'un tiers
   (`mano270699/watazawwadu-models`). L'empreinte empêche un fichier changé d'entrer, pas la
   disparition de la publication. Proposition : créer une publication dans `Omazi/quran` avec ce
   même fichier, puis mettre son adresse en tête de `voice-model.json`.
2. **Une page de mentions dans l'appli** (déjà ouverte dans `NOTICE.txt`) : la licence Apache du
   modèle et la BSD d'ieee754 demandent que leur texte accompagne l'appli publiée sur l'App Store.

_Changerait si_ l'iPhone est trop lent avec tiny (essayer d'abord moins de relectures), si la
qualité déçoit chez de vrais lecteurs (base, ou un autre modèle affiné), ou si Apple propose un
modèle arabe coranique sur l'appareil.

## D43 — Toujours une sauvegarde locale et une sauvegarde dans le compte, synchronisées

Demande du propriétaire, 25 novembre 2026 : « l'utilisateur doit toujours avoir une sauvegarde
locale ainsi qu'une sauvegarde sur le cloud ; s'il change de téléphone, il retrouve ses infos ;
hors ligne (ou pendant une mise à jour), ça sauvegarde en local et, quand il se connecte, ça
synchronise ». Elle tranche la question laissée ouverte par `specs/social-database.md` (7.1) :
le journal **est** gardé sur le serveur, pour son propriétaire seul. Détail : `specs/sync.md`.

- **Le téléphone d'abord** : l'écran ne lit que le magasin local, toujours écrit en premier, dans
  un seul document qui contient aussi ce qui reste à synchroniser ; une seconde copie de ce
  document le remplace s'il est abîmé ; chaque version passée est relue sans perte.
- **Synchronisation par événements** (pages lues, temps par téléphone et par jour, réglages,
  signets, pauses), identifiés par leur contenu, fusionnés de façon déterministe ; jardin,
  statistiques et khatmas sont recalculés depuis le journal fusionné. Le dernier choix gagne pour
  les réglages (horloge hybride, corrigée par celle du serveur), sauf la graine des jardins (la
  plus ancienne) et l'introduction terminée (vrai gagne).
- **Serveur** : deux tables Supabase, propriétaire seul (RLS), écrites uniquement par deux
  fonctions qui contrôlent, bornent et limitent ; compactage des événements dépassés.
- **Compte** : la synchronisation commence après la connexion (Apple, Google, e-mail par Supabase
  Auth, à brancher) ; à la première connexion, tout le téléphone est envoyé et fusionné, jamais
  écrasé. En attendant le projet, l'appli fonctionne entièrement hors ligne et le dit dans les
  réglages.
- **Sans nouvelle dépendance** : pas de bibliothèque Supabase ni de NetInfo ; `fetch` suffit et un
  échec de requête dit qu'on est hors ligne.

Vie privée : le journal révèle une pratique religieuse. Sur le serveur, il est lisible par le
propriétaire du projet et par Supabase (clé secrète), par personne d'autre. Option écartée pour
l'instant : le chiffrer dans l'appli avec une clé que seule la personne a (une clé perdue serait
une progression perdue).
_Changerait si_ le propriétaire choisit le chiffrement côté appli, ou un autre serveur : seules la
migration et `createSupabaseSyncBackend` seraient à refaire, les règles de fusion restent.

## D44 — Le jardin pousse page par page, sous les yeux

Exigence du propriétaire (25 novembre 2026) : « Si un hizb fait environ 10 pages et que j'en ai lu
2 ou 3, je dois voir une petite pousse, quelque chose ; pas : je lis tout le hizb et, pop, un
changement. Le changement doit apparaître petit à petit selon le nombre de pages lues, et il doit
être animé. L'arbre ne doit pas apparaître d'un coup : il commence jeune, puis grandit, puis ses
feuilles apparaissent, comme un vrai arbre. » Remplace la précision de D35 « un élément
n'apparaît que lorsque son hizb est terminé ».

- **La croissance** est celle qui existait : `GrowingElement.growth`, pages comptées du hizb en
  cours sur ses pages (une page ne compte qu'après son temps de lecture, règle inchangée). La
  plante existe dès la première page comptée. Le module khatm donne aussi les pages
  (`currentHizbPagesRead`, `currentHizbPageCount`), pour « 3 pages sur 10 ». Les étapes sont
  nommées dans `domain/garden/growth.ts` : pousse (0 à 0,15), jeune arbre au tronc fin (0,15 à
  0,45), tronc qui s'épaissit et branches (0,45 à 0,75), feuillage (0,75 à 1), fleurs ou fruits en
  dernier. Sécheresse et flétrissement : inchangés.
- **En 3D** (`garden3d/growth-three.ts`) : l'élément qui pousse est dessiné à part avec les
  morceaux du modèle cuit (tronc et feuilles y sont déjà des maillages séparés) : une butte de
  terre et sa pousse (modèles Kenney, CC0, cuits dans le GLB, +7 Ko, à 27 % de la hauteur de
  l'arbre) dès la première page ; le jeune arbre sort de la pousse dès 10 %, plus haut qu'elle à
  30 % avec ses premières feuilles à la cime ; la pousse ne s'efface qu'entre 35 % et 45 %, quand
  l'arbre est nettement plus grand. Rien ne paraît jamais plus petit ni plus nu qu'une page avant
  (testé). Le tronc d'un jeune arbre est dessiné plus épais que sa part (×1,8 au début, puis ×1 à
  75 %), pour se lire sur le jardin entier ; son épaisseur dessinée ne fait que croître. Ses
  branches poussent depuis le tronc, ses feuilles gonflent grappe par grappe, du haut vers le bas
  (décalées, avec un léger rebond), ses fleurs ou fruits à la fin. Une plante sort de terre touffe
  après touffe ; un élément construit monte morceau par morceau, l'eau en dernier. À 1, c'est
  exactement l'élément de l'étape suivante : pas de saut.
- **Écart voulu au découpage demandé** : des premières feuilles viennent avec le jeune arbre (20 %
  du feuillage à 30 %, 40 % à 75 %), le gros du feuillage reste entre 0,75 et 1. Un jeune arbre
  sans aucune feuille ressemblait aux arbres nus d'un jardin qui sèche (feuillage 2 et 3) : on
  l'aurait cru mourant. **À confirmer par le propriétaire.**
- **L'animation** : quand l'accueil revient au premier plan (retour du lecteur compris), la plante
  pousse depuis la croissance montrée la dernière fois jusqu'à celle d'aujourd'hui, une seule
  fois (1,2 à 2,5 s, courbe de sortie forte du skill animate), dans la boucle de rendu, sans rendu
  React par image. La croissance montrée est gardée sur l'appareil, par plante
  (`garden-growth-shown`). Un hizb fini entre-temps : la plante finit sa croissance, puis la
  suivante sort de terre. « Réduire les animations » : la plante à sa croissance, sans animation.
  Le jardin d'un proche montre sa croissance sans l'animer.
- **Sans GL** (image de repli, vignettes) : l'élément, découpé des images (`grow/eNN.webp`,
  650 Ko, `tools/garden-pictures/growth-sprites.py`), est posé sur le jardin, plus petit, depuis
  son pied, un palier par étape. Feuillage vert seulement (pas de version fanée).

**Vérifié** : tests (pages et croissance, étapes, pose continue, mémoire, lecteur d'animation avec
horloge de test, scène three.js sans GL, surface avec un faux moteur de rendu) ; rendu hors écran
des arbres (grenadier, palmier, cyprès) à 0,05, 0,1, 0,2, 0,3, 0,45, 0,6, 0,9 et 1, de près et à la taille
de l'accueil, et des fleurs, canaux et murs, regardé.
**Pas vérifié** : la fluidité sur iPhone (aucun iPhone ici, D24), en particulier l'ombre recalculée
à chaque image pendant la pousse (environ 2 s).

_Changerait si_ le propriétaire veut un arbre sans feuilles jusqu'à 75 %, ou d'autres seuils.

## D45 — La reconnaissance de la voix mesurée sur de vraies récitations, puis réglée

Décidé le 26 novembre 2026 (développeur, branche `work/voice-bench`), à la demande du
propriétaire : « la reconnaissance est super importante ; personne n'a prouvé qu'elle reconnaît
une vraie récitation de bout en bout ». Complète D42.

**Le banc** (`tools/voice-bench`, README) : whisper.cpp 1.9.3 compilé depuis les sources que
whisper.rn 0.7.4 embarque, le modèle de l'appli (même SHA-256), les réglages de l'appli, **le vrai
moteur** (`whisper-speech-engine.ts`, rejoué sur une horloge simulée, chaque lecture comptée
`350 ms + 20 ms par mot` comme sur un iPhone : estimation) et **la vraie recherche**. 102
enregistrements : 30 lecteurs ordinaires (jeu de Faraj Elahjal, 83:1–3, téléphone 8 kHz, licence
permissive, voix inconnues des tests) et 6 récitants professionnels sur 24 passages, sourates
courtes et longues (EveryAyah : usage personnel et éducatif, mesure locale seulement ; **le modèle
a probablement été entraîné sur ces voix**, leurs chiffres sont optimistes). Extraits de 3, 6 et
10 s, un sur deux commençant au milieu d'un verset ; propre, bruit de pièce à 20 et 10 dB, bande
téléphonique. Aucun son dans le dépôt.

**Ce qui a été mesuré** (top-1 : premier passage annoncé juste ; « faux » : un autre passage
annoncé ; top-3 : le bon passage parmi les trois premiers classés à la fin) :

| Écoute comme sur le téléphone, 312 extraits | Avant               | Après               |
| ------------------------------------------- | ------------------- | ------------------- |
| top-1 / faux / top-3                        | 60,3 % / 0 / 72,4 % | 61,5 % / 0 / 72,4 % |
| 10 s propres · bruit 10 dB · téléphone      | 77 · 69 · 73 %      | 77 · 73 · 73 %      |
| 3 s · 6 s (propres)                         | 13 · 54 %           | 15 · 56 %           |
| lecteurs ordinaires · professionnels        | 44 · 68 %           | 45 · 69 %           |
| temps médian jusqu'au bon passage           | 6,5 s               | **5,2 s**           |

Ce temps compte chaque lecture de Whisper au même prix (estimation iPhone) : il ne montre pas le
repli de température (point 1 ci-dessous). Mesuré à part, sur cet ordinateur (2 cœurs x86, rien
d'autre en cours), mêmes extraits lus avec et sans repli : les 20 extraits les plus lents, **16,0 s
au pire avec le repli, 1,3 s sans** (63,6 s de calcul au total contre 18,8 s) ; 24 autres extraits
pris au hasard, 6,5 s au pire contre 1,1 s (29,1 s contre 17,4 s) ; 78 débuts d'enregistrement de
10 s, aucune différence (0,78 s par lecture, RTF 0,08). Sur 612 extraits lus en entier, mêmes
réponses : 60,9 % / 0 faux / 71,1 % avec le repli, 60,3 % / 0 / 71,1 % sans. Jamais
un autre passage annoncé, dans aucune mesure. Un extrait de 3 s ne contient souvent que 2 à 4 mots :
trop peu pour la recherche (3 mots au moins), c'est voulu.

**Changé dans l'appli** :

1. **Plus de repli de température** (`temperatureInc: 0`, `whisper-transcriber.ts`). Par défaut,
   whisper.cpp relit une lecture dont il doute jusqu'à cinq fois, à des températures croissantes,
   cinq candidats chaque fois. Sur ces récitations il doute de temps en temps (bruit, téléphone, lecteurs
   ordinaires, un mot coupé à la fin du son) : une lecture pouvait durer 12 fois plus, pour les
   mêmes passages trouvés. Sur l'iPhone, une lecture qui dure fige les mots à l'écran, et au-delà
   de 20 s l'écoute échoue (`transcribeTimeoutMs`).
2. **Les mots pas encore définitifs sont cherchés aussi** (`searchWithPartialWords`,
   `use-listening.ts`) : un mot ne devient définitif qu'à l'accord de deux lectures, une lecture
   plus tard ; chercher aussi les mots de la dernière lecture annonce le passage 1,3 s plus tôt
   (médiane), avec les mêmes seuils, sans aucun passage faux. Seul un `found` compte.
3. **306 transcriptions réelles** dans les tests (`__fixtures__/bench-recitations.ts`) : la
   recherche ne doit jamais nommer un autre passage et doit en trouver au moins autant.

**Essayé, pas retenu** :

- **Recherche en faisceau** (beam 3) : +1 point en écoute (63 %), +3 en lecture entière, pour
  1,7 à 2,2 fois plus de calcul et des réponses un peu plus lentes. Pas assez pour un coût non
  mesuré sur l'iPhone.
- **Phrase d'amorce** (« بسم الله الرحمن الرحيم ») : **sans aucun effet** avec `maxContext: 0`
  (whisper.cpp ne lit l'amorce que si le contexte est permis : transcriptions identiques sur 260
  extraits) ; avec un contexte de 64 jetons, **pire** : 53 % au lieu de 58 % (le modèle écrit la
  basmala ou mange les premiers mots, surtout sur 3 s).
- **Seuils de la recherche** (8 variantes : fenêtre des derniers mots 6 ou 12, mots proches à 0,65
  ou 0,6, seuils de score, pénalités) : au mieux +2 points, toujours au prix de plus de passages
  annoncés sur des suites de mots tirés au hasard du Coran (6 sur 1 000 aujourd'hui ; 10 à 19 sur
  1 000 avec les variantes), et parfois un passage faux sur les vrais extraits. La règle « jamais
  sûr à tort » passe avant : rien changé.

**Le levier qui reste : le modèle `base`** (`tarteel-ai/whisper-base-ar-quran`, Apache-2.0, GGML
q5_1, 59,7 Mo, même publication que `tiny`) — en lecture entière sur 260 extraits : **66 % au lieu
de 58 %**, lecteurs ordinaires **52 % au lieu de 35 %**, bruit 10 dB 81 % au lieu de 69 %, sans
aucun passage faux ; mais environ 4 fois plus de calcul (RTF 0,35) et 16 Mo de plus dans l'appli.
D42 l'avait écarté pour le temps, sur un seul enregistrement. **Question au propriétaire** : passer à
`base` après une mesure du temps d'une lecture sur un vrai iPhone (la preuve du simulateur donne
déjà le temps sur le processeur d'un Mac).

**Autre piste pour le propriétaire** : quand rien n'est trouvé, montrer « peut-être » les trois
passages les plus proches. Le bon passage y est 10 points plus souvent qu'en top-1 (72 % contre
62 %). C'est un changement d'écran, à dessiner : pas fait.

**La preuve native** : la version de contrôle de la vérification iOS fait lire de vraies
récitations par le module natif à la place du micro (même convertisseur, mêmes morceaux, temps
réel), puis par le vrai Whisper et la vraie recherche, dans le simulateur ; le passage trouvé et la
durée de chaque lecture sont publiés dans `crash-report.txt` (`docs/voice-test-clips.md`). Le module
refuse tout fichier hors de son dossier `voice-proof` ; une version TestFlight n'appelle jamais
cette fonction.

**Pas vérifié** : la durée d'une lecture sur un iPhone avec Metal (estimée, jamais mesurée ici) ;
le micro d'un iPhone dans une vraie pièce ; des récitants professionnels jamais entendus par le
modèle ; d'autres passages que 83:1–3 chez des lecteurs ordinaires ; la compilation du nouveau code
Swift (`startFile`) et la preuve elle-même, qui attendent la prochaine vérification iOS.

_Changerait si_ un iPhone montre que `base` tient le rythme (le prendre), ou que `tiny` est trop
lent même sans repli (relire moins souvent : `passEveryMs`). **Suite : D49** (`base` pris, et le
contrôle par le son).

## D46 — Niveaux, jardins et badges

Décisions du propriétaire (rappelées le 26 novembre 2026, maquettes `design/maquettes-2026-11-26/`).
Chaque khatma terminée donne un **badge** : l'étoile dorée à huit branches, le jardin complet
dedans, le numéro de la khatma. La khatma suivante fait pousser un **nouveau jardin**, lancé par
la première page lue (D20). **Niveau = khatmas terminées + 1** ; chaque niveau a son style, le même
pour tout le monde (D23). Sept jardins dans la première version, dans cet ordre : cour à fontaine,
oasis, verger au bord de l'eau, jardin de montagne, cerisiers en fleurs, pinède et clairière,
jardin de nuit (l'île sur un lac attend). **Au-delà du septième, on reste sur le dernier style**
jusqu'à ce qu'une mise à jour en ajoute (remplace « les jardins reviennent » de D23). Le niveau
est visible par défaut ; « Montrer mon niveau » (dans le Profil) le cache aux proches. Le profil
montre aux autres les badges et le jardin en cours. Les jardins à venir restent une **surprise** :
« À venir », ni nom ni image, sur le profil comme dans « Mes jardins ».

Choix de mise en œuvre (développeur, 26 novembre 2026) :

- Rien de nouveau n'est enregistré pour l'historique : il se déduit du journal (`domain/levels`),
  qui se fusionne déjà page par page entre téléphones. Deux réglages s'ajoutent (document v8) :
  `showLevel` (le plus récent gagne) et `celebratedKhatm` (nouvelle règle de synchro `highest`).
- La célébration s'ouvre une fois, dès la dernière page comptée (par-dessus le lecteur), ou à
  l'ouverture si la khatma vient d'un autre téléphone ; elle est marquée vue dès qu'elle s'affiche.
  Une khatma de plus de 7 jours (copie restaurée, vieux journal) n'est pas fêtée.
- **Jardins des niveaux 2 à 7 : faits (27 novembre 2026).** Six vrais jardins 3D, avec les
  modèles de D22, téléchargés à la demande et vérifiés (`docs/specs/garden-levels.md`). La teinte
  provisoire ne sert plus que tant que le paquet d'un niveau n'est pas sur l'appareil.
  Le paquet se télécharge en Wi-Fi comme en données mobiles, sans restriction (décision du
  propriétaire, 27 novembre 2026).
- **Niveau 1 recuit (27 novembre 2026, accord du propriétaire).** L'outil fusionnait à l'origine,
  à leur taille d'origine, les modèles posés une seule fois (fontaine, pavillon, tapis, coussins,
  rocher de la cascade) : le GLB du niveau 1 les montrait mal placés en 3D. Outil corrigé, GLB
  recuit ; rendus avant et après comparés : seuls ces cinq éléments changent. Les images du
  niveau 1 (rendues par l'outil des images, déjà justes) et les découpes ne changent pas.
- Le thème de `gardenVariant` (`theme-1` à `theme-4`, graine propre à l'utilisateur) n'est lu par
  aucun rendu ; le style vient du niveau. L'aligner sur D23 touche l'accueil (autre chantier).

- **Partager un badge en image** (propriétaire, 26 novembre 2026) : « Partager » sur la célébration
  « Khatma terminée », sous chaque badge gagné du profil et sur chaque niveau achevé de « Mes
  jardins ». L'image (1080 × 1350, claire, papier chaud) est dessinée sur le téléphone, hors écran,
  écrite en PNG dans le cache, ouverte dans la feuille de partage du système, puis supprimée : aucun
  réseau (`src/features/gardens/share`). Le nom de la personne n'y figure que si elle a un nom de
  compte et répond « Avec mon nom » (feuille d'action ; sans réponse, ou « Sans mon nom » : rien).
  Deux dépendances MIT, listées par Expo SDK 58 : `react-native-view-shot` 6.1.1 et `expo-sharing`
  ~58.0.23 (`NOTICE.txt`). Écart 149 de `design/SKILLS.md`. À vérifier sur un iPhone : la prise de
  l'image hors écran et la feuille de partage (voir le rapport de la tâche).

_Changerait si_ le propriétaire voit les images provisoires et préfère une autre solution, ou
change l'ordre des jardins avant que des badges existent.

## D47 — On demande le genre, pour accorder les phrases

Décision du propriétaire (26 novembre 2026) : **on demandera le genre**. Le français, l'arabe et,
dans une moindre mesure, l'anglais accordent des phrases selon la personne à qui l'on parle et celle
dont on parle (« Encouragée aujourd’hui », « Lire avec elle », « اقرئي معها »). Sans réponse, le
texte reste neutre : « Lire avec Sarah ».

- **Une valeur, trois états** : `male`, `female` ou rien (« Préférer ne pas dire », et par défaut).
  Réglage `gender` du téléphone (le plus récent gagne ; « rien » est un choix valide qui remplace un
  autre) et `genderAsked` (vrai gagne) pour ne poser la question qu'une fois.
- **Où on le demande** : une ligne « Je suis » dans les Réglages (Un homme, Une femme, Préférer ne
  pas dire) et une petite carte, une seule fois, dans l'onglet Profil (« Pour s'adresser à toi
  correctement »). Facultative, jamais bloquante ; toute réponse, même « préférer ne pas dire », la
  fait disparaître. Rien dans l'introduction (en refonte, autre chantier).
- **Qui le voit** : les amis acceptés, par `list_friends()` et `get_friend_garden()` (colonne
  `profiles.gender`, migration `20261126120000_profile_gender.sql`). Un inconnu, une personne
  bloquée ou non connectée ne le voit jamais ; la recherche par nom ne le rend pas (règle 4, D36).
  Les règles d'accès (RLS) ne changent pas.
- **Les textes** : contexte i18next `_male` / `_female`, avec un texte de repli neutre. Deux usages à
  ne pas confondre : le genre de **la personne à qui l'on parle** (impératifs arabes, participes
  français ; crochet `useGenderedTranslation`) et celui de **la personne dont on parle** (lui/elle,
  him/her, suffixes arabes ; toujours passé en `context` explicite sur la page d'un ami). Un texte
  qui dépend des deux (« اقرئي معها ») reçoit le genre de l'ami en contexte et celui de la personne
  par le verbe interpolé `friend.readVerb`. Les notifications arabes qui s'adressent à la personne
  (« متى شئتَ / شئتِ ») prennent le genre du réglage ; « حديقتك » ne change pas.
- **Arabe par défaut** : quand le genre n'est pas précisé, l'impératif arabe garde la forme
  conventionnelle au masculin ; seules les formes féminines (`_female`) sont écrites.
- **Deuxième passe faite** (26 novembre 2026) : les impératifs et accords arabes des écrans Accueil,
  Écoute, Lecteur, Réglages et Jardin (« اقرئي واسقي », « رتّلي ويتابعك التطبيق », « اسحبي للتدوير »…)
  ont leur forme `_female` ; le français « Je ne t’ai pas entendu » devient « entendue » et « Prêt quand tu l’es »
  « Prête… » pour une femme (sans genre précisé, le texte actuel reste). Les composants
  passent par `useGenderedTranslation`. Les textes à pluriel ont leur forme (`description_female_one`…).
  Le test `gendered-plurals.test.ts` vérifie que chaque `_female` a sa clé de base et les mêmes variables.
- **À faire plus tard** : la vraie couche serveur ne publie pas encore le profil (ni le jardin) ; elle
  devra envoyer `settings.gender` par `updateMyProfile({ gender })`. L’introduction et « Mes jardins »
  (autre chantier) n’ont pas encore de forme féminine.
  La migration n'est appliquée à aucun projet distant.

_Changerait si_ le propriétaire préfère ne pas conserver le genre sur le serveur (alors seul le
réglage du téléphone resterait, et la page d'un ami redeviendrait neutre).

## D48 — Sons et vibrations : une palette à nous, discrète, qui respecte le silence

Contexte : la maquette « wow » validée par le propriétaire (27 novembre 2026) donne un son et une
vibration aux gestes et aux moments de l'appli (la goutte, la pousse, l'ouverture, le passage trouvé,
la khatma, le cœur d'encouragement).

- **Dix sons, fabriqués par nous** : `tools/sounds/generate.py` les synthétise (sinus, bruit filtré,
  petite pièce simulée ; aucune bibliothèque de sons, aucun enregistrement) et les encode en AAC mono
  44,1 kHz dans `assets/sounds/` : 2 à 23 Ko chacun, 88 Ko en tout. Œuvre propre, CC0
  (`assets/sounds/NOTICE.txt`). `tools/sounds/check.py` les contrôle sans les écouter (écrêtage, crête
  sous -3 dBFS, fondus, niveau de la fenêtre la plus forte de 100 ms à 1,5 dB de sa cible, rien d'aigu,
  taille). **Ce que ça donne à l'oreille n'est pas vérifié** : à juger sur un iPhone.
- **Onze événements** (`FeedbackEvent` : `drop`, `drop-received`, `grow`, `open`, `page`, `found`,
  `splash`, `celebrate`, `encourage`, `select`, `error`) ; l'écran dit ce qui s'est passé,
  `src/data/feedback/recipes.ts` décide du son et de la vibration. `playFeedback(event)` (depuis
  `@/features/feedback`) ne jette jamais et n'attend jamais. `playHaptic(kind)` : une vibration sans
  son, pour les gestes qui n'avaient que ça (introduction, signet du lecteur).
- **Réglages** « Sons » et « Vibrations » (Réglages › Sons et vibrations), allumés par défaut,
  synchronisés (le plus récent gagne) ; version 10 du document stocké, un document 9 a les deux allumés.
- **Silence** : l'interrupteur silencieux de l'iPhone est respecté (session audio « ambiante » avec
  mélange : la musique de la personne continue) ; rien ne joue, ni son ni vibration, pendant que le micro
  écoute (écoute, suivi de récitation) ni quand l'appli n'est pas au premier plan ; un événement demandé
  pendant ce temps est perdu, pas différé. Chaque événement a un délai minimal avant de pouvoir se
  rejouer, et deux vibrations ne se touchent jamais (40 ms). « Réduire les animations » ne touche pas aux sons.
- **Licence** : `expo-audio` (MIT, listé par le SDK 58), chargé à la première utilisation ; une
  version sans lui reste silencieuse, les vibrations marchent encore.

_Changerait si_ les sons gênent à l'oreille (on ajuste le générateur, pas l'architecture), ou si le
propriétaire préfère que les sons soient éteints par défaut.

## D49 — Une reconnaissance plus juste : le modèle base, et le son relu tenu à chaque passage

Décidé le 27 novembre 2026 (développeur, branche `work/voice-accuracy`), à la demande du
propriétaire : « on ne peut pas avoir un modèle précis ? sinon les gens vont fuir ». Remplace la
question laissée ouverte par D45 (passer à `base`). Complète D42 et D45.

**Ce qui a changé dans l'appli**

1. **Le modèle `base`** (`tarteel-ai/whisper-base-ar-quran`, Apache-2.0, GGML q5_1, 59,7 Mo, le
   fichier mesuré par le banc, vérifié par son SHA-256) au lieu de `tiny` (43,5 Mo) : **+16,2 Mo**
   dans l'appli. Le manifeste de `tiny` reste dans `modules/voice-capture/voice-model.tiny.json`
   (le retour en arrière : le remettre à la place de `voice-model.json`). L'adresse du dépôt du
   propriétaire (branche `voice-model`) est essayée d'abord : **le fichier doit y être déposé** ;
   d'ici là, le miroir d'où vient le fichier du banc sert.
2. **Le contrôle par le son** (`domain/listening/audio-check.ts`, `features/listening/held-check.ts`,
   `native/quran-decoding`) : quand les mots ne nomment pas un passage sûr, les passages que la
   recherche classe (4 au plus, seuil abaissé à 0,3, un verset de chaque côté) sont relus **à partir
   du même son**, le décodeur de Whisper n'ayant le droit qu'aux mots qui continuent le texte de ce
   passage (lettres comparées, voyelles et formes de la hamza non). Chaque relecture a un coût :
   combien le texte a dû écarter Whisper de ce qu'il entendait (somme des écarts de
   log-probabilité ; deux premiers mots libres, payés 2 par lettre, pour un mot coupé ou mal
   entendu ; lettres manquantes payées pareil). Un passage n'est annoncé que si **(a)** sa relecture
   coûte peu (≤ 10 + 0,5 par lettre de la lecture libre), **(b)** toute autre coûte au moins 15 de
   plus, **(c)** les mots de sa relecture, cherchés comme des mots entendus (`searchHeardWords`,
   jamais sûr à tort), nomment ce passage et lui seul. Au dernier contrôle d'une écoute, si rien
   n'est sûr, **deuxième chance** : le même son relu tenu au Coran entier, puis les passages que
   cette relecture nomme. Un contrôle à la fois, à côté des mots (l'écoute continue), refait
   seulement quand 3 mots de plus sont venus.
3. **whisper.rn corrigé** (`patches/whisper.rn+0.7.4.patch`, `patch-package` au `postinstall`) :
   une fonction JSI `whisperReadHeld` qui compile la même source C++ que le banc (docs/BUILD.md).
   Une version sans elle fait comme avant (les mots seuls).
4. **Le modèle chargé à l'avance** (Accueil — retiré par D52 —, onglet Coran, 1,5 s après l'affichage) et **une minute**
   pour le charger (la vérification iOS a vu plus de 30 s dans le simulateur ; l'écran dit
   « préparation » pendant ce temps).
5. **La preuve dans le simulateur** fait aussi le contrôle par le son et écrit sa durée.

**Mesuré** (banc `tools/voice-bench`, lectures entières, 208 extraits : 52 enregistrements, 6 et
10 s propres, bruit 10 dB et bande téléphonique 10 s ; 16 lecteurs ordinaires, 36 récitants
professionnels ; « faux » : un autre passage annoncé ; « faux si absent » : ce qui serait annoncé
si le bon passage n'était pas parmi les candidats) :

| 208 extraits (top-1 / faux)         | tiny, mots seuls | tiny + contrôle | base, mots seuls | **base + contrôle** |
| ----------------------------------- | ---------------- | --------------- | ---------------- | ------------------- |
| tous                                | 67 % / 0         | 74 % / 0        | 77 % / 0         | **82–83 % / 0**     |
| 10 s propres                        | 75 %             | 81 %            | 85 %             | **87 %**            |
| 10 s bruit 10 dB                    | 69 %             | 77 %            | 81 %             | **87 %**            |
| 10 s bande téléphonique             | 71 %             | 81 %            | 83 %             | **89 %**            |
| 6 s propres                         | 54 %             | 58 %            | 60 %             | **67–69 %**         |
| lecteurs ordinaires (6 et 10 s)     | 44 %             | 56 %            | 66 %             | **72–73 %**         |
| récitants professionnels            | 78 %             | 82 %            | 82 %             | **87 %**            |
| faux si le bon passage était absent | —                | 4 (doublons)    | —                | **0**               |

(« tiny + contrôle » : une version antérieure du code natif, avant les deux mots libres comptés à
la fin et la limite des formules ; « base + contrôle » : le code livré ; la fourchette : sans, puis
avec la deuxième chance, qui n'apporte qu'un extrait et ne sert donc qu'au dernier contrôle d'une
écoute, avant « rien trouvé ».) Jamais un autre passage annoncé, dans aucune mesure. Les « faux si
absent » de tiny étaient des passages dits à l'identique ailleurs, que la vérification par la
recherche (c) a ensuite écartés.

Sur le même banc, les extraits de 3 s ne sont pas comptés (2 à 4 mots : trop peu, voulu). Des
seuils plus lâches (grille de 320 réglages sur les mêmes relectures) n'ajoutent qu'un extrait :
ce qui manque vient des candidats (le bon passage n'est proposé ni par les mots ni par la
relecture du Coran entier) et des passages dits à l'identique ailleurs (2:255 et 3:2, 3:190 et
2:164 : rester « peut-être » est juste).

**Essayé, pas retenu**

- **Décodage tenu au Coran entier dans `whisper_full`** (filtre des logits) : le premier mot mal
  entendu enferme la lecture dans un mauvais passage, et la renormalisation cache le coût. Gardé
  seulement comme deuxième chance, avec deux mots libres.
- **Vraie recherche en faisceau** pour les relectures : `whisper.h` ne décode qu'une suite à la
  fois ; changer d'hypothèse redécode leur fin commune (4 500 passes du décodeur pour un extrait).
  À la place : glouton depuis les trois premiers mots les plus probables, chaque branche arrêtée
  dès qu'elle coûte plus que la meilleure.
- **Plus gros modèles** : aucun Whisper `small`/`medium` affiné sur le Coran n'a pu être mesuré
  ici (huggingface.co refusé par le proxy de cette session). Repérés : `naazimsnh02/
whisper-large-v3-turbo-ar-quran` (Apache-2.0, ~800 Mo : trop gros pour l'appli),
  `baristiran/QuranASR` (whisper-small, MIT d'après son dépôt GitHub, non vérifié sur le modèle).
- **Reconnaissance d'Apple** (SFSpeechRecognizer, `SpeechTranscriber` d'iOS 26) : aucun rapport
  publié sur la récitation du Coran ; Apple a écrit (forum des développeurs, janvier 2026) que
  `SpeechTranscriber` annonçait l'arabe à tort. Pas de logits : le contrôle par le son ne s'y
  appliquerait pas. Écarté.

**Temps sur l'iPhone (estimations, pas des mesures)** : une lecture de `base` coûte environ trois
fois celle de `tiny` (calcul ×4 mesuré sur ordinateur). Un contrôle relit une fois l'encodeur puis
environ 130 pas de décodeur (médiane du banc ; 350 au 9e décile) ; la deuxième chance en ajoute
autant. Ordre de grandeur sur un iPhone 12 avec Metal : 1 à 3 s par contrôle, en plus des
lectures. Les réponses par les mots seuls ne changent pas.

**Pas vérifié** : la compilation du correctif par Xcode ; la durée réelle d'une lecture `base` et
d'un contrôle sur un iPhone (la preuve du simulateur donnera les deux sur le processeur d'un
Mac ; le modèle `base` n'a pas de Core ML ici) ; le micro d'un iPhone (les lecteurs ordinaires du
banc sont au téléphone 8 kHz, en lecture de Qalun : chiffres pessimistes) ; l'écoute en continu
avec le contrôle (le banc l'a mesuré sur lectures entières).

_Changerait si_ un iPhone montre `base` trop lent (revenir à `tiny`, le contrôle par le son
gardé : +7 points sur le même banc, D49) ou un contrôle trop long (moins de candidats, sans la
deuxième chance) ; ou si un Whisper `small` affiné sur le Coran, à licence permissive, peut être
mesuré (encodeur Core ML sur le moteur neuronal).

## D50 — Le contrôle par le son : les lettres du Coran, et le coût permis par lettre du passage

Décidé le 27 novembre 2026 (développeur, branche `work/voice-90`), à la demande du propriétaire :
approcher 90 % de reconnaissance juste sans jamais annoncer un autre passage. Complète D49.

**Ce qui change dans l'appli** (`domain/listening/audio-check.ts`, `quran-letters.ts`,
`features/listening/held-check.ts` ; rien de natif, aucune dépendance) :

1. **Les lettres du Coran** (`quran-letters.ts`) : le texte imla'i réduit aux lettres que compare
   `native/quran-decoding` (voyelles, espaces et sièges de la hamza ôtés). Une relecture tenue à
   un passage est un morceau de ce passage ; quand ses lettres (au moins **10**, formules
   d'ouverture ôtées) ne sont dites **qu'à un seul endroit** du Coran, elle nomme cet endroit,
   même si elle a moins de trois mots (la recherche par mots en veut trois). Exemples du banc :
   « ويل للمطففين », « والقرآن الحكيم ». Les autres conditions de D49 (coût, écart de 15) restent.
   L'index n'est construit que si une relecture doit être placée ainsi (0,3 s sur l'ordinateur
   du banc, une fois par session ; une recherche : moins d'une milliseconde).
2. **Le coût permis** : `10 + max(0,5 par lettre de la lecture libre, 1 par lettre du passage de
la relecture, comptées jusqu'au nombre de lettres de la lecture libre)`. Un lecteur ordinaire
   mal écrit par Whisper, dont la relecture tient tout le passage, n'est plus refusé pour un coût
   que justifie la longueur de ce qu'elle explique ; une relecture courte n'y gagne rien.

**Mesuré** (banc `tools/voice-bench`, mêmes 208 extraits et mêmes lectures que D49 ; relectures
refaites en entier avec ce code, identiques octet pour octet à celles de D49 ; « faux si absent » :
ce qui serait annoncé si le bon passage n'était pas parmi les candidats) :

| 208 extraits (top-1)                 | D49 (reproduit) | **D50**    |
| ------------------------------------ | --------------- | ---------- |
| tous                                 | 82,7 %          | **84,1 %** |
| 10 s propres                         | 86,5 %          | **88,5 %** |
| 10 s bruit 10 dB                     | 86,5 %          | 86,5 %     |
| 10 s bande téléphonique              | 88,5 %          | 88,5 %     |
| 6 s propres                          | 69,2 %          | **73,1 %** |
| lecteurs ordinaires                  | 73,4 %          | **76,6 %** |
| récitants professionnels             | 86,8 %          | **87,5 %** |
| faux / faux si le bon était absent   | 0 / 0           | **0 / 0**  |
| sans réponse, le bon parmi les égaux | 8               | 8          |
| juste ou parmi les égaux             | 86,5 %          | **88,0 %** |

(Avec la deuxième chance ; sans elle : 82,2 % puis 83,2 %.) « Parmi les égaux » : rien n'est
annoncé et les mots finissent à égalité entre plusieurs endroits, le bon compris (2:255 et 3:2,
3:190 et 2:164, 15:11 et 36:30…) : l'écran les liste, c'est juste.

**Temps** : les mêmes relectures qu'avec D49 (1,75 passage relu par contrôle en moyenne, 4 au
plus) ; la deuxième chance sert un peu moins souvent (55 extraits au lieu de 59). Sur l'ordinateur
du banc (un fil, machine partagée) : 5,5 s par contrôle en médiane, 10,5 s au 9e décile ;
l'estimation de D49 pour un iPhone 12 avec Metal (1 à 3 s par contrôle) ne change pas. Pas mesuré
sur un iPhone.

**Essayé, pas retenu**

- **Passages proches lettre à lettre** (vote de trigrammes de lettres puis alignement, ajoutés aux
  candidats jusqu'à 4) : le bon passage est bien proposé pour 3 extraits de plus, mais sa
  relecture coûte trop (ou un autre passage coûte moins) : **0 extrait gagné**, des relectures en
  plus. Retiré.
- **Monter le son d'une voix faible** avant Whisper (les lecteurs les moins bien lus sont les plus
  faibles, -30 à -40 dB) : lecture libre des lecteurs ordinaires **65,6 % → 62,5 %**. Retiré.
- **Faire payer les lettres non lues ou les mots libres** dans la décision, **se fier à la
  relecture du Coran entier** pour permettre un coût plus haut : au mieux +1 extrait, et cette
  dernière annonce un autre passage (lecteur 15). Pas retenus.
- **Plus permissif** (1,2 par lettre du passage) : un « faux si absent » (2:255 / 3:2). Gardé à 1.

**Ce qui reste** (33 extraits) : 12 sont des versets dits à l'identique ailleurs dans ce qu'on
entend (rester sans réponse est juste) ; 10 n'ont jamais le bon passage parmi ceux que proposent
les mots (lecteur 15 : rien de reconnaissable ; lecteurs 230 et 313 ; 108 coupé à « ...الكوثر ») ;
11 l'ont, mais sa relecture coûte trop ou un autre coûte presque autant (lecteurs 2, 230, 239,
313 ; 59:22 « ...الشهادة هو الرحمن الرحيم » ; 78:1 et 108 en 6 et 10 s). Le reste se gagnerait
par une meilleure lecture libre (un modèle plus grand, D49) plutôt que par la décision.

_Changerait si_ un « faux » apparaissait sur de nouveaux enregistrements (revenir aux règles de
D49 : `maxCostPerPassageLetter: 0`, `uniqueMinLetters: 0`) ; ou si un modèle plus juste change
les coûts (refaire la grille du banc).

## D51 — Le jour et la nuit suivent le vrai soleil, sans demander la position

Décision du propriétaire (27 novembre 2026) : le passage du jour à la nuit suit le **vrai** lever
et coucher du soleil, pas des heures fixes, et l'appli **ne demande pas** l'autorisation de
localisation. Remplace les heures fixes de la maquette (papier du lecteur de 6 h 11 à 17 h 56,
phases du ciel de l'accueil aux heures de `js/sky.js`). Spécification : `docs/specs/sun.md`.

- **Le lieu vient du fuseau horaire** du téléphone (`Intl`, ex. `America/Toronto`), placé aux
  coordonnées que lui donne la base IANA (`zone.tab`, `zone1970.tab`, liens de `tzdata.zi` ;
  domaine public), table générée par `tools/sun-zones/build.mjs` (`--verify` la contrôle), 542
  noms, 20 Ko. **Repli** : fuseau inconnu ou sans lieu (`Etc/UTC`) → longitude = décalage UTC ×
  15° par heure, latitude 30° N.
- **Le soleil** : lever, coucher (−0°50′), aube et crépuscule civils (−6°), midi solaire, avec les
  équations du calculateur solaire de la NOAA (d'après Meeus), écrites dans `src/domain/sun`, sans
  dépendance (pas de `suncalc`). Les « équations générales » plus courtes de la NOAA ont été
  essayées d'abord : 0,28° d'erreur de déclinaison, 14 minutes sur un crépuscule polaire ; écartées.
  Écart à l'éphéméride PyEphem : 15 secondes au plus sur les cas testés (Toronto, Paris, La Mecque,
  Jakarta, Reykjavik, juin et décembre, Longyearbyen). Les heures sont des instants : le passage à
  l'heure d'été ne les déplace pas.
- **Le lecteur** : papier du lever (compris) au coucher (exclu), page de nuit du coucher au lever ;
  l'apparence sombre donne toujours la nuit. Jour polaire : papier ; nuit polaire : nuit.
- **Le ciel de l'accueil** garde l'apparence de la maquette, seules ses heures bougent : la journée
  de la maquette (soleil levé à 6 h, couché à 19 h, midi à 12 h 30 ; crépuscule civil ajouté d'une
  demi-heure de chaque côté, jugement) est recalée morceau par morceau : aube civile → lever →
  coucher → crépuscule civil → aube suivante, les heures de la maquette avançant régulièrement
  entre deux repères réels. Les phases (aube, jour, heure dorée, coucher, nuit), le soleil, la lune
  et la lumière du jardin suivent. Quand le soleil saute un repère (nuit blanche, jour ou nuit
  polaire), le tronçon est sauté : le ciel ne montre jamais plus de lumière ni plus de nuit que le
  vrai soleil (un saut de couleur au minuit ou au midi solaire, au-delà de 60° de latitude
  seulement).
- **Rafraîchi** chaque minute et au retour au premier plan (`useSunMoment`) : date, fuseau et
  décalage sont relus à chaque fois.
- **Contrôle des écrans** : l'heure épinglée (`-screenCheckHour`) est une heure d'horloge lue contre
  le soleil calculé. La machine de CI est en UTC (lieu de repli 30° N, 0°) : 10 h y est le jour et
  22 h la nuit tous les jours de l'année (testé), les photos gardent leur aspect.

**Conséquence voulue** : le verre de l'accueil passe en apparence sombre quand le haut du ciel
s'assombrit (règle de contraste inchangée), soit avant le coucher, alors que le lecteur attend le
coucher réel : à Toronto le 27 novembre, vers 15 h 58 pour l'accueil, 16 h 43 pour le lecteur.

**Vérifié** : tests du domaine (villes, solstices, heure d'été, nuit blanche, jour, nuit et
crépuscule polaires, pôles, repli, continuité minute par minute sur trois jours), du lecteur et du
ciel. **Pas vérifié** : sur un iPhone (D24), en particulier que Hermes donne bien le fuseau par
`Intl` et suit un changement de fuseau sans redémarrage (sinon le repli par décalage s'applique).

_Changerait si_ le propriétaire accepte de demander la position (le domaine prend déjà une
latitude et une longitude), ou veut un crépuscule de la maquette d'une autre durée.

## D52 — Fermeture sur l'accueil : pas de modèle vocal chargé depuis l'accueil, un jardin 3D plus sobre, un journal des fermetures natives

Décidé le 27 novembre 2026 (développeur, branche `work/crash-home`), après le signalement du
propriétaire : sur la version TestFlight de `e35a007`, sur l'accueil (le jardin 3D vivant : il
regardait, touchait, inclinait le téléphone), iOS a affiché « "Jannatuk" a rencontré un problème »
et l'appli s'est fermée. Aucune feuille « L'app s'est fermée » au lancement suivant : la cause
n'est pas du JavaScript. Aucun journal de plantage n'a encore été lu : **la cause n'est pas
prouvée**. Révise le point 4 de D49 pour l'accueil.

**Nouveau sur l'accueil depuis la version précédente installée (`fb886a3`, 25 novembre)** : le jardin
plein écran dessiné en continu (60 images par seconde, ciel, lucioles, eau, vent), l'inclinaison
(capteur à 30 Hz, ombres redessinées jusqu'à 15 fois par seconde), le chargement de Whisper `base`
1,5 s après l'arrivée sur l'accueil, les sons, le verre. Avant, le jardin de l'accueil était une
bande dessinée seulement au toucher, et Whisper ne se chargeait qu'à l'écoute.

**Mesuré** (le whisper.cpp de l'appli, sur ordinateur, processeur ; mêmes fichiers que l'appli,
vérifiés par leur SHA-256) : réservé à l'ouverture, `base` q5_1 = 59,1 Mo de modèle + 28,3 Mo de
caches + 203,2 Mo de tampons de calcul = **290,6 Mo** ; `tiny` q8_0 = 43,0 + 15,0 + 177,8 =
**235,7 Mo**. Réellement touché après l'ouverture : 104 Mo (`base`), 79 Mo (`tiny`). Avec Metal,
ces tampons sont des tampons du GPU, comptés dans la mémoire de l'appli. Le GL du jardin, estimé
d'après le code d'expo-gl (sans multi-échantillonnage) : environ 12 octets par pixel plus la couche
affichée, soit 45 à 60 Mo en plein écran (3 Mpx) contre 15 à 20 Mo pour l'ancienne bande, plus la
carte d'ombres (2048², couleur et profondeur : 32 Mo).

**Trouvé dans le code d'expo-gl 58** (`common/EXWebGLMethodsDraw.cpp`, `EXGLNativeContext.cpp`) :
`endFrameEXP` met l'image en file pour le fil GL et revient aussitôt ; rien ne limite cette file.
Si le GPU dessine moins vite que la boucle (plein écran, ombres pendant l'inclinaison, verre
par-dessus), la file grossit sans fin, en mémoire, jusqu'à ce qu'iOS ferme l'appli.

**Décisions**

1. **L'accueil ne charge plus le modèle vocal à l'avance.** L'onglet Coran le fait toujours (1,5 s
   après son affichage). Une écoute ouverte depuis l'accueil le charge à ce moment (« Préparation… »,
   environ une seconde estimée sur iPhone, pas mesurée).
2. **Une seule image en attente pour le jardin 3D** (`garden-renderer.ts`) : chaque image attend
   d'abord que le fil GL ait fini la précédente (`flushEXP`, l'opération bloquante vide d'expo-gl).
   Quand le GPU suit, l'attente est un aller-retour ; quand il ne suit plus, le jardin ralentit au
   lieu d'empiler des images. Vaut aussi pour le jardin d'un proche.
3. **La carte d'ombres est libérée** avec la scène (32 Mo de GPU que ni les matériaux ni le
   renderer ne libéraient).
4. **Un journal de la session** (`Documents/last-session.json`) : réécrit tout de suite à chaque
   écran, à chaque appel natif qui compte (contexte GL, capteur, chargement du modèle vocal, GPU en
   retard d'une image de plus de 50 ms), au passage en arrière-plan et toutes les 10 s. Au lancement
   suivant, un journal qui dit encore « au premier plan » sans erreur JavaScript donne une fiche
   « fermeture native » : la feuille « L'app s'est fermée la dernière fois » vient, avec ce que
   l'appli faisait, l'heure où elle était encore en vie et où trouver le rapport d'iOS.

5. **La vie du jardin à 30 images par seconde au plus** quand rien ne bouge la caméra (vent, eau,
   lucioles, lumière de l'inclinaison) ; toutes les images de l'écran tant que le doigt, un
   glissement de caméra ou une croissance la font bouger (le jardin suit le doigt 1:1).
6. **Deux pixels par point au plus pour le GL** (`GARDEN_3D.maxPixelRatio`) : sur un écran 3x, une
   vue GL des deux tiers, agrandie de 1,5 depuis son centre (2,25 fois moins de pixels à remplir et
   à garder). L'image est un peu plus douce qu'en 3x : **à montrer au propriétaire** ; une ligne à
   changer pour revenir en arrière.
7. **Le GL de l'accueil est rendu quand on quitte l'accueil** (lecteur, écoute, autre onglet :
   l'onglet reste monté) : la vue GL est retirée, le contexte et tout ce qu'il tient libérés ; au
   retour, l'image fixe se montre jusqu'à la première image du nouveau contexte, puis la croissance
   joue. Le jardin d'un proche n'est pas concerné (il part avec son écran).
8. **Un tampon que expo-gl dit 0×0 est dessiné à la taille de la vue.** Trouvé dans le code
   d'expo-gl 58 (`EXGLNativeContext::prepareOpenGLESContext`) : `drawingBufferWidth` est fixé une
   fois, d'après le viewport GL au moment où le contexte est préparé, et jamais mis à jour. Un
   contexte préparé avant que ses tampons aient leur taille ne dessinait jamais : l'image fixe
   restait pour toujours. **C'est une cause possible, pas prouvée**, de l'accueil vivant jamais vu
   sur les photos du simulateur (le jardin d'un proche, lui, se dessine : son indice « Glisse pour
   tourner » n'apparaît qu'après la première image). Le journal le note (« reports a 0×0 buffer »).

**Pas changé** (faute de preuve) : le rythme des ombres de l'inclinaison (15 par seconde au plus),
la taille de la carte d'ombres, le capteur (son écoute est bien retirée quand l'accueil n'est plus
vu), le mode économie d'énergie (`living-home.tsx` passe toujours `isLowPower: false` : aucun module
installé ne le lit).

_Changerait si_ le rapport d'iOS ou le journal montre une autre cause ; si le journal note souvent
« GPU behind » (alors réduire le travail par image : ombres moins souvent, carte 1024², ou moins de
pixels, à montrer au propriétaire) ; ou si l'attente du chargement à l'écoute gêne (charger alors à
l'appui sur le bouton d'écoute de l'accueil).

## D53 — Le texte du Coran en Amiri Quran, police libre, à la place de la police du Complexe

Décision du propriétaire (27 novembre 2026) : la police « KFGQPC HAFS Uthmanic Script » 0.18 du
complexe du roi Fahd quitte l'appli, parce que sa licence ne dit pas clairement qu'on peut la
livrer dans une appli (D19 l'assumait). **Tout le texte du Coran en écriture uthmani** s'affiche en
**Amiri Quran 1.003** (The Amiri Quran Project Authors, SIL Open Font License 1.1, licence
permissive, sans nom de police réservé) : lecteur, basmala, pages du premier lancement, carte
« Passage reconnu » et lignes des passages, suivi de la récitation, sommaire, lignes de liste.
L'écriture simple (Amiri Regular, D41) ne change pas. Remplace D19 ; le texte reste celui de D21.

- **Le fichier** : `assets/fonts/AmiriQuran-Regular.ttf`, pris tel quel dans le paquet npm
  `@expo-google-fonts/amiri-quran` 0.4.1 (`npm pack`, pas de dépendance ajoutée), avec le texte de
  la licence (`AmiriQuran-OFL.txt`) et son avis (`assets/fonts/NOTICE.txt`). Empreinte, `fsType`
  0 et couverture contrôlés par `tools/quran-data/__tests__/font-coverage.test.js`. Le fichier du
  Complexe est retiré du dépôt.
- **Le texte stocké ne change pas.** Le Complexe donne à quelques points de code le sens que sa
  police dessine (`DATA_SOURCES.md`, « Caractères du texte uthmani »). Amiri Quran suit Unicode :
  affiché tel quel, le texte montrerait une damma inversée à la place de 2 901 tanwin, un alif
  souscrit à la place de 1 935, un carré vide à la place de 1 807 (U+065E absent de la police) et
  un petit madda au lieu du trait des mots de prosternation. L'affichage seul passe donc par
  `quranDisplayText` (`src/ui/quran-display.ts`), comme le veut `ARCHITECTURE.md` (« un ajustement
  propre à une police se fait au rendu ») :

  | Signe du Complexe                      | Occurrences         | Donné à Amiri Quran                                 |
  | -------------------------------------- | ------------------- | --------------------------------------------------- |
  | U+0657 tanwin fatha (ouvert)           | 2 901               | U+08F0 ARABIC OPEN FATHATAN                         |
  | U+065E tanwin damma (ouvert)           | 1 807               | U+08F1 ARABIC OPEN DAMMATAN                         |
  | U+0656 tanwin kasra (ouvert)           | 1 935               | U+08F2 ARABIC OPEN KASRATAN                         |
  | U+06EA imâla de 11:41                  | 1                   | U+065C (point plein dessous, le dessin du Complexe) |
  | U+06E4 trait des mots de prosternation | 26 mots, 15 versets | Rien : le trait est omis (voir dessous)             |

  Les quatre premiers changent un caractère pour un caractère (longueur et places gardées). **Le
  trait des mots de prosternation est omis** : Amiri Quran dessine U+06E4 en petit madda, signe
  d'allongement ; son trait combinant (U+0305 après chaque lettre) se joint bien en un trait, mais
  à 1,6 em au-dessus de la ligne de base, si bien que sur les lignes de 2,15 em il souligne les mots
  de la ligne du dessus (rendu web de la page 293, 17:107 : « أُوتُواْ ٱلۡعِلۡمَ مِن » paraissait
  marqué). Mieux vaut pas de trait qu'un trait sur les mauvais mots ; le signe ۩ reste, dans 11 des
  15 versets. À reprendre si l'on sait dessiner ce trait soi-même au-dessus du mot. Le
  repli par une seconde police libre a été écarté : aucune police OFL ne donne à ces points de code
  le sens du Complexe. Les 67 autres caractères du texte sont dessinés par Amiri Quran avec le même
  signe (comparé sur des rendus des deux polices, Chromium, hors dépôt) ; U+0652 y est déjà le zéro
  rond du Complexe. Les lecteurs d'écran reçoivent le texte stocké (`QuranText`).

- **La marque de fin de verset** devient U+06DD (fin d'âya) suivi du numéro : Amiri Quran dessine
  la rosace autour (`quranVerseMark`) ; la police du Complexe la dessinait à partir des chiffres
  seuls.
- **Tailles** : Amiri Quran dessine ses lettres environ un dixième plus grandes à taille égale
  (alif 0,695 em contre 0,633). Verset 26 points (au lieu de 28), comme l'écriture simple ; débuts
  de verset 20 (au lieu de 22) ; premier lancement, suivi et barre réduits dans le même rapport.
  **Interligne** : 2,15 em, celui de la maquette validée du lecteur, déjà en Amiri Quran
  (`maquette-wow`, `.pg`) : 26 sur 56, la ligne du lecteur ne change pas (pages, ligne de lecture et
  estimation de la ligne du mot suivi inchangées). La boîte de la police fait 2,449 em (1,815 au
  dessus de la ligne de base, 0,634 dessous) parce que ses signes de pause flottent haut : les
  lignes ne la contiennent pas, les signes de deux lignes restent séparés.
- **Mots sur une pastille** (premier lancement) : la bande des lettres est mise au milieu de la
  ligne par `bandCentredLine` (`ink-centre.ts`, mesures d'Amiri Quran lues dans le fichier) ; les
  lettres d'Amiri Quran sont 0,357 em trop bas si l'on centre la boîte.

**Écarts visibles avec la police du Complexe, acceptés** : pas de trait sur les 26 mots de
prosternation (ci-dessus) ; le ya final porte ses deux points (le
mushaf de Médine les omet) ; le point de l'ishmâm de 12:11 est au-dessus du mim, pas sur la ligne ;
les signes de pause (ج, صلى, قلى…) sont plus hauts, au-dessus de l'espace entre deux mots ; le
dessin général est celui du naskh d'Amiri, plus large d'environ 2 %.

**Vérifié** : tests (couverture des 6 236 versets tels qu'affichés, substitutions, marque, mesures
d'Amiri Quran) ; rendus web du lecteur, du premier lancement et de la carte « Passage reconnu ».
**Pas vérifié** : sur un iPhone (D24) — en particulier que CoreText dessine la rosace de U+06DD
comme HarfBuzz ; ni par une personne qui lit le Coran : **elle doit
relire les dessins** avant publication. Les notifications en arabe ne sont pas concernées : le
système les dessine dans sa propre police (voir `docs/DATA_SOURCES.md`).

_Changerait si_ le Complexe accordait par écrit le droit de livrer sa police dans l'appli, ou si une
relecture compétente refusait un des dessins ci-dessus.

## D54 — Vers 95 % : lister les versets dits à l'identique, relire toute l'écoute, l'attention « flash » ; pas de plus gros modèle pour l'instant

Décidé le 28 novembre 2026 (développeur, branche `work/voice-95`), à la demande du propriétaire :
monter la reconnaissance vers 95 % sans jamais annoncer un autre passage. Complète D49 et D50.

**Ce qui change dans l'appli**

1. **Les mêmes mots à plusieurs endroits** (`audio-check.ts`, `held-check.ts`, `use-listening.ts`) :
   quand la relecture la moins chère est assez peu chère (même règle que D50), que ses lettres
   (au moins 10, pas une partie d'une formule d'ouverture comme « الرحمن الرحيم ») sont dites à
   **2 à 6 endroits** du Coran, et que toute relecture presque aussi peu chère (moins de 15 de plus)
   était tenue à l'un d'eux, le contrôle donne la liste de **tous** ces endroits (cherchés dans le
   Coran entier, pas seulement parmi les candidats). L'écran existant « Plusieurs passages — Ces
   mots se trouvent à N endroits. Choisis celui que tu récitais. » les montre à la fin de l'écoute.
   L'écoute continue en attendant (des mots de plus peuvent départager), et des mots qui ne placent
   rien ne cachent pas cette liste.
2. **Le contrôle relit toute l'écoute** (`whisper-speech-engine.ts`, `maxCheckMs`) : les phrases de
   l'écoute qui tiennent en 24 s (la limite de Whisper avec la marge de `maxPhraseMs`), mises bout
   à bout avec leurs textes, au lieu de la seule dernière phrase. C'est ce que mesure le banc (il
   relit chaque extrait entier) ; avant, une écoute coupée par une pause n'était contrôlée que sur
   sa dernière phrase (environ un extrait de 10 s sur quatre a deux phrases ou plus dans la
   simulation d'écoute du banc).
3. **L'attention « flash »** au chargement de Whisper (`useFlashAttn: true`) : c'est le réglage par
   défaut de whisper.cpp, celui avec lequel le banc a toujours lu (les chiffres de D49 et D50 sont
   donc ceux de l'appli avec ce réglage). Mesuré avec le whisper.cpp de l'appli, sur processeur :
   `base` q5_1 réserve **227,8 Mo au lieu de 290,6 Mo** (tampons de calcul 140,4 Mo au lieu de
   203,2 Mo). Pas mesuré avec Metal.

**Mesuré** (banc `tools/voice-bench`, les 208 extraits de D49 et D50, modèle `base` ; « faux » : un
autre passage annoncé ; « listé » : rien d'annoncé, et le bon passage parmi les endroits listés) :

| 208 extraits             | D50 : juste | D50 : juste ou listé (mots) | **D54 : juste ou listé (mots ou son)** | **écoute continuée jusqu'à 15 s : juste** |
| ------------------------ | ----------- | --------------------------- | -------------------------------------- | ----------------------------------------- |
| tous                     | 84,1 %      | 88,0 %                      | **88,9 %**                             | **92,3 %**                                |
| 10 s propres             | 88,5 %      | 90,4 %                      | 90,4 %                                 | 92,3 %                                    |
| 6 s propres              | 73,1 %      | 80,8 %                      | 82,7 %                                 | 94,2 %                                    |
| 10 s bruit 10 dB         | 86,5 %      | 90,4 %                      | 92,3 %                                 | 92,3 %                                    |
| 10 s bande téléphonique  | 88,5 %      | 90,4 %                      | 90,4 %                                 | 90,4 %                                    |
| lecteurs ordinaires      | 76,6 %      | 76,6 %                      | 76,6 %                                 | 79,7 %                                    |
| récitants professionnels | 87,5 %      | 93,1 %                      | 94,4 %                                 | 97,9 %                                    |
| faux / listé sans le bon | 0 / 0       | 0 / 0                       | **0 / 0** (et 0 le bon passage ôté)    | **0 / 0**                                 |

« Écoute continuée » : chaque extrait suivi des extraits plus longs du même enregistrement (même
début, même condition : 10, 15, 20 s), comme si la personne récitait encore ; la première réponse
donnée compte (phase `session-score`). Jusqu'à 20 s : les mêmes chiffres qu'à 15 s. Les lecteurs
ordinaires ne récitent que 83:1–3 (11 à 22 s d'enregistrement) : peu de suite à entendre. Le
contrôle y relit l'extrait entier (comme le fait maintenant le point 2).

**Plus gros modèles, mesurés** (huggingface.co est refusé par le proxy ; fichiers trouvés sur
GitHub, vérifiés par leur SHA-256) :

| modèle (GGML)                                      | licence    | fichier | réservé (flash / sans) | une lecture libre ici | résultat                                                    |
| -------------------------------------------------- | ---------- | ------- | ---------------------- | --------------------- | ----------------------------------------------------------- |
| `tarteel-ai/whisper-base-ar-quran` q5_1 (l'appli)  | Apache-2.0 | 59,7 Mo | 227,8 / 290,6 Mo       | 2,2 s (2 fils)        | mots seuls 76,9 % ; avec le contrôle (1re passe) 83,2 %     |
| `basharalrfooh/whisper-small-quran` q5_1           | MIT        | 190 Mo  | 429,5 / 523,6 Mo       | 8,9 s (×3,9)          | mots seuls 75,5 % ; avec le contrôle (1re passe) **78,4 %** |
| `naazimsnh02/whisper-large-v3-turbo-ar-quran` q5_0 | Apache-2.0 | 574 Mo  | 823,1 / 980,1 Mo       | 38 s (×17)            | voir ci-dessous                                             |

`small` est moins bon que `base` avec le contrôle (les lecteurs ordinaires gagnent aux mots seuls,
70,3 % contre 65,6 %, les professionnels perdent), 4 fois plus lent et presque deux fois plus gros
en mémoire : écarté. `turbo` n'a été lu que sur les 33 extraits que `base` manque (trop lent ici pour
les 208) : ses mots seuls en trouvent **15**, sans faux ; ses pertes sur les 175 autres ne sont pas
mesurées. Son contrôle par le son, avec les seuils réglés pour `base`, en trouve 1 de plus mais
**annonce un faux** (97:1 « إنا أنزلناه في ليلة » donné pour 44:3) : un autre modèle demande sa
propre grille de seuils. 574 Mo de fichier et plus de 800 Mo réservés : pas pour l'appli telle qu'elle est.
Écarté aussi, sans mesure : `FaisaI/tadabur-whisper-small` (CC BY-NC, non commercial), et
`deepdml/whisper-small-ar-quran-mix-norm` (Apache-2.0, pas trouvé hors de huggingface.co).

**Pas vérifié** : sur un iPhone (durées, mémoire avec Metal, l'attention flash sur Metal) ; le
contrôle sur plusieurs phrases dans l'écoute réelle (le banc lit des extraits continus, l'appli des
phrases mises bout à bout, pauses raccourcies) ; l'écran « Plusieurs passages » venant du contrôle
(testé dans le hook, pas regardé dans le simulateur).

_Changerait si_ un « faux » ou une liste sans le bon passage apparaissait (couper le point 1 :
`tiedMaxPlaces: 0`) ; si l'attention flash pose problème sur un iPhone (une ligne à retirer) ; si
un Whisper Coran plus juste et assez petit devient téléchargeable (refaire le banc et la grille).

## D55 — « Continue à réciter… » : quand la reconnaissance hésite, l'écoute continue jusqu'à 15 s de récitation

Décidé le 28 novembre 2026 par le propriétaire (branche `work/keep-reciting`) : quand la
reconnaissance hésite, l'appli ne conclut pas tôt ; elle dit doucement « Continue à réciter… » et
continue d'écouter. Raison : le banc de D54 (« écoute continuée ») passe de 88,9 % à **92,3 %**
quand l'écoute va jusqu'à 15 s (les mêmes chiffres à 20 s), sans aucun faux.

**Hésiter** (`hesitates`, `domain/listening/listening-machine.ts`) : des mots ont été entendus,
assez pour juger, et aucun passage ne se détache : plusieurs endroits les expliquent autant
(`ambiguous`, par les mots ou par le contrôle par le son de D54), ou aucun ne les explique encore
assez bien (`no-match`). Trop peu de mots (`too-few-words`) n'est pas hésiter : c'est trop tôt.

**Ce que fait l'écoute** (`use-listening.ts`) :

1. Un passage sûr : conclu aussitôt, comme avant (la ligne n'apparaît pas).
2. Elle hésite : la ligne s'affiche sous le titre et y reste jusqu'à la fin de l'écoute (pas de
   clignement) ; VoiceOver l'entend une fois. L'écoute continue.
3. **15 s de récitation** sans passage trouvé (`KEEP_RECITING.maxRecitationMs`) : la voix comptée
   pendant que le moteur entend une voix, pas les pauses entre les versets. L'écoute se termine
   alors comme à la limite du moteur : le moteur lit ce qu'il tient encore (`SpeechEngine.finish`,
   nouveau, optionnel), puis le dernier contrôle par le son et les issues existantes (trouvé,
   plusieurs passages, rien trouvé). Un moteur sans `finish` est arrêté et l'issue vient des mots
   déjà entendus.
4. **Un vrai silence** : celui du moteur, inchangé (4 s après une voix, `endAfterSilenceMs`), et la
   limite de 30 s (`maxListenMs`) reste au-dessus de tout.
5. La règle « jamais un autre passage annoncé » ne change pas : rien de nouveau n'est annoncé, on
   écoute seulement plus longtemps.

**La ligne** : style Body à l'encre secondaire, sous le titre, au-dessus des mots entendus ; elle
apparaît en fondu comme eux (200 ms), sans fondu avec « réduire les animations ». Textes : « Continue
à réciter… », “Keep reciting…”, « واصل التلاوة… » (au féminin « واصلي التلاوة… »). Écart 202 du
registre (Body plutôt que Subhead).

**Pas vérifié** : sur un iPhone (le décompte de la voix sur le vrai micro, `finish` avec Whisper,
l'annonce de VoiceOver pendant que le micro est ouvert : elle pourrait entrer dans l'écoute) ;
le gain de 92,3 % est celui du banc, pas mesuré dans l'appli.

_Changerait si_ un iPhone montre que les gens s'arrêtent malgré la ligne (la montrer plus tôt), ou
que 15 s de voix coupent des lecteurs lents (20 s donnent les mêmes chiffres au banc).

## D56 — « Comprendre ce passage » : la fiche de la sourate et quatre choix après un passage reconnu, des résumés relus seulement

Décision du propriétaire (28 novembre 2026) : la maquette « Comprendre ce passage »
(`gen/comprendre-mockup`, planches FR et AR) est validée. Après un passage reconnu, sous le verset
écrit et son nom, une feuille monte avec la fiche de la sourate et quatre choix : lire depuis le
passage, lire toute la sourate, pourquoi elle est descendue (asbâb an-nuzûl), l'histoire liée au
passage. Sources étudiées le même jour : `gen/sources-comprendre.md`.

- **La fiche ne dit que ce que l'appli sait avec une source** : nom arabe (dans son cartouche),
  translittération, numéro de la sourate, mecquoise ou médinoise (« selon le classement usuel »,
  lien « Sources » vers les mentions), nombre de versets, pages du mushaf, tout depuis
  `assets/data/structure.json` (`src/domain/understanding/surah-facts.ts`). **Laissés de côté** :
  le sens du nom (la table de `quran-meta` n'a pas d'origine dite pour le français, 6 noms sans
  traduction) et l'ordre de révélation (`quran-meta` n'est qu'une dépendance de développement, la
  liste n'est pas nommée, la formulation est à faire choisir par la personne qualifiée). Écart 204.
- **Lire** : « Lire depuis le verset N » ouvre le lecteur à la page du verset, le verset amené à la
  ligne de lecture (`/reader/294?verse=18:10`, une seule fois, sans glisser ; un verset qui ouvre sa
  page ouvre la page en haut). « Toute la sourate, depuis le début » fait de même pour le verset 1
  (caché quand le passage commence au verset 1 : écart 206).
- **Les résumés** : écrits par l'équipe à partir des sources arabes classiques (al-Wâhidî,
  Ibn Kathîr), avec la référence exacte (ouvrage, auteur, édition nommée, tome, pages), relus par la
  personne qualifiée (nom à venir). Module typé `src/data/understanding/entries.ts` (une entrée par
  sourate ou plage de versets : résumé par langue, titre pour un récit, références, `reviewed`,
  relecteur, date), règles dans `src/domain/understanding/entry-rules.ts`, note aux relecteurs
  `src/data/understanding/CONTRIBUTING.md`. Une entrée n'est montrée que relue, sans problème, et
  écrite dans la langue de l'interface ; la plus étroite qui contient le verset l'emporte.
- **Livré vide.** Aucun texte religieux n'est dans le dépôt : seules des fixtures marquées
  `[FIXTURE]` servent aux tests (`src/domain/understanding/__fixtures__`), et un test refuse toute
  entrée livrée tant que ce test n'est pas changé avec le nom du relecteur. Les deux choix restent
  visibles (« ne rien cacher ») et ouvrent un état calme : « Ce résumé est en cours de relecture. »,
  avec la rosace immobile de l'écoute et deux chemins (lire la sourate, revenir au passage).
- **Les pages** : `/understand/revelation?surah=18&verse=10` et `/understand/story?…`, sur le papier
  de l'écoute, sous une barre de verre comme celle du lecteur.

**Vérifié** : tests du domaine, des données, de la feuille, de la route et de l'arrivée au verset
dans le lecteur ; captures web jour et nuit, FR et AR (`gen/comprendre-app/`, planches comparées à
la maquette). **Pas vérifié** : sur un iPhone (symboles SF, verre, Dynamic Type réel, VoiceOver,
l'arrivée au verset avec la vraie mise en page) ; l'arabe des nouveaux textes, à faire relire.

_Changerait si_ la personne qualifiée valide une source pour le sens des noms ou l'ordre de
révélation (ajouter la donnée, avec sa source, au générateur de données) ; si les récits doivent
porter des étapes ou une mention « discuté » (ajouter les champs au type, pas de texte libre).

## D57 — Trois fermetures sur l'iPhone 13 : le modèle vocal libéré, chaque GL rendu hors écran, pas de double décodage dans l'introduction

Décidé le 29 novembre 2026 (développeur, branche `work/onboarding-crash`), après trois fermetures
de la version TestFlight de `16b908f` en quelques minutes sur l'iPhone 13 du propriétaire (4 Go,
iOS 26.7.1), toutes sans erreur JavaScript (journal D52) : (1) dans l'introduction, vers la page
5 sur 10, entre 4 et 14 s après le 4e glissement (le battement du journal est de 10 s) ; (2) au
retour sur le profil après Accueil → jardin d'un proche → Coran → profil → Mes jardins ; (3) à
l'ouverture de l'écoute, juste après la feuille du micro. **Aucun rapport d'iOS (JetsamEvent ou
plantage) n'a été lu : la cause n'est pas prouvée.** Révise le point 7 de D52 pour les jardins
fixes.

**Trouvé (code et journal)**

1. **Le modèle vocal se chargeait derrière l'accueil.** La barre d'onglets du système
   (expo-router 58, `NativeTabs` sur iOS) monte les quatre onglets ensemble ; le préchargement de
   l'onglet Coran (1,5 s) partait donc à l'arrivée sur l'accueil (journal 2 : « nav / » puis
   « voice model: loading » 2,2 s après, l'onglet Coran jamais ouvert). Whisper restait ensuite en
   mémoire toute la session (~290 Mo avec Metal, D52), et un chargement s'est terminé l'appli en
   arrière-plan (journal 3), où iOS refuse le GPU.
2. **Le GL d'un jardin fixe n'était jamais rendu tant que son écran restait monté.** La page d'un
   proche reste dans la pile de son onglet quand on change d'onglet : son contexte (tampons, carte
   d'ombres 2048², programmes) restait (journal 2 : « GL context (still) », jamais « GL released »).
3. **L'introduction décodait chaque image deux fois.** `Image.loadAsync` d'expo-image 58 décode sur
   iOS pour la référence partagée seulement, par le cache disque (`ImageLoader.swift`), alors que
   les vues lisent le fichier par `UIImage(named:)` : la copie décodée d'avance n'était jamais celle
   montrée. Sur la 2e page, 17 images montées (1170 × 816, 3,8 Mo chacune, ~65 Mo) plus 21 copies
   (~80 Mo) gardées jusqu'au ramasse-miettes de Hermes. Le passage à dix pages n'a pas grossi ces
   nombres (même portée autour de la page de l'histoire).
4. Une seule instance de Whisper existe déjà (`sharedTranscriber`) : pas de double chargement.
   Le lecteur n'en tient pas (seul le mode « suivre » ouvre le micro). Aucun GL dans l'introduction.

**Décisions**

1. Le préchargement ne part que si l'écran est **réellement devant** (`useIsFocused`), jamais
   d'un onglet monté derrière.
2. **Le modèle vocal est libéré** 60 s après la dernière écoute (ou après un préchargement sans
   écoute), tout de suite sur un avertissement mémoire d'iOS et au passage en arrière-plan — jamais
   micro ouvert (`voice-model-lifetime.ts`). Il ne se charge plus en arrière-plan : il attend
   l'appli au premier plan. Une écoute ouverte ensuite le recharge (« Préparation… », ~1 s estimée).
   Le journal note « voice model: released (…) ».
3. **Chaque jardin 3D rend son GL** quand son écran n'est plus devant, celui d'un proche et la
   terre sèche de l'accueil comme l'accueil vivant.
4. **Pas de décodage d'avance sur iOS** dans l'introduction ; les couches montées deux pages
   autour restent ce qui est prêt avant un glissement. Ailleurs (web, Android), inchangé. Le
   rendu est le même.
5. La chasse aux plantages de la CI relève chaque seconde la mémoire du processus depuis le Mac
   (`ps`, et `footprint` quand il existe) : l'appli n'a pas de module natif qui lise sa propre
   empreinte. Dans le simulateur, la mémoire du GPU est celle du Mac : la courbe montre ce qui
   grandit, pas le chiffre d'un téléphone.

_Changerait si_ un JetsamEvent ou un rapport de plantage de l'iPhone montre une autre cause (en
particulier un plantage natif dans Metal ou whisper.cpp, que ces mesures n'expliquent pas) ; si la
recharge du modèle gêne à l'écoute (allonger le délai) ; si la mémoire relevée en CI montre une
autre croissance.

## D58 — Le Coran en phonétique : nos propres règles, trois affichages, une question au premier lancement

Décisions du propriétaire (28 novembre 2026, tout approuvé ; branche `work/phonetique`). Sources et
licences étudiées : `gen/sources-phonetique.md` (hors dépôt) — aucun jeu de données sous licence
permise (Tanzil : non commercial ; Leeds : GPL et « pas de modification » ; QUL, quranwbw : sans
licence ; jeux GitHub : SA ou NC-ND).

1. **Nos propres règles**, sur le texte uthmani du Complexe déjà livré (`src/domain/transliteration`,
   spécification `docs/specs/transliteration.md`). Le texte n'est pas modifié : la phonétique en est
   calculée. **Un mot latin pour chaque mot arabe** : 77 430 des deux côtés, vérifié par un test sur
   tout le Coran ; c'est ce qui permet le mot touché et le suivi dans les deux lignes.
2. **Écriture** : point sous les lettres lourdes (ḥ ṣ ḍ ṭ ẓ), ‘ pour le ‘ayn, ’ pour la hamza.
   Française (« ou », « ch », j, â î oû) pour l'appli en français ; anglaise (u, sh, ā ī ū) pour
   l'anglais **et l'arabe** (jugement : en arabe, c'est quelqu'un qui parle sans lire encore ;
   l'anglaise est l'écriture internationale). VoiceOver lit la ligne latine dans la langue de son
   écriture. « Sons à soigner en couleur » : un interrupteur (allumé par défaut, comme la maquette).
3. **« Tu lis l'arabe ? »**, dixième des onze pages du premier lancement (maquette, plan 06) :
   « Oui » → arabe seul ; « Un peu » → arabe, et un mot touché donne sa phonétique ; « Pas encore » →
   phonétique sous chaque verset. Rien n'est coché d'avance (écart 210) ; sans réponse, arabe seul.
   Changeable à tout moment : menu « Tт » du lecteur (écart 209 : l'interrupteur « Toucher un mot »)
   et Réglages › Phonétique. Réglages enregistrés (`phoneticDisplay`, `phoneticWordTap`,
   `phoneticColours`, document version 11) et synchronisés (le dernier choix gagne).
4. **« Phonétique seule »** gardée, avec la ligne « Une aide pour prononcer : le Coran reste l'arabe »
   sous le titre de chaque sourate.
5. **Sens du mot : caché** (aucune source sous licence libre) ; la feuille du mot montre la
   phonétique, les syllabes et le son à soigner (écart 212).
6. **Relecture** par la personne qualifiée du propriétaire (nom à venir) : dossier
   `gen/phonetique-relecture.md` (échantillon de 100 versets, table des exceptions, débuts de verset
   en « ou- »). Toutes les exceptions sont marquées `to-review` dans le code. **Rien ne doit être
   publié hors TestFlight avant cette relecture** (« faut bien faire les choses »).

**Calcul à l'affichage, rien de précalculé.** Mesuré sous Jest (ce serveur, Node) : tout le Coran,
mots, syllabes et sons, en 2,5 à 3,8 s, soit environ 0,4 à 0,6 ms par verset, quelques ms par page.
Précalculer coûterait 0,94 Mo (FR) + 0,90 Mo (EN) de JSON (0,49 Mo compressés) et environ 155 000
chaînes en mémoire ; les règles pèsent 42 ko de source. Une mémoire bornée garde les 400 derniers
versets (`READER_CONFIG.phonetics.cacheVerses`) : quelques centaines de ko au plus, dans le budget de
D52.

**Exceptions de Ḥafṣ** (`exceptions.ts`, toutes « à relire ») : imâla 11:41 (« majrêhâ »), ichmâm
12:11, tas-hîl 41:44 (« a-a‘jamiyyoun »), sakt 18:1, 36:52, 69:28, 75:27, 83:14, ص lu س 2:245 et 7:69,
ص ou س 52:37 (ṣ gardé, **à confirmer**), petit noun 21:88, yâ ouvert 27:36 (« âtâniya llâh »), deux
lectures de ḍa‘f 30:54. Chacune nomme son mot par sa place et par son arabe exact, vérifiés par test.

**Justesse** : sur l'échantillon de 100 versets du dossier de relecture, notre propre lecture a
trouvé 1 faute (26:31 « fa-ti »), corrigée. Le prototype (Python, hors dépôt) avait été mesuré à
environ 99 % des mots. **Aucune relecture qualifiée encore.** Par rapport au prototype, les écarts
sur les 77 430 mots sont des corrections voulues (« ana » en lecture continue, « ibrâhîm », « kallâ »,
iqlâb à la kasra, hamza sur tatweel, tiret après préfixe, exceptions).

**Pas vérifié** : sur un iPhone (VoiceOver dans les deux langues, le glisser de la feuille, la
lecture de la police Amiri Quran à côté du latin, la vitesse de défilement en mode phonétique) ; les
arrêts à l'intérieur d'un verset ne sont pas montrés ; la ghunna et les madd ne sont pas écrits
(voulu).

_Changerait si_ la relecture qualifiée corrige des règles ou la table ; si une traduction mot à mot
sous licence libre est trouvée (le bloc « Sens du mot » revient) ; si le défilement en mode phonétique
est lent sur un iPhone X (alors précalculer à la construction).

## D59 — « Lire pour un défunt » : une khatma partagée, un jardin qui ne fane jamais, sans serveur pour l'instant

Le propriétaire a validé (28 novembre 2026) la maquette « Lire pour un défunt »
(`docs/design/lire-pour-un-defunt`, branche `work/defunt-mockup`), en huit écrans : présentation,
« Son jardin est né » et l'invitation, « Choisis ta part » (30 juz ou 60 hizb), la khatma
partagée, sa version de nuit, la lecture dédiée (« Pour Abdallah ») avec le suivi de la voix,
les douas du Coran, et « Les 30 juz sont lus ». Construit ainsi :

- **Les parts sont les 60 hizb.** Un juz, ce sont ses deux hizb pris ensemble ; la grille
  « Juz / Hizb » les montre par 30 ou par 60. Une personne peut prendre plusieurs parts (question 8
  de la maquette, proposé « oui »). Une page compte une fois, dans les hizb de la personne qui la
  lit ; la dernière page de la khatma la termine ce jour-là. Règles : `src/domain/memorial`.
- **Le jardin du souvenir** est le jardin 3D du niveau 1, né à l'étape 8 (l'eau et les pelouses,
  jamais une terre nue) et mené à l'étape 60 par les pages lues ; il ne fane jamais. Ciel à part :
  aube, crépuscule ou nuit selon l'heure du vrai soleil (D51), jamais le bleu de midi ; la nuit,
  seuls des grains de lumière (pas de feuilles qui tombent, ni oiseaux, ni papillons).
- **Lire ma part** ouvre le lecteur de l'appli (`/reader/<page>?memorial=<id>`) avec « Pour
  Abdallah » dans sa pastille ; chaque page qui compte va aussi dans le jardin de la personne
  (question 10, proposé « oui »).
- **Textes religieux** : les versets viennent des données du Coran de l'appli, avec leur
  référence ; aucun sens n'est affiché tant qu'il n'est pas validé (`quotes.ts`, `validated:
false` ; liste dans les textes à valider). Rien n'est dit de ce que la lecture apporte au défunt.
- **Sans serveur** : comme les Proches (D33), une khatma créée vit sur le téléphone qui l'a faite,
  et une ligne le dit (« Pas encore relié au serveur… ») ; deux khatmas de démonstration
  (Abdallah, en cours et terminée) existent en mémoire pour le contrôle des écrans, marquées
  « Exemple ». Les tables du serveur sont écrites, **non appliquées** :
  `supabase/migrations/20261128180000_memorial_khatma.sql` (lecture réservée aux lecteurs d'une
  khatma, écriture seulement par fonctions), testées sur PostgreSQL 17 (`supabase/tests/memorial.test.mjs`).
- **Entrée** : la carte « En mémoire » de l'onglet Coran (consigne du propriétaire ; la maquette la
  mettait dans Proches).
- **Pas construit** (hors des huit écrans) : emblème, date et mode de lecture au choix, rappels,
  « Qui lit quoi », lecture d'une sourate seule, douas de la Sunna, le moment animé de la naissance
  et de la fin. Écarts 213 à 225 de `docs/design/SKILLS.md`.

_Changerait si_ le propriétaire tranche autrement les questions 4 (un plan de jardin dédié), 7
(qui voit quoi, retirer quelqu'un), 8, 10 ou 11 de la maquette, ou quand le serveur est branché
(un dépôt Supabase à écrire sur ces fonctions).

## D60 — Jardins v2 pour tous les jardins : pins bruns en sécheresse, objets Higgsfield, images redessinées

Décidé le 28 novembre 2026 par le propriétaire, après les planches avant / après des sept jardins
(`work/garden-beauty`) et la planche des objets Higgsfield (`work/hf-trial`) : **« jardins v2 »
validés pour tous les jardins**, avec un ajout : **en sécheresse, les pins (les conifères)
deviennent bruns**, au lieu de seulement griser. Branche `work/garden-v2`. Complète D40, D46 et
D52 ; les règles du jardin (`src/domain/garden`) ne changent pas.

**Ce qui change**

1. **Le « look » v2 partout** (`docs/specs/garden-levels.md`, « Passe de beauté ») : lumière,
   brume, sol vivant, tranche du sol, eau profonde, ombre au pied, matières dessinées par le shader.
   Sur l'accueil (jardin 3D vivant), chez un proche, et dans les images de repli.
2. **Pins bruns** (`garden-three.ts`, `isConiferFoliage`) : les aiguilles des conifères (les pins
   des packs, qui font aussi les cyprès du niveau 1) passent du vert à l'olive fatigué puis à la
   rouille, palier par palier avec le feuillage (0, 1, 2, 3), en gardant les clairs et les sombres
   de leur texture. Les palmiers gardent leurs palmes et leur teinte paille validée ; les feuillus
   perdent toujours leurs feuilles. Quelques lignes dans le shader de ce matériau : ni texture ni
   passe en plus.
3. **Objets Higgsfield** dans les sept jardins (26 objets : fontaines, pavillons, portes,
   lanternes, ponts, tente, moulin, abris ; jamais d'arbre), selon
   `tools/garden-3d/source/hf-objects/mapping.json`. `bake.py` les prend par défaut (`--kit` pour les
   kits seuls). Licence : conditions d'utilisation de Higgsfield, article 4.4, relues le
   28 novembre 2026 (version du 23 octobre 2026) : Higgsfield ne revendique pas les résultats et
   n'en restreint pas l'usage commercial. Détail et réserves dans `assets/models/garden/NOTICE.txt`
   (ce dépôt n'a pas de `compliance/THIRD_PARTY_NOTICES.md` : les mentions sont dans les
   `NOTICE.txt`, reprises par la page « Mentions et licences »).
4. **Trois défauts corrigés en passant**, vus en regardant les rendus de près :
   - une fontaine Higgsfield est d'une seule pièce, son eau peinte dans sa texture : elle restait
     bleue dans un jardin à sec. Le shader la vide avec l'eau du jardin (`drains` : plus pâle quand
     l'eau est basse, bassin sec en sécheresse ; les carreaux bleus des côtés restent) ;
   - une fleur fanée en entier laissait son ombre au pied sur le sol (des taches sombres dans la
     clairière sèche) : plus d'ombre sans ce qui la porte ;
   - le dôme du pavillon du niveau 1 dépassait le haut du cadre des images : sa hauteur est bornée
     (`hmax`), le pavillon est un peu plus étroit.
5. **Tout ce qui est dessiné à l'avance est refait** avec la scène de l'appli elle-même
   (`render.py`) : les 724 images de repli du niveau 1, ses 54 éléments découpés, ses 5 calques du
   premier lancement, les 4 images de sécheresse du premier lancement, les six paquets des niveaux
   2 à 7 (GLB, 244 images sèches, images d'eau, éléments découpés), et les six jardins « dans la
   brume » de « Mes jardins » (`tools/garden-pictures/mist.py`, à la place des découpes faites à la
   main : écart 193 levé).
6. **Contrôle des écrans** : une photo de plus, l'accueil en sécheresse
   (`-screenCheckSeed drought`, `ecran-jardin-sec-fr-clair`), seul endroit où le GL du téléphone
   montre les pins bruns et la fontaine vide.

**Mémoire et poids (D52, D57)** : rien ne change dans le renderer (une image en attente, carte
d'ombres libérée, 2 px par point au plus, carte d'ombres 2048², GL rendu hors écran).

|                                                                              | Avant                                             | Après                                             |
| ---------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- |
| Niveau 1, modèle (`garden.glb`)                                              | 4,88 Mo (1,74 compressé)                          | 6,12 Mo (2,63 compressé)                          |
| Niveau 1, images de repli (sèches + eau)                                     | 21,3 Mo                                           | 27,8 Mo                                           |
| Niveau 1, éléments découpés, calques, brume, sécheresse du premier lancement | 1,31 Mo                                           | 1,17 Mo                                           |
| **Dans l'appli, en tout**                                                    | **27,5 Mo**                                       | **35,0 Mo** (+7,6)                                |
| Paquets téléchargés, niveaux 2 à 7                                           | 20,1 · 25,5 · 22,4 · 22,8 · 19,0 · 18,6 Mo        | 30,5 · 37,0 · 31,3 · 31,1 · 30,9 · 24,8 Mo        |
| **Paquets, en tout**                                                         | **128,5 Mo**                                      | **185,6 Mo** (+57,1)                              |
| Modèle dans chaque paquet, niveaux 2 à 7                                     | 3,37 · 4,17 · 2,99 · 3,36 · 2,66 · 3,80 Mo        | 4,99 · 5,95 · 4,05 · 5,08 · 4,94 · 5,65 Mo        |
| Textures dans la mémoire du GPU, niveaux 1 à 7                               | 2,80 · 2,53 · 2,45 · 2,53 · 2,71 · 2,10 · 2,88 Mo | 3,50 · 3,50 · 3,50 · 3,06 · 3,84 · 3,41 · 3,93 Mo |
| Triangles du jardin complet, niveaux 1 à 7 (milliers)                        | 236 · 151 · 303 · 154 · 174 · 180 · 218           | 287 · 213 · 372 · 195 · 233 · 274 · 294           |
| Dessins du jardin complet, niveaux 1 à 7                                     | 74 · 78 · 77 · 71 · 68 · 73 · 64                  | 79 · 90 · 85 · 79 · 72 · 82 · 75                  |

Les images pèsent plus parce qu'elles montrent plus (couverture du sol, matières, ombres douces) : même
taille (1170 × 816), même qualité WebP (84). Une image de repli à l'écran occupe la même mémoire
qu'avant. **Le téléchargement d'un jardin passe d'environ 20 Mo à environ 31 Mo** (37 pour le
verger) : la décision du 27 novembre (Wi-Fi comme données mobiles) avait été prise sur 20 Mo, **à
confirmer par le propriétaire** ; sinon, réencoder les images des paquets plus bas.

Les textures restent en pixels bruts dans le GLB (pas de décodage sur le téléphone). Chaque objet
Higgsfield a la sienne : 256 px, 128 px pour les lanternes (larges de quelques pixels à l'écran).
Dans la mémoire du GPU, avec leurs réductions : 3,1 à 3,9 Mo par jardin, contre 2,1 à 2,9 Mo avant
(+0,5 à +1,3 Mo), à comparer aux 32 Mo de la carte d'ombres et aux 45 à 60 Mo du GL plein écran de
D52. Un seul jardin est en mémoire à la fois. Le coût de dessin monte davantage : 15 000 à
53 000 triangles d'objets Higgsfield par jardin complet (dessinés une seconde fois dans la carte
d'ombres), en plus de la couverture du sol de la v2.

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24) ; les rendus viennent de
Chromium sans carte graphique (SwiftShader), avec le code de l'appli. Le rythme d'affichage avec
ces triangles en plus, le journal « GPU behind » de D52, le téléchargement des nouveaux paquets (la
branche `garden-art` n'est pas poussée : tant qu'elle ne l'est pas, le manifeste de `main` ne
correspond à aucun fichier en ligne et l'appli garde l'image du niveau 1 teintée). Les pages des
auteurs des deux packs CC0 restent à relire avant une sortie sur les stores (D35).

_Changerait si_ le propriétaire veut aussi les palmiers bruns (une ligne : `CONIFER_NEEDLES`) ; si le
journal note « GPU behind » sur un jardin complet (alors alléger les lanternes, 3 500 triangles
chacune et posées jusqu'à huit fois, ou leur retirer l'ombre portée) ; si les conditions de
Higgsfield changent.

## D61 — « La première goutte » : le moment de la page 1, et un ciel par page

Décidé le 29 novembre 2026 par le propriétaire, sur la maquette du défi de design du même jour
(« La première goutte », images 01 à 06 et 09 à 14). **Deux choses sont validées, pas plus.**
Branche `work/first-drop`. Complète D52 et D57 (mémoire), D53 (police du Coran), D58 (onze pages).

**1. Le moment de la page 1** (`src/features/onboarding/first-drop.ts`, valeurs en un seul endroit)

- L'eau du lancement reste : c'est la nuit de la page 1 (même couleur, `launchWater`). La page
  attend sous le voile du lancement et démarre quand il commence à partir (`launch-session.ts`).
- La basmala s'écrit à l'encre d'or : le tracé des lettres mot par mot, de droite à gauche, puis
  les points de chaque mot, puis les voyelles en cascade, puis la rosace. Elle est dessinée à
  partir des contours de la police du Coran elle-même (`assets/ink/basmala.json`, écrit par
  `tools/quran-data/ink-paths.py` depuis le verset 1:1 des données et Amiri Quran) : rien n'est
  tapé ni redessiné, un test compare son texte à celui de la couche de données. Sa boîte est
  calculée sur son encre (1,24 cadratin au-dessus de la ligne, 0,75 dessous) : elle ne peut pas
  être coupée. Elle porte le verset pour VoiceOver.
- Une goutte se forme sous la ligne, tient, tombe au ralenti (600 points par seconde carrée).
  À l'impact : un son doux et une vibration moyenne sur la même image, une seconde vibration
  légère 110 ms après, un anneau de lumière sur le sol, et pendant une seconde et demie le jardin
  complet, en mirage. Puis l'aube : la terre nue, le plan du jardin tracé à l'or, une pousse, et
  « Une terre nue. ».
- **On n'attend jamais** : un toucher, ou la page tournée, et tout va à l'état de l'aube en
  0,32 s, sans saut. Un moment résolu avant l'impact ne sonne pas et ne vibre pas.
- **Quand il joue** : à chaque ouverture de la présentation sur sa première page, c'est-à-dire au
  premier lancement et depuis Réglages › Présentation. Jamais en revenant sur la page 1, jamais
  quand la présentation s'ouvre sur une autre page.
- **Réduire les animations** : pas de tracé, pas de goutte, pas d'anneau, pas de mirage. La basmala
  arrive en fondu, puis la nuit se fond dans l'aube en 0,6 s. Le son et la vibration restent.
- **Mémoire (D52, D57)** : aucune vue GL. Une seule image de plus, le jardin complet déjà livré
  (`h60-f0`), montée pendant le moment puis relâchée : 6 images sur la page 1 (environ 23 Mo),
  contre 17 au plus ailleurs (`stage-memory.test.tsx`). L'encre, la goutte, l'anneau et le mirage
  ne bougent que par `transform` et `opacity` ; seul le plan (six lignes) est retracé, 1,6 s.
- **Son** : le « plop » de la palette existante (synthèse, CC0, `assets/sounds/NOTICE.txt`). Le
  propriétaire a accepté de « bons sons » réels, mais aucun enregistrement à licence propre n'a
  pu être écouté ni téléchargé depuis la machine de travail (sites de sons libres bloqués) ; le
  seul candidat joignable (trois gouttes CC0 du mod « Dripping » de VoxeLibre) fait 0,2 à 0,4 s,
  avec 20 à 25 dB de souffle : pas au niveau. Rien n'a donc été ajouté. À reprendre quand des
  fichiers CC0 pourront être écoutés.

**2. Un ciel par page, comme une journée** (`story-skies.ts`, couleurs `storySkies` dans `src/ui`)

L'aube (page 1), le matin, l'après-midi doré, le gris de la soif, la cendre, l'aube qui revient
(page 6) ; la nuit des pages 7 et 8 et le papier des suivantes ne changent pas. Le ciel change
quand la page est choisie, en 1,4 s, jamais sous le doigt. En mode sombre, la même journée en
lumière basse. Le nom de l'appli et la barre d'état passent en clair quand le haut du ciel est
sombre.

Le contraste le plus faible de chaque encre sur sa bande du ciel (`story-skies.test.ts`, qui échoue
sous 4,5) ; il est aussi mesuré sur les images de l'export web (`tools/onboarding-shots/first-drop.py`) :

| Mode   | Ciel         | Nom  | Ligne récitée                 | Titre | Phrase | Consigne |
| ------ | ------------ | ---- | ----------------------------- | ----- | ------ | -------- |
| clair  | aube         | 7,1  | (basmala d'or : 4,7 au moins) | 5,3   | 4,9    | 6,4      |
| clair  | matin        | 6,5  | 11,1                          | 11,7  | 10,0   | 12,1     |
| clair  | après-midi   | 5,2  | 9,7                           | 10,6  | 9,2    | 11,3     |
| clair  | soif         | 6,6  | 9,6                           | 10,4  | 9,0    | 11,2     |
| clair  | cendre       | 7,3  | 9,7                           | 10,4  | 8,9    | 11,1     |
| clair  | aube revenue | 5,2  | 9,7                           | 10,8  | 9,4    | 11,5     |
| sombre | aube         | 16,1 | (basmala d'or)                | 8,0   | 6,3    | 8,1      |
| sombre | matin        | 14,0 | 8,9                           | 8,2   | 6,4    | 8,3      |
| sombre | après-midi   | 14,2 | 8,5                           | 7,5   | 5,9    | 7,6      |
| sombre | soif         | 14,4 | 10,7                          | 10,2  | 8,0    | 10,2     |
| sombre | cendre       | 16,7 | 12,9                          | 12,6  | 9,9    | 12,6     |
| sombre | aube revenue | 14,2 | 7,9                           | 6,9   | 5,4    | 7,0      |

Pour tenir 4,5, la phrase prend une encre plus profonde sur ces ciels (`skyBody`) et la consigne
« Glisse pour tourner la page » l'encre du titre (le vert d'action ne fait que 3,3 sur l'aube).
Deux exceptions connues, inchangées : un mot **pas encore lu** de la ligne récitée reste à 50 %
(c'est son sens), et la rosace de fin de verset est un ornement (3 pour 1).

**Ce qui n'est PAS décidé, et n'est donc pas construit** : la ligne du Coran au-dessus du jardin
sur les pages 2 à 6, la fin de l'égaliseur, les titres à 34 points, la marque calligraphiée à la
place du mot « Jannatuk », l'accueil sans carte, les autres écrans.

**Un choix à confirmer par le propriétaire.** Les images validées 01 à 06 montrent la basmala
au-dessus de la terre, et la goutte qui tombe de la ligne. La page 1 fait donc ainsi, et n'a ni
ligne ni fil de la voix sous son jardin (rien n'est encore lu sur la terre nue) ; ils arrivent
avec la page 2, à leur place habituelle. Si le propriétaire préfère garder aussi la page 1 comme
les autres en attendant sa décision sur la ligne, c'est un réglage (`threadFromFirstPage`,
`BASMALA_LINE`).

**Pas vérifié sur un iPhone** : le rythme réel à 60 images par seconde, le coût du masque du
mirage, le son et les deux vibrations sur la même image que l'anneau, le raccord avec le voile du
lancement, le symbole de la goutte (`drop.fill`). Vérifié : l'export web image par image, en clair
et en sombre, et les tests.

_Changerait si_ l'iPhone 13 se ferme ou saccade pendant le mirage (alors : un simple fondu sans
masque) ; si de vrais sons d'eau CC0 sont fournis ; si le propriétaire tranche la place de la
ligne du Coran.

## D62 — Accueil, design B : la carte du bas devient une bulle de verre épinglée à ce qui pousse

Décidé le 29 novembre 2026 par le propriétaire, qui a choisi le design B
(`/home/claude/gen/question3-accueil-B.jpg`) : l'accueil v3 tel quel, **sans la carte blanche du
bas** (« Un palmier-dattier pousse / 3 pages sur 10 du hizb 25 », son anneau, son chevron). Son
contenu devient **une petite bulle de verre épinglée à l'élément qui pousse dans le jardin 3D** :
un point sur la plante, un fil, la bulle. Branche `work/home-b`. Complète D40, D52 et D57.

**Ce qui change**

1. **La bulle** (`src/features/home/growth-callout.tsx`) : verre de la charte (`GlassSurface`,
   forme `callout`, rayon 12, teinte du panneau pour ses deux lignes), titre en Footnote Emphasized,
   ligne en Caption (écart 236), point blanc à cœur vert et fil blanc (`calloutLeader`). Les mots
   sont ceux de la carte, sans changement (`callout-content.ts`) : « Un … pousse », « Le … t'attend »
   en sécheresse, « n pages sur m du hizb h » ; quand rien ne pousse à l'écran, « n hizb sur 60 ».
2. **Où elle se pose** (`callout-placement.ts`, fonction pure testée) : sous la plante, centrée,
   à 32 points ; au-dessus quand le bouton d'eau ne laisse pas la place ; fil raccourci à 12 points
   avant d'abandonner ; elle glisse le long des marges sans les passer ; **cachée** (fondu de 160 ms)
   quand la plante passe sous l'en-tête, derrière le bouton d'eau, hors de l'écran ou derrière la
   caméra. Elle ne se met pas en miroir en arabe : elle montre un endroit du jardin, qui ne l'est pas
   (`right-to-left.md › Controls`) ; ses mots s'alignent sur la langue.
3. **Son ancre** : la plante qui pousse quand elle est dessinée ; sinon (terre nue avant la première
   page, sécheresse qui cache la plante, jardin affiché complet) **le pied de la fontaine**, au
   centre (`GARDEN_3D.centreAnchor`). Tant que le jardin 3D n'a pas dessiné sa première image
   (ou pour de bon, sans GL ni modèle), c'est l'image fixe qui se voit, même caméra : la bulle est
   épinglée à sa fontaine dès que l'écran a sa taille, sans attendre le GL. Correction du
   29 novembre 2026 : sur les photos du simulateur d'iPhone (commit 515be4e), aucune bulle ne se
   voyait, parce qu'elle attendait une première image GL qui n'arrive pas dans le simulateur
   (l'image fixe y reste : pas de pousse ni d'anneau de croissance sur ces photos).
4. **La projection** (`garden3d/project-point.ts`) : la caméra du jardin est orthographique ; la
   position à l'écran se calcule avec les fonctions de `camera-rig.ts` et `glide.ts`, testée contre
   la projection de three.js elle-même. `GardenSurface.setAnchorListener` la calcule **après chaque
   image dessinée, seulement si un point a bougé d'un quart de point** : aucun contexte GL de plus,
   aucune image de plus, rien quand la caméra est au repos (30 images par seconde au repos et une
   seule image en attente restent ceux de D52 et D57). Côté écran, la position va dans des valeurs
   partagées de Reanimated : aucun rendu React pendant qu'on tourne le jardin, un seul quand la
   bulle se cache ou réapparaît.
5. **Toucher la bulle** fait ce que faisait le chevron : la caméra va à la plante, un second toucher
   revient (`lookAtGrowth`). Quand rien ne pousse, ce n'est pas un bouton.
6. **Accessibilité** : bouton nommé par son texte, avec l'indice de la carte ; lu avant « Lire et
   arroser » ; chaque ligne coupée après deux lignes à grande taille (écart 234), le texte entier
   dans le libellé ; cible de 44 points ; caché de VoiceOver quand il est caché à l'écran ; verre
   opaque avec « réduire la transparence ».
7. **Mouvement** (`CALLOUT_MOTION`) : quand l'élément qui pousse change, la bulle naît de son point
   (92 % → 100 %, 220 ms, ease-out fort) ; avec « réduire les animations », un fondu seul (écart 237).
   Elle suit la caméra sans aucun lissage.
8. **Le bas de l'écran** : « Lire et arroser 3/5 » et la rosace gardent leur place et leur style,
   sans le verre du dock. « L'eau est revenue » (jardin ranimé) garde sa rangée de verre, au-dessus
   des boutons, ce jour-là seulement. En-tête, pastille du proche, avatar et barre d'onglets ne
   changent pas. La terre morte et la khatma terminée gardent leurs pages (elles n'avaient pas la
   carte).

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24). Les photos viennent de
l'export web dans Chromium sans carte graphique (SwiftShader). Restent à voir sur le téléphone : le
verre du système derrière la bulle, la bulle qui suit le doigt sans retard, l'animation d'entrée,
VoiceOver et l'ordre de lecture, l'arabe en miroir sur iOS (le web ne met pas l'appli en miroir de
la même façon). La bulle ne sait pas si un arbre cache la plante (pas de test d'occlusion).

_Changerait si_ le propriétaire trouve la bulle trop transparente sur le jardin (sa teinte est celle
du panneau, `panelVeil`) ou veut la plante, pas la fontaine, comme ancre en sécheresse (il faudrait
alors connaître la place de la plante sans la dessiner).

## D63 — Les lectures « deux fois plus lentes » de la preuve vocale : du bruit de la CI, pas une régression ; un contrôle n'est plus relu à l'identique, un étalon dans la preuve

Décidé le 29 novembre 2026 (développeur, branche `work/voice-speed`), après la preuve vocale de la
CI : médianes de 2,9–3,7 s par lecture à `16b908f`, 4,2–8,1 s à `31c4f54` (après D54, D55, D57),
pour la même reconnaissance (2 sur 5, 0 faux). Complète D54 et D64 ; ne change pas l'attention
flash (éteinte sur iOS par D64).

**Trouvé (mesures)**

1. **La CI ne mesure pas une régression.** Neuf preuves de la CI (même image `macos-26-arm64`,
   même modèle `base`) : avec le **code vocal de `16b908f`** (sans flash, contrôle de la dernière
   phrase), sept exécutions donnent des médianes de **3,1–3,6 s** (`6f46ea0`), 3,3–6,6 s, 3,7–6,3 s,
   3,6–7,3 s, 4,1–6,5 s, **4,5–8,6 s** (`423da7a`, sans aucun contrôle sur deux extraits) et
   2,9–3,7 s (`16b908f`) ; avec flash et D54 : 3,5–6,2 s (`0d58c67`) et 4,2–8,1 s (`31c4f54`).
   `16b908f` était l'une des deux exécutions rapides. Entre `423da7a` et `16b908f`, aucun fichier de
   la voix n'a changé. Dans le simulateur, whisper.rn utilise sa tranche précompilée « générique »
   (`WSP_GGML_CPU_GENERIC`, sans le code ARM des produits quantifiés) et pas de Metal : compilée
   ainsi ici, une lecture prend **15 à 18 s au lieu de 2 à 6 s**. Le temps d'un Mac partagé de
   GitHub pèse donc plus que le code.
2. **Rejoué sur l'ordinateur** (`tools/voice-bench/proof-replay.test.ts` : les cinq extraits de la
   CI en temps réel, le vrai moteur, la vraie recherche, le vrai contrôle, le whisper.cpp de
   l'appli, deux fils) :

   | variante (même machine, à la suite)           | lecture, médianes par extrait | contrôle, max |
   | --------------------------------------------- | ----------------------------- | ------------- |
   | sans flash, contrôle de la dernière phrase    | 6,0–6,7 s                     | 7,0–10,9 s    |
   | sans flash, contrôle de toute l'écoute (D54)  | 6,0–6,5 s                     | 6,8–11,2 s    |
   | flash, contrôle de la dernière phrase         | 2,1–2,5 s                     | 4,4–8,6 s     |
   | flash, contrôle de toute l'écoute (`31c4f54`) | 2,2–3,1 s                     | 5,1–8,8 s     |

   Lu directement (pilote, mêmes extraits) : 3, 6 et 10 s d'audio coûtent 6,2 / 6,2 / 6,4 s sans
   flash, 2,3 / 2,6 / 2,7 s avec ; compilé « générique » : 17,9 s sans, 15,2 s avec. **L'attention
   flash accélère** sur processeur ; **relire toute l'écoute ne coûte rien** (l'encodeur lit 30 s
   quelle que soit la longueur ; un contrôle de deux passages sur 8, 16 et 24 s : 2,0 / 1,9 / 2,0 s ;
   chaque extrait de la CI n'a d'ailleurs qu'une phrase).

3. **D57** ne peut pas compter un chargement dans une lecture : le modèle n'est jamais libéré micro
   ouvert, et il se charge dans `start`, avant la première lecture. **D55** n'est pas dans la preuve
   (elle n'utilise pas l'écran d'écoute).
4. **Ce qui coûte vraiment** : une lecture demandée pendant un contrôle l'attend (le maximum d'une
   écoute ≈ un contrôle + une lecture), et **le dernier contrôle relisait à l'identique** le
   contrôle d'avant (même son, mêmes passages) : 3 relectures sur 13 dans l'écoute rejouée
   (17,6 s sur 74 s de contrôles, avec flash). L'écran d'écoute ne fait ce dernier contrôle que si
   des mots sont venus depuis ; la preuve le fait toujours, avec la deuxième chance (que l'écran
   n'utilise pas : `use-listening.ts` n'appelle jamais `check(…, true)`).
5. **Sans flash (D64), les lectures changent** : 28 des 208 lectures libres du banc diffèrent
   (19 des 64 des lecteurs ordinaires). Le résultat, lui, tient (banc de D54, 208 extraits, toutes
   les lectures libres et tenues refaites sans flash ; contrôles faits sur les extraits que les mots
   laissent sans réponse, comme l'appli — la même méthode redonne 88,9 % avec flash) :

   | 208 extraits             | D54, flash | **sans flash (D64)** |
   | ------------------------ | ---------- | -------------------- |
   | mots seuls               | 76,9 %     | 76,9 %               |
   | mots puis contrôle       | 84,1 %     | **84,6 %**           |
   | juste ou listé           | 88,9 %     | **89,4 %**           |
   | lecteurs ordinaires      | 76,6 %     | 76,6 %               |
   | récitants professionnels | 94,4 %     | 95,1 %               |
   | faux / listé sans le bon | 0 / 0      | **0 / 0**            |

   L'écoute continuée jusqu'à 15 s (92,3 % de D54) n'a pas été refaite sans flash.

**Décisions**

1. **Un contrôle n'est pas relu à l'identique** (`whisper-speech-engine.ts`, `checkHeard`) : dans
   une même écoute, le même son tenu aux mêmes textes (et au même nombre de lettres) redonne les
   lectures de la fois d'avant, sans nouvel appel natif. Une autre écoute, un autre son ou d'autres
   textes relisent. Aucune décision ne change (mêmes lectures).
2. **Un étalon dans la preuve** (`timeVoiceReading`, `voice-proof-run.ts`) : avant les extraits,
   deux lectures de 5 s de silence, la seconde chronométrée : « voice-proof: yardstick, … took N ms
   on this Mac ». Deux exécutions se comparent par leurs lectures divisées par l'étalon.
3. **Outils** : la preuve rejouée sur un ordinateur (`proof-replay.test.ts`, `VOICE_PROOF_*`) ; le
   pilote du banc prend `WHISPER_DRIVER_FLASH_ATTN=0`.
4. L'attention flash reste éteinte (D64). Si elle revient sur Metal, ces mesures disent seulement
   qu'elle accélère le processeur ; sur le simulateur, l'éteindre ralentit la preuve.

**Pas vérifié** : rien sur un iPhone ni dans le simulateur (Metal, tranche ARM générique) ; les
temps de l'ordinateur viennent d'une machine partagée (deux cœurs) : les rapports entre variantes
tiennent, pas les secondes ; la preuve rejouée sans flash avec ce changement n'a pas pu être
chronométrée proprement (machine chargée, lectures de 8 à 23 s, délais dépassés).

_Changerait si_ l'étalon montre des lectures lentes à vitesse de Mac égale (chercher alors dans le
code) ; si l'écran d'écoute doit faire la deuxième chance (la preuve et l'écran divergent, point 4).

## D64 — Fermeture à l'ouverture de l'écoute : pas d'attention « flash » sur l'iPhone, un seul maître de la session audio, chaque pas de la voix dans le journal

Décidé le 29 novembre 2026 (développeur, branche `work/listen-crash`), après une fermeture de la
version TestFlight de `31c4f54` sur l'iPhone 13 du propriétaire (A15, 4 Go, iOS 26.7.1), sans
erreur JavaScript (journal D52) : « voice model: loading » à 09:08:58.130 sur l'onglet Coran, « load
finished (ready or failed) » 0,3 s après, ouverture de `/listening` à 09:08:59.458, puis plus rien.
Le battement du journal tombant vers :01.3, l'appli est morte **dans les ~2 s** après l'ouverture
de l'écoute (pas « dans les 10 s ») : pendant le démarrage du micro natif, ou sa première seconde
(la première lecture de Whisper vient au plus tôt ~1,2 s après le début d'une voix). La fermeture
(3) de `16b908f` (D57) était au même endroit, « juste après la feuille du micro », **sans** attention
flash. La mémoire était basse (appli juste lancée, GL des jardins rendus). **Aucun rapport d'iOS
(.ips) n'a été lu : la cause n'est pas prouvée.** Révise le point 3 de D54 pour le téléphone.

**Trouvé (code)**

1. **Ce qui ne peut pas planter ainsi** : le contexte nul. whisper.rn 0.7.4 rejette en JavaScript
   un modèle qui ne se charge pas (« Failed to load the model ») et toute lecture sur un contexte
   absent (« Context not found ») ; l'écoute ne s'ouvre jamais sur un modèle qui n'a pas chargé
   (`whisper-speech-engine.ts` lève l'erreur avant d'ouvrir le micro : écran d'erreur calme). Le
   « chargé ou échoué » du journal ne le disait pas : il le dit maintenant.
2. **Pas d'enregistreur temps réel de whisper.rn** : l'appli ne l'utilise pas (ni
   `transcribeRealtime`, ni ses options `audioSessionOnStartIos` / `audioSessionOnStopIos`). Le
   micro est **notre module Swift** (`modules/voice-capture`, AVAudioEngine, catégorie `.record`)
   et Whisper ne reçoit que des tableaux (`transcribeData`), un à la fois.
3. **Deux maîtres de la session audio** : expo-audio (les sons de l'interface, lecteurs créés avec
   `keepAudioSessionActive`) active la session sur sa propre file, à tout moment après un son ;
   le module du micro la passe en `.record` et la désactive à l'arrêt, sans qu'expo-audio le sache.
4. **Le moteur audio n'était pas changé sur une seule file** : le démarrage et l'arrêt sur la file
   des fonctions d'Expo, les arrêts du système (interruption, remise à zéro, arrière-plan) sur le
   fil de la notification, le redémarrage après un changement de route sur `controlQueue`.
   AVAudioEngine n'est pas fait pour être touché de deux fils à la fois (retrait du robinet pendant
   un redémarrage).
5. **L'attention flash sur Metal n'avait jamais tourné** : D54 l'a mesurée sur le processeur du
   banc ; whisper.rn la laisse éteinte par défaut ; sur le GPU elle prend d'autres noyaux Metal et
   un autre rembourrage des caches (32 au lieu de 1, `whisper_kv_cache_get_padding`). Elle n'est
   pas le seul suspect : `16b908f` est tombé sans elle.

**Décisions**

1. **Pas d'attention flash** au chargement de Whisper (`WHISPER_CONTEXT_OPTIONS`, défaut de
   whisper.rn) ; **GPU demandé** (défaut de whisper.rn) ; pas de Core ML (aucun encodeur livré).
   Coût : ~60 Mo de tampons de plus (290,6 au lieu de 227,8 Mo, mesure de D54) ; les lectures sont
   les mêmes (D54). Après un chargement **refusé par Whisper sur le GPU**, le chargement suivant de
   la session se fait sur le processeur (plus lent, noté au journal).
2. **Le chargement dit ce qu'il a donné** : « voice model: ready (gpu on|off: raison, flashAttn
   off) » ou « voice model: failed: <échec>: <raison> » ; le préchargement note « preload
   ready|failed ». Un échec ne laisse jamais ouvrir le micro (inchangé, désormais testé).
3. **Un seul maître de la session audio** : dès que le micro va s'ouvrir, les sons la rendent
   (`setIsAudioActiveAsync(false)` d'expo-audio : lecteurs arrêtés, plus aucune activation de sa
   part), avant le démarrage natif (même file d'Expo, dans l'ordre) ; à la fermeture du micro, la
   catégorie « ambient » est remise puis la session reprise, et un son demandé entre-temps (le
   « trouvé ») attend cette reprise. Le micro reste en `.record`, mode par défaut.
4. **Toutes les modifications du moteur audio sur `controlQueue`** (démarrage, arrêt, arrêts du
   système, fin du fichier de la preuve vocale, redémarrage). Un tampon qui arrive dans un autre
   format que celui du convertisseur reçoit un convertisseur refait pour lui.
5. **Chaque pas de la voix au journal de la session** (D52) : « voice model: loading / ready /
   failed / released / freed », « mic: starting (audio session .record, engine, tap) / recording
   started / first audio / ended / stopping / stopped / start failed », « transcribe: chunk N start
   (x s of audio) / end (N ms) / failed » (les trois premières lectures d'un modèle, puis une sur
   dix : le journal garde 30 lignes), « held reading: start / end ». Et **le module Swift écrit
   lui-même son dernier pas** dans `Documents/voice-capture-step.txt` (« audio session category
   set », « audio session active (48000 Hz) », « engine built, input … », « tap installed »,
   « engine started », « first buffer … », « stopping », « stopped ») : au lancement suivant, une
   fermeture native l'ajoute à sa trace (« microphone module: … »).

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur ici (D24) ; le Swift n'est
pas compilé ici (la CI iOS le compile). Les tests vérifient la logique en TypeScript et lisent le
Swift comme du texte (une seule file, le nom du fichier du pas).

**Ce que le rapport d'iOS dira** (Réglages › Confidentialité et sécurité › Analyse et
améliorations › Données d'analyse, un fichier « Jannatuk-….ips » à 09:09) : un `EXC_CRASH
(SIGABRT)` avec `NSException` « com.apple.coreaudio.avfaudio » et « required condition is false »
dans `-[AVAudioNode installTapOnBus…]` ou `AVAudioEngine start` désignerait le micro ; un
`EXC_BAD_ACCESS` dans `wsp_ggml_metal_…` / `MTLCommandBuffer` sur le fil de whisper.rn désignerait
Metal (attention flash si `flash_attn_ext`) ; un **JetsamEvent** à la même heure, la mémoire ; un
`0x8badf00d`, un blocage du fil principal. Le prochain journal dira de lui-même le pas.

_Changerait si_ le rapport d'iOS montre une autre cause ; si une version de contrôle sur l'iPhone
montre l'attention flash sûre sur Metal (la remettre, une ligne : 60 Mo de moins) ; si la reprise
de la session après le micro fait taire des sons (alors reprendre plus tôt).

## D65 — Lecteur : la goutte suit le doigt, puis la gravité finit sa chute

Décidé le 29 novembre 2026 par le propriétaire. Branche `work/drop-scroll`. Complète D41 (défilement
continu, règle des pages), D61 et la goutte du lecteur (maquette-wow, images 21 et 22 ; chute
ralentie le 28 novembre). **La goutte d'Accueil ne change pas** (elle ne suit pas le doigt).

**Ce qui change**

1. **Avant que la page compte, le doigt mène la goutte** (`drop-scroll.ts`, fonctions pures testées ;
   `scroll-drop-overlay.tsx`). La page « en attente » est celle qui comptera dès que sa fin arrivera
   à l'écran : son temps atteint, son haut vu, sa fin pas encore, et nouvelle pour la khatma
   (`nextDropPage`). Pendant le dernier quart d'écran avant que sa fin arrive en bas, la position du
   défilement seule fait la goutte : elle perle au bout du fil de la page (première moitié du
   chemin, de 20 % à 100 % de sa taille), puis glisse vers la pastille (40 % de sa chute au seuil).
   Revenir en arrière la fait remonter, puis la rétrécit. Aucune courbe, aucune durée : la goutte est
   le doigt (`gestures › Track phase`). Elle ne s'étire pas tant que le doigt la tient. Tant que la
   pastille n'est pas là, elle vise **le compteur du jour** (« 3 /5 », en bas à gauche), juste sous
   l'endroit où l'anneau de la pastille viendra ; quand l'anneau apparaît, la visée glisse vers lui
   (ressort amorti, 0,4 s). Viser le milieu de l'écran la faisait repartir en arrière (vu sur les
   images de l'export).
2. **Au seuil, la page compte** (la règle de D41 ne change pas : temps, haut et bas vus, pas de
   lancer trop rapide). La goutte part **d'où elle est, à la vitesse qu'elle avait** (vitesse lissée
   sur 48 ms, oubliée si le défilement s'est arrêté depuis plus de 100 ms, au plus deux fois la
   vitesse d'arrivée de la chute) et la gravité de la chute existante la finit : environ 0,8 s depuis
   le repos pour les 60 % qui restent, moins si le doigt allait vite. Étirement, éclaboussure, son et
   vibration de l'arrivée sont ceux d'avant, sur la même image que l'arrivée. Le compteur passe alors
   de 4 à 5 et la pastille dit ce qui a grandi.
3. **Lancer rapide** : passé le bord sans que la page ait compté (lancer au-delà de 1,5 écran par
   seconde), la goutte continue avec une résistance croissante, sans dépasser la moitié de ce qui
   reste ; si la page compte quand le défilement ralentit, elle part de là. Si la fin de la page sort
   par le haut sans qu'elle compte, la goutte rétrécit et s'efface en 200 ms (ease-out fort).
4. **Une goutte par page qui compte** : chaque page a la sienne ; deux gouttes peuvent tomber à la
   fois (deux emplacements), la pastille va du premier compte au dernier, le compteur avance d'une
   page à chaque arrivée. Une page déjà lue n'a pas de goutte. La lecture suivie à la voix garde une
   goutte pour les pages qu'un verset termine ensemble (elles tomberaient l'une sur l'autre).
5. **Réduire les animations** : pas de goutte, ni suivie ni minutée ; la pastille dit tout de suite
   ce qui a été reçu, et **le nombre du compteur change en fondu** (420 ms, sans mouvement).
6. **Les pages comptées sans défilement** (le temps atteint alors que la fin est déjà vue, la voix)
   gardent la goutte minutée d'avant, depuis la fin de leur page.

**Comment** : le décalage du défilement arrive au fil de l'interface par les événements natifs
(`useScrollOffset` de Reanimated, `list-scroll-offset.ts`) ; la page en attente passe à l'écran
seulement quand elle change. Aucun rendu React par événement de défilement ni par image ; rien ne
tourne quand rien ne bouge. **Mémoire (D52, D57)** : aucune vue GL, aucune image, aucun rappel
d'image permanent ; 30 images par seconde au repos inchangées.

**Vérifié** : tests purs (progression, pose, retour, résistance, chemin identique à la chute
minutée, plan de gravité, vitesse, page en attente) ; test de l'écran (la goutte suit le défilement
et y revient, rien ne compte avant le seuil, le relais part du même point, la chute s'accélère,
arrivée avant une seconde, compteur et son ; pas de goutte pour une page déjà lue ; aucune goutte
avec « réduire les animations ») ; images de l'export web dans `/home/claude/gen/goutte-scroll/`.

**Pas vérifié** : rien n'a tourné sur un iPhone (D24). La sensation au doigt (la part du chemin, la
résistance, la vitesse transmise) se règle sur le téléphone ; les valeurs sont dans
`READER_CONFIG.drop.scroll`. Le Chromium de l'export n'a pas le défilement inertiel d'iOS.

_Changerait si_ le propriétaire veut voir la pastille dès que la goutte perle (aujourd'hui elle
apparaît au seuil, quand la page compte : sinon elle viendrait et repartirait quand on remonte), ou
une goutte qui va plus loin avec le doigt.

## D66 — Fermeture en feuilletant vite l'introduction : des images à sa taille, le cache vidé en la quittant, la mémoire au journal et en CI

Décidé le 29 novembre 2026 (développeur, branche `work/onboarding-stress`), après une fermeture de
la version TestFlight de `31c4f54` (qui a déjà D57) sur l'iPhone 13 du propriétaire (4 Go, iOS
26.7.1), sur `/onboarding`, sans erreur JavaScript (journal D52) : 5 glissements à 09:37:54–
09:38:05, l'appli en arrière-plan 15 minutes (09:38:07 → 09:53:41), puis **25 glissements en 19 s**
(09:53:42 → 09:54:00, souvent 0,4 à 0,6 s d'écart : des allers et retours rapides), dernier signe
de vie à 09:54:00.896. Les gestes ne réécrivent pas le journal (seuls l'écran, les appels natifs,
l'état de l'appli et le battement de 10 s le font) : l'appli est morte **entre 0,9 et ~11 s** après
le dernier geste, pas forcément « dans la seconde ». **Aucun rapport d'iOS (.ips, JetsamEvent) n'a
été lu : la cause n'est pas prouvée.** Complète D57 (point 4).

**Mesuré** (Jest, le vrai écran : l'horloge de l'histoire, la scène, les sons ; 50 coups rapides,
0,45 s d'écart, trois pages en avant et deux en arrière sur tout le parcours,
`fast-flick-stress.test.tsx`)

1. **Les images grandissent avec la marche rapide.** 21 images distinctes montées à la fois
   (1170 × 816, 3,8 Mo décodées chacune : **80 Mo**) : tout le jardin qui pousse, quand une page est
   choisie avant que la scène soit arrivée à la précédente (le test de D57 bornait le repos et une
   marche d'une page à la suivante à 17, pas une marche relancée en route). Et **31 images
   distinctes montrées (118 Mo) dès les dix premiers coups**.
2. **Elles restent toutes décodées.** Lu dans expo-image 58 (`ImageView.swift`) : pour un fichier de
   l'appli dans une version publiée, l'adresse est le chemin complet dans le paquet, que
   `UIImage(named:)` ne trouve pas (`localAssetName` en fait `var/containers/…`) ; l'image passe donc
   par SDWebImage, avec `cachePolicy="memory"`, dans le cache mémoire partagé, **sans limite de
   taille par défaut** (l'appli n'appelle pas `Image.configureCache`), vidé seulement sur un
   avertissement mémoire d'iOS. (D57 disait `UIImage(named:)` ; dans les deux cas, un cache de tout
   le processus qui garde chaque image décodée tant que l'appli vit.) Pas vérifié sur l'iPhone.
3. **Rien d'autre ne fuit.** Rappels d'image (`useFrameCallback`) : 3 vivants au repos, 4 au plus,
   revenus à 3 (réinscrits ~3,5 fois par geste quand la scène se redessine : du travail, pas une
   fuite). Minuteries : revenues au départ (jusqu'à ~500 travaux en attente pour le fil de
   l'interface juste après un rendu, sans croissance). **Lecteurs de sons : les 10 de la palette,
   créés une fois pour toute l'appli, aucun par page** (pas de lecteur expo-audio par page posée).
   Sons et vibrations : un son de page et un « tic » par page où l'on s'arrête (le délai de 150 ms
   existait déjà), plus ceux de la première goutte, une fois. Pas de GL dans l'introduction ; rien
   de propre à l'audio après 15 minutes en arrière-plan n'a été trouvé (expo-audio met ses lecteurs
   en pause au départ et les reprend au retour).

**Confiance** : moyenne-faible. Les images sont ce qui grandit, et elles grandissent exactement
quand on feuillette vite ; mais ~120 Mo d'images ne suffisent probablement pas seuls à atteindre
la limite d'iOS pour une appli de premier plan sur 4 Go, et le reste de l'empreinte n'est pas
mesuré sur le téléphone.

**Décisions**

1. **Les images de l'introduction à la taille où elle les montre** : 828 × 577 (deux pixels par
   point d'un jardin de 414 points, les mêmes proportions), **1,9 Mo décodées au lieu de 3,8**.
   `tools/garden-pictures/intro-pictures.py` fait les 35 images (jardins de l'histoire et leur eau,
   ce qui pousse, la sécheresse, l'aperçu de l'objectif, les jardins des trois proches, le mirage de
   la première goutte ; 1,4 Mo dans l'appli) et `intro-pictures.generated.ts`. L'accueil et les
   jardins gardent les images en taille réelle. **Rendu** : sur un écran 3x, le jardin (1240 px)
   était déjà agrandi 1,06 fois, il l'est 1,5 fois : un peu plus doux, **à montrer au
   propriétaire** ; une ligne pour revenir (`WIDTH` dans l'outil, puis le relancer). Mesuré après :
   21 images montées = **40 Mo** (80 avant), 31 montrées = **59 Mo** (118).
2. **Le cache mémoire d'expo-image est vidé quand l'introduction se démonte**
   (`Image.clearMemoryCache`) : l'accueil et son jardin 3D ne partent pas avec ~60 Mo d'images de
   l'introduction ; ses propres images sont décodées de nouveau en se montrant.
3. **La mémoire au journal** (D52) : toutes les cinq pages où l'on s'arrête, une ligne écrite tout
   de suite, « intro: settle N on page P, X pictures mounted (~Y MB decoded), Z sound players »
   (`intro-journal.ts`). Une ligne sur cinq laisse la place aux gestes dans les 30 lignes.
4. **La chasse au plantage feuillette vite** : après la marche calme jusqu'à la dernière page, 30
   coups rapides, 0,45 s d'écart, deux pages en arrière et une en avant, jusqu'à la première
   (`flickPlan`). Le rapport donne le pic de mémoire pendant ces coups, d'où il part et où il
   finit (« fast flicks: peak … »). Toujours sans vrai toucher (les reconnaisseurs natifs ne sont
   pas exercés) et avec la mémoire du GPU du Mac.

**Pas changé** : la portée des images montées pendant une marche (essayé : ne garder que celles de
l'endroit où est la scène à sa nouvelle page au lieu de l'union des marches relancées ; le pic n'a
pas bougé, c'est une seule marche qui monte tout le jardin qui pousse : annulé) ; les sons et les
vibrations (déjà un seul par page posée) ; la réinscription des rappels d'image.

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur ici (D24). Jest compte les
vues et lit la taille des fichiers, pas la mémoire d'iOS.

**Ce que le rapport d'iOS dira** (Réglages › Confidentialité et sécurité › Analyses et
améliorations › Données d'analyse, vers 09:54) : un **`JetsamEvent-….ips`** où Jannatuk est le
`largestProcess` avec la raison `per-process-limit` (et ses `rpages`, la mémoire qu'il avait)
confirmerait la mémoire de l'appli ; la raison `vm-pageshortage` dirait une mémoire manquante pour
tout le téléphone (d'autres applis pendant les 15 minutes), moins notre faute. Un
**`Jannatuk-….ips`** dirait autre chose : `EXC_BAD_ACCESS` dans SDWebImage ou ImageIO (décodages
simultanés pendant les coups), `com.apple.coreaudio.avfaudio` ou un fil d'expo-audio (le son
d'une page après la reprise de la session), Hermes ou le fil de l'interface de Reanimated
(worklets), ou `0x8badf00d` (fil principal bloqué). Le journal de la prochaine fermeture dira de
lui-même combien d'images étaient montées.

_Changerait si_ le rapport d'iOS montre une autre cause ; si le propriétaire trouve le jardin de
l'introduction trop doux (revenir à 1170, ou 3x d'un jardin plus petit) ; si le journal montre
encore la mémoire grimper (alors borner le cache, `Image.configureCache({ maxMemoryCost })`, ou ne
monter qu'une fenêtre glissante de la marche).

## D67 — Accueil « Ton jardin » plus clair : chaque nombre nommé, la journée à part, un chantier lisible

Numéro : D67, le prochain libre de `main` après la fusion du 29 novembre 2026 (D63 manque, sans
doute pris par une autre branche). Consigne du propriétaire du
29 novembre 2026, écrite d'après une capture du TestFlight précédent (version à carte, jardin
neuf). Branche `work/home-b-fix`, par-dessus le design B (D61), qui reste.

**Ce que disaient les éléments de la capture** (vérifié dans le code et les données) :

- « ≋ 1 j » : la série de jours de lecture d'affilée (`getStreak` ; « arroser » = lire). Le libellé
  VoiceOver le disait (« 1 jour de suite ») ; l'écran, non.
- Le cercle vert « 0 » : la lettre **O**, l'initiale du compte (« Omar », le compte de
  démonstration du module social, D25), sur l'avatar qui ouvre le profil. Pas un compteur.
- « 2/7 » dans le bouton : les pages lues aujourd'hui sur l'objectif du jour choisi
  (`getTodayProgress`). « 2 pages sur 11 du hizb 1 » : les pages lues du hizb en cours, qui font
  pousser l'élément de ce hizb (`currentHizbPagesRead / currentHizbPageCount`). Deux progressions
  différentes, qui coïncidaient ce jour-là (le premier jour, tout ce qui est lu l'est aujourd'hui).
- « Mostapha · 42 hizb, arrosé depuis 21 j » : le premier proche, ici un proche de démonstration
  (`src/data/social/demo-data.ts`) ; 21 j est **sa série** de jours de lecture d'affilée
  (`streakDays`), pas une date de dernier arrosage (qui donne « arrosé il y a n j »).
- La rosace : « Reconnaître un passage » (l'écoute d'une récitation, D27).
- Le cercle lumineux : l'anneau doré au pied de ce qui pousse (`life-three.ts`), décoratif, qui ne
  réagit pas au toucher.
- La caméra : glisser fait tourner, pincer zoome (×1 à ×2), toucher deux fois zoome, tenir
  contemple ; VoiceOver a « tourner », « revenir », « contempler ». Aucune sélection d'élément.

**Ce qui change**

1. **Série nommée** : « 1 j » dans la pastille, « d’arrosage » juste dessous (hors de la pastille,
   pour qu'elle garde sa largeur et le titre sa ligne sur un iPhone de 375 points) ; VoiceOver :
   « 1 jour d’arrosage de suite ».
2. **Deux progressions distinctes** : la bulle de ce qui pousse dit « Hizb 1 : 2 pages sur 11 » ;
   la journée a sa rangée de verre au-dessus des boutons, « Aujourd’hui : 2 pages sur 7 » et une
   barre par page de l'objectif (`SegmentProgress`, la jauge de maquette-wow), lue par VoiceOver
   comme une barre de progression nommée « Aujourd’hui » (écart 243).
3. **« Lire et arroser »** devient un bouton plein simple, avec sa goutte : plus d'eau dedans, plus
   de trait turquoise qui ressemblait à une poignée. Ses mots ne changent pas (« Lui donner de
   l’eau », « Continuer la lecture »).
4. **« Reconnaître »** a son nom sous la rosace ronde, comme un onglet (la rosace était seule
   depuis v3) ; à grande taille de texte, en une colonne, le nom est dans sa capsule.
5. **La pastille du proche** dit à qui sont les chiffres et ce qu'ils comptent, une taille plus
   petite que la progression : « Chez Mostapha · 42 hizb, 21 j d’arrosage », écrit comme la série
   de la personne dans l'en-tête (« 26 j d’arrosage ») ; « arrosé il y a n j » reste pour un proche
   sans série.
6. **Le premier hizb** relie la lecture à son effet dans la bulle : « Chaque page lue fait grandir
   ton jardin ». Plus tard, la bulle garde ses deux lignes.
7. **Cadrage** : un jardin neuf est cadré 1,4 fois plus près, autour de la fontaine (là où le
   premier hizb creuse les canaux), puis la vue s'élargit hizb après hizb jusqu'au cadre habituel
   au 10ᵉ (`GARDEN_3D.stage.early`, `earlyFrameZoom`). L'image fixe et la 3D gardent le même
   cadre ; les gestes ne changent pas (le zoom ×1 à ×2 part de ce cadre).
   _Remplacé par D75_ : le cadrage rapproché ne dépasse plus le zoom de l'île entière, il n'existe
   donc plus.
8. **Les canaux reconnaissables** : un élément bâti bas (les canaux, les dallages) trace tout son
   plan en terre creusée dès la première page ; chaque morceau remplace son tracé quand il est
   bâti. Ce qui est bâti est ce qui a été lu (`BUILT_PLAN`).
9. **L'anneau doré** est plus discret (moins lumineux, battement plus lent et plus petit,
   `GROWTH_RING`) : le point de la bulle dit déjà où ça pousse.
10. **Titre lisible sur le soleil** : le voile derrière la date et le titre tient compte du halo du
    soleil quand il passe derrière eux (`sunHaloBehindTitle`). Le test montre qu'avec un téléphone
    en mode sombre, le titre clair passait sous 4,5:1 sur le halo, à certaines heures ; il passe
    maintenant à toute heure.

**Pas fait, et pourquoi** : la barre d'onglets est celle du système (onglets natifs) ; elle n'est pas
redessinée. Le bas est plus léger de lui-même : le dock sombre est parti avec le design B.

**À confirmer par le propriétaire** : le zoom de départ (1,4) et le hizb où il s'arrête (10) ; la
phrase « Chaque page lue fait grandir ton jardin » (et le fait qu'elle n'apparaisse qu'au premier
hizb) ; le libellé « d’arrosage » pour la série ; le nom « Reconnaître » à côté de la rosace (v3
l'avait retiré) ; l'avatar à l'initiale, qui peut se lire « 0 » quand le pseudo commence par O
(un symbole de personne lèverait le doute, mais l'initiale vient de la maquette validée).

**Pas vérifié** : rien n'a tourné sur un iPhone (D24). Les photos viennent de l'export web
(Chromium, SwiftShader) ; la grande taille de texte y est une approximation (le web garde l'échelle
du texte à 1 : les textes sont agrandis de 1,3 par script) ; la vraie se vérifie par les tests
(`LARGEST_FONT_SCALE`). Le tracé des canaux et le cadrage rapproché ne se voient sur le simulateur
que si le GL y dessine (voir la correction de la bulle dans D61).

## D68 — Suivre les mots : le moteur ne perd plus de mots, moins de rouges à tort, les mots allumés dès la 1ʳᵉ lecture

Décidé le 29 novembre 2026 par le propriétaire, après la mesure du suivi mot à mot sur le banc
vocal (`/home/claude/gen/precision-suivi-mots.md`). Il avait vu sur son iPhone des **mots rouges
alors qu'il les avait bien lus**, et un suivi **lent**. Branche `work/follow-fix`.

**Mesure** : 14 enregistrements entiers (8 lecteurs ordinaires, 6 récitants pros, 188 mots). Ils
passent par le vrai moteur en mode suivi, le modèle base de l'appli sans attention flash (D64) et
l'horloge simulée de l'iPhone (350 ms + 20 ms par mot et par lecture : une estimation). À cela
s'ajoutent 6 cas où le son est modifié (mot sauté, mot remplacé, verset sauté ×2, verset redit,
hésitation de 3 s) et 24 fautes simulées dans les transcriptions.

**Causes trouvées**

1. `transcript.ts` comptait les mots déjà donnés **par leur position**. Quand Whisper relit la
   phrase qui grandit et en laisse tomber le début, les mots suivants étaient perdus ou donnés de
   travers. Sur Al-Fatiha par Soudais, « الرحيم الحمد لله رب » était perdu : le lecteur suivait
   4 mots sur 17 et Le prof en mettait 5 en rouge.
2. Le lecteur ne regardait qu'un mot plus loin. Après un verset sauté ou des mots perdus, il
   restait bloqué, avec un rouge sur le mot attendu.
3. Le lecteur mettait en rouge la basmala dite avant le premier mot, une reprise de mots déjà lus,
   un mot que le moteur avait perdu, et un mot seulement proche du mot attendu.
4. **Ni l'orthographe ni les voyelles ne sont en cause** : sur 76 370 mots, le texte imla'i n'est
   refusé que pour 18 mots (0,02 %).
5. La lenteur venait surtout de l'attente d'une **2ᵉ lecture qui confirme** le mot (1,2 s de la
   médiane de 1,8 s).

**Décisions**

1. **Les mots déjà donnés sont retrouvés par leurs lettres** dans chaque nouvelle lecture (plus
   longue sous-suite commune, à sa première place), et non plus par leur nombre. Si Whisper a
   laissé tomber tout le début, les lectures sont comparées entre elles depuis leur début
   (`transcript.ts`, `unconfirmed()` pour les mots pas encore sûrs).
2. **Lecteur** (`recitation-follow.ts`) :
   - la basmala et l'isti'adha avant le premier mot sont ignorées ;
   - redire les 10 derniers mots n'est pas une faute ;
   - seul un mot **nettement autre** (`isClearlyOtherWord`, la règle du Prof) met en rouge ;
   - un mot passé sans rien d'autre dit à sa place n'est **plus rouge** (le moteur perd des mots).
     Contrepartie acceptée par le propriétaire : un mot simplement sauté n'est plus signalé ;
   - **3 mots entendus de suite retrouvés plus loin** (jusqu'à 80 mots) : le suivi saute là, et le
     premier mot sauté est rouge.

   `createFollowSession` (`domain/recognition`) n'est pas repris : sur le banc, il suit moins de
   mots (81 %) et ne signale pas les mots sautés. Les mêmes fonctions de comparaison servent.

3. **Le lecteur allume les mots dès la 1ʳᵉ lecture** (`previewRecitation` sur
   `SpeechActivity.partial`). Un mot pas encore sûr n'est **jamais rouge**, et les pages comptées le
   restent sur les seuls mots confirmés. **Le prof** compte le silence des indices depuis la voix
   entendue, et plus depuis le dernier mot donné.

**Gain sur le banc** (mêmes lectures de Whisper, rejouées avec le nouveau code) :

|                                                     | Avant                         | Après                                          |
| --------------------------------------------------- | ----------------------------- | ---------------------------------------------- |
| Mots suivis, lecteur (ensemble / ordinaires / pros) | 72,9 % / 63,5 % / 84,5 %      | **90,4 % / 82,7 % / 100 %**                    |
| Faux rouges, lecteur                                | 7 mots (3,7 %), 6 enr. sur 14 | **4 (2,1 %), 4 enr.** ; pros : 0               |
| Faux rouges, Le prof                                | 19 mots (10,1 %)              | **13 (6,9 %)** ; pros : 5 → 0                  |
| Retard d'allumage, pros (médiane / p90)             | 1,8 s / 2,8 s                 | **0,5 s / 1,4 s** (0 mot allumé à tort)        |
| Verset sauté (2 cas)                                | jamais rattrapé               | rattrapé au 1ᵉʳ mot du verset suivant, 1 rouge |
| Verset redit / hésitation                           | 2 / 1 faux rouges             | 0 / 0                                          |

Cas de régression tirés du banc (texte seulement) : `src/data/speech/__fixtures__/follow-recordings.ts`
et `src/data/speech/__tests__/follow-recordings.test.ts`.

**Contrôle de la reconnaissance** (le même `transcript.ts` donne les mots à l'écran d'écoute) :

- sur les 208 extraits lus en entier (méthode de D63), rien ne change : 89,4 % juste ou listé,
  0 faux. Ces lectures entières ne passent pas par l'accord des lectures ;
- en écoute continue, comme sur le téléphone (60 extraits répartis entre les quatre conditions,
  pros, lecteurs ordinaires, début et milieu de verset, sans attention flash ; mêmes lectures
  rejouées avec l'ancien et le nouveau `transcript.ts`) : top-1 85,0 % avant et après, 0 faux.
  Mais un extrait passait de trouvé à non trouvé (114:1, bruit à 10 dB) : « مِنَّاسٍ », déjà donné,
  était relu « مِنْ نَاسٍ » et pris pour deux mots nouveaux ;
- correction (`work/transcript-listen-fix`) : un mot coupé en deux par une lecture et pas par
  l'autre (« من ناس » / « مناس », « يا أيها » / « ياأيها ») compte comme le même mot. Résultat :
  **top-1 86,7 % (au lieu de 85,0 %), 0 faux**, aucun extrait perdu. Le suivi des mots ne change
  pas (90,4 % de mots suivis, 4 faux rouges).

**Pas vérifié** :

- rien n'a tourné sur un iPhone (D24). Le temps réel d'une lecture sur l'iPhone 13 sans attention
  flash n'est pas connu (le journal D64 le note) ;
- les 4 faux rouges restants chez les lecteurs ordinaires viennent d'enregistrements téléphone à
  8 kHz que Whisper transcrit mal ;
- l'effet du point 1 sur la recherche de passage (`voice-bench`, D54) n'a pas été remesuré ;
- les indices du Prof n'ont pas été remesurés sur le banc : le moment où une voix est entendue
  n'y est pas enregistré.

## D69 — Fermeture en feuilletant vite (reproduite en CI) : le jardin ne monte plus ses images par paquets, et la CI garde le rapport de plantage

Décidé le 29 novembre 2026 (développeur, branche `work/flick-crash`), après la première
**reproduction** de la fermeture du propriétaire (D57, D66) : la chasse au plantage de la CI
(exécution 46278043773, code `cf89388`) a tué l'appli dans le simulateur. **CRASH** au 25ᵉ des 30
coups rapides (0,45 s d'écart, deux pages en arrière, une en avant), page 3, juste après la ligne
« 19 pictures mounted (~36 MB) » (4 à 8 aux arrêts précédents). Mémoire du processus : **255 Mo**
(+16 Mo pendant les coups) : **pas la mémoire**. Aucune erreur JavaScript : **un plantage natif**.

**Ce que la CI n'a pas su dire** (corrigé, point 3) : aucun `.ips` (cherché 5 s après la mort
seulement, dans un seul dossier) ; le « journal du simulateur » montrait un processus **plus ancien**
(16:27, celui des photos) : le rapport lisait les **2 premiers Mo** du journal, puis en gardait la
fin. **La cause native n'est donc pas prouvée** : aucune pile n'a été lue.

**Mesuré** (Jest, le vrai écran, les 30 coups de la CI après la marche calme, chaque montage et
démontage d'une vue `expo-image` noté avec sa trame, `flick-churn.test.tsx`) : à chaque coup, la
scène est relancée avant d'arriver. Le jardin montait **toutes** les couches de la nouvelle marche
d'un coup (**12 vues d'image natives dans une seule trame**), les **démontait toutes** à l'arrivée
(**19 dans une seule trame**), et **remontait les mêmes 0,45 s plus tard** (15 fois en 30 coups ;
55 montages et 42 démontages en 13 s). Même chose pour les jardins des proches et l'aperçu de
l'objectif autour de leurs pages (8 vues montées, démontées, remontées à chaque coup).

**Hypothèse retenue** : l'une des pièces natives qui portent ces vues casse sous ces paquets
(expo-image 58.0.18 : chaque vue a son propre `SDWebImageManager`, et ses rappels de chargement la
retiennent jusqu'à leur fin ; ou les styles animés de Reanimated 4.7 sur des vues détruites au
milieu d'une trame). **Écarté par lecture** : `Image.clearMemoryCache` (appelé seulement quand
l'introduction se démonte, jamais pendant les coups) ; `recyclingKey` (les vues Expo ne sont **pas
recyclées** par Fabric : `ExpoFabricView.shouldBeRecycled() == false`) ; les lecteurs de sons (les
10 de la palette, D66) ; la mémoire (255 Mo). **Confiance : moyenne-faible** sur la pièce exacte,
**bonne** sur le déclencheur (le paquet de vues qui arrive à la mort, mesuré).

**Décisions**

1. **Les couches du jardin viennent et partent par petits pas** (`stage/steady-layers.ts`) :
   - au plus **3 vues d'image montées par trame** (un jardin : sa terre, son eau calme, son eau qui
     coule), les plus proches de la scène d'abord ; une marche dure au moins 0,8 s, la scène
     n'atteint jamais une couche qui attend ;
   - une couche dont la scène n'a plus besoin **reste montée** (invisible : une couche ne se montre
     que sur ses pages, `gardenLayerLook`) jusqu'à **1 s de repos**, puis part au plus 3 vues par
     trame, les plus loin d'abord ;
   - **budget de D66 gardé** : au plus **21 images distinctes** (~40 Mo) quand la scène en demande
     moins, dont la part des jardins des proches (6) et de l'aperçu (4) près de leurs pages ; au-delà,
     les couches inutiles les plus loin partent dans le même rendu. Ce que la scène demande est
     toujours monté.
2. **L'horloge de l'histoire ne fait plus l'union des marches relancées** (`use-story-clock.ts`) :
   la scène demande les jardins d'où elle est jusqu'à la page choisie ; ce qu'elle laisse derrière
   est gardé par le point 1, dans le budget. **Les jardins des proches et l'aperçu de l'objectif**
   restent montés 1 s (1,5 s pour l'aperçu, pour ne pas partir dans la même trame) après avoir
   quitté leur page, si le budget le permet (`useLingering`).
   **Rendu identique** : rien de ce qui se voit ne change (seules des couches invisibles restent
   plus longtemps) ; le premier rendu monte tout d'un coup (une page ouverte ou photographiée est
   complète).
   **Mesuré après** (mêmes 30 coups) : **3 vues montées par trame au plus** (12 avant), **6
   démontées** au plus (19), **aucune image remontée moins de 0,9 s après son départ** (15),
   28 montages et 21 démontages (55 et 42), pic **40 Mo** (budget 42). Les 50 coups de D66 :
   tiennent toujours leur budget.
3. **La chasse au plantage garde enfin le rapport** (`ios-check.yml`, `tools/ci/crash-report.py`) :
   - le **pid** que `simctl launch` donne : le rapport ne garde que les lignes de **ce processus**
     (les 300 dernières, avant sa mort), dit s'il n'y en a aucune, et lit le journal **par sa fin** ;
   - les `.ips` cherchés jusqu'à **2 minutes** après la mort, dans `DiagnosticReports` du Mac,
     `Retired/`, et les dossiers `CrashReporter` / `DiagnosticReports` du simulateur ; marqués
     « the run's process » ou « ANOTHER process » ; leur **texte** (tous les fils, les images citées)
     est dans `crash-report.txt`, donc sur la branche `ci-screens` (limite portée à 300 ko) ;
   - ce que les services ont dit de la fin de l'appli (`log show` du simulateur et du Mac depuis le
     début de la course : launchd, RunningBoard, ReportCrash ; statut, signal, limite) ;
   - « Capture » : le pid, les heures (lancé, vu vivant pour la dernière fois, trouvé mort) et tout
     fichier plus récent que la course dans ces dossiers.

**Pas changé** : expo-image, Reanimated et les autres dépendances (pas de mise à jour, pas de
correctif natif) ; les démonstrations de la voix et de la reconnaissance (pas d'image ; leurs effets
sonores tiennent à leur page) ; le cache d'images (D66).

**Pas vérifié** : rien n'a tourné dans le simulateur ici (D24). **La preuve est la CI** : après ce
changement, la chasse doit survivre aux 30 coups (« pager: flicks done » puis `VERDICT: OK`). Si elle
meurt encore, le rapport donnera cette fois la pile du fil qui plante (`.ips` du processus de la
course) et la raison de sa fin : c'est elle qui dira quelle pièce casse.

_Changerait si_ le `.ips` montre une autre cause (alors corriger là, et garder les pas du jardin s'ils
ne coûtent rien) ; si le propriétaire voit une couche manquer une trame pendant une marche (monter
plus de vues par trame) ; si la mémoire mesurée sur le téléphone demande un budget plus petit.

## D70 — Suivre les mots « parfait » : jamais rouge sur un mot bien lu, un banc de 106 enregistrements, une relecture toutes les 0,8 s

Décidé le 29 novembre 2026 pour le propriétaire (suivi des mots du lecteur, « Le prof »), branche
`work/follow-perfect`. (D69 est réservé à la fermeture en feuilletant vite.)

**Banc** (`tools/voice-bench/follow-bench.test.ts`, README) : 106 enregistrements entiers passés
dans le vrai moteur en mode suivi (horloge simulée de l'iPhone : 350 ms + 20 ms par mot), puis tout
ce que le moteur dit rejoué dans les vraies règles des écrans : 32 récitations pros propres, 12 avec
bruit à 10 dB, 6 réverbérées, 6 accélérées et 6 ralenties de 20 % (« son correct ») ; 30 lecteurs
ordinaires au téléphone 8 kHz et 6 pros passés en bande téléphone ; 5 sons modifiés (verset sauté,
verset redit, mot sauté, mot remplacé, pause de 3 s) ; et sur chaque enregistrement, un mot retiré
ou remplacé dans les mots donnés (fautes simulées). Les 10 cas laissés en attente par D68 en font
partie. Moments de référence : alignement DTW de whisper.cpp verset par verset (fait hors du
dépôt). Lecture du banc avec l'attention flash (2,5 fois plus rapide sur ce processeur ; 12
lectures sur 13 identiques à celles sans flash, la treizième diffère d'un mot).
Aucun lecteur ordinaire n'existe en son correct : les lecteurs ordinaires sont tous au téléphone.

**Causes des faux rouges trouvées, et corrigées à la racine** (un test de régression par classe,
`recitation-follow.test.ts`, `recital.test.ts`, `heard-evidence.test.ts`) :

1. Whisper **invente des mots** à partir de ce qu'il entend mal (« مَوْوَزَانٌ » pour « أَو وَّزَنُوهُمۡ ») :
   un mot nettement autre n'est une preuve que s'il est **un mot du Coran**
   (`assets/recognition/quran-words.json`, 14 194 mots des deux textes, `isQuranWord`) ;
2. **mots coupés ailleurs** par la lecture (« إِيَّا كَنَا عَضُدُ » pour « إِيَّاكَ نَعۡبُدُ ») : un mot
   dont les lettres sont un morceau des mots voisins n'est pas une preuve (`isExplainedByNeighbours`,
   `isPairExplainedByNeighbours`) ;
3. **mot proche** qui n'avançait pas, et le mot suivant comparé au mot attendu d'avant : un mot
   proche (60 % des lettres, ou un bout du mot) fait avancer (`isCloseToWord`) ;
4. **idgham** (deux mots dits comme un) et **madd** (voyelle tenue écrite trois fois) ;
5. **lecture incomprise** (téléphone, bruit) : des mots inventés juste avant ou après retirent le
   soupçon ; un mot de moins de 3 lettres ne prouve rien, et un mot seul dit à la place du bon
   (la récitation continuant) seulement à partir de 4 lettres ;
6. **mots sautés par le moteur** : deux mots de suite un peu plus loin = le lecteur y est (non
   entendus, jamais rouges) ; une phrase dite deux fois que Whisper n'écrit qu'une fois
   (« لَيۡلَةُ ٱلۡقَدۡرِ ») ; un saut ne met de rouge qu'à partir de 3 mots laissés ;
7. **verset d'avant redit**, même long (reprise en suite de mots jusqu'à 130 mots en arrière) ;
8. formules d'ouverture mal transcrites avant le premier mot : rien n'est rouge avant le premier
   mot reconnu.
   Pas en cause : l'orthographe (D68), les bords de morceaux, les hallucinations sur le silence
   (le moteur ne lit pas le silence).

Le rouge du lecteur demande deux preuves, ou un mot remplacé suivi du mot suivant, et **reste
quatre mots** (il s'effaçait au mot suivant, souvent dans le même paquet : une vraie faute n'était
jamais montrée). **Le prof** : mots pas encore sûrs montrés aussitôt (`previewRecital`, sans rouge
ni vibration), silence des indices compté depuis que la voix s'est tue (`recitalSilence` : jamais
d'indice ni de rouge pendant une voyelle tenue), signal le plus fort d'un paquet gardé (une faute
n'est plus masquée par le mot suivant).

**Retard** : le temps venait surtout de l'attente de la relecture suivante (toutes les 1,2 s). En
mode suivi, la phrase est relue **toutes les 0,8 s** (`SPEECH_ENGINE_CONFIG.follow.passEveryMs`),
la recherche de passage ne change pas. Essayés et écartés : relire seulement les 8 ou 12 dernières
secondes (moins de mots suivis au téléphone, un faux rouge, pas de gain) ; 0,6 s (p90 0,93 → 0,84 s
sur 8 récitations difficiles, pour 75 % du temps à lire).

**Résultats** (83 enregistrements lus avant et après, mêmes sons ; avant = main, après = cette
branche) :

|                                   | Avant (lecteur / Le prof)     | Après (lecteur / Le prof)                       |
| --------------------------------- | ----------------------------- | ----------------------------------------------- |
| Son correct, mots suivis          | 97,1 % / 91,4 %               | **97,4 % / 97,2 %**                             |
| Son correct, faux rouges          | 10 (1,2 %) / 21 (2,4 %)       | **2 (0,2 %) / 2 (0,2 %)**                       |
| Son correct, retard méd / p90     | 0,40 / 1,33 s ; 1,66 / 2,69 s | **0,15 / 0,97 s ; 0,16 / 0,96 s**               |
| Propre seul, faux rouges ; retard | 2 / 6 ; 0,37 / 1,25 s         | **0 / 0 ; 0,09 / 0,91 s**                       |
| Téléphone 8 kHz, mots suivis      | 74,0 % / 69,9 %               | **86,5 % / 86,5 %**                             |
| Téléphone, faux rouges            | 33 (7,2 %) / 71 (15,5 %)      | **0 / 0**                                       |
| Mots faux simulés marqués         | 63 / 65 sur 74                | 56 / 57 sur 74                                  |
| Mots sautés marqués               | 6 / 16 sur 78                 | 1 / 0 sur 78 (voulu : le moteur saute des mots) |

Reconnaissance (208 extraits, D63) : **89,4 % juste ou listé, 0 faux**, inchangée.

**Preuve sur le simulateur iOS** : la preuve vocale joue d'abord 4 enregistrements en mode suivi
dans les règles du lecteur et du Prof (`follow-proof-run.ts`) et écrit par extrait les mots suivis,
les faux rouges et le retard (lignes « voice-proof: follow … » de crash-report.txt).

**Ce qui reste** :

- les 2 faux rouges restants sont dans le bruit à 10 dB : Whisper y entend un autre vrai mot
  (« وَبَدًا » pour عِندَهُۥٓ, « وَلَا تَغْفَرُ » pour ٱلصَّلَوٰةَ), qu'aucune règle sur le texte ne distingue
  d'une vraie faute. La piste : confirmer par le son (la relecture tenue de D49) avant de rougir ;
- **retard p90 0,97 s en son correct**, au-dessus de 0,8 s : les mots que Whisper n'écrit qu'à la
  deuxième lecture qui les contient, chez les récitants qui ne s'arrêtent pas ;
- **mots suivis au téléphone 84 %** (88 % quand le modèle comprend le lecteur), loin de 97 % :
  Whisper base transcrit mal ces enregistrements ; 3 sur 30 sont presque incompris ;
- contrepartie : un mot faux de 3 lettres ou moins dit seul n'est plus marqué ; 7 mots faux
  simulés de moins sont marqués, presque tous au milieu de mots inventés au téléphone ;
- rien n'a tourné sur un iPhone (D24) ; le temps d'une lecture y reste une estimation ; 23
  enregistrements (variantes, sons modifiés) n'ont été lus qu'avant, faute de temps de calcul.

## D71 — Fermeture en feuilletant vite : la vraie cause (un paramètre par défaut d'un worklet), et une erreur du fil d'affichage ne ferme plus l'appli

Décidé le 29 novembre 2026 (développeur, branche `work/worklet-crash`), après le rapport de la
chasse au plantage du code `e8498d8` (D69 compris) : **même mort au même pas**, « flick 25/30,
page 3 », mémoire normale (245 Mo). Cette fois le `.ips` était là : fil principal,
`__cxa_throw ← HermesRuntimeImpl::throwPendingError ← … ← worklets::AnimationFrameBatchinator::flush
← CA::Display::DisplayLinkItem`. Donc **une erreur JavaScript levée dans une trame, sur le runtime
d'affichage (UI) de Reanimated**, qu'une version publiée ne rattrape pas (react-native-worklets
0.13 : `WorkletRuntime::invoke` ne l'attrape qu'en debug) : abandon (SIGABRT), sans un mot au
journal. Le gestionnaire de fin `wsp_ggml_uncaught_exception` (whisper.rn) ne fait que l'afficher.
D69 (les images par petits pas) ne pouvait pas la corriger : ce n'était ni les images ni la mémoire.
Le numéro D71 vient du chef de projet (D70 est pris sur une autre branche ; cette branche s'arrête
à D69).

**Cause, prouvée** : `src/ui/components/swipe-paging.ts`, `rubberBand(distance, dimension,
coefficient = PROJECTED_PAGING.rubberCoefficient)`, un worklet. Le plugin Worklets le compile en
`function rubberBand(distance,dimension,coefficient=PROJECTED_PAGING.rubberCoefficient){const[PROJECTED_PAGING]=this.__closure;…}` :
la valeur capturée est déballée **au début du corps**, et une valeur par défaut est calculée
**avant** le corps. Sur le runtime UI, `PROJECTED_PAGING` n'existe pas encore : `ReferenceError`.
L'élastique ne sert qu'au-delà de la première ou de la dernière page. La chasse : après le 25ᵉ coup
(page 3), les coups suivants ramènent à la page 1, et le coup **en arrière depuis la première page**
tire l'élastique dans la trame du doigt simulé (réaction du pilote, `projectedDragPosition`) :
l'erreur, puis l'abandon. Sous Jest, Reanimated tourne en version web, où un worklet est la
fermeture JavaScript d'origine : le même appel marchait, aucun test ne le voyait.

**Comment c'est prouvé** (Jest, rien sur simulateur ici) :

- `src/ui/test-support/ui-runtime.ts` (tests seulement) fait tourner les worklets **comme le runtime
  UI** : reconstruits depuis leur code (`__initData.code`) et leurs valeurs capturées ; une valeur
  partagée reste partagée, un objet est copié, une fonction qui n'est pas un worklet devient une
  fonction distante qui lève l'erreur de l'appareil si on l'appelle.
- `crash-hunt-on-ui-runtime.test.tsx` : le **vrai pilote de la CI** (`pagerDriver`) sur le vrai écran,
  la marche calme puis les 30 coups. **Avant** : s'arrête juste après la ligne
  « pager: flick 25/30, page 3, 19 pictures mounted (~36 MB) », la dernière que la CI a écrite,
  avec `ReferenceError: PROJECTED_PAGING is not defined` (pages vues : …, 2, 1, 0, puis le coup en
  arrière). **Après** : jusqu'à « flick 30/30, page 1 » et « flicks done », aucune erreur.
- `worklets-on-ui-runtime.test.ts` : l'élastique et la position du doigt au-delà de la première
  page, sur le runtime UI (**échouaient avant**) ; et une **lecture du code** de toute l'appli : aucun
  worklet ne lit dans un paramètre par défaut un nom capturé (**échouait avant** :
  `swipe-paging.ts:251`). C'était le seul.

**Décisions**

1. **La correction** : la valeur par défaut de l'élastique est lue dans le corps
   (`coefficient ?? PROJECTED_PAGING.rubberCoefficient`). Même calcul, même rendu.
2. **Règle** : un worklet ne lit pas un nom capturé dans un paramètre par défaut (test de lecture du
   code ci-dessus). Les nouveaux worklets se testent aussi sur le runtime UI des tests.
3. **Une erreur du fil d'affichage ne ferme plus l'appli** (`src/ui/worklet-guard.ts`, posé au
   démarrage par `startDiagnostics`) :
   - chaque rappel de la file des trames est appelé à part (`requestAnimationFrame` du runtime UI) :
     celui qui lève est sauté, les autres de la trame tournent ;
   - ce qui s'échappe encore de la trame (les styles animés, les props envoyées aux vues) est
     rattrapé à la fin de la trame : la boucle des trames repart, et celle des styles animés aussi
     (`__mapperRun` à chaque trame : si l'originale vit encore, le second passage n'a rien à faire) ;
   - les trois rappels de trame de l'introduction (horloge de l'histoire, moteur de la scène, première
     goutte) rattrapent leurs propres erreurs : une trame sautée, pas toutes les suivantes
     (Reanimated les fait tourner dans une seule boucle) ;
   - **rien ne change à l'écran** tant qu'il n'y a pas d'erreur ; sans boucle native (Jest, web) ou
     une seconde fois, la garde ne change rien.
     Limite assumée : elle s'appuie sur deux noms internes de Worklets / Reanimated 0.13 / 4.7
     (`__nativeRequestAnimationFrame`, `__mapperRun`) ; absents, elle ne fait rien. À revoir à chaque
     mise à jour de ces bibliothèques.
4. **La prochaine erreur se lit** : chaque erreur rattrapée est écrite **tout de suite** au journal de
   l'appareil (`nativeLoggingHook` du runtime UI, synchrone : le journal du simulateur la garde) et
   dans le journal de session (`last-session.json`, « ui-thread error caught (lieu, N×) : erreur ») ;
   les 3 premières d'un lieu, puis une sur 600. La chasse copie ce journal ; `crash-report.py
--journal` dit sous le verdict combien d'erreurs ont été rattrapées (« the app lived on » ou « the
   app still died »), les liste, cherche aussi les lignes de la garde dans **tout** le journal du
   processus, et donne les 30 dernières lignes du journal de session. Une erreur rattrapée reste un
   bogue à corriger.

**Pas changé** : D69 (les images par petits pas) est gardé, il ne coûte rien ; aucune dépendance,
aucun correctif natif.

**Pas vérifié** : rien n'a tourné sur un simulateur ou un téléphone ici (D24). **La preuve est la CI** :
la chasse doit aller au bout des 30 coups (« pager: flicks done », `VERDICT: OK`, « UI-thread errors
caught (D71): none »). Pas vérifié non plus : que `nativeLoggingHook` écrive bien au journal système
dans une version publiée (le journal de session, lui, est écrit dans tous les cas) ; que la garde
rattrape une erreur sur l'appareil (testée sur une file de trames construite comme celle de Worklets).
**Probable mais pas prouvé** : la fermeture du propriétaire en feuilletant vite (D57, D66) est la
même erreur, un vrai doigt qui tire la première page vers le bas (le geste appelle la même
`projectedDragPosition` sur le fil d'affichage).

_Changerait si_ la CI meurt encore (alors le rapport dit cette fois quelle erreur) ; si une mise à jour
de Worklets déballe les valeurs capturées avant les paramètres (la règle 2 resterait prudente) ou
renomme les noms internes dont la garde a besoin.

## D72 — Suivre les mots quand Whisper est lent : jamais de lectures en file, la dernière lecture lue même après « arrêter », la vitesse de l'iPhone au journal

Décidé le 29 novembre 2026 (développeur, branche `work/follow-speed`), après la première preuve du
suivi dans le simulateur de la CI (D70) : 0 faux rouge partout, mais le lecteur suivait 22 mots sur
52, avec un retard médian de 5,7 s (p90 10,2 s). Une lecture de Whisper y prend 3,1 à 3,4 s
(l'étalon : 5 s de silence en 3 198 ms), quatre fois le pas de relecture du suivi (0,8 s). D63 :
la vitesse de la CI ne dit pas celle d'un iPhone. Deux extraits (faraj-15, faraj-39) ne sont pas
compris par le modèle : c'est l'affaire du réentraînement, pas d'ici.

**Trouvé**

1. **Le moteur ne met jamais de lectures en file** (vérifié, puis prouvé par un test : un faux
   Whisper qui met 3 s par lecture, `slow-readings.test.ts`) : une lecture à la fois ; quand elle
   dure plus que `passEveryMs`, la suivante part dès qu'elle finit, sur tout le son reçu entre-temps.
   Le rythme s'adapte donc déjà au temps de lecture mesuré ; rien à changer là.
2. **Le retard, à 3 s par lecture, vient du temps de lecture lui-même** : un mot attend que la
   lecture en cours finisse (1,5 s en moyenne), puis la sienne (3 s), parfois une de plus quand
   Whisper n'écrit le dernier mot qu'à la lecture suivante. Aucun ordre des lectures ne passe sous
   ce plancher ; seul un Whisper plus rapide le baisse.
3. **Une perte réelle à la fin** : « arrêter » (`stop()`) jetait la lecture en cours et la phrase
   pas encore lue. Les derniers mots dits n'étaient jamais suivis, et la page finie juste avant
   l'arrêt n'était pas comptée. Sur le banc lent : 7 mots montrés allumés jamais confirmés chez les
   récitants pros.
4. **Une lecture en double** : quand une relecture part pendant la pause (le son de la phrase est
   alors complet, avec ses 0,3 s de silence), la fermeture de la phrase relisait le même son.

**Décisions**

1. **Le même son n'est jamais relu** (`whisper-speech-engine.ts`, `closingWords`) : une phrase qui
   se ferme sur le son que sa dernière relecture a lu garde les mots de cette lecture. Whisper décode
   sans tirage au sort (glouton, sans repli de température, D45) : la seconde lecture écrirait le
   même texte, une lecture plus tard. 3 % de lectures en moins au rythme de l'iPhone, une lecture de
   3 s de moins en fin de phrase quand c'est le cas en lent ; résultats du suivi identiques.
2. **`finish()` ferme le micro tout de suite** (rien de ce qui est dit après n'est entendu), puis lit
   ce qui a été entendu, puis finit. **Le bouton « arrêter » du lecteur l'utilise**
   (`use-recitation-follow.ts`) : l'écran revient aussitôt au repos ; les derniers mots, quand ils
   arrivent, ne font que **compter les pages qu'ils terminent**, sur le suivi tel qu'il était (un
   nouveau suivi, s'il a commencé entre-temps, ne les voit jamais) ; au plus 45 s d'attente, puis
   `stop()`. Le passage en arrière-plan, la fin de l'écran et le silence de 20 s arrêtent comme avant
   (`stop()`) ; l'arrière-plan et la fin de l'écran arrêtent aussi une écoute qui finit encore
   (aucune lecture ne commence en arrière-plan, D57). La preuve de la CI (`follow-proof-run.ts`)
   finit aussi par `finish()`.
3. **Le banc du suivi a un mode lent** (`FOLLOW_BENCH_SPEED=slow` : 3 s par lecture) et, à la fin de
   chaque enregistrement, appuie sur « arrêter » comme le lecteur (`finishAtEnd` de
   `simulateListening` ; `FOLLOW_BENCH_END=stop` pour l'ancien arrêt).
4. **La vitesse de Whisper sur le téléphone** (`reading-speed.ts`) : chaque lecture de la voix, le
   seul appel natif (pas l'attente derrière une autre lecture ; pas les lectures tenues), donne la
   médiane, le p90 et le **rapport à l'étalon de la CI** (médiane ÷ 3 198 ms ; 0,1 = dix fois plus
   rapide que le Mac de la CI) sur les 200 dernières lectures de la session. Dans le diagnostic caché
   des réglages (appui long sur la version, ligne « Vitesse de Whisper ») et, toutes les 20 lectures,
   une ligne du journal de session (« voice speed: N readings, median … ms, p90 … ms, … x the CI
   yardstick »). Des nombres seulement : pas de son, pas de mots, rien d'envoyé.

**Mesuré** (banc du suivi, mêmes lectures de Whisper, toutes en cache ; « lent » : 37
enregistrements, 19 récitants pros propres et 18 lecteurs ordinaires au téléphone, choisis par
l'ordre du fichier des tâches ; « normal » : les 64 enregistrements dont le son est encore sur la
machine) :

| Lecteur                              | Avant D72                        | Après D72                          |
| ------------------------------------ | -------------------------------- | ---------------------------------- |
| Normal (0,35 s + 20 ms/mot), 64 enr. | 891/954 mots (93,4 %), 0 faux r. | 891/954 (93,4 %), 0 faux rouge     |
| Normal, retard médian / p90          | 0,17 / 1,23 s                    | 0,17 / 1,23 s                      |
| Normal, lectures de Whisper          | 1 510                            | 1 464                              |
| Lent (3 s par lecture), 37 enr.      | 476/510 (93,3 %), 0 faux rouge   | **483/510 (94,7 %)**, 0 faux rouge |
| Lent, pros / téléphone               | 97,5 % / 88,5 %                  | **100 %** / 88,5 %                 |
| Lent, retard médian / p90            | 3,88 / 5,44 s                    | 3,88 / 5,44 s                      |

Le prof : mêmes mots suivis (lent : 473 → 483 sur 510), 0 faux rouge avant et après. Reconnaissance
(208 extraits, méthode de D63, recalculée avec cette branche) : **89,4 % juste ou listé, 0 faux**,
identique (ces lectures ne passent pas par le moteur ; le recalcul le confirme).

**Pas vérifié** :

- rien n'a tourné sur un iPhone ni dans le simulateur ici (D24). La prochaine preuve de la CI doit
  montrer des mots suivis en plus sur les extraits que le modèle comprend ; son retard restera
  autour de 4 à 6 s tant qu'une lecture y prend 3 s ;
- la vraie vitesse de l'iPhone : c'est ce que le TestFlight du propriétaire dira (ligne « Vitesse
  de Whisper » du diagnostic, ou le journal) ;
- le banc lent ne couvre ni le bruit ni les sons modifiés (les sons de ces 19 variantes ne sont
  plus sur la machine) ; le mode lent ne rejoue que 37 des 83 enregistrements ;
- une lecture déjà en cours quand l'appli part en arrière-plan finit sur le GPU (comme avant D72 :
  `stop()` n'interrompt pas l'appel natif) : non observé, non testé sur l'appareil.

_Piste, pas faite_ : sur un appareil lent, le seul levier du retard est une lecture plus courte
(l'encodeur lit 30 s quel que soit le son ; `audio_ctx` de whisper.cpp le raccourcit, mais change
les lectures : à mesurer d'abord sur la reconnaissance). _Changerait si_ l'iPhone mesure plus de
0,8 s par lecture.

## D73 — Reconnaître : jamais un passage forcé sur quelques mots mal entendus (preuve vocale de `aac622a`)

Décidé le 30 novembre 2026 (développeur, branche `work/no-wrong`), après la preuve vocale de la CI
sur `aac622a` (juste après D72) : pour la première fois un **faux** — faraj-15 (83:1-3), « found
39:70-39:71 at 15.3 s after 5 words | 2 readings | 1 audio checks, max 7154 ms, answer by the
check ». Sur `42b0135`, le même extrait : rien trouvé. Règle du produit : 0 faux.

**Trouvé**

1. **D72 n'y est pour rien.** Entre `42b0135` et `aac622a`, aucun fichier de la recherche ni du
   contrôle par le son n'a changé (`audio-check.ts`, `held-check.ts`, `voice-proof-run.ts`,
   `heard-search.ts`, `domain/recognition`). La preuve n'appelle jamais `finish()` (elle laisse le
   moteur finir sur son silence). Et la fermeture de la phrase (`closingWords`) n'a pas pu servir
   avant la réponse : faraj-15 est une seule phrase de 10,3 s ; la 3ᵉ lecture, demandée juste après
   la 2ᵉ, attendait derrière le contrôle (whisper.rn ne fait qu'un appel natif à la fois), et la
   réponse du contrôle a arrêté l'écoute avant (2 lectures seulement au journal). Ce qui a changé
   d'une preuve à l'autre, c'est le temps de la CI : à 3 s par lecture, le contrôle a eu lieu après
   deux lectures, sur 5 mots et le son de la phrase encore ouverte (environ 5 s).
2. **La faille, dans la règle de D49/D50.** Le coût permis à la meilleure relecture est
   `10 + max(0,5 par lettre entendue, 1 par lettre de son passage)`. Le **10 fixe** pèse lourd sur
   une relecture courte : une relecture forcée de 14 lettres peut coûter 24, soit 1,7 par lettre.
   Et quand la recherche ne propose qu'**un seul passage**, la règle « toute autre coûte au moins
   15 de plus » est vide (rien à comparer), et la recherche des mots de la relecture (c) le nomme
   forcément, puisque ses mots sont le texte de ce passage. Quelques mots mal entendus qui
   proposent un seul mauvais passage, une relecture juste assez bon marché : annoncé.
3. **Prouvé sur faraj-15 ici** (`tools/voice-bench/proof-slow.test.ts`, nouveau : la preuve sur
   horloge simulée, le vrai moteur, la vraie recherche, le vrai contrôle, les textes du pilote ;
   et le balayage de **tous** les contrôles possibles : le son de la phrase coupé à chaque 0,1 s de
   1,2 à 10,3 s, chaque nombre de premiers mots : 233 contrôles, refaits aussi avec la deuxième
   chance). Aucun n'annonce rien ici, mais certains passent tout près : à 6,0 s, « أَمْ لَا يَفْنَهُمْ
   خَلَقَّهُمْ لَكَ » (5 mots), un seul passage proposé (52:14-16), relu « أَمْ أَنَتَمَ لَا
   تَبْصَرُونَ » pour **30**, quand 24 est permis ; un coût de 24 ou moins l'annonçait (52:15,
   faux). La CI a vu le même schéma avec 39:70, sous le seuil.
4. **Les textes de la CI ne se rejouent pas ici.** Au temps de la CI (3 s par lecture, 7 s par
   contrôle, puis 2,7 à 3,5 s et 5 à 9 s, plus 30 tirages au hasard autour), la preuve sur horloge
   simulée ne donne jamais de faux sur faraj-15 : les lectures de cet ordinateur diffèrent de
   celles du simulateur (whisper.cpp « générique », D63 ; même compilé « générique » ici, la lecture
   de 7,1 s diffère encore). Le test qui échoue avant la correction rejoue donc le schéma de la CI
   avec les textes de cet ordinateur, un seul chiffre changé (le coût de la relecture de 52:14-16,
   30 → 22, sous le seuil comme celui de la CI) : `voice-proof-run.test.ts`, « faraj-15 on the CI
   (D73) » — WRONG (52:15) avant, MISS après.
5. **Sur les 233 contrôles possibles de faraj-15 (sans deuxième chance), la relecture la moins
   chère coûte toujours 1,96 par lettre ou plus** ; les bonnes réponses du banc, toutes sous 1 par lettre (au plus 0,97 :
   faraj-239, 37,7 pour 39 lettres).

**Décision** (`domain/listening/audio-check.ts`) : **une relecture ne coûte jamais plus de 1 par
lettre qu'elle tient** (`maxCostPerHeldLetter`), quel que soit le coût permis. Le 10 fixe ne peut
plus faire passer un passage court forcé sur le son. Le même seuil vaut quel que soit le nombre de
lectures, de mots ou de passages proposés ; rien d'autre ne change (le suivi des mots et les
protections contre les faux rouges de D70/D72 ne sont pas touchés).

**Mesuré** (banc de la reconnaissance, méthode de D63, sans attention flash ; mêmes lectures libres
et tenues, décisions recalculées ; « courts » : 208 extraits de 3, 4 et 5 s propres et 4 s bande
téléphonique des 52 mêmes enregistrements, ce que l'écoute contrôle tôt, jamais mesuré avant) :

| Banc                                     | Avant D73                                  | Après D73              |
| ---------------------------------------- | ------------------------------------------ | ---------------------- |
| 208 extraits (6 et 10 s), juste ou listé | 89,4 %, 0 faux                             | **89,4 %, 0 faux**     |
| — faux si le bon passage était absent    | 0                                          | 0                      |
| 208 extraits courts, juste ou listé      | 56,7 %, 0 faux                             | 56,3 %, 0 faux         |
| — faux si le bon passage était absent    | 0                                          | 0                      |
| faraj-15, 233 contrôles possibles        | 0 réponse ; au plus près 30 pour 24 permis | 0 réponse ; seuil à 14 |

L'extrait court perdu : faraj-313, bande téléphonique, 4 s, relu juste mais pour 22,4 sur 14
lettres (1,6 par lettre : le même schéma que le faux). La preuve sur horloge simulée des cinq extraits de la CI, avec la correction : 60 écoutes (lecture 3 s ou 0,5 s, contrôle 7 s ou 2 s, 3 tirages des temps chacune) : 26 justes, 34 rien trouvé, 0 faux.
L'écoute continue (60 extraits, D68) ne passe pas par le contrôle par le son : non concernée.

**Essayé, pas retenu** : lire, quand la recherche propose moins de 4 passages, d'autres passages
d'une recherche plus lâche, seulement pour comparer (jamais annoncés). Sur faraj-15 à 6,0 s, ces
passages coûtaient 50 et 54, soit 20 de plus que le faux : aucune protection ; et sur le banc,
husary-036 (36:1, « والقرآن الحكيم ») était perdu : les passages de comparaison lisaient le premier
mot comme mot libre puis « الحكيم » pour 14, moins que les 15 d'écart demandés (88,9 % au lieu de
89,4 %).

**Pas vérifié** :

- rien n'a tourné dans le simulateur ni sur un iPhone ici (D24) ; la prochaine preuve de la CI
  dira faraj-15 sur le même Mac. Les textes de la CI ne sont pas connus : que sa relecture de 39:70
  coûtait plus de 1 par lettre est déduit (le seuil de D50 la laissait passer, et ici toute
  relecture de faraj-15 coûte au moins 1,96 par lettre), pas mesuré ;
- « 0 faux » reste une mesure (416 extraits, les cinq extraits de la CI), pas une preuve : une
  relecture fausse à moins de 1 par lettre, sans autre passage proposé, reste possible en principe.

_Changerait si_ la CI ou le TestFlight montrent encore un faux du contrôle (journal « answer by the
check ») : alors exiger au moins un autre passage relu avant d'annoncer, à mesurer d'abord.

## D81 — La présentation v2 : sept jardins, la sécheresse en une page, Mémoriser, la semaine du groupe, « Lire pour un défunt » ; les chapitres 1 et 2 de la refonte

Décidé le 30 novembre 2026 par le propriétaire, sur la maquette « présentation v2 »
(`gen/presentation-v2/` : `recommandation.md`, `index.html`, `renders/`, `planche-fr.jpg`) et sur les
chapitres 1 et 2 de la refonte complète (`gen/ui-complet/rapport.md` § 7, rendus `01_1.*`, `02_2.*`).
Branche `work/ui-intro`. Modifie D58 (onze pages) et le choix du 28 novembre (pages « soif » et
« terre morte » séparées) ; lève, pour la présentation seulement, la surprise des jardins à venir
de D46 (les six jardins se voient au loin, en couleurs, sans nom : réponse du propriétaire à la
question 1 de la maquette).

**Les onze pages** (`pages.ts`, `ONBOARDING_PAGES`) : 1 terre nue ; 2 « Lis, et l'eau coule. » ;
3 **« Une khatma, un nouveau jardin. »** (étiquette « Jardin 1 sur 7 ») ; 4 **« Si tu arrêtes de
lire, il se dessèche. »** (une seule page : la scène passe toute seule par 3, 6, 10 puis 14 jours en
arrivant, 1,4 s ; son ciel va de l'après-midi à la cendre en passant par la soif,
`PAGE_SKY_PLACES`) ; 5 revivre ; 6 la voix, dont la phrase nomme **Mémoriser** (jamais « Le prof ») ;
7 reconnaître ; 8 **« Lis avec tes proches. »** (ton jardin et celui de Mostapha côte à côte, « 12 /
21 jours de suite », la semaine du groupe marquée « Exemple » ; la khatma en famille sort de la
présentation) ; 9 **« Lire pour un défunt. »** (nouvelle : l'aube du défunt, 2:156 en extrait lu
dans les données, une khatma en 30 parts lue / prise / libre marquée « Exemple », aucun prénom) ;
10 « Tu lis l'arabe ? » ; 11 l'objectif. L'histoire de la scène garde ses seize pages.
`tools/ci/screens.py` reste à 11 pages.

**Les chapitres 1 et 2 de la refonte** : la marque calligraphiée (`BrandMark`, le contour de
l'icône) remplace le mot « Jannatuk » en haut des pages ; la ligne récitée passe sous la marque,
au-dessus du jardin, en pleine encre (le mot lu garde la pastille d'or ; plus de mot à 50 %) ; le fil
de trente-six barres (l'égaliseur) disparaît ; une goutte à la fois tombe de la ligne dans le jardin
pendant qu'il pousse sous le doigt (`stage/story-particles.tsx`) ; les pages 6 et 7 passent sur
l'eau profonde du lancement (`dusk`, `duskTail`) ; la page 8 sous l'heure dorée (`togetherSky`) ;
la page 11 : la durée devient le contrôle segmenté du système (`SegmentedChoice`, deux par deux au-
dessus de 130 % de texte), les moments des boutons cerclés d'encre, un seul vert (« Créer mon
jardin »).

**Page 3 et la mémoire (D66, D69, D71, D75).** Les jardins 2 à 7 ne sont pas dans l'appli (D46) :
six petites images des jardins terminés (420 × 293, 0,49 Mo décodées chacune, 2,95 Mo les six ;
`tools/garden-pictures/gardens-to-come.py`, `assets/images/onboarding/gardens/`, provenance et
licences dans `assets/images/onboarding/NOTICE.txt` : rendus de la scène de l'appli, modèles CC0
et objets Higgsfield). Elles sont des couches du jardin (`isle:2` à `isle:7`) : montées par la
même file que les autres, trois vues au plus par trame, gardées une seconde après le repos ; voulues
seulement quand la scène se pose autour du jardin complet, jamais sur une marche qui le traverse
(la marche du jardin qui pousse monte déjà le plus d'images). Au repos sur la page 3 : 14 images
distinctes (17 au plus). Elles sont hors du plan du jardin, qui reste seul dans le sien (photos
iOS du 27 novembre). Le recul de la caméra est une transformation du jardin sous le doigt, comme
son tour ; les jardins apparaissent du plus proche au plus lointain une fois la scène arrivée
(0,2 s puis 0,7 s, 90 ms d'écart) ; avec « Réduire les animations », un fondu, rien ne monte, le
recul se pose au milieu du geste (écart 256). Écarts aux règles d'Apple inscrits : 254 à 257
(`docs/design/SKILLS.md`). Chaque île reste entière dans l'écran (plus étroite que le jardin
de l'histoire, centrée). Aucun worklet ne lit une valeur capturée dans un paramètre par défaut
(D71). Page 8 : trois vues d'image au lieu de six. Page 9 : son jardin est dessiné par la surcouche
du pageur (`MemorialGarden`), pas par la page : une page n'est montée qu'à côté de celle qu'on
voit, et ses deux images étaient montées puis lâchées à chaque coup (vu par `flick-churn`).
Le cœur qui volait vers le jardin assoiffé et sa vibration sont partis avec l'ancienne page 8.

**Vérifié** : `tsc`, `lint`, `prettier`, les tests de `src/features/onboarding`, `src/features/launch`,
`src/ui` (Jest, un seul processus) dont les feuilletages rapides (50 coups, 30 coups de la CI, la
chasse sur le runtime UI des tests), le contraste des ciels (`story-skies.test.ts` : la ligne récitée
de 5,6 à 13,9 pour 1 ; l'heure dorée : titre et phrase à 4,5 au moins, la marque, un graphisme, à
3 au moins), et l'export web photographié page par page (390 × 844, clair, sombre, arabe, aucun
chevauchement mesuré, aucune erreur).

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24) ; l'export web ne met
pas l'arabe de droite à gauche (le miroir de la page 3 et de la page 8 n'est vu qu'en test) ; le grand
texte n'est pas photographié ; l'arabe des pages 3, 4, 6, 8 et 9 est celui de la maquette, **à relire
par quelqu'un dont c'est la langue** ; l'anglais est écrit par le développeur. Les fonctions annoncées
(Mémoriser, les groupes, « Lire pour un défunt ») ne sont pas vérifiées de bout en bout sur un
téléphone : à confirmer avant le TestFlight (règle du propriétaire : pas de fonction pas finie).

**Pas fait de la refonte** : le passage reconnu « écrit à l'or sous la rosace, sans fiche » (page 7
garde sa fiche) ; l'étiquette au-dessus du jardin reste une pastille opaque, pas du verre (onze
étiquettes en verre natif montées en permanence sur la page où l'appli se fermait : refusé pour la
mémoire et le risque, et `liquid-glass.md › Use Liquid Glass effects sparingly` va dans ce sens : un
écart à la maquette, pas aux règles d'Apple) ; la terre de nuit avec relief de la page 1 (la goutte de D61 ne
change pas).

_Changerait si_ le propriétaire préfère les jardins à venir « en mirages » (une variante de la
maquette) ; si l'iPhone 13 saccade sur la page 3 (alors : les îles sans montée, en fondu) ; si la
relecture de l'arabe change les textes.

## D82 — Chapitre 4 de la refonte, « Accueil » : série nommée, ligne des proches, jauge du jour sur le ciel, deux boutons nommés, plan d'or du premier jour, contempler et partager

Décidé le 30 novembre 2026 (développeur d'interface, branche `work/ui-home`), d'après la refonte
approuvée par le propriétaire (`/home/claude/gen/ui-complet/rapport.md`, section 7, chapitre 4,
écrans 4.1 à 4.19 ; rendus `04_4.*`) et ses douze réponses du 30 novembre (1 à 5, 7 à 9 et 11 :
oui ; 6 : le genre à l'inscription et dans Réglages ; 10 : relecture de l'arabe plus tard ; 12 :
écouter n'arrose pas). Le cadrage « l'île entière » (D75) n'est pas touché. Complète D62 et D67.

**Ce qui change**

1. **En-tête** (`home-header.tsx`) : la date seule sur sa ligne, puis « Ton jardin » et, sur la
   même ligne, la série nommée en entier sur du verre, « 26 jours de suite » (`streakPill`, la
   légende « d'arrosage » sous la pastille disparaît ; VoiceOver dit toujours « 26 jours
   d'arrosage de suite »). En grand texte, la pastille passe sous le titre. **Le rond du profil
   quitte le haut** (réponse 2) : l'onglet Profil existe ; `avatarInitial` est retiré de l'accueil.
2. **La ligne des proches** (`friends-chip.tsx`) : visages, prénom en gras, « hizb 42 · 21 j de
   suite », chevron, sur le ciel, sans capsule de verre ; une seule cible de 44 points. Le nombre
   est le hizb où en est le proche (terminés + 1, plafonné par « Jardin complet » à 60), comme la
   maquette (« Hizb N » en anglais, « الحزب N » en arabe ; VoiceOver lit la même phrase). Décision du
   propriétaire du 30 novembre : l'écart d'abord pris (« 42 hizb », le compte des terminés) est
   levé. « 21 j » est bien la série du proche (réponse 11).
3. **Le soleil hors du titre** (`sky-bodies.ts`, `loweredSunY`) : l'arc du soleil garde son horizon
   mais son sommet descend sous l'en-tête mesuré (titre et ligne des proches) plus le rayon de son
   cœur lumineux (`homeSunApex`, environ 66 points). Le voile derrière le titre reste calculé à
   chaque heure (contraste 4,5:1, D67) en supposant le soleil juste sous le titre (donc jamais trop
   mince) ; l'encre de la sécheresse y est comptée. Le soleil garde cet arc en contemplation (pas de
   saut quand l'en-tête part). La lumière du jardin 3D suit toujours le soleil de la maquette.
4. **« Aujourd'hui »** (`garden-panel.tsx`) : le nom à gauche, « 3 pages sur 5 » à droite, la jauge
   d'eau dessous, **sans verre** (`liquid-glass.md › Where the material belongs` ; l'écart 243 est
   levé). Un voile au pied de l'écran, de la teinte du verre, n'apparaît que si le ciel de l'heure
   l'exige pour lire (`footVeil`, minimum 0, comme celui du titre). `home-today-bar` et son libellé
   VoiceOver ne changent pas.
5. **Deux boutons** de 54 points : « Lire et arroser », vert plein ; « Reconnaître », capsule de
   verre avec la rosette et son nom, à l'encre du verre (nouvelle variante `glassInk`, rosette
   `ink`, mots en Subhead : écart 260). En grand texte, l'un sous l'autre, pleine largeur.
6. **Sécheresse (4.7)** : la ligne au-dessus du titre dit la forme courte choisie par le
   propriétaire, « 3 jours sans eau » (`progress.stillLabel`, et « 3 jours à sec » pour
   `dryLabel`), dans l'encre de la soif ; le bouton dit « Lire une page » (réponse 3). Les noms des
   clés ne changent pas (l'agent des widgets peut les lire).
7. **Premier jour (4.5)** : sur la terre nue, avant la première page, le plan du jardin tracé à l'or
   (les quatre planches et les deux cercles du bassin de l'introduction, `firstDropShapes`), dans
   le jardin 3D (bandes plates non éclairées, `earth-plan.ts`, `setPlan`) et sur l'image fixe tant
   que la 3D n'a pas dessiné (même projection, pas de saut). La bulle ajoute « Ta première page fait
   couler l'eau. ». La pousse dessinée au centre de la maquette n'est pas faite : le point de la
   bulle marque déjà l'endroit.
8. **La bulle** reprend les tailles de la maquette (Subhead Emphasized, Footnote ; l'écart 236 est
   remplacé).
9. **Contempler** : un conseil, une seule fois (4.12 ; écart 258) ; sous le doigt qui tient, un
   anneau se ferme dans le temps de l'appui (4.13 ; fermé d'un coup avec « Réduire les
   animations ») ; en contemplation, deux commandes de verre, Fermer et Partager (4.15), et le jardin
   garde ses gestes : tourner, pincer (4.18), **tirer vers le bas pour sortir** (4.17 : le jardin
   suit le doigt 1:1 et rétrécit jusqu'à 86 % ; relâché au-delà de 120 points ou lancé à plus de
   800 points par seconde, on sort ; sinon il revient sur le ressort « feuille »). Toucher n'importe
   où ne fait plus sortir (le pincement serait impossible) : Fermer, tirer, ou le geste d'échappement
   de VoiceOver.
10. **Partager (4.19)** : l'image signée (1080 × 1350 : le ciel de l'heure, l'image fixe du jardin,
    la marque, « Le jardin d'Omar », « Hizb 25 ») puis la feuille de partage du système. Le prénom
    est **toujours** sur l'image, sans question (décision du propriétaire du 30 novembre, qui remplace
    la règle du badge de 26 novembre pour le jardin ; le badge de khatma garde sa question) ; sans nom
    connu (ni pseudo ni compte), l'image dit « Mon jardin » et rien n'est demandé. L'hôte de
    capture est maintenant commun (`share-image-host.tsx`).

**Questions au propriétaire** : la pousse du centre au premier jour (à faire en 3D ?) ; le conseil
de contemplation montré dès le deuxième jour (et non le premier, qui a déjà sa phrase). Réglées le
30 novembre : « hizb 42 » (la maquette) et le prénom toujours sur l'image partagée.

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24). Vu dans l'export web
(Chromium, SwiftShader, 393 × 852) : terre nue et plan d'or à 13 h (français et arabe), florissant à
7 h 30 (avant l'aube de Paris), 13 h, 16 h 40 (coucher) et 22 h, sécheresse, ranimé, sombre, arabe et contemplation ; le web n'y met pas l'appli en
miroir et dessine les onglets natifs en haut (cachés pour les photos). Restent à voir sur le
téléphone : le verre du système, le tirer-vers-le-bas avec les gestes du jardin, l'anneau sous le
doigt, la capture de l'image partagée (l'image fixe du jardin doit être décodée en 350 ms),
VoiceOver, le chevron en arabe sur Android (pas retourné).

_Changerait si_ le propriétaire veut la pousse au centre, ou le soleil plus haut en contemplation.

## D77 — Les badges d'un proche ouvrent ses jardins : « Ses jardins », la phrase dit à qui, un vide soigné

Décidé le 30 novembre 2026 sur la règle du propriétaire : « Si je vais sur le profil d'un ami, je peux
voir tous ses badges, et quand je clique sur un de ces badges, ça ouvre le jardin d'une khatma
terminée. Et quand j'appuie sur le jardin de mon ami, je peux le voir. » Branche `work/badge-gardens`.

**Déjà en place (28 novembre, vérifié et gardé)** : l'étagère de badges d'un proche (un badge par khatma
terminée, plus son jardin en cours), le visionneur de jardin en lecture seule
(`/friends/garden?id=…&badge=khatma-2|current`, retour par la barre native), le même geste sur son propre
profil (`/garden-view`). Le jardin en cours d'un proche est celui qu'il publie maintenant (jamais rempli) ;
une khatma terminée s'ouvre entière.

**Ce que D77 change** (maquettes 09_9.6 à 09_9.8) :

1. Le titre de l'étagère d'un proche devient « Ses jardins » avec « N khatmas terminées » (au lieu de
   « Ses badges » et « N khatmas »), comme la maquette 9.6. Anglais et arabe suivent.
2. Dans le visionneur d'un proche, la phrase dit à qui est le jardin : « Khatma 2 de Mostapha, terminée le
   19 octobre 2026. » / « Le jardin en cours de Mostapha : 42 hizb sur 60. » (maquettes 9.7 et 9.8, sans le
   rang écrit en lettres : il n'existe que pour six niveaux).
3. Un jardin sans cliché (khatma non publiée, jardin masqué) montre un état vide du système
   (`ContentUnavailable` : « Ce jardin n'est pas à voir » + ce qui reste possible), plus un cadre gris
   « Placeholder ». Jamais un faux jardin.

**Écarts avec les maquettes, gardés exprès** : pas de boutons « Le féliciter » / « Encourager » ni de
partage dans le visionneur d'un proche, pas de bouton ✕. Le geste « féliciter » n'existe pas dans le
dépôt social (`sendNudge` ne connaît que « encourager » et son plafond d'un par jour) : ne pas livrer une
fonction non finie ; le retour est le « ‹ » de la barre native (`toolbars.md`, `navigation-bars.md`).
_À décider par le propriétaire_ : créer le geste « féliciter » (serveur + règles) ?

**Pas vérifié** : rien n'a tourné dans le simulateur ni sur un iPhone (D24) ; le rendu de l'état vide et de
la phrase sur deux lignes en grande taille de texte n'est vu que par les tests de texte.

## D76 — « La goutte d'encre » : le lancement de chaque ouverture

Décidé le 30 novembre 2026 par le propriétaire, sur la maquette interactive
(`gen/lancement/index.html`, `recommandation.md`, `planche-fr.jpg`) et ses retouches du même jour.
Branche `work/launch-ink`. Remplace l'animation de D44/écart 115 (le mot dévoilé par un rideau,
puis un fondu). Le numéro D76 vient du chef de projet.

**Ce qu'on voit** (`src/features/launch`, valeurs en un seul endroit : `launch-timeline.ts`)

- L'eau profonde seule, à la couleur exacte de l'écran de lancement natif (`app.json` :
  `#0B3C44`, `#072C33` en sombre) : pas de flash. Puis la lumière dans l'eau.
- Le nom جنتك s'écrit à l'encre, de droite à gauche, dans l'ordre de la main (jim, nun, ta, puis
  le kaf dans les deux sens, son petit signe en dernier), avec une lumière à la pointe du calame.
  L'encre est le contour de l'icône (`LAUNCH_MARK.word`) découvert par six traits larges
  (`launch-ink.ts`, `PEN`) : rien n'est redessiné. Les points se posent, la feuille du kaf s'ouvre,
  **verte** (`#7FCCA6`, le vert d'action de nuit).
- Le point du jim est **une goutte d'eau** (dégradé `#FFFFFF → #D9F7FB → #8FE0EA → #3FA9BA`) : elle
  s'alourdit (420 ms), se détache à 1 850 ms, tombe en 240 ms ; à l'impact, **une vibration douce**
  (`launch-drop` : impact `soft`, sans son), puis l'onde ouvre l'eau en 1 100 ms (ressort sans
  rebond) sur l'accueil, sous le **ciel de l'heure** (le vrai soleil, D51) ; les anneaux prennent la
  lumière de cette heure. Durée : 3,23 s quand l'appli est prête.
- **Un toucher** n'importe quand : tout est fini en 0,32 s, sans saut, sans vibration si la goutte
  n'était pas tombée. L'écran répond au doigt dès que l'eau s'ouvre.
- **Réduire les animations** : rien ne bouge ; le nom fini arrive en fondu (300 ms), reste, et tout
  part en fondu à 1,6 s (400 ms) : 2,0 s. Pas de vibration.
- **Mode sombre** : l'eau plus profonde ; l'accueil dessous garde son propre ciel.

**Trois réglages, une constante chacun** (`LAUNCH_SETTINGS`), à trancher par le propriétaire sur
son iPhone : `form` (`full` à chaque ouverture, par défaut ; `brief`, 1,24 s, le même geste),
`ink` (`gold` par défaut ; `white`), `haptic` (`true` par défaut).

**Attendre ce qu'il faut, jamais plus**

- La goutte ne tombe que quand l'appli est prête **et** que le jardin 3D de l'accueil a dessiné sa
  première image (`noteGardenDrawn`, dit par `garden-view-3d.tsx`, ou son échec : l'image fixe
  reste). Limite : 2 s après que l'appli est prête (`GARDEN_WAIT_MS`), puis l'eau s'ouvre sur
  l'image fixe que le jardin remplace ensuite en fondu. En attendant, la goutte reste accrochée et
  respire : c'est elle, l'indicateur. Un toucher pendant l'attente attend aussi l'appli.
- L'horloge du lancement tourne sur le fil d'affichage (`useFrameCallback`, erreurs rattrapées,
  D71) ; un minuteur du côté JavaScript dit les mêmes instants (la fin 0,5 s plus tard) : si les
  images s'arrêtent, le voile ne reste jamais.

**Écarts à la maquette, et pourquoi**

1. **La goutte s'alourdit à son heure**, même si l'appli n'est pas prête (la maquette, qui connaît
   d'avance l'instant où l'appli sera prête, la fait s'alourdir juste avant). L'appli ne le sait
   pas d'avance : sinon la goutte sauterait de 2,5 points à l'instant où l'appli se dit prête.
2. **Avec « Réduire les animations », un toucher fait partir en 0,32 s** (la maquette : 0,4 s), pour
   tenir la règle « un toucher, 0,32 s ».
3. **Au premier lancement** (l'appli s'ouvre sur la présentation, dont la page 1 a sa propre goutte,
   D61), le nom s'écrit puis se résout comme à un toucher, sans tomber : pas deux gouttes de suite.
   **Question au propriétaire** : la maquette ne dit rien du premier lancement.
4. **La barre d'état** n'est pas redessinée (la maquette pose la sienne, blanche, sur l'eau) : sur
   iOS, seule l'option de l'écran du dessous compte (`status-bar-style.ts`). De jour, ses chiffres
   sombres sont donc sur l'eau sombre pendant 3 s. **À voir sur l'iPhone.**

**Écart aux règles d'Apple** : inscrit au registre (`docs/design/SKILLS.md`, écart 253).

**Vérifié** : les tests (`src/features/launch/__tests__` : instants, fin, toucher, attente,
« Réduire les animations », mêmes calculs sur le fil d'affichage des tests, D71 ; rendu : couleur
de la première image, VoiceOver, toucher, position) ; et l'export web de l'appli photographié image
par image (Playwright, horloge pas à pas) en clair, en sombre, avec « Réduire les animations » et
avec un toucher : l'eau seule, le nom qui s'écrit de droite à gauche, la feuille verte, la goutte
d'eau, l'impact, l'onde qui ouvre sur le jardin de nuit, puis le voile parti.

**Pas vérifié** : rien n'a tourné sur un iPhone ni sur Android (D24). Pas vus : la fluidité à
60 images par seconde au démarrage (le tracé de l'encre est redessiné à chaque image pendant 1,3 s,
le cercle de l'eau pendant 1,1 s), la netteté des anneaux agrandis (des vues rondes mises à
l'échelle jusqu'à ×7), la vibration, le temps réel du jardin 3D avant sa première image sur un
iPhone 13, et la barre d'état.

_Changerait si_ le propriétaire choisit la version courte, l'encre blanche ou pas de vibration
(une constante) ; si l'iPhone 13 saccade pendant l'écriture ou l'onde (alors : l'encre en masque
d'image, ou l'onde en fondu avec les anneaux, le repli prévu par la maquette).

## D75 — « L'île entière » : au repos, tout le jardin tient dans l'écran, 16 points de chaque bord

Décidé le 30 novembre 2026 (propriétaire, maquette approuvée : rapport `ui-complet`, chapitre 4,
« La règle de caméra, exacte », points 1 à 7 ; rendus 04_4.1, 4.2, 4.3, 4.5, 05_5.x, et
`questions-ui/q02.jpg`, côté « Après »). Branche `work/garden-framing`.

**Le problème.** Le jardin de l'accueil (et d'autres jardins entiers) dépassait des bords de
l'écran : son cadre était 1,46 fois plus large que l'écran (v3), puis 1,4 fois plus près pour un
jardin neuf (D67).

**La règle** (`src/features/garden/garden3d/stage-frame.ts`, `stageFrameFor`) :

1. **L'île** est la boîte de tout ce que le jardin dessine : le carré du socle (±9,04 m), du pied
   du socle (−0,71 m) au haut du plus grand arbre (4,1 m) (`GARDEN_3D.island`). Ses huit coins,
   projetés avec l'orientation de la caméra, donnent son étendue en mètres et son centre ; on prend
   la plus grande étendue sur un tour entier (72 angles), pour que le zoom ne « respire » pas quand
   le jardin tourne.
2. **La zone libre** : la largeur de la vue moins 16 de chaque côté ; en hauteur, du bas de
   l'en-tête (titre et ligne du proche) au haut du bloc « Aujourd'hui », moins 16 en haut et en
   bas. Les deux bords sont mesurés dans la mise en page (marges de sécurité comprises), jamais des
   constantes : en grand texte ou sur un petit écran, la zone rétrécit et l'île aussi.
3. **Le zoom** = le plus petit des deux rapports (points par mètre), et le centre projeté de l'île
   est placé au milieu de la zone. Sur 393 points de large (rendu 4.1), les pointes sont à 16 et
   377 points.
4. **Ce zoom est le zoom de repos et le zoom minimal** (`GARDEN_3D.zoom.min` = 1) : pincer
   rapproche (et rogne l'île) ; lâché en dessous, un ressort y ramène. La correction du
   déplacement après le zoom maximal (deux doigts, avec résistance) ne change pas.
5. **Le cadrage rapproché d'un jardin neuf (D67) ne dépasse jamais ce zoom** : il n'existe donc
   plus (`earlyFrameZoom` et `GARDEN_3D.stage.early` retirés). Le rendu 4.5 (jardin nu) a le même
   cadre que le jardin plein.
6. **Partout où un jardin entier est montré** : l'accueil et le souvenir (la place mesurée
   entre l'en-tête et la carte), « Contempler » (de la marge de sécurité du haut au haut de la signature, mesurée ;
   avant sa première mesure, le haut du panneau, plus haut, donc jamais trop grand), le jardin d'un
   proche et les badges ouverts (la vue du jardin elle-même, dont les bords s'effacent quand on
   zoome), le jardin sec de l'accueil (sa bande), et les pages de présentation (l'image du jardin
   n'est jamais assez large pour que l'île passe à moins de 16 points d'un bord ; elle est centrée
   dans la place que le prototype lui donnait, les mots dessous ne bougent pas). L'image fixe,
   montrée avant la 3D, est posée dans le même cadre : pas de saut.
7. **Le test** (`garden3d/__tests__/island-framing.test.ts`) : pour chaque palier du jardin livré
   (61 nombres d'éléments × 3 eaux × 4 feuillages), chaque sommet dessiné, vu sur un tour entier,
   reste dans l'île ; et les coins projetés de l'île restent dans la zone libre sur un tour entier,
   pour l'iPhone SE, 13 mini, 16 et 16 Pro Max, en texte normal, grand et très grand. Le test
   échoue si l'île est trop petite (vérifié en abaissant son haut à 3 m).

**Écart assumé** (rapport : « l'île, ses quatre pointes, son socle et son ombre ») : l'ombre douce
cuite au pied des arbres proches du bord (`shade`) dépasse le socle de 0,53 m au plus. Comptée dans
la boîte, elle rapetisserait l'île de 6 % sur un tour et les pointes seraient à 26 points au lieu
de 16 (contraire au point 4 du rapport). Elle n'est pas comptée ; le test lui laisse 0,6 m. Il n'y
a pas d'ombre portée sous l'île dans l'app (pas de sol sous le socle).

**Non vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur ici. Les jardins des autres
niveaux (téléchargés, D46) ne sont pas dans le dépôt : le test ne lit que le niveau 1 ; un arbre
plus haut que 4,1 m dans un autre niveau dépasserait la boîte.

**Les gros plans aussi près qu'avant** (décision du coordinateur, même jour) : le zoom maximal du
pincement (×2), le double toucher (×1,8), la glissade de retour (×1,9) et le regard sur la plante
(×2,1) sont multipliés par l'écart entre l'ancien cadre de repos et celui de l'île
(`closeUpOf` : 1,46 écran pour l'accueil, v3, ou la largeur de la vue pour un jardin seul, divisé
par la part de l'écran du cadre de l'île ; jamais moins de 1). Ce facteur est calculé pour chaque
cadre, il n'est écrit nulle part en dur : environ 1,55 sur l'iPhone 16. Le repos et le minimum
restent l'île entière. Test : au pincement le plus fort, les mètres par point de l'accueil sont
ceux de la version précédente à moins de 5 % près ; le déplacement à deux doigts et la rotation
après ce zoom marchent toujours (`orbit-controller.test.ts`).

_Changerait si_ le propriétaire veut l'ombre comptée (elle ne l'est pas, choix confirmé par le
coordinateur).

## D74 — Étape 0 de la refonte complète : les jetons (51 rôles, 4 rayons, une marge, un bouton, 12 styles, 3 courbes)

Décidé le 30 novembre 2026 (développeur d'interface, branche `work/ui-tokens`), après la
validation par le propriétaire de la refonte complète du 29 novembre
(`/home/claude/gen/ui-complet/rapport.md`, sections 2 et 7 ; `design-system.jpg` ;
`prototype/css/tokens.css`). C'est l'étape 0 du plan : tout le reste en dépend.

**Ce qui change dans `src/ui`**

1. **Couleurs : 51 rôles** (`colorRoles`, jour et nuit), au lieu de 165 : fonds (`canvas`,
   `paper`, `card`, `inset`, `deep`, `deep2`), mots (`ink`, `ink2`, `ink3`, `onDeep`, `onDeep2`),
   un seul vert d'action (`action`, `onAction`, `actionInk`, `actionTonal`, `actionPress`), l'eau
   pour la progression seulement (`water`, `waterFill`, `waterLight`, `waterTrack`), l'or pour
   l'encre et la récompense (`goldInk`, `goldLine`, `goldLight`, `goldA` à `goldC`), états,
   filets, voile, verre, cinq avatars, lecture suivie. Les valeurs sur le ciel de nuit et sur l'eau
   profonde : `onNightSkyColors`, `onDeepColors`. Contraste élevé par rôle (`highContrastRoles`).
   - Les anciens noms restent des **alias dépréciés** (`deprecatedColorAliases`, `@deprecated`
     dans l'éditeur) : même valeur que leur rôle, donc les écrans qui les lisent prennent déjà les
     valeurs de la refonte. `appColors` aussi : `accent` est l'eau, `growth` est `ok`.
   - Les valeurs propres à une scène ou à une marque restent à part, inchangées
     (`decorColors` : ciel d'un écran, page de nuit du premier lancement, médaillons, barre
     d'écoute, boutons Google et Apple…), comme le rapport le prévoit (« une soixantaine de valeurs
     de décor »). Trois anciennes encres y sont gardées parce que `ink2` tombait sous 4,5:1 sur le
     ciel du jardin mort et sur la carte du défunt (écart 250).
   - Deux anciens noms changeaient de sens : l'ancien `goldInk` (l'or clair sur l'eau profonde)
     s'appelle maintenant `goldLight`, l'ancien `goldLight` (l'or clair du médaillon) `goldA` ; les
     sept lignes qui les lisaient sont renommées.
2. **Quatre rayons** (`radius.s` 12, `m` 20, `l` 28, `full`), les anciens noms pointant chacun sur
   l'un d'eux ; huit rayons écrits dans les jetons (22, 26, 18, 15, 10) ramenés aux quatre.
3. **Une marge d'écran de 20 points** (`layout.screenMargin`, au lieu de 16) et l'espacement par
   pas de 4 (`spacing.s1` à `s12`, les anciens noms gardés).
4. **Le bouton principal : 54 points** (`pieceSizes.actionHeight`, au lieu de 52), pleine largeur ;
   compact 44, champ et ligne 52, bouton rond 44. `ActionButton` lit les rôles.
5. **Douze styles de texte** (`display`, `largeTitle`, `title1`, `title2`, `title3`, `headline`,
   `body`, `callout`, `subhead`, `footnote`, `caption`, `tab`) ; l'emphase est une option
   (`AppText emphasized`), pas un style. « Prêt quand tu l'es » passe en Fraunces (`displayTitle`
   est maintenant `display`, 40 / 44). Approche des titres Fraunces, jamais sur l'arabe. Les
   anciens noms restent en alias ; les appels de l'ancien `callout` (demi-gras) passent à
   `calloutEmphasized` pour garder leur rendu.
6. **Mouvement en un seul endroit** (`motion`) : trois courbes (`out`, `inOut`, `sheet`), trois
   ressorts (`interface`, `sheet`, `fling`, avec `springConfig`), cinq durées, une gravité, la
   tenue de la goutte. Les courbes des constantes `*_MOTION` (écoute, accueil, premier lancement,
   ciels) et du pageur les lisent ; le ressort du pageur après un glissement est le ressort
   « feuille » (0,86 / 0,5 s, au lieu de 0,52 s).
7. **Un seul bouton rond de verre** (`GlassRoundButton`, 44 points, symbole à la taille du texte,
   verre du système, opaque avec « Réduire la transparence » ; `well` sur un panneau déjà en
   verre) ; `GlassBackButton` et `GlassCloseButton` en sont deux usages.
8. **La jauge d'eau** (`WaterGauge`, comptée ou continue, 6 points, la lèvre de lumière) remplace
   les segments, les points et le fil ; `SegmentProgress`, `DottedProgress` et `ProgressThread`
   restent comme enveloppes minces (dépréciées) le temps de migrer. Les 60 hizb deviennent une
   jauge continue (un décompte de plus de 12 pas est continu).
9. **Le garde des jetons** (`src/ui/__tests__/token-guard.test.ts`) : une couleur ou un rayon écrit
   en valeur dans `src/ui` ou `src/features`, hors des fichiers de jetons, est refusé, sauf dans
   les fichiers de la liste de départ (`token-guard-baseline.json`), qui doit correspondre
   exactement et ne peut que descendre. Il tient aussi les rayons des jetons hors des quatre, le
   nombre d'alias dépréciés, de valeurs de décor et de styles dépréciés.

**Pas changé, exprès** : la mise en page des écrans (chapitres 1 à 13 du plan) ; le lancement
(`src/features/launch`), la caméra du jardin et les badges, où d'autres travaux sont en cours ;
le ressort des pages du premier lancement, réglé par le propriétaire (écart 252).

**Question au propriétaire** : le ressort des pages du premier lancement (0,9 / 0,4 s, réglé le
28 novembre) doit-il devenir le ressort « après un élan » de la refonte (0,8 / 0,4 s, plus de
rebond) ?

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur ici (D24). Les nouvelles
valeurs (marge de 20, bouton de 54, fonds de la refonte, Fraunces à 40 sur l'écoute) déplacent
légèrement presque tous les écrans : le contrôle des écrans de la CI doit être regardé avant le
TestFlight. Les contrastes sont vérifiés par calcul sur les paires listées dans les tests, pas sur
les ciels qui changent avec l'heure.

_Changerait si_ le contrôle des écrans montre un texte qui passe à la ligne ou sort de sa place
avec la marge de 20 ou le bouton de 54 : alors corriger l'écran, pas le jeton.

## D78 — Le prof, « Dire la suite » : le verdict dès que les mots sont justes, et plus jamais jugé pendant que la personne parle

Décidé le 30 novembre 2026 (développeur, branche `work/prof-speed`), après le TestFlight du
propriétaire (build de `3ade4b9`) : « Pour le professeur, quand je lis le verset pour le
compléter, je pense qu'il prend du temps pour dire si c'est bon ou pas. » (D74 à D77 sont pris par
d'autres branches.)

**Où partait le temps** (avant, du dernier mot dit au verdict ; iPhone simulé : une lecture de
Whisper = 0,35 s + 20 ms par mot, une estimation) :

| Étape                                                                          | Coût                                |
| ------------------------------------------------------------------------------ | ----------------------------------- |
| le moteur attend 0,7 s de silence pour fermer la phrase (`phraseEndSilenceMs`) | 0,7 s                               |
| une lecture en cours finit, puis la lecture de fermeture (sauf si réutilisée)  | 0 à 0,9 s (iPhone) ; 3 à 6 s (lent) |
| l'écran attend encore **1,6 s** sans nouveau mot (`spokenAnswerSilenceMs`)     | 1,6 s                               |
| « Juste » s'affiche (aucune animation avant)                                   | 0                                   |
| **total mesuré, réponses jugées justes**                                       | **médiane 2,3 s, p90 2,7 s**        |

Pas en cause : le temps minimal d'écoute (il n'y en a pas), l'accord de deux lectures de D68/D70
(il ne retarde que les mots du milieu ; les derniers sont donnés à la fermeture), le contrôle par le
son (pas utilisé ici). Le 1,1 s qui suit (`nextExerciseDelayMs`) vient après le verdict.

**Trouvé en plus, et plus grave** : les 1,6 s comptaient depuis le dernier mot **donné**, pas depuis
la voix. Quand les premiers mots étaient confirmés tôt (deux lectures d'accord) et que la personne
parlait encore, ou que la lecture de fermeture durait plus de 1,6 s (téléphone lent), l'écran
jugeait **pendant qu'elle parlait**, sur une réponse coupée : « Je n'ai pas bien entendu » sur une
réponse juste (5 réponses justes sur 32 au banc propre, 4 sur 16 en lent), et la limite de 8 s du
premier mot pouvait couper une personne qui parlait encore sans mot donné (lent).

**Décisions** (`features/memorize/spoken-answer-listening.ts`, branché par `use-spoken-answer.ts`) :

1. **Juste dès que les mots confirmés sont justes**, sans attendre de silence. Sûr par
   construction : « juste » cherche les mots attendus dans l'ordre, des mots ajoutés ne peuvent pas
   le défaire, et un mot donné est définitif. Même pendant que la personne continue le verset.
2. **La voix s'est tue et les mots pas encore sûrs de la dernière lecture sont justes** : le moteur
   est prié de finir (`SpeechEngine.finish`, D72 : le micro se ferme, ce qu'il tient est lu, ses
   derniers mots sont donnés), au lieu d'attendre ses 0,7 s. Le verdict vient **toujours des mots
   définitifs** : rien n'est montré avant (pas de « juste » puis « faux »). Jamais pendant qu'une
   voix est entendue (la personne peut être au milieu du dernier mot).
3. **Faux ou pas sûr** : jugé après `spokenAnswerSilenceMs` (1,6 s) de silence **depuis la voix**,
   et seulement quand le moteur n'a plus rien à lire (aucune lecture en cours, aucun mot en
   attente). Une voix qui revient relance le silence.
4. **Rien entendu** : 8 s, mais jamais pendant qu'une voix est entendue ou lue ; une toux sans mot
   ne termine pas l'écoute avant les 8 s.
5. **Un mot inventé ne prouve pas une mauvaise réponse** (`judgeSpokenContinuation`, option
   `isQuranWord`) : comme pour le rouge de la récitation (D70), seul un mot du Coran d'au moins
   3 lettres compte comme preuve. Nécessaire parce que l'écran attend maintenant la réponse
   entière : au téléphone, « مِنْهُ قَرِّحِينَ » entendu pour 83:1 aurait donné « faux ».
   Un moteur qui ne dit pas ce qu'il fait (sans `onActivity`, la simulation) garde l'ancienne
   règle, sauf le point 1.

**Mesuré** (`tools/voice-bench/prof-speed.test.ts`, nouveau : les vrais exercices de l'appli sur
les versets des enregistrements du banc du suivi, le son des mots demandés coupé aux temps DTW, le
vrai moteur en mode suivi, la vraie logique de l'écran avant et après, whisper.cpp de l'appli,
attention flash pour le temps de calcul ; « attendre » = du bout du dernier mot demandé au
verdict) :

| iPhone simulé (0,35 s + 20 ms/mot)  | Avant : justes / pas sûr / faux | Après                  | Attente des réponses jugées justes, avant → après (médiane / p90) |
| ----------------------------------- | ------------------------------- | ---------------------- | ----------------------------------------------------------------- |
| propre, récitants pros (32)         | 13 / 18 / **1**                 | **18** / 14 / **0**    | 2,34 / 2,70 s → **0,68 / 0,97 s**                                 |
| bande téléphone 8 kHz, pros (6)     | 3 / 3 / 0                       | 3 / 3 / 0              | 2,70 / 2,72 s → **0,80 / 0,82 s**                                 |
| téléphone, lecteurs ordinaires (15) | 11 / 3 / **1**                  | 11 / 4 / **0**         | 1,62 / 2,35 s → **0,02 / 0,74 s**                                 |
| ensemble (53)                       | 27 / 24 / 2                     | **32** / 21 / **0**    | 2,28 / 2,70 s → **0,58 / 0,90 s**                                 |
| mauvais verset dit (49)             | 0 jugé juste ; 20 faux          | 0 jugé juste ; 27 faux | faux/pas sûr : 1,9 s au lieu de 2,3 s (médiane)                   |

| Lent (3 s par lecture, simulateur de la CI) | Avant        | Après           | Attente des justes (médiane / p90)                               |
| ------------------------------------------- | ------------ | --------------- | ---------------------------------------------------------------- |
| bonne suite dite (30)                       | 11 / 19 / 0  | **18** / 12 / 0 | 5,43 / 5,67 s → **4,53 / 6,11 s** (mêmes 11 cas : 4,43 / 4,67 s) |
| mauvais verset dit (28)                     | 0 jugé juste | 0 jugé juste    | —                                                                |

Chez les lecteurs ordinaires, la fin DTW du mot est imprécise au téléphone (0,02 s de médiane : la
fin est sans doute notée tard). « Pas sûr » sur une bonne suite vient surtout du banc (le son coupé au temps DTW perd souvent le
début du premier mot, et les lecteurs ordinaires lisent en Qalun) : les mêmes cas, avant et après.
« Le verset continué » (6 cas : la personne lit jusqu'à la fin du verset) : 1 juste avant, 4 après.
Une lecture sur cet ordinateur : médiane 9,2 s (machine partagée et chargée, deux cœurs, attention
flash ; D63 : 2,3 s avec flash, 6 s sans, machine calme) ; les attentes ci-dessus sont celles de
l'horloge simulée.

Rien de partagé avec le suivi ni la recherche n'a changé (`whisper-speech-engine.ts`,
`transcript.ts`, le contrôle par le son, les règles du Prof en récitation) : la reconnaissance
(208 extraits, 89,4 %, 0 faux) et les faux rouges de D70 ne peuvent pas bouger ; ils n'ont pas été
remesurés. Le banc (`bench-support.ts`) gagne seulement une option `observe`.

**Pas vérifié** : rien sur un iPhone (D24) ; la vitesse réelle de Whisper sur le téléphone du
propriétaire (ligne « Vitesse de Whisper » du diagnostic, D72) décide si l'attente est plutôt
0,6 s ou plutôt 4,5 s ; le banc coupe des enregistrements, il n'a ni vraies personnes qui
cherchent la suite, ni pauses au milieu d'une réponse ; la vibration ci-dessous n'a pas été
sentie sur un appareil.

**La vibration « succès » d'une bonne réponse dite à voix haute** était perdue : `close()` appelait
`engine.stop()` sans l'attendre puis donnait le verdict, et `solve` jouait `playHaptic('success')`
aussitôt, alors que `silenceWhileListening` ne lève la suppression « microphone » qu'une fois `stop`
fini (un seul propriétaire de la session audio, D64) ; `deviceFeedback.haptic` jette tout retour
demandé pendant la suppression. Corrigé comme le « trouvé » de l'écran d'écoute : « Juste »
s'affiche aussitôt, la vibration attend que le micro soit fermé (`onDone` reçoit `closed`, réglé
même si la fermeture échoue). Prouvé par un test qui passe par la vraie suppression
(`spoken-right-haptic.test.tsx`) : avant, la vibration partait suppression active ; après, une
fois le micro fermé, non tue. Le choix d'une réponse au doigt vibre aussitôt, comme avant.

_Changerait si_ le diagnostic montre une lecture lente sur iPhone (> 1 s) : alors seule une lecture
plus courte aide (D72) ; ou si des personnes se font couper en hésitant au milieu d'une réponse
(allonger le point 3, jamais le point 1).

## D79 — Suivre les mots en tartil : une voyelle tenue n'est plus un mot confirmé

Décidé le 30 novembre 2026 (développeur, branche `work/follow-tartil`), après le retour du
propriétaire sur son iPhone (TestFlight de `3ade4b9`) : « Le suivi aussi, il est pas top
aujourd'hui » — trop de retard, des mots pas suivis (sautés, le suivi s'arrête), pièce calme,
récitation lente (tartil), aucun rouge à tort. (D74 à D78 sont pris sur d'autres branches.)

**Banc tartil** (`tools/voice-bench/make-tartil.py`, sons hors du dépôt) : chaque verset ralenti
×0,7 par `atempo` de ffmpeg (la hauteur est gardée, comme les variantes de tempo de D70), 2 à 4 s
de silence de pièce entre les versets ; les moments de référence suivent. 10 récitations pros
propres (6 récitants, 156 mots) et 10 lecteurs ordinaires au téléphone (Faraj, 130 mots). Mesuré
au rythme du banc (0,35 s + 20 ms par mot et par lecture), à 0,4 s et 1 s par lecture (vitesses
plausibles d'un iPhone) et à 3 s (la CI). Deux mesures nouvelles du banc : les mots **allumés trop
tôt** (plus de 0,5 s avant que le récitant les commence : le suivi part en avant) et les mots
**éteints** (la lumière qui recule quand une lecture pas encore sûre change d'avis).

**Causes cherchées**

1. **Trouvée : une voyelle tenue (madd) en fin de son devient un mot confirmé.** Pendant qu'un
   récitant tient l'alif de « ٱلنَّاسِ », deux lectures de suite finissent sur le même son
   inachevé, et Whisper y écrit la même fin devinée, « النار » : les deux lectures sont d'accord,
   le mot est donné pour sûr (règle des deux lectures, `transcript.ts`). Le vrai « النَّاسِ » arrive
   ensuite, il est pris pour le « ٱلنَّاسِ » du verset suivant (114:2), et le suivi saute en avant :
   Abdulbasit, 114, verset 2 allumé **7 s avant** d'être dit, puis rien ne bouge quand il le dit
   (« le suivi s'arrête »). Chez un lecteur ordinaire (faraj-64), « عَدَدٌ » confirmé ainsi pendant
   « عَلَى » tenu donne **un rouge à tort**. Au rythme du banc : 6 mots allumés trop tôt sur 156
   (tartil pros), 12 sur 954 sur le banc ordinaire (les voyelles tenues existent aussi en
   murattal). À 1 s et 3 s par lecture, les lectures sont trop espacées pour tomber deux fois sur
   la même voyelle : 0.
2. **Écartée : la phrase qui grandit et ralentit chaque lecture.** En tartil, chaque pause ferme la
   phrase : les phrases sont des versets, plus courtes qu'en récitation continue (les 10
   enregistrements pros : 4,7 s de son et 3,3 mots par lecture en tartil, 7,8 s et 6,7 mots sans).
3. **Écartées : les pauses qui ferment mal la phrase, le silence qui coupe la voix lente.** Le
   découpage du moteur rejoué sur le son (sans Whisper) ne laisse aucun mot hors du son lu, sauf à
   la coupure des 24 s ; tous les mots sont suivis (100 %). À surveiller : pendant une longue phrase
   sans souffle, l'estimation du bruit de la pièce monte (jusqu'à −30 dB sous une voix à −21 dB
   médian, sur un verset de 22 s) ; sans effet mesuré ici.
4. **Pas en cause : l'attente de la 2ᵉ lecture (D70), la règle des 3 mots avant un saut.** L'écran
   allume les mots dès la 1ʳᵉ lecture ; en tartil pro, aucun saut n'est nécessaire.
5. **Le retard ne vient pas du tartil** : à vitesse égale il est plus faible qu'en récitation
   continue (les 10 mêmes enregistrements, à 1 s par lecture : 0,36 / 1,28 s en tartil, 0,77 /
   1,54 s sans ; les mots tenus s'allument avant leur fin). Il suit le temps d'une lecture de Whisper :
   0,4 / 1,3 s à 1 s par lecture, 3,5 / 4,9 s à 3 s. Le retard que voit le propriétaire dit donc
   surtout la vitesse de son iPhone (ligne « Vitesse de Whisper » du diagnostic, D72), pas connue
   ici.

**Décision** : **dans le suivi du lecteur, le dernier mot d'une lecture n'est confirmé que quand
une lecture plus récente a entendu un mot après lui, ou quand la phrase se ferme**
(`createTranscriptStabilizer({ lastWordWaitsForMore })`, option du moteur, passée par
`createFollowEngine`). Il reste montré allumé dès la 1ʳᵉ lecture, comme les autres mots pas encore
sûrs. La recherche de passage et Le prof (par cœur, « La suite ») gardent la règle des deux
lectures : leurs écrans sont l'affaire d'une autre branche (`work/prof-speed`), et la
reconnaissance ne change pas.

**Mesuré** (lecteur ; mêmes lectures de Whisper, toutes en cache, rejouées avant et après ; retard
= mot allumé − fin du mot, médiane / p90) :

| Banc, vitesse d'une lecture        | Mots suivis    | Faux rouges | Retard              | Allumés trop tôt |
| ---------------------------------- | -------------- | ----------- | ------------------- | ---------------- |
| Tartil pros, 0,35 s + 20 ms/mot    | 156/156 → idem | 0 → 0       | −0,44 / 0,41 → idem | **6 → 2**        |
| Tartil pros, 0,4 s                 | 156/156 → idem | 0 → 0       | −0,46 / 0,38 → idem | **5 → 1**        |
| Tartil pros, 1 s                   | 156/156 → idem | 0 → 0       | 0,36 / 1,28 → idem  | 0 → 0            |
| Tartil pros, 3 s (CI)              | 156/156 → idem | 0 → 0       | 3,53 / 4,88 → idem  | 0 → 0            |
| Tartil lecteurs ordinaires, 0,35 s | 120/130 → idem | **1 → 0**   | −0,10 / 2,19 → idem | 0 → 0            |
| Banc ordinaire (64 enr.), 0,35 s   | 891/954 → 890  | 0 → 0       | 0,17 / 1,23 → idem  | **12 → 6**       |
| Banc ordinaire (64 enr.), 0,4 s    | 887/954 → 886  | 0 → 0       | 0,08 / 1,09 → idem  | 13 → 7           |
| Banc ordinaire (13 enr.), 1 s      | 212/212 → idem | 0 → 0       | 0,85 / 1,54 → idem  | 0 → 0            |
| Banc ordinaire (37 enr.), 3 s      | 483/510 → idem | 0 → 0       | 3,88 / 5,44 → idem  | 2 → 2            |

Le prof rejoué sur les mêmes mots : 1 faux rouge → 0 (tartil ordinaires), 0 ailleurs. Le prix : un
mot confirmé ~0,15 s plus tard (médiane, rythme du banc : 1,19 → 1,34 s ; ce qui compte pour le
rouge et les pages, pas pour la lumière), 3 mots éteints de plus sur 954 au téléphone (23 → 26),
un mot perdu au téléphone sur 954 (faraj-257, un enregistrement presque incompris). Fautes simulées
marquées : 48 → 52 sur 120 (banc ordinaire), 8 → 6 sur 18 (tartil ordinaires).

Reconnaissance (208 extraits, méthode de D63, recalculée avec cette branche) : **89,4 % juste ou
listé, 0 faux**, identique (la recherche ne passe pas par l'option).

**Pas vérifié** :

- rien n'a tourné sur un iPhone (D24) ; le tartil du banc est fabriqué (son ralenti, pauses
  ajoutées), pas une vraie récitation lente ; aucune voix ordinaire en son correct (Faraj : 8 kHz) ;
- la vitesse de Whisper sur l'iPhone du propriétaire : si une lecture y prend 1 s, le retard
  attendu est de 0,4 / 1,3 s, à 3 s de 3,5 / 4,9 s ; aucune règle du suivi ne descend sous ce
  plancher (D72) ;
- **un lecteur ordinaire sur dix perd le suivi en tartil** (faraj-239 : 11/13 mots suivis en
  continu, 3/13 en tartil, avant et après) : chaque verset est lu seul, sans les mots d'avant, et
  Whisper ne le comprend plus. Piste, pas faite : donner à Whisper la fin de la phrase d'avant ;
  elle change toutes les lectures, à mesurer d'abord sur la reconnaissance ;
- Whisper boucle parfois sur deux mots (« مَا كَانَ مَا كَانَ … », minshawi-113, une lecture pas
  encore sûre) : `maxRepeatedWord` ne coupe qu'un mot répété ; sans effet mesuré ici ;
- la preuve de la CI (`follow-proof-run.ts`) lit avec le moteur sans l'option : ses chiffres du
  lecteur ne la montrent pas.

_Changerait si_ le diagnostic de l'iPhone donne une lecture de plus de 1 s (alors le retard est la
vitesse de Whisper : `audio_ctx`, D72), ou si le propriétaire voit encore le suivi partir en avant.

## D83 — Refonte, chapitre 6 : l'onglet Coran la liste d'abord, la barre du lecteur nommée, l'écriture dans le menu « Aa »

Décidé le 30 novembre 2026 (développeur d'interface, branche `work/ui-reader`), d'après la refonte
validée le 29 novembre (`/home/claude/gen/ui-complet/rapport.md`, section 7, chapitre 6 et ligne
10.1 ; rendus `06_6.*` et `10_10.1`) et les réponses du propriétaire (5 et 8 : oui).

**Ce qui change**

1. **Onglet Coran (6.1)** : le titre, la recherche, puis « Reprendre la lecture » sur le papier de
   lecture au filet d'or (la sourate, « Page 245, hizb 25 », son nom arabe en or, « Aujourd'hui ·
   3 pages sur 5 » en jauge d'eau, et le seul bouton plein de l'écran, « Reprendre page 245 ») ;
   trois raccourcis discrets, « Reconnaître » (la rosace), « Mémoriser », « Pour un défunt »
   (10.1 : plus de grande carte) ; puis « Sourates | Juz | Marque-pages ». Les sourates portent leur
   numéro dans la médaille d'or à huit pointes. La carte verte « Quel est ce passage ? », la carte
   « Mémoriser » et le ciel en haut de l'onglet disparaissent. Les khatmas déjà faites pour un
   défunt restent listées sous les raccourcis (« En mémoire »), seulement s'il y en a.
2. **États vides (13.8, 13.9)** : « Rien pour « kahff » » avec deux exemples (« Al-Kahf », « 293 ») ;
   « Aucun marque-page », la phrase qui dit comment en mettre un, et « Reprendre page 245 ».
3. **Barre du lecteur (6.2 à 6.4)** : l'anneau d'eau autour de la goutte, « 3 sur 5 · pages du
   jour », et « Réciter », la capsule verte nommée. « Écouter » (un récitant) est visible depuis le
   30 novembre 2026 (décision du propriétaire) : il appuie, l'appli répond calmement « Bientôt : écoute
   un récitant lire la page. » dans la bulle de verre du lecteur (4 s, sans navigation ; étiquette
   « Écouter un récitant », indice « Bientôt disponible ») ; la voix d'un récitateur reste à faire
   (écart 261). Avec « Écouter », « pages du jour » était coupé à 390 pt : la légende passe sur
   deux lignes au besoin, les deux boutons ne rétrécissent plus, et dès un texte très grand (échelle
   1,3) le compteur prend sa propre ligne au-dessus des boutons. La goutte vise maintenant l'anneau
   (D65 inchangé : même mesure, même chute).
4. **Menu « Aa » (6.5)** : « Écriture : Uthmani | Simple » en tête, puis l'affichage, les deux
   interrupteurs et la taille ; le panneau défile seulement si le texte est très grand.
5. **Phonétique (6.6 à 6.10)** : la note « Une aide pour prononcer » devient un bandeau
   d'information ; dans la fiche du mot, le filet d'or, les syllabes en capsules, « Mot d'avant » et
   « Mot suivant » en capsules vertes discrètes. Les couleurs lisent les rôles de D74 (`phon`,
   `phonHard`, `goldInk`, `goldLine`, `followNow`… : mêmes valeurs).
6. **Composants** : `ShortcutTile` (`src/ui`), la variante `medal` de `StarMark`, le champ de
   recherche en creux au repos et cerclé de vert pendant la saisie ; les segments reçoivent la marge
   du rail en zone de toucher (44 points). Jetons ajoutés : `shortcutTile`, `shortcutGoldWash`,
   `surahMedal`, `emptyMark`, `heroEdgeOpacity`.

**Pas changé, exprès** : le moteur de suivi (`src/domain/listening`, crochets du suivi), la chute de
la goutte (D65) et les règles des worklets (D71), la pastille de la goutte (13.2, un autre chapitre).

**Questions au propriétaire** : « Écouter » reste caché jusqu'au récitateur, d'accord ? Les phrases
arabes nouvelles sont à relire (liste dans le rapport du 30 novembre).

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24). Vu seulement en rendu
web (Chrome, 390 points) : l'onglet Coran jour, nuit, arabe, recherche vide, marque-pages vides ; la
barre et le menu « Aa ». Le rendu web ne retourne pas la mise en page en arabe ; les symboles
système (SF Symbols) n'y sont pas ceux de l'iPhone. Avec « Écouter » visible, « pages du jour » est
coupé à 390 points : à régler quand le récitateur arrivera.

_Changerait si_ le contrôle des écrans de la CI montre un raccourci ou un segment coupé en grand
texte : alors passer le libellé sur deux lignes, pas réduire la police.

## D87 — « Reconnaître » n'écoute pas : les boutons de l'écoute deviennent ceux de l'appli, le départ est surveillé et écrit au journal, l'arrêt du suivi ne laisse plus le micro ouvert

Décidé le 30 novembre 2026 (développeur, branche `work/listen-fix`), après le retour du
propriétaire sur la version TestFlight de `df0b227` (iPhone) : « il n'écoute pas » ; il voit
l'écran « Prêt quand tu l'es », et **« Commencer l'écoute » ne fait rien** ; **« le bouton arrêt ne
fait rien aussi »**. La preuve vocale de la CI (fichiers joués au moteur, pas le micro) trouve
toujours des passages : la reconnaissance n'est pas en cause.

**Trouvé (code)**

1. **Entre `3ade4b9` et `df0b227`, rien n'a changé du chemin du départ** : ni l'écran d'écoute
   (seules deux courbes nommées par D74, mêmes valeurs), ni la marque « ouvert depuis l'appli »,
   ni le moteur de la recherche (D79 ne touche que le suivi du lecteur), ni le maître de la session
   audio (D64), ni la suppression des sons, ni les dépendances. Le voile du lancement (D76) laisse
   passer les touchers dès que l'eau s'ouvre et disparaît ensuite ; il est au-dessus de l'accueil
   aussi, que le propriétaire utilise : il ne peut pas bloquer l'écoute seule.
2. **Les deux boutons morts sont les seuls boutons du système (SwiftUI d'Expo UI, `Button` de
   `@/ui`, dans un `Host` à la taille de son contenu) que le propriétaire rencontre** : « Commencer
   l'écoute » et « Arrêter » de l'écran d'écoute (avec « Écouter à nouveau », « Fermer », « Ouvrir
   les réglages »). Tous les boutons qui marchent sous son doigt (« Reconnaître », « Lire et
   arroser », les raccourcis de l'onglet Coran, l'écran « passage reconnu », la barre du lecteur)
   sont des `Pressable` de React Native. En JavaScript, le départ marche (test : le bouton fait
   passer à « Un instant… », « Arrêter » ferme) : la touche n'arrive pas jusqu'au code.
   **Cause probable, pas prouvée** : rien n'a tourné sur un iPhone ici ; le cadre réel du `Host`
   sur l'iPhone n'a pas été mesuré.
3. **Un vrai défaut, prouvé par un test** : dans le lecteur, « Arrêter » pendant que le micro
   s'ouvre encore (modèle qui charge, permission) appelait `finish` (D72), qui ne fait rien sur un
   moteur qui n'écoute pas encore ; le micro s'ouvrait ensuite **pour personne**, restait ouvert
   jusqu'à 45 s, gardait la session audio et faisait taire les sons ; son arrêt tardif coupait le
   module natif partagé, donc le micro d'une écoute ouverte entre-temps.
4. **Un départ pouvait attendre sans fin** : la question « le micro est-il permis ? » au téléphone
   n'avait pas de limite ; le départ du moteur n'en avait qu'une, celle du modèle (60 s).
5. **« Prêt quand tu l'es » après un toucher dans l'appli** veut dire que l'écran est monté plus de
   5 s après la marque (`in-app-open.ts`), ou remonté. Aucun chemin du code ne l'explique ; le
   journal dira désormais l'âge de la marque.

**Décisions**

1. **Les boutons de l'écoute sont les capsules de l'appli** (`ActionButton`, 54 points, pleine
   largeur moins les marges, comme le reste de la refonte D74 ; écart 70 déjà inscrit) :
   « Commencer l'écoute », « Écouter à nouveau », « Ouvrir les réglages » en vert plein, « Arrêter »
   en contour, « Fermer » et les deux boutons de « Plusieurs passages » en mots.
2. **« Arrêter » marche dans tous les états avant un résultat** : avant le premier départ il quitte
   l'écran (avant, il ne faisait rien dans cet état).
3. **Le départ est surveillé** (`START_WATCH`, `src/features/listening/config.ts`) : la question de
   la permission au téléphone a 5 s, puis « Micro indisponible » ; la question posée **à la
   personne** par le système n'a pas de limite ; le départ du moteur (modèle et micro) a 75 s, puis
   « L'écoute s'est arrêtée » et le départ est abandonné (`stop`, pour que le micro ne s'ouvre pas
   plus tard). Plus jamais un écran qui attend en silence.
4. **Le lecteur : un arrêt pendant l'ouverture est un vrai arrêt** (`stop`, l'ouverture abandonne),
   et un micro qui s'ouvre quand plus personne ne l'attend est refermé aussitôt (sauf une écoute
   qui finit sa dernière lecture, D72).
5. **Chaque pas du départ au journal de la session** (D52) : « listen: screen (auto start | start
   button, in-app mark N ms ago | no in-app mark) », « listen: engine ready | none », « listen:
   start (auto | button) », « listen: permission … », « listen: asked, … », « listen: engine
   starting / started », « listen: start failed: <échec>: <raison> », « listen: first level »,
   « listen: no level 6000 ms after the start », « listen: stop pressed (<état>) ». Avec les pas du
   micro de D64 (« mic: starting … »), la prochaine version dira exactement où le départ s'arrête.

**Ajouté avant la fusion (demande du chef de projet)**

6. **Un départ annulé le dit** : `whisper-speech-engine.start`, arrêté (ou remplacé par un départ
   plus récent) avant que le micro soit ouvert, rejette maintenant (`SpeechEngineError` « unknown »,
   « stopped while it was starting ») au lieu de réussir en silence. Un appelant qui l'a arrêté
   exprès n'attend plus et l'ignore (écoute, suivi, récitation, prof : tous vérifient s'ils sont
   encore actifs) ; un écran qui attend encore montre « L'écoute s'est arrêtée », jamais
   « J'écoute » sans micro. Les tests de l'audit I2 (27 novembre) attendent désormais ce rejet.
7. **Un moteur ne coupe plus le micro d'un autre** : `native-audio-capture.stop` n'appelle le
   module natif (un seul pour toute l'appli) que si **cette** capture l'a ouvert. Une capture jamais
   ouverte, ou déjà finie par le module (qui s'est alors arrêté lui-même, `VoiceCaptureModule.swift`
   › `stop(reason:)`), ne le touche pas. Un arrêt pendant son propre départ natif le ferme toujours.
8. **Plus aucun bouton du système seul dans son hôte** : « Retour à l'accueil » (adresse perdue),
   l'action du lecteur sans page, « Réessayer » de l'accueil et « J'ai compris » de la carte de
   données du profil sont des `ActionButton`. Restent des boutons du système **seulement comme
   lignes d'une liste groupée** (`ListSection` : la liste est l'hôte, la ligne est le bouton) :
   « J'ai compris » des réglages, « Redémarrer », les deux boutons des rappels. Un garde
   (`src/ui/__tests__/system-button-guard.test.ts`) refuse tout nouveau `Button` de `@/ui` hors de
   ces listes.
9. **D74 n'a pas changé ce bouton** : `src/ui/native/ios/button.tsx` et `swiftui-host.tsx` sont les
   mêmes depuis `0cd88c9` (27 novembre) ; la cible de 44 points (`layout.touchTarget`) et le style du
   système sont inchangés ; seule la couleur passée à `seedColor` vient d'un alias
   (`actionTint` → `actionInk`). Rien dans le code ne donne au `Host` un cadre nul ou rogné ; si le
   bouton était mort sur l'iPhone, il l'était avant D74 aussi (personne ne l'avait signalé : ces
   boutons ne servent qu'au lien externe, aux fins d'écoute et à « Arrêter »). Le cadre réel du
   `Host` sur l'iPhone n'a pas été mesuré.

**Vérifié** : `npx tsc --noEmit`, `npm run lint`, `prettier --check .` ; jest (`-w 1`) sur
`src/features/listening`, `src/data/speech`, `src/data/feedback`, `src/features/launch`,
`src/features/home`, `src/features/screen-check`, `src/features/reader`, `src/ui`,
`src/features/settings`, `src/features/memorize`, `src/features/onboarding`,
`src/features/profile`. Nouveaux tests :
le bouton « Commencer l'écoute » fait avancer l'écran et « Arrêter » ferme pendant une permission
sans réponse ; les boutons sont des capsules de 54 points ; le journal de chaque pas ; la limite de
5 s, l'absence de limite pour la réponse de la personne, la limite de 75 s ; « Arrêter » du lecteur
pendant l'ouverture (rouge avant la correction, vert après) ; l'âge de la marque ; le vrai moteur
arrêté d'ailleurs pendant le chargement du modèle donne « échec » à l'écran (rouge avant) ; une
capture non ouverte ne coupe pas le module partagé (rouge avant) ; le garde du bouton du système.

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24). Que les nouveaux
boutons répondent au doigt sur l'iPhone, que le micro démarre, pourquoi l'écran a montré « Prêt
quand tu l'es » après un toucher dans l'appli : la prochaine version TestFlight et son journal
(Réglages › Diagnostics) le diront.

_Changerait si_ le journal montre un autre pas bloqué (permission, modèle, « mic: … ») ; si les
capsules ne répondent pas non plus (alors chercher une vue invisible au-dessus de l'écran) ; si
l'âge de la marque dépasse 5 s (alors allonger sa durée ou la consommer à l'ouverture).

## D88 — Refonte « award », étape 0 : le socle (le fil d'eau, les rôles de la voix, le verre éclairé, le ciel enrichi, le voile du titre, un seul état vide)

Décidé le 30 novembre 2026 (développeur d'interface, branche `work/award-base`), après la
validation par le propriétaire de la refonte « Le jardin comme lieu, l'interface en verre dessus,
le fil d'eau partout » (« on construit ») : `/home/claude/gen/ui-award/` (`direction.md`, `plan.md`
› « Étape 0 : le socle », `proto/css/tokens.css`, `proto/js/kit.js`, `renders/`, planches). Les
étapes suivantes s'appuient sur ces pièces ; aucun écran n'est redessiné ici.

**Ce qui change dans `src/ui`**

1. **« Le fil d'eau »** (`ProgressThread`, `.fil` et `.vfil` de la maquette) : la seule progression
   de l'appli. Un canal de 5 points (3 en `thin`, 3 debout), l'eau éclairée vers son bout avec une
   lueur (`waterGlow`) et une étincelle là où elle s'arrête, un cran entre deux pas (`threadNotch`,
   1,5 × 8) jusqu'à 12 pas, **doré quand tout est atteint** (l'or est la récompense). Couché il se
   remplit depuis le bord de tête (de droite en arabe, la lumière aussi), debout depuis le haut. Sa
   valeur est toujours écrite à côté en mots ; VoiceOver l'entend une fois. Il remplace la jauge
   d'eau de D74 : `WaterGauge`, `SegmentProgress`, `DottedProgress` et le pageur à points
   `PageDots` (sans appelant) sont **supprimés**, leurs six appelants passés au fil (accueil, onglet
   Coran, khatma d'un défunt, proche, jardin en cours, semaine du groupe de la présentation). Plus
   d'aucun appelant sur les anciennes pièces.
2. **Rôles de couleur** : 56 au lieu de 51. Nouveaux : `followSaid` (le mot dit, vert), `followNowInk`
   (l'encre du mot attendu sur sa flaque de lumière), `waterGlow`, `threadNotch`, `glassRim`.
   Changés vers la maquette : `card` (blanc chaud `#FFFDF8` de jour), `followNow`, `followMiss`
   (rouge `#A8322A`, toujours souligné, jamais la couleur seule), `glassEdge` (le bord faible tout
   autour). Contraste élevé ajouté pour `followSaid` et `followMiss`. La valeur de décor `waterGlow`
   (la perle du lecteur) est rangée dans le rôle : 86 valeurs de décor au lieu de 87. Les rôles de la
   voix existent ; les dessiner dans le lecteur est l'étape 3.
3. **Le verre** : un bord éclairé en haut (`GlassRim`, `glassRim` 1 point) et l'ombre douce de la
   maquette (`elevation.glass`, `glassNight`, `glassDeep`), et deux variantes, **« nuit »** et
   **« eau profonde »** (`tone` de `GlassSurface`, `GlassBackdrop`, `GlassRoundButton`,
   `GlassCloseButton` ; valeurs `glassTones`). Sur iOS 26 le verre reste celui du système (apparence
   sombre pour la nuit et l'eau profonde, sans teinte) : seuls la ligne de lumière et l'ombre sont à
   l'appli, et la ligne s'efface avec « Augmenter le contraste » (écart 266).
4. **Le ciel enrichi** : le **halo du soleil** (un disque de lumière de 170 points × 1,05 à 1,7
   selon l'heure : plus large au couchant, `sunHalo`), dessiné avec le soleil (`SkyLights`) ; la
   **brume d'horizon** (`haze`, `hazeAlpha` : 0,6 de jour, 0,35 la nuit) et le **grain** (une tuile de
   200 × 200 niveaux de gris fabriquée par l'appli, `grainTile`, aucune image livrée) dessinés par la
   scène du ciel (`sky-three.ts`). Les nuages existaient (trois).
5. **Le voile du titre, par heure** : sous des mots clairs (aube, couchant, nuit, mode sombre), une
   ombre bleu nuit (`scrollEdgeShade`, 0,26 au moins, plus si le ciel l'exige) au lieu du voile du
   verre ; sous des mots sombres, rien ne change (`headerVeilTone`, écart 269). Le halo élargi compte
   dans le calcul du voile.
6. **Un seul composant pour les états** (`ContentState` : chargement, vide, hors ligne, erreur) :
   symbole en or ou image, titre en Fraunces, une phrase, les capsules `ActionButton` côte à côte ou
   empilées en grand texte, jamais un bouton du système seul dans son hôte (D87). L'onglet Proches
   (chargement, indisponible) et les vides de l'onglet Coran (aucun marque-page, recherche sans
   résultat) l'utilisent ; `EmptyState` du lecteur est supprimé (écart 267). Le symbole est en
   `goldInk` et non en `goldLine` comme la maquette : `goldLine` n'est pas une couleur de symbole
   (sous 3:1 sur le papier).

**Le coût du ciel (iPhone X)** : mesuré par un test (`sky-three.test.ts`, `SKY_BUDGET`) : au plus
8 dessins par image pour tout le ciel (lueur, trois nuages, étoiles, étoile filante, brume, grain ;
avant : 6) et une seule texture, 40 Ko. Estimation, pas une mesure sur l'appareil : la brume couvre
un tiers de l'écran et le grain tout l'écran, soit environ 3,7 millions de pixels de plus par image
sur un iPhone X (1125 × 2436), moins d'une milliseconde pour son processeur graphique (A11) ; le
halo est un dessin SVG qui ne change qu'une fois par minute.

**Pas changé, exprès** : le fil de la marge du lecteur (`page-thread-view.tsx`, animé, frappé par la
goutte) garde son dessin jusqu'à l'étape 3 ; il lit déjà la nouvelle lueur. Le fil n'est pas encore
animé quand il avance (étape 1, « la ligne avance »). Rien de `src/features/listening` (étape 2, un
autre développeur). La pastille « hors ligne » de la planche 11 sera posée avec l'accueil.

**Observé, pas changé** : de jour, le voile chaud derrière le titre de l'accueil est à 0,46–0,59
(la maquette n'en montre pas) parce que la ligne de la sécheresse (`thirst`) doit tenir 4,5:1 sur
le bleu du ciel ; c'était déjà le cas avant D88. À trancher avec l'étape 1.

**Vérifié** : `npx tsc --noEmit`, `npm run lint`, `prettier --check .` ; jest (`-w 1`) sur `src/ui`,
`src/features/garden`, `src/features/home`, `src/features/friends`, `src/features/reader`,
`src/features/gardens`, `src/features/memorial`, `src/features/onboarding`,
`src/features/screen-check`. Nouveaux tests : le fil (crans, eau, lueur, or à l'objectif, arabe,
debout, vide, sec, refus), le verre (bord éclairé, ombre, eau profonde), le ciel (halo, brume, mode
sombre, grain, budget de dessin), le voile (ombre bleue à 0,26 au moins sous des mots clairs, et le
contraste du titre à chaque quart d'heure avec elle), `ContentState`.

**Pas vérifié** : rien n'a tourné sur un iPhone, ni dans le simulateur, ni en export web ici (D24) :
le rendu du fil (dégradé, lueur, étincelle), du bord éclairé sur le Liquid Glass, du halo, de la
brume et du grain n'a été vu par personne. Le contrôle des écrans de la CI doit être regardé avant
le TestFlight, au moins : accueil de jour et de nuit, onglet Coran (fil du jour, marque-pages vide),
khatma d'un défunt, un proche, Mes jardins. Le coût réel sur iPhone X n'est pas mesuré.

_Changerait si_ le contrôle des écrans montre le grain visible comme une trame (alors baisser
`skyEnrichment.grain.strength`), la ligne de lumière doublée sur le verre d'iOS 26 (alors la retirer
sur iOS 26 seulement), ou l'iPhone X qui perd des images au repos sur l'accueil (alors ne dessiner le
grain qu'une fois dans une texture de l'écran).

## D89 — Refonte primée, étape 2 : « Reconnaître » sur l'eau profonde, la rosace dans la barre d'onglets

Décidé le 30 novembre 2026 (développeur d'interface, branche `work/award-listen`), après la
validation de la refonte primée par le propriétaire (« on construit »). Source :
`/home/claude/gen/ui-award` (`plan.md` › « Étape 2 : Reconnaître », `planche-05-reconnaitre.jpg`,
`renders/listen*.jpg`, `proto/js/s-listen.js`, `proto/js/kit.js` › `K.rosette`,
`proto/css/screens.css` › `.listen`), et sa réponse 3 (« la rosace dans la barre d'onglets »).

**Ce qui est construit**

1. **Un seul monde, l'eau profonde**, pour tous les états de l'écoute (`views/deep-stage.tsx`) :
   prêt, « Un instant… », j'écoute, continue à réciter, je cherche, passage reconnu, plusieurs
   passages, non reconnu, micro refusé, échec. Une lumière ronde haut sur l'écran et trois reflets
   (`views/deep-water.tsx`, valeurs dans `src/ui/listening-tokens.ts` › `deepWaterScene`). Toujours
   sombre : tout ce qui est dessus prend les valeurs de nuit (`AppearanceScope`), la barre d'état est
   claire (`src/app/_layout.tsx`). En haut, le bouton rond de verre « Fermer » et le titre
   (« Reconnaître un passage », « Passage reconnu ») ; en bas, les boutons, sous le pouce.
2. **La rosace de l'eau** (`rosette/water-rosette.tsx`) : l'étoile à huit branches dans l'étoile, à
   250 points, en lignes d'eau éclairées d'un coin, les fines lignes d'or dedans
   (`rosette-geometry.ts` › `facetsPath`, celles de `K.rosettePaths`), une lumière floue sur les
   lignes, un halo derrière. **Quatre anneaux** (l'étoile tournée de 22,5° à chaque rang)
   s'ouvrent et s'éclairent avec **le niveau du micro, image par image, une seule valeur partagée**
   (`rosette/use-voice-level.ts` : les niveaux du moteur, suivis comme avant, vite en montant,
   lentement en descendant). Rien n'est redessiné : seules l'opacité et l'échelle des couches
   changent, sur le fil d'affichage.
3. **Passage reconnu** (`views/found-view.tsx`) : la rosace monte sous la barre et devient un
   sceau (30 % de sa taille, 0,5 s, courbe aller-retour) pendant que ses lignes passent à l'or ;
   le verset s'écrit en or, mot après mot (60 ms entre deux mots), en Amiri Quran à 30 points,
   **exactement le texte de `assets/data`** (`WrittenVerse`, `quranDisplayText` pour l'affichage
   seulement, VoiceOver lit le texte tel qu'il est gardé) ; puis le nom (« Al-Kahf, verset 10 »), la
   page et le juz, **trois repères** (« Mecquoise », « 110 versets », « pages 293 à 304 », depuis
   `structure.json` comme en D56, chacun dit par VoiceOver avec son nom), et **deux boutons** :
   « Lire depuis le verset 10 » (la capsule blanche, la seule mise en avant) et « Écouter à
   nouveau » en mots. Le succès est entendu et senti une fois, par l'écoute (`playFeedback('found')`,
   inchangé).
4. **Non reconnu, micro refusé, échec** (`views/outcome-view.tsx`) : même eau, même rosace à sa
   place, immobile et atténuée ; le titre, une phrase, un bouton (« Écouter à nouveau »,
   « Ouvrir les réglages ») et « Fermer » en mots dessous. **Prêt** : la rosace en pleine lumière,
   « Commencer l'écoute » seul (la croix de la barre ferme). Plusieurs passages : même monde, le
   sceau sous la barre, la liste.
5. **Le temps qui reste** (« Encore 28 secondes » sur un fil d'eau) pendant l'écoute : compté depuis
   l'ouverture du micro contre la limite du moteur (`SEARCH_LISTEN_LIMIT_MS`, 30 s, lue dans
   `@/data/speech/config`, jamais changée). Une borne vraie : l'écoute peut finir plus tôt (écart
   276).
6. **Réduire les animations** : les anneaux gardent leur taille, seule leur lumière suit la voix ; le
   sceau est en place d'emblée, en or, et le reste apparaît en fondu ; les mots entendus apparaissent
   sans fondu.
7. **La rosace dans la barre d'onglets** (`src/app/(tabs)/_layout.tsx`) : un cinquième déclencheur à
   droite, avec `role="search"` (**présent dans l'expo-router installé, 58.0.32** :
   `NativeTabsTriggerProps.role`, `UISearchTab` d'iOS 26.1 et plus, vérifié dans
   `node_modules/expo-router/build/native-tabs/types.d.ts` et dans
   `react-native-screens/ios/tabs/host/RNSTabBarController.mm`) ; son mot est caché
   (`Label hidden` donne un titre vide : ni « Rechercher » ni autre mot sous la rosace), VoiceOver
   dit « Reconnaître un passage ». Il **ne se sélectionne pas** (`disabled` : `shouldSelectTab`
   répond non, sans griser l'élément, y compris pour l'onglet de recherche) ; l'appui émet
   `tabPress` avec `isPrevented`, et la barre ouvre l'écoute par la porte de l'appli
   (`useOpenRecognition` : le micro démarre aussitôt, D87 inchangé). **Repli** : si le système
   sélectionnait l'onglet quand même (ou un lien vers son adresse), l'écran de l'onglet
   (`src/app/(tabs)/recognize.tsx`) ramène le jardin et ouvre l'écoute. L'image est une image modèle
   en une graisse (`assets/images/tabs/recognize*.png`, `tools/tab-icons/rosette.py`).
8. **Le bouton « Reconnaître » de l'accueil est retiré** (la barre le remplace) ; `GardenPanel` le
   garde derrière `onRecognize`, absent : il revient en une ligne si la barre ne convient pas sur
   l'iPhone. Le raccourci de l'onglet Coran (« Quel est ce passage ? ») reste : il appartient à
   l'étape 6.

**Pas touché** : la reconnaissance, les seuils de D73, la sécurité du départ et de l'arrêt de D87
(boutons de l'écoute : toujours les capsules de l'appli, `ActionButton` et `GlassRoundButton`,
aucun bouton du système, le garde passe), le journal de la session, la preuve vocale de la CI
(`src/features/screen-check/voice-proof*`).

**Règles D71** : le niveau de la voix est suivi dans un rappel d'image qui attrape ses propres
erreurs (`noteWorkletError('voice level', …)`) ; aucun worklet ne lit une valeur capturée dans un
paramètre par défaut (le test de lecture du code passe).

**Vérifié (Jest, `-w 1`, et rendu web)** : `npx tsc --noEmit`, `npm run lint`, `prettier --check .` ;
`src/features/listening` (dont les nouveaux `deep-listening.test.tsx` et `recognize-tab.test.tsx`),
`src/ui` (contrastes de l'eau mesurés là où sont les mots, `listening-tokens.test.ts`),
`src/features/home`, `src/features/screen-check`, `src/features/gender`, `src/i18n`. Les écrans
photographiés depuis l'export web (prêt en français et en arabe, j'écoute, passage reconnu en
français et en arabe, non reconnu, micro refusé, plusieurs passages) ressemblent aux rendus de la
maquette.

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24). Que la rosace
apparaisse à droite, séparée, sans mot, sur iOS 26.1 et plus ; ce qu'iOS 18 à 26.0 en fait (un
onglet de recherche ordinaire, au bout de la barre) ; qu'un appui ouvre bien l'écoute sans
sélectionner l'onglet ; Android (le rôle n'existe pas : un cinquième onglet sans mot, même
comportement) ; la fluidité des dix couches SVG de la rosace sur un iPhone X ; le flou
(`FeGaussianBlur`) sur Android.

_Changerait si_ l'essai sur l'iPhone montre la rosace grisée, sélectionnée ou mal placée (alors un
bouton de barre à nous, ou le retour du bouton nommé de l'accueil) ; si le propriétaire veut garder
« Comprendre ce passage » sous le passage reconnu (écart 273) ; si le compte à rebours trompe
(écart 276).

## D92 — Deux rapports de l'iPhone du propriétaire : la goutte du lecteur appelait une fonction JavaScript sur le fil d'affichage ; la fermeture du jardin n'a pas de cause prouvée, la caméra ne peut plus rien donner de faux au GL

Décidé le 30 novembre 2026 (développeur, branche `work/crash-1130`), après le rapport de l'iPhone 13
du propriétaire (iOS 26.7.1, TestFlight de `df0b227`, `crash-2026-11-30-2019.txt`).

**B. Le lecteur, cause prouvée.** Le journal disait « ui-thread error caught (frame callback) :
Error: [Worklets] Tried to synchronously call a Remote Function. Called "an… ». C'est la goutte qui
suit le défilement (D65) : quand la page compte, la gravité finit la chute ; à la fin de la chute, le
rappel de `withTiming` (un worklet, joué dans une trame du fil d'affichage) demandait
`splashTiming()`, une fonction JavaScript ordinaire (`drop-overlay.tsx`). Sur l'appareil c'est une
fonction distante : l'appel lève. La garde D71 l'a rattrapée, mais l'éclaboussure ne jouait pas et
`onLanded` (le compteur de la pastille, le retour haptique) n'était jamais appelé. Ce n'est pas lié
au retour de l'arrière-plan : chaque page comptée en défilant le déclenchait (2 puis 3 erreurs, à
51 s d'écart, en lisant).

- **Preuve** : `reader/__tests__/scroll-drop-on-ui-runtime.test.tsx`, la vraie superposition sur le
  runtime UI des tests (D71). **Avant** : `Tried to synchronously call a Remote Function. Called
"splashTiming" (scrollDropOverlayTsx4 …)`, et `onLanded` jamais appelé. **Après** : la goutte se
  pose, `onLanded(7)`.
- **Correction** : `splashTiming` est un worklet (une ligne). Même rendu.

**Le journal garde le nom.** La ligne était coupée à 120 caractères (« native » + 45 de préfixe +
75 de texte des Worklets) : le nom de la fonction se perdait. `describeThrown` écrit maintenant
« Remote function "nom" called on the UI runtime (at le worklet appelant) », le cadre
`remoteFunctionGuard` sauté ; les lignes `native` et `error` du fil gardent 400 caractères (les
gestes et les écrans restent à 120). Dans une version publiée, les noms des fonctions ordinaires sont
raccourcis par la minification ; celui du worklet appelant (écrit par le plugin avant la
minification) reste lisible.

**A. La fermeture sur l'accueil, cause non prouvée.** Fermeture native, sans erreur JavaScript, entre
20:19:44,5 (dernier battement du journal) et 20:19:54,5, après dix secondes de glissés et de pincements
alternés sur le jardin vivant. Ce qui a été vérifié, sur la vraie scène et le vrai contrôleur
(`garden3d/__tests__/gesture-storm.test.ts`, GL remplacé par un enregistreur de chaque image) :

- mille glissés et pincements alternés, avec des élans jusqu'à 10 000 points/s ; pincer sous le repos
  puis glisser ; pincer au maximum puis glisser ; deux doigts à la fois ; double toucher ; contempler
  et revenir ; une glissade de retour (le jardin a poussé pendant la lecture) interrompue : **aucune
  image n'a reçu une caméra qui ne soit pas un nombre, ni un cadre vide ou inversé** ;
- après mille gestes, les scènes tiennent exactement autant d'objets, de géométries, de matériaux et
  de textures qu'avant : **aucune allocation qui reste par geste** ;
- le cadre au repos et au zoom maximal (×2 × le facteur D75 × la résistance) est un nombre sur les
  quatre tailles d'iPhone, même avec une place mesurée réduite à rien.
- Les gestes tournent sur le fil JavaScript (`runOnJS: true` : RNGH 3 ne donne alors au runtime UI
  aucun rappel) : la garde D71 n'a rien à y rattraper, et une erreur y serait une erreur JavaScript
  avec sa pile, absente ici.
- Ces tests passent **avant** les changements ci-dessous : ils ne reproduisent pas la fermeture. Le
  test d'un cadre faux échoue bien quand on casse `frustumOf` exprès (vérifié, puis remis).

**Défense en profondeur** (rien ne change à l'écran tant que tout est un nombre) :

1. **Dernière porte avant le GL** (`garden-surface.ts`, `drawNow`) : le cadre de la caméra est
   calculé et vérifié (`isDrawableFrame` : des nombres, largeur et hauteur positives) ; sinon
   l'image n'est pas dessinée, la précédente reste, et le journal le dit une fois
   (« 3D garden: camera refused (zoom …, widthShare …) »). Tests rouges avant (zoom 0, zoom NaN,
   cadre de largeur 0 : ils atteignaient le GL), verts après.
2. **`closeUpOf`** : un cadre sans largeur (0, négatif, NaN, infini) ne multiplie rien (1) ;
   avant, une largeur 0 donnait un zoom maximal infini.
3. **Les extrêmes du zoom au journal** : un pincement lâché au-delà du maximum ou sous le repos
   est écrit tout de suite (« 3D garden: pinch released past the maximum (zoom 3.45, max 3.10) »),
   pour qu'une prochaine fermeture dise si elle suit un zoom extrême.

**Pistes restantes pour A** (non vérifiables ici, D24) : la mémoire (le lecteur ouvert huit minutes
avant, puis un nouveau contexte GL ; iOS ferme alors sans pile : un `JetsamEvent`), une fermeture
native dans RNGH, expo-gl ou le verre d'iOS 26 pendant que l'interface s'efface sous le doigt (le
maintien, D82). **Ce qu'il faut** : le fichier de l'iPhone à la même heure (Réglages › Confidentialité
› Analyse › Données d'analyse : `Jannatuk-2026-11-30-2019….ips` pour un plantage, `JetsamEvent-…`
pour la mémoire). Il dira laquelle.

_Changerait si_ le fichier `.ips` ou `JetsamEvent` montre une autre cause, ou si la prochaine
fermeture suit une ligne « camera refused » ou « pinch released ».

## D91 — Refonte « award », étape 3 : le lecteur, la voix, le bilan ; étape 4 : la khatma terminée

Décidé le 30 novembre 2026 (développeur d'interface, branche `work/award-reader`), d'après la
refonte validée par le propriétaire (`/home/claude/gen/ui-award/` : `plan.md` › « Étape 3 : le
lecteur, la goutte, la voix » et « Étape 4 : khatma », `proto/js/s-read.js`, `proto/js/s-social.js`,
rendus `reader*`, `voice*`, `hizb-done*`, `khatma*`) et ses décisions : les mots dits passent au
vert, le mot attendu dans une flaque de lumière, le mot à redire en rouge souligné, la barre passe au
rouge sombre sur un mot manqué ; une feuille de bilan à la fin d'une récitation ; « Écouter » reste
visible avec « Bientôt » (D83) ; la barre du lecteur sur une ligne ; le fil d'eau visible dans la
marge ; les commandes se retirent quand on défile ; la feuille « Affichage » ; la feuille du hizb
terminé avec le jardin ; l'écran de la khatma terminée selon la maquette.

**Ce qui change**

1. **La voix** (`verse-words.tsx`) : mot dit en `followSaid` (vert), mot attendu sur `followNow`
   avec son encre `followNowInk`, mot à redire en `followMiss` sur `followMissFill`, **souligné en
   pointillé** (jamais la couleur seule). L'écriture simple suit les mêmes rôles.
2. **La barre d'écoute** (`follow-bar.tsx`) : verticale, verte ; quand un mot attend, **rouge
   sombre** (deux rôles nouveaux, `followMissBar` et `followMissBarDeep` : 58 rôles), titre
   « Relis ce mot » et le mot en or clair (`goldLight`) dessous. Contrastes testés (7,9:1).
3. **Le bilan d'une récitation** (nouveau, `recitation-recap-sheet.tsx`) : « Récitation terminée »,
   trois chiffres (mots récités, à revoir en rouge, minutes), les mots à revoir en écriture du Coran
   dans leurs pastilles, « Revoir ce mot / ces mots » (repart du verset du premier) et « Terminé ».
   Il paraît quand une écoute qui a entendu au moins un mot s'arrête calmement (bouton, silence,
   fin du moteur), jamais après un refus ou une panne. Les données : `use-recitation-follow.ts`
   garde l'indice de chaque mot marqué à redire pendant la récitation et l'heure d'ouverture du
   micro ; `recitationRecap` (pur, `follow-model.ts`) en fait le bilan. **Le moteur de suivi n'a
   pas changé** (D70, D72, D79, stabilisateur, moteur vocal) : les mots arrivant après « Arrêter »
   (D72) comptent toujours les pages mais n'entrent pas dans le bilan.
4. **La barre du lecteur** : 64 points, deux capsules nommées de 48 (`glassBarHeight`,
   `glassBarButton`), sur une ligne au texte par défaut ; « Écouter » et sa bulle « Bientôt »
   inchangés (D83). Au très grand texte (échelle 1,3) le compteur garde sa propre ligne (D83).
5. **Les commandes se retirent quand on défile** : dès que la page est tirée (`onScrollBeginDrag`,
   action `hideBars`), en fondu et en glissant de 12 points vers leur bord (transition CSS de
   Reanimated, 280 ms, courbe `out`) ; avec « Réduire les animations », fondu seul. Il reste la page,
   le fil d'eau et le **numéro de la page** en bas. Un toucher sur la page les ramène ; VoiceOver les
   garde ; pas pendant une écoute.
6. **Le fil d'eau** de la marge : canal `waterTrack`, eau en dégradé `waterFill` → `waterLight`
   avec sa lueur ; une page comptée garde son eau à 0,6 au lieu de 0,45.
7. **« Affichage »** (`display-panel.tsx`) devient une feuille : « Écriture » (Uthmani | Simple),
   « Taille du texte » (piste pleine largeur remplie de vert jusqu'au curseur), « Phonétique » en
   liste groupée cochée : Aucune, Au toucher, Sous chaque verset, et **Phonétique seule** (gardée
   de D58) ; l'interrupteur des sons en couleur seulement quand une phonétique est montrée ; la note
   « L'écran reste allumé pendant la lecture » (vrai : `use-keep-reader-awake.ts`).
8. **Hizb terminé** (`arrival-sheet.tsx`) : le jardin de la personne (son style de niveau, la
   disposition de sa khatma, les éléments du hizb) en tête, l'élément en titre court, « Hizb 25
   terminé » en titre, l'élément suivant, « Voir dans mon jardin » plein et « Partager » en mots.
   Sans magasin (tests de l'accueil), le symbole de l'élément comme avant.
9. **Khatma terminée** (`khatma-celebration-screen.tsx`) : le ciel de l'heure dorée
   (`backdropGradients.khatmaGold`, le même la nuit), seize rayons de lumière derrière l'étoile qui
   s'allument avec le halo (fondu seul avec « Réduire les animations »), l'étoile plus grande (72 %
   de la largeur, 300 au plus, 32 % de la hauteur au plus), « Fermer » en verre de nuit à gauche et
   « Partager » en verre à droite, le titre en `display` (en-tête pour VoiceOver), les trois chiffres
   posés sur le ciel, la carte de verre du jardin suivant qui porte le bouton. Les mots en encre
   (`heading`, `ink`), testés à 4,5:1 sur le ciel sous l'étoile.

**Pas changé, exprès** : la chute de la goutte (D65 : mêmes tests), l'arrêt pendant l'ouverture
(D87 : mêmes tests), les identifiants de la preuve de suivi de la CI, les règles des worklets (D71 :
aucun worklet nouveau, la retraite des commandes est une transition CSS), `src/features/listening`
hors `follow/`, l'accueil hors `arrival-sheet.tsx`, la barre d'onglets.

**Vérifié** : `npx tsc --noEmit`, `npm run lint`, `prettier --check .`, jest (`-w 1`) sur
`src/features/reader`, `src/features/home/__tests__/arrival-sheet.test.tsx` et
`home-screen.test.tsx`, `src/features/gardens`, `src/ui`, `src/features/screen-check`,
`src/i18n`. Nouveaux tests : le bilan (pur et dans le lecteur : un mot manqué, le bilan, « Revoir
ce mot » qui relance, « Terminé »), le vert des mots dits, le rouge souligné, la barre rouge, la
retraite des commandes en tirant la page (et le fondu seul avec « Réduire les animations »), la
feuille « Affichage », la feuille du hizb avec son jardin, la khatma (en-tête, carte), les contrastes
de la barre rouge et du ciel doré.

**Pas vérifié** : rien n'a tourné sur un iPhone, ni dans le simulateur, ni en export web (D24).
Personne n'a vu : la transition CSS des commandes sur l'appareil, la lueur du fil (une ombre sur
une vue qui coupe ses enfants), le souligné pointillé sous l'écriture du Coran, la feuille
« Affichage » en grand texte, les rayons et le ciel doré, le jardin dans la feuille du hizb. Les
phrases arabes nouvelles (bilan, « Affichage ») sont à relire.

**Questions au propriétaire** : « Affichage » est une feuille qui assombrit la page (maquette) ;
Apple conseille une feuille non modale pour des réglages qui changent la page : on garde ? La
phonétique seule reste une quatrième ligne : on la garde ou on la retire ? La feuille du hizb reste
sur l'accueil (la maquette la montre dans le lecteur, avec « Continuer la lecture ») : on la déplace ?

_Changerait si_ le contrôle des écrans montre la barre coupée à 375 points (alors la légende sur deux
lignes, pas une police plus petite), la lueur du fil absente (alors la poser sur la perle seule), ou
le souligné qui touche les signes sous les mots (alors l'abaisser ou passer au trait plein).

## D90 — Refonte « award », étape 1 : l'accueil (le titre dit ce qui pousse, le jardin cadré de près, le quai en une ligne, l'anneau de lumière, la goutte qui fait avancer la ligne)

Décidé le 30 novembre 2026 (développeur d'interface, branche `work/award-home`), d'après la refonte
validée par le propriétaire (`/home/claude/gen/ui-award/` : `plan.md › Étape 1 : l'accueil`,
`planche-02-accueil.jpg`, `renders/home*.jpg`, `proto/js/screens.js`) et ses décisions du
30 novembre. S'appuie sur D88 (le fil d'eau, le verre éclairé, le ciel enrichi, le voile du titre).
**Lève en partie D75** (« l'île entière » au repos) et **remplace la bulle de D82** (point 8).

**Ce qui change**

1. **Le titre dit ce qui pousse** (`home-title.ts`, `home-header.tsx`) : « Un oranger pousse »
   (la phrase du modèle de croissance, `garden.growing.*`, en français, anglais et arabe ; le genre
   de la personne pour l'arabe là où la phrase s'adresse à elle), puis « Hizb 25 : 3 pages sur 10 ».
   Premier jour : « Une terre nue », « Ta première page fait couler l'eau. ». Sécheresse : l'état,
   jamais un reproche (« Ton jardin fane »), puis l'effort exact (« Une page suffit pour que l'eau
   revienne »). Rien ne pousse : « Ton jardin », « 60 hizb sur 60 ». La date est seule sur sa ligne
   avec, au bout, la série sur verre ; en grand texte la pastille passe dessous. La ligne des
   proches (« hizb N ») reste sous le titre, telle quelle.
2. **« Premier jour »** au lieu de « 0 jours de suite » ; une série à 0 hors du premier jour, et la
   sécheresse, n'ont pas de pastille.
3. **Le jardin cadré de près** (`stage-frame.ts`, `framing: 'close'`, `LivingGarden.framing`) : au
   repos, le cadre de l'image fait `closeUp.home` = 1,46 largeurs d'écran (le cadre de v3 et de la
   maquette du 27 novembre) : sur l'iPhone 16 l'île déborde d'environ 83 points de chaque côté (la
   planche : environ 115). Sa hauteur reste dans la place entre l'en-tête et le quai ; en très
   grand texte, c'est la hauteur qui décide (l'île rapetisse jusqu'à l'île entière, jamais moins).
   Pincer, tourner, le déplacement à deux doigts après le zoom maximal et le retour au repos sont
   ceux d'avant (`closeUpOf` vaut 1 : les gros plans de v3) ; **contempler montre toujours l'île
   entière**. Le souvenir et les jardins dans leur propre vue gardent « l'île entière ».
4. **La bulle épinglée est retirée** (`growth-callout.tsx`, `callout-placement.ts`,
   `callout-content.ts`, leurs jetons et le voile `calloutVeil`) : **un anneau de lumière** sur la
   plante la remplace, dans la scène 3D (`life-three.ts`, `GROWTH_RING`, le `.pin` de la planche :
   deux anneaux qui s'ouvrent de 0,5 à 1,7 fois en 2,6 s, l'un après l'autre ; immobiles avec
   « Réduire les animations » ; absents en sécheresse et au premier jour,
   `LivingGarden.growthRing`). Le bouton « montre l'endroit » de la bulle n'a pas de remplaçant :
   l'anneau dit où ; le double toucher et le pincement rapprochent toujours.
5. **Le quai en une ligne** (`garden-panel.tsx`) : le fil d'eau sur toute la largeur, puis
   « Aujourd'hui » et « 3 pages sur 5 » (Fraunces, `title2`) à gauche, un seul bouton à droite.
   **Objectif atteint** : « Objectif atteint », le fil devient or, le bouton vert se retire pour
   une capsule de verre « Continuer la lecture » avec un livre. En grand texte, les mots au-dessus
   du bouton, pleine largeur. **« Reconnaître »** : la rosace de la barre d'onglets est sur `main`
   (D89) à la fin de ce travail : l'accueil n'a plus de bouton nommé. Le repli voulu par le
   propriétaire reste possible (`onRecognize` du quai : la capsule nommée, seule sur une rangée sous
   le quai), il n'est pas branché.
6. **Sécheresse : le ciel grisonne** (`skyInDrought`, `droughtSkies` : ardoise, gris beige, sable
   pâle ; sa version sombre la nuit et en mode sombre). Les voiles sont calculés sur ce ciel gris
   (test : titre, ligne de la sécheresse et quai à 4,5:1 à chaque quart d'heure, clair et sombre).
7. **La goutte rentre au jardin** : au retour de la lecture, la ligne du jour et les mots gardent
   l'ancien compte (`use-shown-pages.ts`) ; la caméra va à la plante, la goutte tombe (existant),
   à l'impact la plante grandit avec ses anneaux d'eau et sa lueur (existants dans la scène), **la
   ligne avance** sur un ressort sans rebond (0,4 s, `ProgressThread.animatesChange`), les mots
   changent en fondu de 0,2 s, et **le mot** « Une goutte pour l'oranger » paraît sur verre sous le
   titre pendant 2 s (annoncé à VoiceOver). Sans goutte (rien n'a poussé, mouvement réduit, glisse
   interrompue), la ligne avance 0,6 s après le retour. VoiceOver entend le vrai compte tout de
   suite (`drawnValue`) : seule l'image attend.
8. **Le voile du titre** (question laissée par D88) : de jour, le voile chaud reste derrière la
   date et le titre seulement là où le ciel l'exige pour 4,5:1 ; la planche n'en dessine pas. La
   règle l'emporte sur la maquette (écart 287).

**Écarts inscrits** : 285 (l'anneau qui s'ouvre en boucle), 286 (la ligne qui attend la goutte),
287 (le voile de jour).

**Pas fait, exprès** : la goutte, les anneaux d'eau et la glisse n'ont pas été redessinés (ils
existaient : v3, D82) ; le fondu « flou » des mots de la planche est un fondu simple ; l'écran
contempler est inchangé (il prend la nouvelle lumière du ciel par D88).

**Vérifié** : `npx tsc --noEmit`, `npm run lint`, `prettier --check .` ; jest (`-w 1`) sur
`src/features/home`, `src/features/garden`, `src/ui`, `src/features/screen-check`,
`src/features/reader/__tests__/reading-progress-routes.test.tsx`. Nouveaux tests : le cadrage
rapproché (hauteur dans la place sur 8 écrans et 3 tailles de texte, débord sur l'iPhone 16,
la hauteur qui décide en très grand texte), les gestes sur ce cadre (pincement le plus proche,
déplacement et rotation après, retour au repos), l'anneau (visible, immobile, caché, absent sans
pousse, son dessin), le titre (FR, EN, AR, arabe au féminin, premier jour, trois sécheresses,
jardin complet, jamais « 0 jour de suite »), la ligne qui attend la goutte, le fil qui dessine
une valeur en retard sans mentir à VoiceOver, sa longueur calculée sur le runtime UI (D71), le
contraste sur le ciel gris. Vu dans l'export web (Chromium, SwiftShader, 393 × 852, barre
d'onglets du web cachée) : jour, nuit, sombre, arabe, premier jour, sécheresse de jour et en
sombre.

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (D24). Pas vus : le grand
texte (le web ne change pas la taille du texte), l'objectif atteint et le moment de la goutte en
mouvement (pas d'état de démonstration pour eux ; couverts par les tests), le verre du système,
le coût de l'anneau animé sur iPhone X, VoiceOver.

_Changerait si_ le propriétaire veut le jardin encore plus près (la planche est à environ 1,6), la
bulle de retour (le bouton « montre l'endroit »), ou l'anneau aussi en sécheresse.

## D93 — Divisions du Coran comme dans le mushaf : les 240 quarts de hizb (۞) entrent dans les données, le dernier repère de marge passé est connu ; pas de huitièmes

Décidé le 1er décembre 2026 (développeur, branche `work/divisions`), à la demande du propriétaire
(« Tu dois aussi indiquer le 1/8, 1/2, 1 hizb etc. comme ça le user sait tout »), puis tranché par
lui : **« comme dans le Coran »**. Le mushaf de Médine en Hafs marque le juz, le hizb, le quart, la
moitié et les trois quarts du hizb : ce sont les seules divisions. **Pas de huitièmes (thumun).**

**Quarts (rub' al-hizb), sourcés et vérifiés.** `structure.json` gagne `quarterStarts` : le premier
verset des 240 quarts de hizb. La liste est `HizbQuarterList` de `quran-meta` 7.0.0 (MIT, déjà
utilisé pour les hizb et juz), sauf en 15:49 où le ۞ du mushaf l'emporte sur 15:50 (écart déjà
déclaré). Contrôles, à la génération et dans `data:verify` (code indépendant) : 240 exactement, dans
l'ordre, le premier en 1:1, chaque hizb commence par un quart ; les 199 quarts qui commencent dans
une sourate sont exactement les 199 versets marqués ۞ dans le texte du Complexe et dans la mise en
page, dans les deux sens. Les 41 autres ouvrent une sourate, où le ۞ n'est pas imprimé dans le
texte : 16 sont des débuts de hizb, 25 des quarts intérieurs ; `quran-meta` est leur seule source
(les débuts de juz sont aussi recoupés avec Tanzil). Les métadonnées de Tanzil n'ont pas pu être
lues (connexion refusée depuis la machine ; leur page ne donne pas de licence).

**Domaine** (`src/domain/quran`) : `quarterOfVerse`, `divisionsOfVerse`, `divisionsOfPage`
(`{ juz, hizb, quarter, quarterInHizb, halfInHizb }`), `quarterStart`, `divisionStartsOnPage`,
**`lastMarkerAtVerse` et `lastMarkerAtPage`** (le dernier repère de marge passé, verset compris, ou
à la fin de la page), `nextDivisionStart`, `hizbProgressAfter` et `hizbProgressAfterPage`
(`quartersCompleted` 0..4, `halvesCompleted` 0..2, `hizbCompleted`). Un repère porte `mark`
(`juz` → الجزء ١٣, `hizb` → الحزب ٢٥, `quarter` → ربع الحزب ٢٥, `half` → نصف الحزب ٢٥,
`threeQuarters` → ثلاثة أرباع الحزب ٢٥), son juz et son hizb ; le libellé et ses chiffres sont
écrits par l'interface. Un début de hizb impair est nommé par son juz, comme dans la marge.
« Après un verset » : ce verset est lu ; le dernier verset d'un quart le termine.

**Vérifié** : `npm run data:build` puis `npm run data:verify`, `npm run licences:build`,
`npx tsc --noEmit`, `npm run lint`, `prettier --check .`, jest (`-w 1`) sur `src/domain/quran`,
`src/domain/khatm`, `src/data/quran`, `src/domain/stats`, `src/domain/understanding`,
`src/data/understanding`, `tools/quran-data`. Points d'ancrage des tests pris d'un mushaf imprimé
connu (2:26, 2:44, 2:60, 2:75, 2:92, 2:106, 2:124, juz 13 en 12:53) et non des données.

**Pas vérifié** : les 41 quarts qui ouvrent une sourate n'ont pas été comparés à la marge d'un
mushaf imprimé ; rien n'est encore affiché (aucun écran : il faudra d'abord une maquette).

## D80 — Les widgets « Mon jardin » et « Verset du jour » : une extension Swift, une photo écrite par l'appli, 21 jours d'avance

Décidé le 30 novembre 2026 sur la maquette validée (`gen/widgets/`, `recommandation.md`) et les
décisions du propriétaire : ces deux widgets d'abord (Proches et Khatma partagée viendront avec les
comptes) ; le verset en arabe seulement, tiré d'une liste qu'il valide ; la forme courte « N jours
sans eau » partout ; le signe ۞ n'est pas affiché ; 13:28 est gardé. Branche `work/widgets`.

**Ce qui est construit.**

1. **Une deuxième cible** : `targets/widgets/` (Swift, WidgetKit), ajoutée au projet généré par
   `@bacons/apple-targets` 5.0.0 (MIT, lu dans son fichier LICENSE ; `devDependencies` : c'est un
   outil de `prebuild`, et ses dépendances apportaient une faille « high » à `npm audit
--omit=dev`). Identifiant `com.omazi.quran.widgets`, App Group `group.com.omazi.quran`, iOS 16.4
   minimum comme l'appli (iPhone X). StandBy, les fonds retirables et le teinté passent par
   `#available` (iOS 17, 18) ; rien d'interactif (pas d'App Intent) : « Lire » est un lien.
2. **Une photo écrite par l'appli** (`src/features/widgets/widget-snapshot.ts`, testée) : aujourd'hui
   par le modèle de l'accueil (`buildHomeModel`), les 21 jours suivants par la prévision du module
   du jardin (`forecastGardenWithoutReading`) et la série par `getStreak` ; chaque texte déjà écrit
   dans la langue de l'appli (et au féminin quand la personne l'a dit), le ciel de chaque heure
   (`skyStateAt`, D51, clair et sombre), les liens. **Aucune règle du jardin n'est réécrite en
   Swift** : le widget choisit le jour de la date et l'heure de son ciel, rien d'autre. Sans
   ouvrir l'appli, la sécheresse avance seule jusqu'à la terre morte.
3. **Les images** : celles du jardin de la personne (l'art de son niveau, comme l'accueil), copiées
   dans l'App Group sous un nom qui dit leur art (`level-1-base-h25-f0.webp`, l'eau à part,
   superposée par le widget comme par la scène de l'appli) ; seules celles que la photo nomme
   (5 à 10 en général), décodées à la taille du widget. Le widget embarque la terre nue pour
   « Ouvre Jannatuk ». La nuit est la même image sous la matrice de couleur de la maquette. La voie
   A de la recommandation (l'appli photographie sa scène 3D) n'est pas faite : les images faites
   d'avance suffisent pour les 7 niveaux (packs déjà sur le téléphone).
4. **Quand l'appli écrit** (`use-widget-sync.ts`) : à un changement de lecture, d'objectif, de pause,
   de page à reprendre, de langue ou de jardin, au plus une fois toutes les deux minutes ; tout de
   suite quand l'objectif est atteint et au passage en arrière-plan ; jamais avant la fin de
   l'introduction. Puis `modules/widget-bridge` (module local, une fonction) demande à WidgetKit de
   redessiner. Le widget reçoit 48 heures d'entrées (chaque heure, chaque minuit) et refait son
   programme seul depuis la photo.
5. **Verset du jour** : `targets/widgets/verses-of-the-day.json`, les 64 versets de
   `versets-du-jour.md`, marqué **« à valider »**, construit depuis `assets/data/verses/uthmani.json`
   (`npm run widgets:build`), affiché par `quranDisplayText` sans ۞. Le petit tire parmi les
   versets de 6 mots au plus (35), le moyen parmi tous (12 au plus) : numéro du jour dans l'année,
   moins un, modulo la liste ; la même somme en TypeScript et en Swift, une table de dates fixée
   par les tests. Un toucher ouvre le lecteur sur le verset (`?verse=`, D56).
6. **Les liens** portent `source=widget`, pas `from=widget` comme la maquette : le lecteur lit déjà
   `from` (le verset d'où part une récitation suivie). Aucune route n'a changé.
7. **« Sans eau depuis N jours » devient « N jours sans eau »** (et « N days without water »,
   « N أيام بلا ماء », pluriels arabes complets) dans l'accueil et chez les proches. « À sec depuis
   N jours » reste (autre état de l'eau, pas demandé).
8. **La signature en CI** : `prepare.py --widgets` vérifie que l'identifiant des widgets existe et
   que lui comme l'appli ont la capacité App Groups, et arrête l'envoi avec la liste de ce qui
   manque ; `install-signing.py` crée un profil App Store par identifiant et vérifie que chacun
   porte l'App Group ; `check-app.py` n'accepte qu'une extension, la nôtre (même numéro, même
   version) ; l'appli signée est vérifiée (extension signée pour son identifiant, App Group des
   deux). Aucun nouveau secret. Les trois gestes du propriétaire chez Apple : `docs/BUILD.md`,
   « Les widgets ».
9. **Couleurs et mots** : `targets/widgets/Generated.swift` est écrit depuis les jetons
   (`src/ui/tokens.ts`, `sky-tokens.ts`), `config.ts` et les fichiers de langue ; un test le compare.

**Écarts** (registre `docs/design/SKILLS.md`, 288 à 292) : le grand format ressemble à l'accueil ;
le jardin reste en StandBy ; Fraunces et Amiri Quran ; bouton de 36 points dans le moyen ; pas
d'astres dessinés dans le ciel. La ligne « Mostapha et Taghread ont arrosé aujourd'hui » du grand
format attend Proches : elle dit ce qui pousse, comme la maquette sans compte.

**Vérifié ici** (Linux) : `tsc`, lint, prettier ; les tests de `src/features/widgets` (photo, liens,
versets, fichiers générés, écriture), de l'accueil et des scripts `tools/apple` ; `expo prebuild`
dans une copie, qui crée la cible (`JannatukWidgets`, iOS 16.4, App Group dans les droits de
l'appli et de l'extension).

**Pas vérifié** : la compilation du Swift (aucun Mac, aucun compilateur Swift ici : la première
exécution de `ios-check.yml` le dira) ; l'apparence réelle (teinté, verre, écran verrouillé,
StandBy, rouge de nuit), la mémoire du widget, le budget de rafraîchissements ; la signature à deux
profils et l'envoi (après les gestes du propriétaire) ; l'écriture dans l'App Group sur un iPhone.
Les phrases arabes nouvelles sont à relire.

_Changerait si_ la mémoire mesurée dépasse 15 Mo (alors une seule image par entrée, plus petite),
ou si le propriétaire refuse des versets (on les retire de la liste et on relance
`npm run widgets:build`).

## D96 — Refonte « award », étape 8 : Mémoriser (le chemin sur le fil d'eau, le verset au centre, les mots qui sortent de la brume, le bilan qui s'écrit)

Décidé le 1er décembre 2026 (développeur d'interface, branche `work/step8-memorize`), d'après la
refonte validée par le propriétaire (`/home/claude/gen/ui-award/` : `plan.md` › « Étape 8 :
Mémoriser », `direction.md` › « Un moment par parcours », `proto/js/s-listen.js`, rendus
`memorize*`) et la mission : une opacité animée (Reanimated), pas de flou ni de dépendance
nouvelle ; « Réduire les animations » respecté ; le verdict de la suite dite (D78) inchangé. Le mot
est « Mémoriser ».

**Ce qui change**

1. **Le chemin** (`path-screen.tsx`, `parts.tsx` › `StationDot`) : le nom de la sourate en grand
   titre, son nom arabe en or à côté (sauf en arabe), « Étape 3 sur 5 : La suite » dessous. Les cinq
   étapes sur un **fil d'eau debout** (`ProgressThread` du socle D88) qui va du premier point au
   dernier ; son eau arrive au point de l'étape du jour (mesurée à la mise en page, `drawnValue`) ;
   VoiceOver entend « Chemin de la sourate, Étape 3 sur 5 : La suite ». Étape faite : point d'eau
   coché et son meilleur score (« 90 % ») ; étape du jour : un anneau d'eau autour de son numéro,
   dans une carte qui porte le seul bouton plein « Continuer » ; étape fermée : anneau vide et
   cadenas. Seule l'étape fermée qui suit dit quand elle s'ouvre ; les autres disent ce qu'elles
   seront. L'étoile et le cartouche quittent cet écran (le cartouche reste dans « Lire »).
2. **La suite, Compléter, Quel verset** (`round-screen.tsx`, `mist-word.tsx`) : en haut la croix,
   le fil des exercices (les exercices réussis, il avance sur « Juste ») et « 3 sur 7 » ; la
   question en titre ; **le verset au centre**, dans une carte, son nom dessous
   (« Al-Fatiha, verset 2 »), le signe de fin de verset pâle jusqu'à la réponse. **La suite attend
   dans la brume** : chaque mot caché est à sa place, invisible, sous une ellipse d'encre douce, et
   VoiceOver ne l'atteint pas. **Chaque mot dit juste sort de la brume** dès qu'il est entendu, en
   vert, en 0,3 s ; à « Juste », les autres sortent à la suite (70 ms d'écart). Le compte des mots
   entendus vient d'une fonction pure nouvelle, `spokenContinuationReached` (domaine), la même
   boucle que `judgeSpokenContinuation`, qui n'a pas changé : un test vérifie qu'elle atteint la fin
   exactement quand le verdict est « juste ». **L'écoute et le verdict n'ont pas changé**
   (`use-spoken-answer.ts`, `spoken-answer-listening.ts`, délais de D78 : mêmes tests) ; seul
   l'affichage lit `voice.heard`. En bas : « Dire la suite », puis la barre d'écoute verte
   (« J'écoute », « Prends ton temps. », un rond d'arrêt nommé « Terminer »), et toujours le lien
   « Choisir parmi les réponses ». Le score d'une série s'écrit comme le bilan.
3. **De mémoire** (`recital-screen.tsx`, `recital-word.tsx`) : une page blanche sous le nom de la
   sourate et « De mémoire » ; le fil compte les mots, « 10 mots sur 15 » à côté (le compteur
   « 10/15 » isolé devient une phrase, comme la maquette) ; chaque mot s'écrit en 0,3 s
   (Reanimated au lieu d'`Animated`, 460 ms avant), **le dernier mot dit en vert**. La barre d'écoute
   est la même que celle de la suite.
4. **Le bilan** : la page se tourne et une page blanche s'écrit, ligne après ligne (0,14 s
   d'écart) : « 15 / 15 » en grand chiffre d'eau (VoiceOver : « 15 mots sur 15 »), « Al-Ikhlas, de
   mémoire », une phrase vraie (« Rien à revoir. Tu la connais par cœur. », ou « 97 % sans aide »),
   puis les mots à revoir dans leur verset. Un seul bouton plein : « Revoir ces mots » s'il y en a,
   sinon « Retour au chemin » ; « Réciter encore » en lien. L'anneau de score disparaît.
5. **Réduire les animations** : brume et mots en fondu simple de 0,18 s, sans montée, sans
   agrandissement, sans attente ; le bilan paraît d'un coup.
6. Textes nouveaux (fr, en, ar) : `steps.score`, `path.thread`, `round.verseRef`, `round.thread`,
   `round.mist`, `recite.thread`. Réglages dans `MEMORIZE_SCREEN_CONFIG`. Le garde des jetons
   baisse : les quatre fichiers de Mémoriser n'ont plus aucun rayon écrit en dur.

**Écarts** : registre de `docs/design/SKILLS.md`, lignes 293 à 297.

**Pas changé, exprès** : le domaine de Mémoriser hors la fonction d'affichage, l'écoute, le moteur
de voix, les délais de D78, les routes de `src/app/memorize`, le choix d'une sourate, l'étape
« Lire ».

## D95 — Refonte « award », étape 6 : Coran, profil, jardins, réglages ; les repères du mushaf affichés

Décidé le 2 décembre 2026 (développeur d'interface, branche `work/step6-coran`), d'après la
maquette validée (`ui-award/renders/coran*.jpg`, `profile*.jpg`, `gardens*.jpg`, `settings*.jpg`)
et les décisions du propriétaire sur les repères (`divisions/recommandation.md`, 2 décembre) :
les libellés de la marge du mushaf Hafs, « ¼ » = quart passé, pas de huitièmes.

1. **Les repères du mushaf, en mots** (`src/features/reader/division-label.ts`, public par
   `@/features/reader` pour l'écran des proches) : `divisionLabel(t, repère, 'written' | 'spoken')`
   donne l'un des cinq libellés de la marge, jamais une composition « Juz · Hizb · ¼ » : en arabe
   الجزء 14، الحزب 26، ربع الحزب 25، نصف الحزب 25، ثلاثة أرباع الحزب 25 ; en français « Juz 14 »,
   « Hizb 26 », « ¼ du hizb 25 », « ½ du hizb 25 », « ¾ du hizb 25 » (anglais « ¼ of hizb 25 ») ;
   VoiceOver les dit en mots (« Un quart du hizb 25 »). `resumeMarker` : le dernier repère passé en
   haut d'une page ; `hizbQuartersRead` : les quarts d'un hizb que la khatma tient, comptés depuis
   le début (un quart compte quand toutes ses pages sont lues).
2. **Coran** : « Reprendre » dit « Page 245 · ¼ du hizb 25 », montre la première ligne de la page
   telle que le mushaf l'imprime (mots et signes de verset des données, coupée et fondue à sa fin) et
   le bouton « Reprendre page 245 » au symbole du livre ; la jauge du jour quitte cette carte (le
   jardin la porte). « Reconnaître » quitte les raccourcis (c'est la rosace de la barre, D89) :
   restent « Mémoriser » et « Pour un défunt », deux cartes blanches (`ShortcutTile`, qui gagne une
   ligne d'état `detail`). Les sourates sont posées sur le papier, un filet qui part des mots. Dans
   « Juz », chaque hizb a sa médaille, son fil gradué en quatre quarts rempli jusqu'au dernier quart
   lu, et au bout une coche (lu) ou la fraction passée (« ¼ »).
3. **Lecteur** : à la page où un quart commence, un losange d'or sur le fil d'eau de la marge, à la
   hauteur du milieu de la ligne où le verset commence (`margin-markers.ts`, mesuré par
   `onTextLayout`), « ¼ / ½ / ¾ » dessous en français et en anglais, le losange seul en arabe ; un
   losange un peu plus grand pour un début de hizb ou de juz. Rien dans le texte, rien dans le titre.
4. **Profil** : le jardin sous le ciel de l'heure (`useSkyChrome`, le vrai soleil), le bouton rond
   des réglages dessus ; le nom (le pseudo du compte, sinon « Profil ») et le niveau ; un grand
   chiffre et ses jours en colonnes d'eau (`BarChart` › `appearance="columns"`) ; les quatre autres
   chiffres en une ligne, chacun un bouton qui le fait passer en grand ; les badges sur le papier,
   « 25 hizb sur 60 » sous le jardin en cours (« En cours » avant le premier hizb : jamais de zéro,
   règle de D90) ; puis « Montrer mon niveau » et « Tes jardins ». La carte « Jardin en cours » et la
   carte « Réglages » s'en vont. **La question « homme ou femme » quitte le profil** : elle vit dans
   Réglages (« Je suis »), où elle était déjà ; le choix et son usage (`useGenderedTranslation`) ne
   changent pas. `GenderQuestionCard` et `CurrentGardenCard` ne sont plus montrés (fichiers gardés).
5. **Mes jardins** : le ciel de chaque heure traverse la carte en diagonale (120°, miroir en arabe) ;
   le jardin en cours porte le fil d'eau de ses hizb au lieu de la barre.
6. **Réglages** : « Apparence » (Celle du téléphone, Claire, Sombre) dans le groupe de « Je suis »,
   appliquée par `Appearance.setColorScheme` avant le premier écran (`startApp`), gardée sur le
   téléphone seul (clé `jannatuk.appearance`), ni dans le document (pas de nouvelle version) ni
   synchronisée. Écart à Apple inscrit (registre, 308).

Écarts : registre `docs/design/SKILLS.md`, 308 à 309.

**Vérifié** : `npm run check` (typage, lint, jest complet) ; tests nouveaux : libellés des 240
repères dans les trois langues sans huitième, quarts lus, marqueur du lecteur (page 244), carte
« Reprendre » (page 245), liste des hizb, Apparence, colonnes d'eau, fil des jardins. Rendu web
(export Expo, Chromium 393 × 852) de Coran, profil, réglages, jardins, lecteur, en français, en
arabe et en sombre.

**Pas vérifié** : rien sur iPhone. Le repère du lecteur dépend de `onTextLayout`, que le web ne
donne pas : il n'a été vu que dans les tests ; en mode phonétique il n'est pas posé. Le miroir
arabe ne se voit pas sur le web (sens fixé au démarrage). L'état des deux raccourcis n'est pas
branché (dossiers des étapes 5 et 8).

## D94 — Refonte « award », étape 5 : les proches (cartes de ciel, liste à grande échelle, le cœur qui monte, le code en grand, le classement en fils d'eau) et la khatma pour un défunt (crépuscule, anneau de trente, grille gardée)

Décidé le 1er décembre 2026 (développeur d'interface, branche `work/step5-proches`), d'après la
refonte validée (`/home/claude/gen/ui-award/` : `plan.md` › « Étape 5 : proches et défunt »,
`proto/js/s-social.js`, rendus `friends*`, `friend*`, `group*`, `memorial*`) et la maquette des
proches à grande échelle validée le 1er décembre 2026 (`/home/claude/gen/invitations/
recommandation.md`, sections 1 à 4 et 7, avec les décisions du propriétaire : cœur seul sur une
ligne compacte, lignes dès 7 proches, lettres et index dès 30, les 3 proches les plus encouragés en
grand sans épinglé, « Ont soif » dès 3 jours sans eau, un code crée une demande).

**Ce qui change**

1. **L'onglet Proches** (`friends-list-screen.tsx`, `friend-card-grid.tsx`, `friend-garden-rows.tsx`,
   `friends-kit.tsx`, `friends-list-model.ts`) : le titre et « + » (la feuille « Ajouter un
   proche ») ; les demandes en haut (une : la carte validée ; deux ou trois : une ligne par personne) ;
   jusqu'à 6 proches, une **carte de ciel** chacun (bleu arrosé, gris de poussière dès 3 jours sans
   eau ; le jardin au bord ; nom en Fraunces, « Exemple », une phrase ; un seul geste nommé,
   « Encourager » sur le verre ou « Envoyer de l'eau » en vert). Dès 7 : la rangée des proches en
   grand (épinglés, sinon les 3 plus encouragés, complétés par les premiers de la liste), les filtres
   « Tous / Aujourd'hui / Ont soif » avec leur nombre, et une **ligne compacte** par proche (vignette,
   « Hizb 42 · arrosé aujourd'hui » ou « Hizb 41 · 9 jours sans eau », le cœur seul dans un rond ou
   la goutte sur vert plein, puis une coche ; le message « Encouragement envoyé à … » l'écrit et
   VoiceOver l'entend). Dès 30 : « Tous » par lettre (`Intl.Collator` de la langue), l'**index** au
   bord (un réglage `adjustable` pour VoiceOver, une vibration légère par lettre). Liste recyclée
   (`SectionList`). VoiceOver : une étape par proche, « Encourager » et « Épingler » en actions.
2. **Épingler** (`closeness.ts`) : cinq au plus, gardé sur le téléphone avec le compte des
   encouragements envoyés ; depuis le menu « … » du jardin d'un proche et l'action VoiceOver d'une
   ligne ou d'une carte. Pas d'appui long (pas encore de menu contextuel : à faire).
3. **Le jardin d'un proche** (`friend-screen.tsx`, `rising-heart.tsx`) : scène pleine sous le ciel de
   l'heure (le ciel et le jardin vivant de l'accueil, cadré de près, sans vie propre), la ligne du
   jardin et « Exemple » sous la barre transparente (ses mots suivent l'apparence du ciel), une
   **feuille de verre** : série, versets lus, niveau, « Encourager » et « Lire avec lui ». **Le cœur
   monte** jusqu'à la fontaine (2,2 s, deux anneaux de lumière) quand l'encouragement est accepté ;
   un toucher le saute ; en fondu avec « Réduire les animations ». Le fil des 60 hizb quitte cette
   page (la maquette ne l'a pas ; le hizb reste écrit).
4. **Ajouter un proche** (`add-friend-screen.tsx`) : le QR sur sa carte blanche, « Mon code » en
   grand (une case par caractère, deux groupes, lu lettre à lettre par VoiceOver), « Partager » et
   « Scanner » côte à côte, puis « Avec son code ».
5. **Un groupe** (`group-screen.tsx`) : le nom en grand titre, le nombre de membres, « Exemple » ;
   le classement de la semaine en **fils d'eau** (`ProgressThread`, mesuré au premier), ma ligne
   teintée d'eau et « (toi) » ; « Ajouter au groupe » en bas ouvre la liste des proches à ajouter.
6. **La khatma pour un défunt** (`khatma-screen.tsx`, `memorial-sky.ts`, `parts-ring.tsx`) : un
   **crépuscule** fixe (`memorialSkies.twilight`, mots clairs, étoiles sans lune), l'**anneau de
   trente** autour du jardin (or lu, eau pris par un proche, ligne pâle libre ; 330 points au plus),
   la légende chiffrée dessous, puis la feuille de verre avec **ta part** seule : son fil, « Lire ma
   part », « Voir qui lit quoi », « Douas ». La pastille « … a lu aujourd'hui » n'est plus montrée (la
   maquette ne l'a pas).
7. **Choisir sa part** (`choose-screen.tsx`, `part-tile.tsx`) : sur le papier, six colonnes de cases
   carrées de 50 points (or lu, eau avec l'initiale de qui lit, vert plein « Toi », contour vert
   pour la part choisie, carte libre), une **légende**, et la part **décrite avant de s'engager**
   (« Juz 27, de Adh-Dhariyat, page 522 à 541 », « Je le lis »). Le choix Juz / Hizb est gardé. Les
   numéros sont en chiffres latins en français et en anglais, arabes en arabe (maquette).
8. **Les demandes d'ami, côté appli : le modèle seulement.** Elles dépendent du serveur (demande par
   code, compteurs, signalements, notification groupée), qui n'est pas en service ; l'onglet montre
   la démonstration quand il est éteint, donc rien de la page « Demandes » n'est construit (rien de
   visible). Écrit et testé, non branché : `requestByInvite` et les limites validées
   (`src/domain/social/request-rules.ts` : 20 demandes envoyées par jour, 10 utilisations d'un code,
   50 en attente puis silence, pic à 10 par heure, oubli après 30 jours, compte retenu à 3
   signalements en 7 jours) ; `requestsLayoutOf`, `splitRequests` (`friends-model.ts`) ;
   `answer-batch.ts` (l'« Annuler » de 6 s). `acceptInvite` reste branché (amitié directe) ; la règle 6
   de `docs/specs/social.md` le dit.

**Jetons** : `friendShapes` (nouveau), `backdropGradients.friendWatered` / `friendThirsty`,
`elevation.skyCard`, `memorialSkies.twilight`, mesures de l'anneau, de la légende et de la grille
dans `memorialShapes`. Aucun rôle de couleur nouveau ; le garde des jetons ne grossit pas.
`GradientBackdrop` gagne `direction: 'across'` (le 120° de la maquette, de droite en arabe).

**Écarts** : 310 à 320 de `docs/design/SKILLS.md` ; l'écart 245 couvre déjà la feuille de verre d'un
proche et du défunt.

**Vérifié** : `npx tsc --noEmit -p .`, `npm run lint`, `npx prettier --check .`, la suite jest complète
(`npx jest -w 1`), dont les nouveaux tests (`friends-list-model`, `closeness`, `requests-model`,
`list-at-scale`, `request-rules`, le cœur qui monte, le crépuscule) ; photos d'un export web
(393 × 852, Chromium logiciel) en français, arabe, clair et sombre : liste à 2, 8 et 30 proches,
jardin d'un proche de jour, de nuit et pendant l'encouragement, ajout, groupe, khatma, choix de la
part.

**Pas vérifié** : rien n'a tourné sur un iPhone (verre du système, barre transparente sur la scène,
geste de l'index, vibrations, VoiceOver, grand texte réel). Sur le web, l'arabe n'est pas en miroir
(React Native Web garde `isRTL` faux) : le sens des rangées, de l'anneau et du dégradé en arabe n'est
vu que par les tests. Le jardin 3D du web (rendu logiciel) a disparu sur deux photos (pendant l'encouragement, et de nuit),
puis était là aux essais suivants des mêmes écrans : cause non prouvée, à regarder sur iPhone.

_Changerait si_ le propriétaire veut « Lire avec lui » retiré après l'encouragement (maquette), la
pastille « a lu aujourd'hui » rendue au défunt, « Douas » ailleurs, les filtres par groupe
(question 14), la loupe de recherche locale, ou l'appui long pour épingler.

**Finitions** (même branche de travail, `work/step5-polish`). Sur la page d'un proche, la série n'est
plus jamais affichée à zéro (règle D90) : à 0, le chiffre prend la forme courte validée, « 4 jours
sans eau » (`friend.withoutWater`, fr, en, ar ; VoiceOver dit « 4 jours sans eau » d'un bloc), et il
disparaît tout à fait si le proche n'a jamais arrosé (aucun nombre de jours à compter). Les
raccourcis de l'onglet Coran disent où l'on en est : « Pour un défunt » (« Ahmed, 12 juz sur 30 »,
la première khatma non terminée) et « Mémoriser » (« Al-Mulk, étape 3 sur 5 », la sourate la plus
avancée), seulement quand il y en a une ; sinon ils restent comme avant. Aucun écart nouveau.

## D97 — Choix du propriétaire du 3 décembre 2026 : le profil sans « Temps dans l'appli », la pastille du défunt rendue, « Pas encore arrosé », le chiffre « hero » du bilan, épingler par appui long, trois fichiers retirés ; deux défauts du simulateur

**Contexte** : le propriétaire a tranché les questions laissées par D94 à D96 ; deux défauts sont
vus sur les captures du simulateur iOS de la CI (`ecran-proche-jardin-fr-clair.png`,
`ecran-mes-jardins-fr-clair.png`).

**Décisions** (une ligne chacune) :

1. **Profil** : la ligne « Temps dans l'appli » sous les chiffres disparaît ; la phrase sur la source des hasanat, « Montrer mon niveau », « Tes jardins » et le titre (pseudo, ou « Profil ») restent. Les clés `figures.appTime` et `figures.appTimeSpoken` sont retirées des trois langues (la mesure du temps elle-même reste dans les statistiques).
2. **Khatma pour un défunt** : la pastille « … a lu aujourd'hui » (`TodayChip`, sa forme d'avant D94 : visages et nouvelle du premier, sur le verre) revient sous la formule, centrée ; absente quand personne n'a lu (écart 322).
3. **Jardin d'un proche qui n'a jamais arrosé** : la case de la série dit « Pas encore arrosé » (« Not watered yet », « لم يُسقَ بعد »), et VoiceOver dit la même chose (`friend.notWatered`).
4. **Bilan de Mémoriser** : nouveau style de texte `hero` (Fraunces demi-gras, 64 sur 68, approche −2,5 %, rampe Dynamic Type du grand titre comme `display`), inscrit dans la charte (`brand-spec.md`, treize styles) ; il écrit le « 15 » du bilan. La rangée « 15 / 15 » passe à la ligne au très grand texte plutôt que de déborder.
5. **Épingler par appui long** : sur une carte ou une ligne de la liste Proches, le menu contextuel du système (« Épingler » avec `pin`, « Ne plus épingler » avec `pin.slash`), par un nouveau contrôle natif `ContextMenu` de `src/ui` (Expo UI `ContextMenu` sur iPhone) ; même règle de cinq (`closeness.ts`), « Épingler » caché, pas grisé, au-delà ; l'action VoiceOver reste (écart 321).
6. **Trois fichiers retirés** (accord du propriétaire) : `gender-question-card.tsx`, `current-garden-card.tsx`, `recognize-card.tsx`, leurs exports, leur test (`gender-question-card.test.tsx`, le bloc du raccourci dans `second-pass-screens.test.tsx`) et les clés devenues orphelines (`profile.genderQuestion`, `reader.contents.recognize`, `reader.contents.shortcut`).
7. **Défaut : « Encourage / r »** : les deux boutons de la page d'un proche prennent la même largeur et les marges d'un bouton en rangée ; si un libellé demande deux lignes (« Encouragé aujourd'hui »), ils passent l'un sous l'autre, sans réduire la police (`useButtonPairLayout`, écart 323).
8. **Défaut : « Khatma 1, le / 2 novembre 2026 »** : en français, « le » est lié à la date par une espace insécable ; la date, déjà insécable, ne se sépare plus de son article.

**Gardés tels quels** : « Apparence » dans Réglages, chiffres latins dans les repères arabes, « Lire avec lui » après l'encouragement (écart 314), le fil des exercices de Mémoriser qui compte les réussites.

## D101 — Les défis entre proches : les règles en TypeScript pur (`src/domain/challenges`), sans écran ni serveur

**Contexte** : la maquette des défis est validée (3 décembre 2026) et les recommandations de
`questions.md` sont retenues : deux sortes d'abord (khatma à plusieurs, sourate du soir), aucun
classement, invitations jamais d'office, refus silencieux. Supabase n'est pas en service : on écrit
et teste les règles, on ne montre rien.

**Décision** :

1. **Un module à part**, `src/domain/challenges`, et non dans `social` : état propre (parts, soirs,
   phases), dépend de `social` (liens, noms) et de `memorial` (parts), jamais l'inverse.
2. **La khatma à plusieurs réutilise `memorial`** (60 hizb, `takeJuz`, `recordMemorialPage`,
   `juzCellsOf`, `myPartsOf`) sans le modifier ; il demande un défunt et des noms, on lui passe des
   valeurs de remplissage jamais lues.
3. **Chiffres** (`CHALLENGE_RULES`) : 2 à 10 personnes, 2 à 30 pour la khatma ; 7 à 40 jours, la
   khatma 7 au moins ; 3 défis en cours, 5 créés par jour, 10 invitations en attente ; invitation
   vivante 7 jours ou jusqu'au premier jour ; prolonger une fois, 10 jours au plus ; avertissement
   de rythme au-delà de 20 pages par jour et par personne.
4. **Proches acceptés seulement** (pas « ou membres d'un groupe » de la recommandation).
5. **Réinviter 7 jours après l'invitation**, refus ou silence : le créateur ne peut pas déduire un refus.
6. **Aucun classement** : une seule lecture (`viewFor`), personnes dans l'ordre d'arrivée, seuls
   nombres par personne : les miens. Testé.
7. **Sourate du soir** : un soir compte s'il est lu par au moins une personne ; réussi quand autant de
   soirs que de jours prévus.

**Non fait** : écrans, serveur, notifications, signalement, effacement après un an. Rien n'est
visible dans une version livrée (drapeaux existants).

_Changerait si_ le propriétaire veut qu'un soir compte seulement si tout le monde l'a lu (mais une
série de groupe qui « casse à cause de quelqu'un » est écartée dans la recommandation), ou les
membres d'un groupe invitables sans être amis (question 6, option B).

## D98 — Refonte « award », étape 7 : la présentation (une seule lumière, la ligne d'eau, l'eau profonde des pages 6 et 7, la feuille de verre de la page 11) et le compte à l'aube

Décidé le 2 décembre 2026 (développeur d'interface, branche `work/step7-intro`), d'après la
refonte validée par le propriétaire : `/home/claude/gen/ui-award/` (`plan.md` › « Étape 7 : la
présentation », `direction.md`, `renders/intro-*.jpg`, `account*.jpg`, `proto/js/s-intro.js`,
`proto/js/kit.js` › `K.SKIES`). Les textes et l'ordre des onze pages (D81) ne changent pas : seul
le rendu change.

**Ce qui est construit**

1. **Une seule lumière.** Chaque ciel de la présentation a son soleil, là où la maquette le met
   (`storySuns`, `StorySunLight` dans `src/ui`) : l'aube bas au début, le matin haut à la fin, le
   soleil pâle du ciel sec, l'heure dorée des proches avec le plus large halo. Il remplace la lueur
   derrière le jardin et la lumière du crépuscule (`storyGlow`, `duskGlow`, `storySkyGlow`,
   supprimés). Le soleil fait partie de son ciel : le ciel suivant, opaque, couvre les deux en
   fondu. En arabe il passe de l'autre côté (écart 326). De nuit (mode sombre) il ne reste qu'un
   halo à 0,15, sans disque (écart 328 ; contraste vérifié par un test).
2. **La ligne d'eau à la place des points** (`story-overlay.tsx`) : le fil d'eau du socle (D88),
   fin, onze pas et dix crans, rempli jusqu'à la page montrée et qui suit le doigt entre deux pages
   (`ProgressThread` reçoit `followedShare`, une valeur partagée lue à chaque image ;
   `indicatorShare` dans `paging.ts`). En eau de jour sur le ciel, en eau de nuit sur l'eau
   profonde (deux fils en fondu, comme le nom de l'appli). VoiceOver garde un seul élément réglable
   qui tourne les pages. Le pageur est celui de l'appli : le système n'impose aucun indicateur
   (écart 324). `page-dots.tsx` n'existait plus depuis D88 ; les mesures des points sont retirées.
3. **Pages 6 et 7 dans l'eau profonde** : le rideau qui descend sur les deux pages de la voix est
   l'eau profonde de Reconnaître (`DeepWater`, D89) au lieu du dégradé `dusk`. Page 6 : la page du
   mushaf est du papier crème posé sur l'eau (`storyPage*`, ex-`nightPage*`) ; les mots à venir et
   le mot entendu sont à l'encre, sur la pastille de lumière pour le second, les mots dits passent
   au vert (`paperWordLook`), le mot à relire en rouge, comme le lecteur (écart 329). Page 7 : la
   rosace de Reconnaître (`WaterRosette`, ses anneaux suivent la voix de la démonstration, ses
   lignes passent à l'or en 0,5 s) ; l'histoire (toucher, écoute, « Trouvé », carte) est gardée,
   le battement ressenti au doigt de l'ancienne rosace est retiré (écart 330).
4. **Le retour au ciel** : après les proches, la présentation revient au matin de la page 2
   (`RETURN_SKY`), avec son soleil, au lieu du papier pâle ; la page 10 (« Tu lis l'arabe ? ») le
   porte elle-même (elle couvre la scène des proches), sa phrase et sa note prennent l'encre du ciel
   (`skyBody`). Les fonds `together`, `dusk` et `readsArabic` sont supprimés.
5. **Page 11 sur une feuille de verre** (`SetupPage`) : tout ce que la page contenait, sur le verre
   épais du panneau du compte, posé en bas à 8 points du bord ; le jardin d'un mois au-dessus, aussi
   grand que la place le permet (au plus celui de l'histoire), son pied 48 points sous le verre
   (`settingsPageLayout` › `setup`, écart 325).
6. **Le compte** (`account-flow-view.tsx`) : le panneau flotte sur l'aube de la page 1, la terre
   nue et son plan à l'or, le nom de l'appli au-dessus (`DawnEarth`, dans `onboarding`), à toute
   heure ; le verre et ses mots prennent l'apparence du téléphone, l'aube garde ses couleurs de jour
   (écart 327). « Ton jardin est sauvegardé » laisse ensuite le vrai jardin seul, à son heure. Ce
   qui dépend du serveur reste derrière les drapeaux existants (`accountInvitation`, connexion) :
   rien n'en sort ici.
7. **Hors périmètre, corrigé parce qu'il bloquait la vérification** : depuis D95, « Apparence »
   appelait `Appearance.setColorScheme`, absent de react-native-web ; l'export web restait sur son
   premier écran. L'appel est sauté là où il n'existe pas (`applyColorScheme`, testé).
8. **Outil** : `tools/onboarding-shots/shoot.py` connaît la taille des maquettes (393 × 852) et
   l'apparence sombre (`--dark`).

**Vérifié** : `npx tsc --noEmit -p .`, `npm run lint`, prettier sur les fichiers touchés ; jest
`-w 1` sur `src/ui` (753), `src/features/account` et `src/features/screen-check` (165 avec le test
d'« Apparence »), `src/features/onboarding` (324, dont `app-routes.test.tsx`),
`src/features/settings` et `src/features/listening` (431). Nouveaux tests : le fil qui suit une
valeur partagée, la part de la ligne d'eau, la ligne et ses dix crans dans l'écran, le soleil
(place, miroir, nuit, décor), le contraste de la phrase sous le halo de nuit, la feuille de la
page 11, les mots sur le papier, l'aube du compte. Captures de l'export web (Chromium, 393 × 852)
des onze pages en français clair, français sombre et arabe, et du compte (clair, sombre, arabe),
comparées aux maquettes `intro-1`, `-2`, `-4`, `-6`, `-7`, `-8`, `-11`, `-1-ar`, `-11-ar`,
`account`, `account-dark`.

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur. Sur le web, react-native-web
n'a pas de sens droite-à-gauche (`I18nManager.isRTL` absent) : les captures arabes sont en arabe
mais de gauche à droite ; le miroir (soleil, ligne qui se remplit depuis la droite) n'est vérifié
que par les tests. Le verre est celui du web, pas celui d'iOS 26. La suite jest entière n'a pas été
lancée d'une passe (7 Go). Grand texte non photographié.

_Changerait si_ le propriétaire veut sur la page 7 le verset en or sans carte de la maquette, ou
la carte des deux chiffres de la page 11 en texte nu, ou si le contrôle des écrans montre le
soleil de l'aube trop près du titre sur un petit iPhone.

## D100 — Les notifications locales : une seule sonne par jour, des actions, la nuit et les prières au calme, la page Réglages › Notifications, l'écran avant l'alerte

**Contexte** : maquette validée par le propriétaire le 3 décembre 2026 (`gen/notifications/` :
`audit.md`, `recommandation.md`, `questions.md`, `renders/`), toutes les recommandations de
`questions.md` retenues. Ce lot construit seulement ce qui marche sans serveur (étape 1 de la
recommandation, et le silence autour des prières de l'étape 2).

**Décisions** :

1. **Textes** : les réécritures de l'audit (section 3), sans peur ni reproche ni promesse plus large
   que le hadith ; les textes gardés le restent mot pour mot. Deux titres de l'audit dépassaient
   la limite de 35 lettres : écart 334. Les exemples du premier lancement (`kinds`) suivent la même
   réécriture pour `last-chance` et `come-back`.
2. **Une seule notification sonne par jour** : niveau `passive` pour `dead` et `come-back`, et pour
   le rappel de lecture d'un vendredi où Al-Kahf est allumé ; `active` pour le reste ; jamais
   « time-sensitive ». Le niveau entre dans la signature : une notification déjà programmée est
   remplacée.
3. **Un fil** (`threadIdentifier` « reading ») pour tous les rappels, et le **retrait des rappels déjà
   affichés** à chaque ouverture et quand une page est lue : tous les rappels de lecture, et ceux du
   vendredi des jours passés (`remindersToDismiss`). Sans serveur, un rappel arrivé appli fermée ne
   peut pas retirer celui de la veille : le fil les range ensemble jusqu'à l'ouverture suivante.
4. **Catégories et actions** (identifiants sans « - » ni « : », exigence d'Expo SDK 58) :
   `readingReminder` (Lire maintenant, Voir mon jardin), `gardenReminder` (Lire une page, Voir mon
   jardin), `gardenRest` (Lire une page), `fridayKahf` (Lire Al-Kahf). Chaque action ouvre l'appli
   (une action qui ne l'ouvre pas n'est pas reçue appli fermée) et passe par les routes du toucher.
   Écart 332.
5. **La nuit** de 22:00 à 07:00 par défaut, réglable (page « La nuit ») ; **autour des prières**,
   allumé par défaut : cinq moments estimés du soleil du fuseau horaire (D51), sans la position et
   sans rien afficher : aube (soleil à 18° sous l'horizon), midi solaire, mi-chemin entre midi et le
   coucher, coucher, nuit tombée (18°), chacun d'une demi-heure avant à trois quarts d'heure après
   (une heure et demie le vendredi à midi). Un rappel qui tombe dedans attend la fin ; un moment que
   le soleil ne donne pas ce jour-là est laissé de côté. Nouvelle fonction `sunCrossingsOn` du
   module soleil. Un document enregistré avant ce lot (sans `prayerQuietEnabled`) prend la nuit et
   les prières par défaut : ses heures calmes n'avaient jamais été un choix. Pour que les moments du
   premier lancement ne tombent pas dans la nuit, « Après Fajr » passe de 06:30 à 07:00 et « Avant
   de dormir » de 22:00 à 21:30.
6. **Réglages › Notifications** : une ligne « Notifications » remplace le groupe « Rappels » ; la
   page a en haut la prochaine notification mot pour mot (construite par le code qui la programme)
   sur le ciel de son heure avec le jardin, puis « Ta lecture », « Calme » et « Réglages du
   téléphone ». « Tes proches », « Khatma partagée » et « Prénoms des proches » attendent le
   serveur et ne sont pas montrés. Écart 333 (heure du vendredi gardée).
7. **L'écran avant l'alerte**, après « Créer mon jardin », quand le système n'a jamais été
   demandé : la notification exacte de ce soir, ce que fait le rappel, « Activer mon rappel » (puis
   l'alerte d'iOS) et « Pas maintenant » (sans l'alerte). Écart 331. Le premier lancement ne demande
   plus lui-même : `useOnboarding` dit seulement s'il faut demander (`asksNotifications`).
8. **Le nom d'un défunt** n'est dans aucun texte de notification : aucun texte n'a de valeur qui
   pourrait le porter (test `texts.test.ts`).

**Reste à faire** : l'image du jardin dans le rappel déplié (il faut fabriquer un JPEG ou PNG entier
à partir des images WebP et de l'eau, et iOS déplace le fichier joint : un fichier par
notification ; non fait, rien d'essayable sans iPhone) ; la mesure des 22 titres longs sur un
iPhone (question 8) ; la deuxième demande « Un rappel demain à 20:30 ? » le jour du premier
objectif atteint ; la source du verset dans l'appli à l'ouverture (question 9) ; la phrase « Ton
téléphone te demandera ensuite d'autoriser les notifications » de la dernière page du premier
lancement, que l'écran nouveau remplace (fichier d'un autre agent) ; la relecture de l'arabe et des
textes religieux.

_Changerait si_ le propriétaire préfère les titres de l'audit malgré la limite, retire l'heure du
vendredi, ou veut une seule action par rappel.

## D102 — Écouter un récitant : le cœur sans écran, EveryAyah (exception de licence assumée), minutages quran-align, récitation arabe seulement

**Contexte** : la maquette « Comprendre et Écouter » du 2 décembre 2026 est validée (partie
Écouter). Le 3 décembre 2026, le propriétaire a d'abord choisi Quran Foundation, puis, le même
jour, **EveryAyah**. Ce lot prépare le cœur, sans écran ; les écrans viendront dans le lecteur.

**Exception à la règle des licences, décidée par le propriétaire le 3 décembre 2026.**

- EveryAyah (`https://everyayah.com`) **n'affiche aucune licence**. Le propriétaire a choisi
  « EveryAyah tout de suite » en connaissant le risque.
- **Le risque** : un ayant droit (récitant, producteur) peut se plaindre auprès d'Apple ou de Google
  et obtenir le **retrait de l'appli de l'App Store** (ou de Google Play) tant que l'audio y est.
- **La voie de repli** : Quran Foundation (Content API, streaming autorisé par écrit dans ses
  conditions du 20 novembre 2026, avec un relais serveur pour le secret), ou une **autorisation
  écrite** de l'ayant droit (Complexe du roi Fahd pour Maher Al-Muaiqly). Le domaine ne dépend
  pas de la source : changer de source change `recordingUrl` et les dossiers, pas les règles.
- Ce qui est tenu : streaming depuis everyayah.com seulement ; téléchargement demandé par la
  personne, dans le stockage privé de l'appli seulement ; **aucun fichier audio copié** dans le
  dépôt, sur GitHub ou dans Supabase ; « EveryAyah » et le nom du récitant affichés là où l'on
  écoute (`recitationCredit`). Ligne ajoutée dans `compliance/THIRD_PARTY_NOTICES.md`.
- Le relais Supabase prévu pour Quran Foundation est abandonné : il n'a jamais été écrit.

**Seulement le Coran récité en arabe, lecture de Hafs** (précision du propriétaire, 3 décembre 2026) : aucune traduction lue, aucun audio en français ou en anglais, même si EveryAyah en
propose. Le catalogue le porte (`language: 'ar'`, `riwaya: 'hafs'`) et un test le vérifie.

**Les minutages mot à mot : quran-align (Collin Fair, CC BY 4.0), retenu pour les six récitants
prêts.**

- Les trois sources demandées : **quran-align** (mot à mot, CC BY 4.0, calé sur les fichiers
  d'EveryAyah), **QuranLab** (`huggingface.co/datasets/quranlab/quran-audio`, mot à mot, CC BY 4.0,
  44 récitations dont les neuf) et **les minutages d'EveryAyah** (`everyayah.com/data/timings_files/`).
- **Le réseau de la machine refuse** `https://everyayah.com/data/timings_files/`,
  `https://everyayah.com/data/recitations.js` et `https://huggingface.co/datasets/quranlab/quran-audio`
  (proxy : « CONNECT tunnel failed, response 403 », 3 décembre 2026). La page des publications de
  quran-align sur github.com n'est pas ouverte à cette session non plus. Je n'ai pas contourné.
  Je n'ai donc **pas pu regarder** ce que contiennent les fichiers d'EveryAyah (verset ou mot), ni
  comparer avec QuranLab.
- Ce qui a servi : la publication de quran-align du 24 novembre 2016, déjà téléchargée sur cette
  machine le 27 novembre (recherche sur les récitations), **vérifiée fichier par fichier par les
  SHA-1 que donne son README** (les douze correspondent) ; README et LICENSE du dépôt relus
  aujourd'hui sur raw.githubusercontent.com : « These data files are licensed under a Creative
  Commons Attribution 4.0 International License. »
- **Pourquoi elle** : c'est la seule source lisible ; elle est au mot près (début et fin de chaque
  mot, écart moyen de moins de 73 ms d'après son auteur) ; sa licence est permise ; ses fichiers
  nomment les dossiers EveryAyah exacts sur lesquels elle est calée. Les minutages d'EveryAyah
  serviront de contrôle s'ils deviennent lisibles ; QuranLab, pour les trois récitants manquants.
- **Les dossiers** (ceux de quran-align, donc ceux des minutages) : Al-Sudais
  `Abdurrahmaan_As-Sudais_192kbps`, Al-Shuraim `Saood_ash-Shuraym_128kbps`, Alafasy
  `Alafasy_128kbps`, Al-Husary `Husary_64kbps`, Al-Minshawi `Minshawy_Murattal_128kbps`, Abdul Basit
  `Abdul_Basit_Murattal_64kbps`. Un autre dossier du même récitant (autre débit) ne correspondrait
  pas aux minutages. **À confirmer** : Maher Al-Muaiqly, Saad Al-Ghamdi, Yasser Al-Dosari (dossier
  dans `recitations.js`, minutages chez QuranLab) ; ils ne sont pas proposés tant que c'est vide.
- **Basmala** : les minutages montrent que le fichier du verset 1 d'EveryAyah ne la contient pas
  (premier mot entre 0,03 et 1,3 s chez les six). La file joue `001001.mp3` avant le verset 1 de
  chaque sourate, sauf 1 et 9.
- **Défauts de la publication, traités** : le fichier d'As-Sudais commence par le journal d'un
  calcul planté (la suite JSON est complète, 6 236 versets, et lue) ; un verset sans segments
  (12:76, Al-Shuraim) ; 11 à 29 segments par récitant qui reculent ou se chevauchent, écartés (sur
  environ 77 000). Le découpage des mots est celui de Tanzil : 3 à 6 versets par récitant désignent
  plus de mots que notre texte uthmani ; pour ceux-là, le verset entier s'allume (règle 8).
- **Taille** : 684 fichiers (6 récitants × 114 sourates), chargés à la demande par un `require`
  paresseux (comme les pages du mushaf) : **8,6 Mo** dans le dépôt (format prettier), **5,9 Mo**
  sans espaces (ce qui entre dans le paquet de l'appli), **1,5 Mo** compressés. Al-Baqara : 113 Ko ;
  Al-Ikhlas : 333 octets.

**Ce qui est construit** (rien n'est branché à un écran ; drapeau `recitations` fermé, absent de
`app.json`) :

- `docs/specs/recitations.md` : 15 règles, chacune testée.
- `src/domain/audio` (pur) : récitants, adresse d'un enregistrement, file verset par verset avec
  la basmala, suivant et précédent, Répéter (1, 3, 5 ou 10 fois chaque verset ; 1, 2, 3 fois ou sans
  fin le passage ; silence de la durée de l'écoute après chaque écoute, allumé par défaut ; résumé
  et durée estimée), le mot en cours, l'état et l'effacement des téléchargements, Wi-Fi seulement,
  la réserve de place (200 Mo), la mention.
- `src/data/audio` : les minutages embarqués (`timing-files.generated.ts`), les téléchargements
  (`recitation-downloads.ts`, testé ; `device-recitation-files.ts`, expo-file-system, dossier
  `Documents/recitations/<récitant>/`, fichier `.part` renommé à la fin), la session d'écoute
  (`listening-session.ts` : file, Répéter, silences, hors connexion), le lecteur expo-audio
  (`expo-recitation-player.ts`), le drapeau.
- `tools/recitation-timings/build.mjs` : la conversion (`node tools/recitation-timings/build.mjs
--from <dossier de la publication>`), `assets/recitation-timings/NOTICE.txt`.
- Licences vérifiées dans `node_modules` : expo-audio 58.0.12 et expo-file-system 58.0.14, MIT.
  Aucune dépendance ajoutée.

**Hypothèses** (à défaut d'autre précision) :

1. « Le passage entier 2 fois » = le passage est joué 2 fois, et à chaque tour chaque verset l'est
   N fois de suite (la convention des applis de mémorisation). La phrase de la maquette (« 3 fois
   chacun, puis le passage 2 fois ») peut se lire autrement : à confirmer.
2. Abdul Basit en **murattal** (comme Al-Husary et Al-Minshawi), pas en mujawwad.
3. Pendant une répétition, « suivant » et « précédent » ne font rien.
4. Le mot reste allumé dans le court silence entre deux mots et après la fin du verset.

**Pas branché, à faire avec les écrans** : la mention dans l'appli (sous le lecteur, et l'attribution
CC BY sur la page « Mentions et licences », qui demande d'ajouter `assets/recitation-timings/NOTICE.txt`
à `tools/licences/build.mjs` puis `npm run licences:build`, fichier de `src/features/settings` que ce
lot ne touche pas) ; l'écoute en arrière-plan (plugin d'expo-audio dans `app.json`) ; l'écran
verrouillé ; le partage de la session audio avec le micro (D64) ; la lecture du type de réseau
(aucun module dans l'appli : Wi-Fi seulement ne peut pas encore être appliqué) ; la vitesse ; le
poids d'une sourate avant de la télécharger (EveryAyah ne donne pas de liste des tailles) ;
l'exclusion des fichiers de la sauvegarde iCloud (Apple demande que le contenu retéléchargeable
n'y soit pas : expo-file-system n'offre pas ce réglage).

**Vérifié** : `npx tsc --noEmit -p .`, `npm run lint`, `npx prettier --check .`, jest sur
`src/domain/audio` et `src/data/audio` (dont la lecture des 684 fichiers de minutages), puis la suite
complète. **Pas vérifié** : rien n'a joué de son ; aucune adresse everyayah.com n'a été ouverte
(réseau refusé) : l'existence des six dossiers aujourd'hui n'est connue que par quran-align (2016).

### Données du 3 décembre

Les minutages des trois derniers récitants ont été récupérés et convertis sur les serveurs de
GitHub (workflow `fetch-data`, branche `data/fetched`, exécution 47054731227) ; seuls les fichiers
de données en ont été pris.

- **Choix du propriétaire** : Maher Al-Muaiqly (`MaherAlMuaiqly128kbps`), Saad Al-Ghamdi
  (`Ghamadi_40kbps`), Yasser Al-Dosari (`Yasser_Ad-Dussary_128kbps`), les dossiers EveryAyah que
  QuranLab a minutés. Ils passent de « à confirmer » à « prêts » dans `src/domain/audio/reciters.ts`
  (`wordTimings: 'quranlab'`), sans autre changement de ce fichier. Les neuf récitants de la
  maquette sont donc proposés, Maher Al-Muaiqly le premier (fin de l'écart 353, écart 357).
- **Minutages** : QuranLab (`huggingface.co/datasets/quranlab/quran-audio`, mot à mot, alignement
  forcé, CC BY 4.0), 3 × 114 fichiers au format compact des six autres, dans
  `assets/recitation-timings/<récitant>/`, avec `NOTICE-quranlab.txt`. Chaque verset est minuté
  (6 236 par récitant). `tools/recitation-timings/build.mjs` les met dans l'index généré
  (`--index-only` réécrit l'index sans la publication de quran-align) ; leur conversion depuis
  QuranLab est celle du workflow, qui reste sur sa branche.
- **Attribution** : `recitationCredit` donne QuranLab (CC BY 4.0) pour ces trois-là ; le lecteur
  audio écrit « Minutage des mots : QuranLab, CC BY 4.0, converti pour l'appli. » (une ligne de
  `src/features/recitations/player-view.tsx`) ; `NOTICE-quranlab.txt` est sur la page « Mentions et
  licences » (`npm run licences:build`).
- **Règle 8** : aux versets 15:7, 27:20 et 36:22, les trois minutages désignent un mot de plus que
  notre texte uthmani (découpage de Tanzil) ; le verset entier s'allume, jamais un mot. Test :
  `src/data/audio/__tests__/timing-files.test.ts`.
- **Taille ajoutée à l'appli** : 3,08 Mo sans espaces (ce qui entre dans le paquet), 0,97 Mo
  compressés ; 4,45 Mo dans le dépôt (format prettier).
- **Pas vérifié** : aucun son n'a joué ; les trois dossiers d'everyayah.com n'ont pas été ouverts
  depuis cette machine (réseau refusé) ; le mot suivi de ces trois voix n'a été vu sur aucun écran.

## D99 — « Comprendre » : la feuille d'un verset, avec le Sens et le Tafsir (construite, entrée fermée tant que les textes manquent)

**Contexte** : maquette `comprendre-ecouter` validée par le propriétaire le 3 décembre 2026
(écrans `verse-peek`, `verse`, `verse-ar`, `verse-dark`). Ses choix du même jour : la feuille
s'ouvre en touchant le numéro doré d'un verset ou par un appui long ; le sens en français est la
traduction de Hamidullah publiée par QuranEnc (conditions acceptées : texte mot pour mot, source
citée, mises à jour suivies), en anglais celle de Pickthall (domaine public, Project Gutenberg
n° 16955), en arabe pas de traduction (un tafsir court à la place s'il existe, sinon rien) ; le
tafsir est Ibn Kathir de la base du Tafsir Center (CC BY 4.0). Cause de la révélation et Histoires
ne sont pas dans cette étape.

**Décisions** :

1. **Le tafsir en français et en anglais : masqué.** La recommandation de la maquette (question 5 A)
   prévoit un tafsir dans la langue de l'interface, sinon pas de partie Tafsir. Ibn Kathir est en
   arabe : il ne s'affiche que dans l'appli en arabe. Règle dans `src/domain/understanding/verse-sheet.ts`.
2. **En arabe** : pas de sens ; le tafsir court prendra sa place quand l'appli en aura un (aucun
   aujourd'hui : al-Muyassar demande l'accord du Complexe du roi Fahd) ; Ibn Kathir ensuite.
3. **La feuille est celle du système** : une route `formSheet` d'Expo Router (`src/app/verse.tsx`),
   aux hauteurs moitié et pleine, avec sa poignée ; glisser vers le bas ferme
   (`sheets.md › Mobile`). Dedans : la sourate et le verset, la page et le juz ; le verset dans le
   cadre à double filet d'or (`VerseFrame`, nouvelle pièce de `src/ui`, réservée au Coran) ; hors du
   cadre la phrase « Ce qui suit est une explication écrite par des savants. Ce n'est pas le Coran. »
   (fr, en, ar) ; puis les blocs (`CommentaryBlock`), chacun signé « Source » et « Auteur », la
   version de QuranEnc comprise. Le texte et les notes d'une édition s'affichent tels quels.
4. **L'entrée reste fermée** : drapeau `verseSheet: false` dans `app.json`, et même ouvert, le lecteur
   n'offre la feuille que dans une langue qui a au moins un texte (`canOpenVerseSheet`). Fermée, la
   page du lecteur est exactement celle d'avant (aucun toucher, aucun lien VoiceOver de plus) ; l'adresse
   `/verse` renvoie à l'accueil.
5. **Ouverture** : toucher le numéro doré (un lien pour VoiceOver : « Comprendre le verset 10 »), ou
   appui long sur les mots du verset ; un toucher court sur les mots montre ou cache les barres,
   comme avant. Seulement dans l'affichage en arabe seul, et pas pendant qu'une voix est suivie.
6. **Pas d'onglets ni de gestes sous le cadre à cette étape** (écarts 335 à 343) : Écouter reste
   « Bientôt », Cause et Histoire ne sont pas là, chaque langue n'a qu'une partie.

**Données** : aucune n'est dans le dépôt. Le 3 décembre, le réseau de la machine a refusé les trois
sources officielles (réponse 403 du proxy) ; rien n'a été contourné. Le propriétaire fournit les
fichiers depuis ces adresses :

- QuranEnc, Hamidullah : les 114 réponses `https://quranenc.com/api/v1/translation/sura/french_hameedullah/1`
  à `.../114` (enregistrées `001.json` à `114.json`), et la version donnée par
  `https://quranenc.com/api/v1/translations/list/fr` ;
- Pickthall : `https://www.gutenberg.org/ebooks/16955` (le fichier texte UTF-8 du livre) ;
- Tafsir Center : le fichier `quran.db` du jeu `tafsircenter/tafsir-mcp-data` sur Hugging Face
  (`https://huggingface.co/datasets/tafsircenter/tafsir-mcp-data`, environ 214 Mo, SHA-256
  `10e61f61…91cc27`, l'empreinte que vérifie leur propre outil).

Puis `python3 -I tools/understanding-data/build.py quranenc <dossier> --edition hamidullah-fr --version <v>`
et `... tafsir-center <quran.db>` : un fichier JSON compact par sourate et par édition dans
`assets/understanding/<édition>/`, lu à la demande (rien au démarrage), et la liste
`src/data/understanding/bundled-commentary.generated.ts` réécrite. La découpe de Pickthall attend le
fichier : sa mise en page doit être vue avant d'être coupée. Les tailles seront données par l'outil ;
aucune n'est mesurée aujourd'hui. Avis : `assets/understanding/NOTICE.txt`, `docs/DATA_SOURCES.md`.
Le dépôt n'a pas de `compliance/THIRD_PARTY_NOTICES.md` : il tient un `NOTICE.txt` à côté de chaque
contenu tiers, et la page des licences de l'appli (`src/features/settings`, autre étape) devra
reprendre ces trois sources le jour où leurs fichiers arrivent.

**Vérifié** : `npx tsc --noEmit -p .`, `npm run lint`, `npx prettier --check` ; jest (`-w 1`) sur les
dossiers touchés (`src/domain/understanding`, `src/data/understanding`, `src/features/verse-sheet`,
`src/features/reader`, `src/features/listening`, `src/ui`, `src/i18n`) ; les tests de l'outil
(`python3 -I -m unittest discover tools/understanding-data`) ; photos d'un export web
(`EXPO_PUBLIC_STATE_PREVIEW=1`, 393 × 852) de la feuille avec les textes d'exemple de l'aperçu
(`/verse?surah=18&verse=10&preview=sample`) en français clair et sombre, en arabe clair et sombre, en
anglais (`tools/verse-sheet-shots/shoot.py`).

**Pas vérifié** : rien n'a tourné sur un iPhone (la feuille du système, ses hauteurs, la poignée, le
toucher du numéro doré et l'appui long dans le texte, le lien VoiceOver, le grand texte réel). Sur le
web, la feuille est une page, et l'arabe n'est pas en miroir (filet du bloc à gauche, lignes de
source alignées à gauche). Aucun vrai texte n'a été affiché : le format des réponses de QuranEnc et
le schéma de `quran.db` sont tirés de leur documentation et du code du Tafsir Center, pas de fichiers
reçus. L'export web s'arrête au lancement à cause de `Appearance.setColorScheme` (« Apparence »,
D95, absent de React Native pour le web) : l'outil de photos rend cet appel facultatif dans le
paquet qu'il sert, sans toucher au dépôt.

_Changerait si_ le propriétaire veut le tafsir arabe dans l'appli en français ou en anglais (option B
de la question 5), un tafsir court arabe (al-Muyassar, avec l'accord du Complexe), ou Ibn Kathir
téléchargé à la demande plutôt qu'embarqué.

### Données du 3 décembre

Les textes ont été récupérés et convertis sur les serveurs de GitHub (workflow `fetch-data`,
branche `data/fetched`) ; seuls les fichiers de données en ont été pris, l'index est régénéré par
`tools/understanding-data/build.py` (`rashid-fr` ajouté à `EDITIONS`, avec un test).

**Décisions du propriétaire (3 décembre 2026)** :

1. **Le sens en français est celui de Rachid Maach** (QuranEnc `french_rashid`, version 1.0.3), et
   non Hamidullah : édition `rashid-fr`, auteur « Rachid Maach », dans l'appli (114 fichiers,
   1,22 Mo). Conditions de QuranEnc : texte sans modification, source et version écrites sous le
   bloc, mises à jour suivies (nouvelle version : relancer le workflow puis l'outil). **Les notes**
   (« [1] … ») font partie du texte : elles sont sous le sens, une par ligne, sans changement
   (1 330 versets en ont).
2. **Ibn Kathir (arabe) est téléchargé à la demande**, depuis la Release publique
   `data-ibn-kathir-ar-v1` (`…/releases/download/data-ibn-kathir-ar-v1/<NNN>.json`, 24,8 Mo pour
   les 114 sourates ; Al-Baqara 3,5 Mo). À la première ouverture d'un verset, l'appli télécharge sa
   sourate dans un fichier `.part`, vérifie son **SHA-256** contre la liste qu'elle porte
   (`src/data/understanding/ibn-kathir-release.ts`, les empreintes que l'API de GitHub donne pour
   les fichiers de la Release, égales à son `SHA256SUMS` et aux fichiers que l'outil écrit depuis
   `quran.db`), puis la garde dans son stockage privé (`Documents/commentary/ibn-kathir-ar/`) : la
   suite se lit hors connexion. Le SHA-256 est écrit en TypeScript (`sha256.ts`, vecteurs de FIPS
   180-4 testés) : aucune dépendance ajoutée. **expo-network n'est pas sur main** : un échec du
   téléchargement est lu comme « hors connexion ». Sur la feuille : le verset s'affiche tout de
   suite ; la partie Tafsir dit « جارٍ تنزيل تفسير هذه السورة » avec une roue, puis montre le
   texte ; hors connexion, elle explique que le tafsir se télécharge à la première ouverture et
   offre « إعادة المحاولة ». Un fichier qui n'est pas le bon est jeté (« le fichier reçu n'est pas le
   bon »). Un fichier gardé qui ne se lit plus est oublié et retéléchargé à l'ouverture suivante.
   Ibn Kathir reste montré **en arabe seulement** (décision 1).
3. **L'introduction** : le fichier 001.json met toute l'introduction du livre (« مقدمة مفيدة »,
   75 000 caractères) sur 1:1, avant une ligne de trois étoiles qui ouvre le commentaire de la
   basmala. Règle : si le texte de 1:1 commence par « مقدمة مفيدة » et contient la ligne `***`, ce
   qui précède est l'introduction, repliée sous le titre « مقدمة التفسير » au-dessus du tafsir ; ce
   qui suit est le commentaire de 1:1. Sinon le texte reste entier (`separateIntroduction`).
4. **Les versets commentés ensemble** : la base du Tafsir Center répète le même commentaire à
   chaque verset qu'Ibn Kathir explique en groupe (100 groupes, 240 versets ; aucun verset vide).
   Règle retenue, la plus honnête que les données permettent : des versets voisins au texte
   identique forment un groupe ; chacun montre le texte entier, précédé de « فُسِّرت مع الآيات من X
   إلى Y » (« Commenté avec les versets X à Y »). Le texte n'est ni coupé ni attribué à un seul
   verset, et la personne sait qu'il vaut pour le groupe. Deux textes identiques non voisins ne
   forment pas un groupe.
5. **Les notes de l'éditeur** : le texte d'Ibn Kathir porte l'apparat de l'édition imprimée
   (variantes des manuscrits, références) entre « ¬ » et « ¥ » (33 543 notes). Ces signes sont un
   balisage : ils ne sont pas affichés, la note est écrite dans l'encre secondaire, dans son
   paragraphe. Quand les signes d'un texte ne vont pas par paires, chaque ligne est lue seule, et
   une ligne dont les signes ne vont pas par paires est montrée telle quelle, signes compris
   (73 paragraphes sur environ 35 000). Les lignes de la source restent des paragraphes. CC BY 4.0
   demande de dire ces changements de présentation : ils sont dans `assets/understanding/NOTICE.txt`.
6. **Anglais** : Pickthall n'est pas encore là (Project Gutenberg en maintenance). En anglais la
   feuille n'a rien à montrer : son entrée reste fermée en anglais seulement (`canOpenVerseSheet`),
   l'adresse `/verse` renvoie à l'accueil, rien ne casse.
7. **Le drapeau `verseSheet` est ouvert** dans `app.json` : la feuille s'offre en français et en
   arabe.

**Autres changements** : `CommentaryBlock` (src/ui) prend des paragraphes, des notes ligne par
ligne, la ligne du groupe et l'introduction repliée (écarts 355 et 356) ; les états
`downloading`, `offline`, `failed` d'une partie (`use-verse-sheet.ts`) ; la page « Mentions et
licences » reprend `assets/understanding/NOTICE.txt` ; `assets/understanding/*/` est ignoré par
prettier (fichiers compacts de l'outil, comme `assets/data`). L'outil de photos
(`tools/verse-sheet-shots/shoot.py --real --release <dossier>`) répond lui-même aux demandes de la
Release avec ses fichiers : un faux téléchargement qui passe par le vrai code (SHA-256 compris).

**Taille ajoutée à l'appli** : Rashid Maach 1,22 Mo (0,48 Mo compressés). Ibn Kathir : rien dans
l'appli ; sur le téléphone, de 4 Ko à 3,5 Mo par sourate ouverte, 24,8 Mo au plus.

**Vérifié** : `npx tsc --noEmit -p .`, `npm run lint`, prettier, `npm run licences:verify`, jest
(`-w 1`) sur les dossiers touchés, les tests de l'outil Python ; photos d'un export web
(393 × 852) avec les vrais textes : Rashid en français (18:10 clair et sombre, 1:7 avec deux
notes), Ibn Kathir en arabe (18:10 clair et sombre, 18:23 groupe 23-24, 1:1 introduction repliée
et dépliée, 103:1 en téléchargement et hors connexion), Ibn Kathir servi par le faux
téléchargement.

**Pas vérifié** : rien n'a tourné sur un iPhone (expo-file-system réel : `downloadFileAsync`, le
renommage, le stockage ; l'arabe en miroir ; VoiceOver sur la rangée repliable ; grand texte réel) ;
aucune adresse github.com/releases n'a été ouverte depuis cette machine (les empreintes viennent de
l'API de GitHub) ; sur le web la feuille est une page et l'arabe n'est pas en miroir. La durée
d'affichage d'un texte de 55 000 caractères (commentaire de 1:1) sur un téléphone n'est pas mesurée.

## D103 — Écouter dans le lecteur : les écrans (récitants, barre d'écoute, mot suivi, lecteur audio, Répéter, téléchargements, hors connexion, écran verrouillé), drapeau toujours fermé

**Contexte** : maquette « Comprendre et Écouter », partie Écouter, validée par le propriétaire le
3 décembre 2026 ; cœur fusionné en D102. Choix du propriétaire pour cette étape : EveryAyah ; la
récitation arabe seule (Hafs) ; le mot suivi dans la flaque de lumière dorée, le reste du texte dans
son encre ; écouter ne compte pas dans les pages du jour (D82) ; aucune photo de récitant (nom arabe,
nom latin, sceau de la maquette) ; « EveryAyah · [récitant] » et l'attribution CC BY de quran-align
visibles dans l'appli.

**Ce qui est construit** (`src/features/recitations`, route `src/app/listen.tsx`) :

1. **« Écouter »** dans la barre du lecteur : la première fois, la feuille des récitants (avec le
   premier verset de la page) ; ensuite l'écoute part de la page affichée avec le dernier récitant
   choisi (gardé sur le téléphone, `recitations.preferences.v1`).
2. **Récitants** : les six prêts seulement, jamais les trois « à confirmer » ; sceau, nom arabe, nom
   latin, « mot suivi » ; « Extrait » joue la Fatiha sans changer le choix.
3. **Barre d'écoute** (verre, à la place de la barre du lecteur) : sceau et nom (ouvrent le lecteur
   audio), verset précédent, lecture ou pause, verset suivant. Pendant « Répéter » : le bouton
   « Répéter » avec le nombre de fois, la ligne d'eau des écoutes, « À toi : redis le verset ».
4. **Mot suivi** : le mot dit dans `followNow`, les autres mots sans style (nouvel aspect `plain`) ;
   le verset entier sans minutage, avant le premier mot, pendant le silence, ou quand l'écriture
   simple compte ses mots autrement. Le lecteur garde le verset entendu à sa ligne de lecture
   (`followTarget`, comme pour la voix). La liste ne se redessine qu'au changement de mot.
5. **Lecteur audio** : une seule feuille du système, à grande hauteur, dont le contenu change sur
   place (lecteur, récitants, Répéter, téléchargements). Réglages : Répéter, Vitesse (0,75, 1, 1,25),
   Arrêter (fin de la page, de la sourate, jamais), Récitant, Téléchargements.
6. **Répéter pour mémoriser** : D102 gardé (à chaque tour du passage, chaque verset N fois de
   suite) ; la phrase de la maquette mot pour mot (« Tu entendras 2 versets, 3 fois chacun, puis le
   passage 2 fois. ») et la durée estimée par les minutages. Le silence peut être mis en pause.
7. **Téléchargements** : par récitant, les 114 sourates, leur état en mots et en pourcentage (aucun
   poids), « Tout le Coran », « Wi-Fi seulement », effacer avec confirmation, alerte de place.
8. **Hors connexion** : la bulle du lecteur (« Hors connexion. Yusuf n'est pas téléchargée pour ce
   récitant. », « Voir ») et le bandeau des téléchargements.
9. **Arrière-plan et écran verrouillé** : session audio « lecture » (`playsInSilentMode`,
   `doNotMix`, `shouldPlayInBackground`) prise au départ et rendue à la fin aux sons de l'interface ;
   plugin `expo-audio` dans `app.json` (`UIBackgroundModes: audio` vérifié par
   `npx expo config --type introspect`, le texte du micro inchangé) ; Now Playing : titre « Yusuf,
   verset 80 », le récitant, lecture et pause. Une pause venue de l'écran verrouillé, des écouteurs
   ou d'un appel est suivie par la barre.
10. **Micro (D64)** : « Réciter » arrête le récitant (et la suppression « microphone » l'arrête de
    toute façon) ; les sons de l'interface se taisent pendant la récitation (nouvelle raison
    `recitation` de la suppression). Quitter le lecteur arrête la voix.
11. **D82** : `useReader` reçoit `isReadingTimeHeld` : pendant l'écoute, le temps à l'écran n'est
    pas du temps de lecture, aucune page ne compte, le fil d'eau ne bouge pas (testé).

**Domaine** (`listening-range.ts`, règles 16 et 17 de `recitations.md`) : où l'écoute s'arrête,
la vitesse. **Données** : la session suit la durée, les pauses venues du système, les erreurs
(`offline` pour un flux, `failed` pour un fichier), la vitesse, le remplacement de la file sans
reprendre le verset ; le lecteur expo-audio gagne l'écran verrouillé ; `recitation-audio-session.ts`.
**Licences** : `assets/recitation-timings/NOTICE.txt` ajouté à `tools/licences/build.mjs`, page
régénérée (`npm run licences:build`), titres traduits dans `settings.json`.

**Le drapeau `recitations` reste fermé** (`false`, écrit dans `app.json`). Pourquoi :

- aucun son n'a été joué : le réseau de cette machine refuse everyayah.com, et personne n'a de Mac ;
  l'arrière-plan, l'écran verrouillé, le passage d'un verset au suivant téléphone verrouillé (et le
  silence de « Répéter » en arrière-plan, qu'iOS peut suspendre) ne sont essayés nulle part ;
- « Wi-Fi seulement » ne peut pas marcher : l'appli n'a aucun module qui lit le réseau, le
  téléchargement attend donc le Wi-Fi pour toujours tant que l'interrupteur est allumé (question :
  `expo-network`, MIT, module Expo, à approuver) ; le hors-connexion est déduit d'un flux ou d'un
  téléchargement qui échoue ;
- l'écran verrouillé n'a ni le sceau ni les flèches de verset en verset (limites d'expo-audio 58,
  écart 351).

**Écarts** : registre de `SKILLS.md`, 344 à 354.

**Vérifié** : `npx tsc --noEmit -p .`, `npm run lint`, `npx prettier --check .`,
`npm run licences:verify`, jest `-w 1` sur `src/features/{reader,listening,verse-sheet,recitations,settings}`,
`src/domain/audio`, `src/data/{audio,feedback}`, `src/ui`, `src/i18n` (115 suites, 1 873 tests) ;
photos web (`EXPO_PUBLIC_STATE_PREVIEW=1`, 393 × 852, `tools/listening-shots/shoot.py`) en français
clair et sombre et en arabe : lecteur en écoute, verset entier, Répéter, « À toi », hors connexion ;
récitants, lecteur audio, Répéter, téléchargements, téléchargements hors connexion.

**Pas vérifié** : rien sur un iPhone (feuille du système, menus des réglages, interrupteurs, VoiceOver,
grand texte réel, son, arrière-plan, écran verrouillé, interruptions). Sur le web, l'arabe n'est pas
en miroir partout (même limite que D99) et l'interrupteur de « Répéter » chevauche son texte en arabe.

### Finitions du 3 décembre

**Décisions du propriétaire (3 décembre 2026)** : ajouter `expo-network` ; un écran verrouillé
complet (flèches de verset en verset, sceau en pochette), en passant sur la liste de lecture
d'expo-audio s'il le faut ; traiter le risque du silence de « Répéter » téléphone verrouillé ; ouvrir
le drapeau `recitations` quand tout est fait et testé. « Tout, et déployer une fois pour de bon. »

1. **expo-network 58.0.6** (MIT, lu dans `node_modules/expo-network/LICENSE` après installation ;
   `npx expo install` en mode hors ligne, l'outil n'ayant pas pu joindre le serveur de compatibilité
   d'Expo : il a pris la plage `~58.0.5` de `bundledNativeModules.json`). Noté dans `NOTICE.txt`,
   page des licences régénérée. `src/data/network` lit le réseau (Wi-Fi ou câble, données mobiles,
   aucun ou connecté sans internet, inconnu pour un VPN ou le web, compté comme mobile).
   - **« Télécharger en Wi-Fi seulement » marche** : en données mobiles, les sourates attendent ; un
     téléchargement en cours s'arrête quand le téléphone quitte le Wi-Fi, garde sa place et reprend
     au retour du Wi-Fi. L'écran le dit : chaque ligne « En attente du Wi-Fi », et un bandeau en tête
     (« En attente du Wi-Fi », la raison, quoi faire, « Voir le réglage » qui fait venir
     l'interrupteur ; écart 359).
   - **Hors connexion est connu à l'avance** : le bandeau des téléchargements et la bulle du lecteur
     paraissent sans attendre un échec ; une sourate absente n'est même pas demandée. Un flux qui
     ne fait entendre aucune voix en 20 secondes compte comme hors de portée (iOS ne signale aucune
     erreur pour une liste de lecture).
2. **Écran verrouillé complet** (écart 351 levé, écart 358). expo-audio 58 n'offre les flèches
   qu'à sa liste de lecture (`MediaController.swift`, `supportsNextTrack`) : le lecteur est passé
   sur `createAudioPlaylist`. La liste tient le verset d'avant, le verset entendu et le suivant ; la
   session décide toujours de tout (`src/data/audio/expo-recitation-player.ts`). Quand la liste
   tourne seule, le lecteur dit « fini » et le chargement suivant du même verset le garde : le
   verset suivant part **sans blanc**, même téléphone verrouillé. « Précédent » à l'écran verrouillé
   suit la règle 5 (basmala sautée ; au premier verset, il le reprend). Pendant « Répéter », les
   flèches sont cachées. La pochette est le **sceau rendu en PNG à la construction**
   (`assets/recitations/seals/`, 600 × 600, depuis `src/ui/reciter-seal-artwork.ts`, même dessin
   que dans l'appli ; `node tools/recitation-assets/build.mjs` ; un test vérifie que chaque PNG suit
   le dessin). Les neuf récitants ont leur image : les trois à venir n'ont rien à faire.
3. **Le silence de « Répéter » est un vrai son** (règle 19) : `assets/recitations/silence.m4a`,
   10 secondes de silence numérique (1,6 Ko), mis bout à bout autant qu'il faut, un morceau
   toujours en avance. Le passage du verset au silence se fait dans la liste, sans JavaScript ;
   pendant le silence, de l'audio joue, iOS garde l'appli éveillée et le minuteur du silence (un
   `NSTimer` en arrière-plan, `RCTTiming.mm`) tombe à l'heure. Le silence se met en pause dans
   l'appli, à l'écran verrouillé et aux écouteurs, et reprend en entier. Testé par les tests du
   lecteur, de la session et du contrôleur ; **pas essayé sur un iPhone verrouillé**.
4. **Gardé** : mot suivi, Répéter, silence pour redire, vitesse, arrêt choisi, D64 (le micro arrête
   le récitant), D82 (écouter ne compte pas). Aucun fichier de `reciters.ts` restructuré.
5. **Drapeau `recitations` ouvert** (`true` dans `app.json`). Le plugin d'expo-audio et
   `UIBackgroundModes: audio` restent, vérifiés par `npx expo config --type introspect`.

**Écarts** : registre de `SKILLS.md`, 358 à 360.

**Vérifié** : `npx tsc --noEmit -p .`, `npm run lint`, `npx prettier --check .`,
`npm run licences:verify`, `node tools/recitation-assets/build.mjs --verify`, `npx expo config`
(plugin et modes d'arrière-plan), jest `-w 1` sur les dossiers touchés puis la suite complète ;
photos web (`tools/listening-shots/shoot.py --only …`) en français clair et sombre et en arabe :
téléchargements, téléchargements hors connexion, téléchargements en données mobiles, bulle hors
connexion du lecteur, « À toi ».

**Pas vérifié** : rien n'a tourné sur un iPhone ni joué de son (réseau de la machine fermé à
everyayah.com, personne n'a de Mac) : l'écran verrouillé (flèches, pochette), le passage sans blanc,
le silence téléphone verrouillé, l'arrêt d'un téléchargement au passage en données mobiles, la
lecture du réseau par expo-network sur un vrai téléphone. Un relecteur d'App Store pourrait
interroger un silence joué en arrière-plan : il fait partie de l'écoute que la personne a lancée
(une pause entre deux écoutes, commandée depuis l'écran verrouillé), pas un moyen de rester éveillé
sans raison. À essayer dans le TestFlight, téléphone verrouillé, avant tout le reste.

## D104 — Les sajdas (versets de prosternation) : quinze versets, un repère de marge « سجدة »

- **Liste** : les quinze versets du mushaf de Médine (Hafs), qui imprime quinze sajdas : 7:206, 13:15, 16:50, 17:109, 19:58, 22:18, 22:77, 25:60, 27:26, 32:15, 38:24, 41:38, 53:62, 84:21, 96:19. Module pur `src/domain/quran/sajda.ts` (`SAJDA_VERSES`, `isSajdaVerse`, `sajdasOnPage(structure, page)`) : la page vient de la table du mushaf, passée en paramètre comme pour les divisions.
- **Texte** : le signe ۩ (U+06E9) est présent dans les quinze versets de la liste, et dans aucun autre verset du texte uthmani ; aucun n'en manque. Rien n'est ajouté au texte. Le commentaire de `src/ui/quran-display.ts` parlait de 11 versets : ce chiffre compte les versets qui portent le trait U+06E4 (quinze, dont onze ont aussi le ۩) ; il est précisé.
- **Repère** : un losange d'or et le mot « سجدة » dans les trois langues, sur le fil, à la ligne où finit le verset, là où le ۩ est imprimé. Même forme que le repère de quart (composant partagé `MarginNotch`). VoiceOver : « Verset de prosternation » (fr), « Verse of prostration » (en), « آية سجدة » (ar).
- **Sommaire de l'onglet Coran** : rien ajouté.
- **Mode phonétique** : pas de repère, comme pour les quarts.
- **Écart** : le mot s'affiche aussi en arabe, où la règle D95 ne garde que le losange ; registre de `SKILLS.md`, 361.

**Vérifié** : tests du domaine (liste, page de chaque sajda, bornes), du texte (signe dans les quinze versets, données), du placement (la marge de 16:50 sur sa page, une fois la page mesurée, et aucune sur la page 1), et du composant en français, anglais et arabe.

**Pas vérifié** : aucun rendu sur iPhone ni sur Android. La largeur du mot « سجدة » dans la marge de 24 points reste à mesurer sur appareil.

## D105 — Lot 1 de l'audit de A à Z : ce qui est faux (pluriels arabes, prénom latin, barre d'état, segments, barres fantômes, mots seuls)

Le propriétaire a validé l'audit le 4 décembre 2026. Chaque point a eu un test rouge avant le code.

1. **Pluriels arabes (défaut 14).** Cause prouvée dans le code : i18next 27 choisit le suffixe avec
   `new Intl.PluralRules(langue)` (`node_modules/i18next/dist/esm/i18next.js`, `PluralResolver.getRule`) ;
   si cela échoue ou n'existe pas, il prend `dummyRule` (`un` si 1, sinon `autre`) et n'écrit rien. Hermes
   n'a pas `Intl.PluralRules` (la page « Intl APIs » de Hermes ne le liste pas : Collator, NumberFormat,
   DateTimeFormat seulement), alors que Node, où tournent les tests, l'a : c'est pourquoi les tests
   passaient et l'iPhone affichait « 26 يوم متتالٍ » (`_other`) et « 3 صفحة » (`_other`). Correction sans
   dépendance : `src/i18n/plural-rules.ts` (règles CLDR du fr, de l'en et de l'ar, comparées à
   `Intl.PluralRules` de Node sur 0 à 1100 et les millions), installé par `initI18n` seulement si le moteur
   n'a pas la classe ou n'a pas l'arabe. Tests : `src/i18n/__tests__/plural-fallback.test.ts` (sans
   `Intl.PluralRules`, 0, 1, 2, 3, 11, 26, 100 sur `streakPill`, `today.pages`, `celebration.days`,
   `celebration.daysSpoken`, `card.hizb`, `badges.count`). Sans le correctif, le test échoue avec
   exactement les textes de l'audit.
2. **Prénom latin dans une phrase arabe (défaut 15).** Le prénom est isolé par une marque FSI…PDI
   (`isolateName`, `src/ui/direction.ts`) : une première lettre latine ne donne plus sa direction à la
   ligne arabe. Le nom lu par VoiceOver reste sans marques. Test : `friends-chip.test.tsx`.
3. **Barre d'état.** La nuit, l'accueil : le code est juste (`living-home.tsx` demande `light` quand
   l'apparence du ciel est sombre, testé dans `home-screen.test.tsx`). Le défaut vu sur la capture vient
   peut-être de la capture du simulateur ; **à confirmer sur un iPhone à 22 h**. La khatma terminée : le
   code était faux, l'écran ne demandait aucun style, la barre suivait le téléphone (sombre sur le violet,
   1,9:1). Elle demande maintenant `light` (surface `celebration`, option `statusBarStyle` de la route
   `khatma-complete`). Écart 363.
4. **« À mon ryth… ».** Le contrôle segmenté du système donne la même largeur à chaque segment. Nouvelle
   option `fit="content"` : segments à la largeur de leurs mots, police inchangée. Écart 362. Au-delà de
   1,3 de taille de texte, la page garde ses boutons deux par deux.
5. **Deux barres fantômes (page 2 en arabe).** Ce sont les pièces de la pastille du mot récité : elles sont
   placées avec `left: 0` et des coordonnées physiques, mais l'interface arabe échange `left` et `start`
   et la ligne du verset est elle-même `rtl` : les pièces s'accrochaient à droite, leurs bouts arrondis
   inversés. La pastille est dans une voie `direction: 'ltr'`. Cause déduite du code, **non vue sur
   iPhone** : à confirmer avec `intro-02-ar-clair.png` refaite.
6. **Mots seuls à la ligne.** Espaces insécables sur les fins de texte (« jardin t’attend », « sur une
   terre nue », « arrosé aujourd’hui », « sans eau » et leurs équivalents en et ar) et sur la fin des titres
   de la présentation (« il se dessèche. », « un nouveau jardin. », « l’appli te suit. », « pour le faire
   revivre. », « il a soif. »). Aucun mot changé. Non traités ici : « pages du / jour » (barre du lecteur,
   lot 3) et « Temps de / lecture » (profil, lot 4).

**Vérifié** : voir le rapport de fin de mission. **Pas vérifié** : tout ce qui est dit « à confirmer »
plus haut, sur un iPhone.

## D106 — Le socle de l'audit A à Z : les couleurs, un seul noir chaud, les listes, les interrupteurs, les voiles, la rosace, les titres arabes

Lot 2 de l'audit A à Z du 3 décembre 2026 (`/home/claude/gen/audit-az/` : `couleurs.md`, `plan.md`,
`audit.md`), validé par le propriétaire le 4 décembre 2026 (« Oui, tout » ; rosace redessinée
pleine, à sa place ; un seul noir chaud ; titres arabes en Amiri Bold).

1. **Les couleurs de `couleurs.md`** dans `colorRoles` : `inset` #EBE5D5, `ink2` #4B5650 (6,7:1),
   `ink3` devient le troisième niveau de mots lisible (#626B65, 4,8:1 sur la page, 5,4:1 sur une
   carte ; jamais sur `inset`), le nouveau rôle `inkFaint` reprend l'ancien `ink3` pour les glyphes
   seuls (chevrons, fil sec), le nouveau rôle `goldOnSky` (#6E4A12, 5,4:1 sur le couchant) pour l'or
   sur un ciel. Cinq teintes de proches prises au jardin : feuille, eau, argile, figue, crépuscule.
   Contraste élevé : `ink3` et `inkFaint` montent d'un cran ; `ink2` de nuit se réchauffe (#D3CCBD).
   60 rôles. Les six alias d'avatar dépréciés disparaissent (garde des jetons : 62 alias → 56).
2. **Un seul noir chaud la nuit** : page #171512, papier #1D1A16, carte #24211C, champ #2E2A24 ;
   `ink2` #B5AEA0, `ink3` #9A9386, `actionInk` #86D2AC, `actionTonal` #1F382D. La page du lecteur
   finit sur le papier.
3. **Listes sur le papier** (apparence « jardin ») : titres de groupe, valeurs et sous-titres en
   `ink2`, notes en `ink3`, chevrons en `inkFaint`, au lieu des gris du système (3,3:1). Les valeurs
   vertes des menus restent pour le lot 6 (« valeurs à l'encre »).
4. **Interrupteurs** au vert de l'appli (`action`) : `iosSwitchColorName` disparaît.
5. **Voiles** (`EdgeVeil`) sous la barre d'onglets (Coran, Profil) et sous la barre du lecteur ;
   Proches attend son lot 5 (fond papier).
6. **La rosace** de « Reconnaître » redessinée pleine (`tools/tab-icons/rosette.py`).
7. **Titres arabes** en Amiri Bold, un cran plus grands (`arabicTitleStyles`, `AppText`).
8. **Ciels en sombre** : fondus dans la page sur 150 points (`skyFadeLength`) : le Profil dès que
   son ciel est sombre, l'accueil quand le mode sombre assombrit un ciel de jour (`pageFoot`).

Écarts au registre (`docs/design/SKILLS.md`) : 364 à 367. Ce qui reste à voir sur un iPhone : le
voile au repos (la dernière ligne doit rester lisible), les interrupteurs teintés, la rosace à 28
points dans la barre, les titres arabes à toutes les tailles de texte, les ciels de nuit et de jour
en sombre.

## D107 — Lot 3 de l'audit A à Z : l'accueil et le lecteur (le ciel à sa place, une barre sur deux lignes, l'écriture simple, un seul nom pour lire)

Lot 3 de l'audit A à Z du 3 décembre 2026 (`/home/claude/gen/audit-az/` : `plan.md`, `audit.md`,
`questions.md`, maquettes `avant-apres/01-accueil.jpg`, `02-accueil-arabe.jpg`, `03-lecteur.jpg`),
validé par le propriétaire le 4 décembre 2026 (« Oui, tout » ; question 5 : « Reprendre page N »
partout ; question 6 : l'écriture simple une taille en dessous, justifiée).

1. **Le soleil et la lune dans le ciel** (défauts 17 et 18) : au bout de la ligne des proches, sur
   son milieu, à 59 points du bord de fin ; sous l'en-tête quand la ligne ne leur laisse pas la
   place, ou sans ligne. En arabe, à gauche, au bout libre de la ligne. Leur lumière suit l'heure,
   plus leur place (`homeSkyBodyCentre`, `SkyLights centre`). Le voile du titre est calculé pour
   cette place (`mockupSunCentre`).
2. **La ligne des proches en pastille de verre** (défaut 20) : 36 points dans une ligne de 44,
   le verre du ciel de l'heure (`chipVeil`).
3. **Le débord du jardin** (défaut 19) : déjà franc depuis D90 (les pointes de l'île dépassent
   chaque bord de 75 à 83 points, 19 à 21 % de la largeur, sur l'iPhone de l'audit comme sur le
   web ; la maquette : 66). Mesuré sur la capture iPhone du 3 décembre (la coupe de la dalle, à
   gauche, fait 110 points) ; un test le garde désormais (au moins 15 % de chaque côté). Rien n'a
   été changé dans le cadrage.
4. **La barre du lecteur** (défaut 24) : l'anneau, « 3 sur 5 », « pages » sur une ligne, Écouter et
   Réciter ; VoiceOver dit la phrase entière, avec le pluriel arabe (« سقي اليوم: 3 صفحات من 5 »).
5. **L'écriture simple** (défauts 25 et 26) : 23,5 points sur 52 au lieu de 26 sur 56, justifiée
   comme avant ; le signe de fin de verset est celui de l'uthmani, dessiné par Amiri Quran
   (`VERSE_MARK_FONT_FAMILY`) ; les crochets ornés disparaissent (`simpleVerseMark`).
6. **Un seul nom pour lire** (défaut 23) : le bouton de l'accueil et celui de la terre sèche disent
   « Reprendre page N », les mots du bouton de Coran (`home.actions.resume` = `reader.contents.resume.action`,
   test `one-name-to-read`), dans tous les états ; l'indice VoiceOver dit la sourate (« Ouvre
   Al-Baqarah »). Les clés `today.resume`, `today.start` et `actions.continue` de l'accueil,
   devenues inutiles, sont retirées. Le lecteur n'avait pas de bouton « Lire et arroser ».
   « Reprendre page 245 » est plus large que « Lire et arroser » : là où « 3 pages sur 5 » se
   couperait sur deux lignes à côté du bouton, la lecture du jour passe au-dessus, le bouton en
   pleine largeur, comme au grand texte (mesuré à l'écran, `home-today-value`).

Écarts au registre (`docs/design/SKILLS.md`) : 384 à 390. Hors de ce lot : le Profil (« Lire et
arroser », lot 4) et les widgets disent encore l'ancien nom. À voir sur un iPhone : la place du
soleil et de la lune à côté de la pastille (la largeur réelle de la ligne), la pastille de verre
sur chaque ciel, la barre du lecteur au grand texte, les blancs de l'écriture simple justifiée.

## D108 — Lot 4 de l'audit A à Z : Coran et Profil

Lot 4 de l'audit A à Z du 3 décembre 2026 (`/home/claude/gen/audit-az/` : `plan.md`, `audit.md`,
défauts 51 à 60), maquettes `avant-apres/04-coran.jpg` et `05-profil.jpg` validées par le
propriétaire le 4 décembre 2026 (« Oui, tout »).

**Coran**

1. **La carte « Reprendre » resserrée** : le nom de la sourate en `title2`, sous lui le seul repère
   de marge passé (« ¼ du hizb 25 »), la première ligne, puis « Reprendre page 245 ». « Reprendre la
   lecture » et « Page 245 » disparaissent : le bouton dit déjà les deux (audit 54 ; « Reprendre
   page N » est le seul nom du bouton, question 5). Clés `contents.resume.eyebrow`, `where` et
   `whereSpoken` retirées.
2. **Les raccourcis en lignes avec leur état** (`ShortcutTile`) : 60 points, symbole à l'encre sans
   pavé, mot puis état dessous (« Al-Mulk, étape 3 sur 5 », déjà branché). Les teintes `action` et
   `water` dessinent à l'encre ; `gold` garde son lavis jusqu'au lot 5 (écart 369).
3. **Cinq sourates visibles au lieu de deux et demie** (audit 51) : la carte et les raccourcis
   rendent 120 points à la liste.
4. « Pour un défunt » reste où il est : le lot 5 le déplace dans Proches, sous « Ensemble »
   (question 3). `src/app/(tabs)/quran.tsx` n'est pas touché.

**Profil**

5. **Les colonnes d'eau sur toute la largeur** (`BarChart`, apparence `columns`) : chaque jour prend
   sa part de la largeur, 30 points au plus, 94 de haut, tête ronde et pied presque carré sur un
   filet ; le meilleur jour allumé et nimbé, aujourd'hui allumé, les autres plus pâles. Les lettres
   des jours passent en `ink3` (4,8:1 au lieu de 3,3:1, audit 60).
6. **Le meilleur jour à côté du chiffre** : « Meilleur jour » puis « lundi, 54 420 » au bout de la
   ligne du grand chiffre (« 23 nov. » sur un mois, « novembre » sur tout l'historique) ; VoiceOver
   entend la phrase entière avec la date complète.
7. **Les quatre chiffres alignés** : chacun part du haut ; le temps de lecture s'y écrit en minutes
   entières, « 44 / Minutes », au lieu de « 44 min / Temps de / lecture » sur trois lignes (audit
   57). Le grand chiffre, quand on le choisit, garde « 1 h 35 min ». VoiceOver dit toujours « Temps
   de lecture, 1 heure 35 minutes ».

Écarts au registre (`docs/design/SKILLS.md`) : 368 et 369. Ce qui reste à voir sur un iPhone : les
deux raccourcis côte à côte jusqu'au lot 5 (l'état de « Mémoriser » tient sur deux lignes à cette
largeur), les colonnes et le meilleur jour au plus grand texte, l'arabe en miroir.

## D109 — Lot 5 de l'audit A à Z : Proches, jardin d'un proche, Mes jardins, « Pour un défunt » sous « Ensemble »

Lot 5 de l'audit A à Z du 3 décembre 2026 (`/home/claude/gen/audit-az/` : `plan.md`, `audit.md`,
défauts 39 à 49 et 61 à 63, `construct.md`), planches `avant-apres/07-proches.jpg`,
`08-jardin-proche.jpg` et `10-mes-jardins.jpg` validées par le propriétaire le 4 décembre 2026
(« Oui, tout »), et sa décision sur la question 3 : « Pour un défunt » va dans Proches, sous
« Ensemble ».

**Proches**

1. **La demande réduite** (audit 39) : plus de titre « Demandes », une carte serrée, pastille de 36,
   « Accepter » et « Refuser » en capsules compactes de 44 points côte à côte. Elle reste en haut.
2. **Deux lignes pleines par carte** (audit 40) : « Hizb 42 sur 60 » puis « Arrosé aujourd'hui »
   ou « 6 jours sans eau » (`cardLines`, clés `row.hizbLine`, `todayLine`, `yesterdayLine`,
   `neverLine`). VoiceOver garde une seule phrase.
3. **Les ciels du soir en sombre** (audit 41) : `backdropGradients.friendWatered` et
   `friendThirsty` prennent en sombre les ciels de la planche ; la carte suit l'apparence du
   téléphone, ses mots deviennent clairs (au moins 7:1 sur chaque arrêt, testé).
4. **Le fond papier** (audit 42) : toutes les pages de l'onglet sont sur `canvas`, comme Coran et
   Profil ; la barre de navigation de l'onglet aussi.
5. **Le voile sous la barre d'onglets** (audit 43, D106) : `FriendsPage isUnderTabBar` pose
   l'`EdgeVeil` du papier.
6. **« Ensemble »** remplace « Groupes » : les groupes, « Créer un groupe », puis ce que la route
   ajoute (`together`), aujourd'hui la khatma pour un défunt, demain les défis (D101).

**Jardin d'un proche**

7. **Le prénom en titre** (audit 45) : grand titre en Fraunces au bord de tête, « Exemple » à côté,
   la ligne du jardin dessous, dite comme sur la carte : « Hizb 42 sur 60, arrosé depuis 21 jours »
   (au lieu de « 42 hizb sur 60 » ; clé `friend.hizbOutOf` retirée). La barre n'a plus de titre.
8. **Le retour** (audit 44) : le bouton retour du système était bien là quand on vient de la liste ;
   la capture n'en avait pas parce que le contrôle des écrans ouvrait la page seule dans la pile de
   l'onglet (expo-router n'y met la liste qu'avec `withAnchor`). Le lanceur du contrôle pousse
   désormais la page avec `withAnchor` (`src/features/screen-check/launcher.tsx`).
9. **Le jardin entier** (audit 46) : cadrage `island` au lieu de `close` (`friendGardenLiving`).
10. **La feuille à poignée** : une poignée de 44 points en haut de la carte, qui fait monter la carte
    ou la redescend (écart 370).
11. **Plus de texte fantôme sous la barre** (audit 47) : un voile du pied du ciel, de la hauteur de
    la barre seulement, pour ne jamais voiler la carte au repos (`EdgeVeil`, nouvelle option
    `height`).

**Mes jardins**

12. **Le chemin en fil d'eau** : `PathThread` (nouvelle pièce de `src/ui`) dessine à côté de chaque
    jardin son nœud (étoile d'or, perle d'eau, petit anneau) et les moitiés du canal qui le relient
    aux autres ; `pathMarksOf` (`src/features/gardens/garden-path.ts`) dit lesquelles. Or entre les
    khatmas finies, or puis eau jusqu'au jardin en cours, canal vide ensuite. Décoration : VoiceOver
    ne l'entend pas, les mots disent tout.
13. **Les jardins à venir en lignes** : 56 points, le ciel de leur heure en pastille, « Jardin 3 »,
    « Après ta deuxième khatma », un cadenas ; leur nom reste secret (D46). Le cadenas revient avec
    la planche validée (la v3 n'en avait pas : la brume le remplaçait). Libellé VoiceOver
    `card.secretLabel` ; `card.mistLabel` retiré. Les images de brume
    (`assets/images/garden/mist/`) ne sont plus utilisées ; elles restent dans le dépôt.
14. **« Partager » dans la carte** (audit 62) : un rond de 44 points au coin de la carte, élément à
    part pour VoiceOver. **Le jardin en cours** dit « Jardin 2 · en cours » (`card.levelCurrent`).
15. **Les sept jardins sur un écran** (audit 63) : cartes de 128 points (au lieu de 176), lignes de
    56 (`pieceSizes.gardenPath`).

**« Pour un défunt »**

16. L'entrée quitte l'onglet Coran (`src/app/(tabs)/quran.tsx` ne passe plus `memorialShortcut` ni
    `memorialSection`) et vient dans Proches, sous « Ensemble » (`MemorialTogether`) : une rangée
    « Pour un défunt », symbole à l'encre, avec « Fatima, 12 juz sur 30 » quand une khatma est en
    cours ; elle ouvre cette khatma, ou la présentation avant la première. Les autres khatmas
    suivent, chacune ouvre la sienne. L'accueil n'avait pas d'accès au défunt : rien à garder.
    `MemorialEntry` disparaît ; `MemorialShortcut` reste exporté, à l'encre et sans lavis d'or, pour
    le seul test de `ContentsScreen` (dossier `reader`, hors de ce lot) : à retirer avec la place
    `memorialShortcut` de `ContentsScreen`. La teinte `gold` de `ShortcutTile` et
    `pieceSizes.shortcutGoldWash` sont retirées (fin de l'écart 369).

Écarts au registre (`docs/design/SKILLS.md`) : 370 à 376. À voir sur un iPhone : la poignée et le
défilement de la carte, le cadrage du jardin entier entre le titre et la carte, le voile sous la
barre d'onglets du jardin d'un proche, les sept jardins sur un écran au plus grand texte, l'arabe en
miroir. Question au propriétaire : comment commencer une deuxième khatma pour un défunt quand une
est en cours (le raccourci de Coran le permettait).

## D110 — Lot 6 de l'audit A à Z : Réglages, khatma terminée, présentation, aperçu des notifications

Lot 6 de l'audit A à Z du 3 décembre 2026 (`/home/claude/gen/audit-az/` : `plan.md`, `audit.md`,
planches `06-reglages`, `09-khatma`, `11-presentation`), maquettes validées par le propriétaire le
4 décembre 2026 (« Oui, tout »).

1. **Réglages, cinq groupes nommés par usage** : Compte, Lecture (pages par jour et phonétique),
   Rappels (une ligne « Notifications » qui dit ce que feront les rappels : « Chaque soir à
   20:30 »), Affichage (langue et apparence), Toi (« Je suis » et sa note). Puis Sons et
   vibrations, la sauvegarde, « Revoir la présentation » avec « Mentions et licences » (un groupe
   de deux lignes au lieu de deux groupes d'une), la version. Défauts 66 à 70.
2. **Les valeurs à l'encre** : sur le papier d'une liste « jardin », le bouton de menu du système
   est teinté d'`ink2` ; le vert ne dit plus que « agir » (interrupteurs, boutons, heures à toucher).
3. **La phonétique en un seul choix**, les quatre du panneau « Affichage » du lecteur (D91) :
   « Aucune », « Au toucher », « Sous chaque verset », « Phonétique seule ». L'interrupteur des
   couleurs et la phrase du propriétaire (D58) suivent tant que la phonétique est montrée.
   `settings/phonetic-choice.ts` reprend la correspondance de `reader/display-panel.tsx`, que ce lot
   ne touche pas : à réunir quand le lecteur sera rouvert.
4. **Khatma terminée** : « Partager » dans le verre de nuit de la croix, mot et symbole clairs
   (`GlassRoundButton` prend un `title` et devient capsule) ; l'invocation en `goldOnSky` ;
   l'image du jardin suivant à 64 points (`pieceSizes.khatmaNextPicture`), le détail en note de
   bas de page : la carte tient sur deux lignes, sans mot seul. Défauts 36 à 38.
5. **Présentation** : le choix pris (moment du rappel, et durée au plus grand texte) en vert
   tonal, anneau vert et coche (`ChoiceButton` ton `tonal`, ancien `outline`) : la règle « un seul
   vert par page, le bouton » de D81 cède à la maquette validée. La nuit, les quatre ciels du jour
   deviennent une seule nuit (`introNightSkies`, celle de la maquette `intro-04` sombre) ; les deux
   aubes gardent la leur, les ciels des widgets (soif, cendre) ne changent pas. Le jardin des pages
   de l'histoire descend jusqu'à 40 points au-dessus des mots (`gardenAboveCopy`), la basmala de la
   page 1 reste où elle était (`gardenSlotTop`). Contrastes de nuit remesurés : nom 16,7, ligne
   récitée 13,7, titre 10,2 à 10,5, phrase 7,8 à 8,1, indication 9,9 à 10,3 (`story-skies.test.ts`).
   Textes et ordre des pages (D81) et segments de la page 11 (D105) inchangés. Défauts 2, 4, 5.
6. **Aperçu des notifications** : le titre passe à la ligne au lieu d'être coupé. Défaut 71.

Écarts au registre (`docs/design/SKILLS.md`) : 377 à 383. Ce qui reste à voir sur un iPhone : la
teinte des menus (valeur et flèches), la forme des groupes d'une ligne (écart 378), le bouton
« Partager » en capsule sur le couchant, la carte du jardin suivant au plus grand texte, les ciels
de nuit de la présentation et le jardin abaissé sur l'iPhone SE.

**Finitions** (4 décembre 2026, après la fusion des six lots de l'audit A à Z) :

1. **« Commencer page 1 »** (décision du propriétaire) : tant que la personne n'a lu aucune page et
   n'a pas ouvert le lecteur, le bouton de lecture dit « Commencer page 1 » (en « Start on page 1 »,
   ar « ابدأ من الصفحة 1 », « ابدئي » à une femme). Ensuite, partout, « Reprendre page N » (D107),
   dans le jardin sec aussi. L'accueil, la carte « Reprendre » de l'onglet Coran (avec son nom parlé
   « Commencer Al-Fatiha, page 1 ») et le bouton des marque-pages vides suivent le même fait :
   `hasStartedReading` (`reader/resume-page.ts`), qui est celui du modèle de l'accueil
   (`HomeReading.hasStarted`) : une page lue dans la khatma en cours, ou le lecteur déjà ouvert.
2. **Le Profil et les widgets** disent le même nom : « Lire et arroser » (`home.actions.read`),
   « Lire une page », « Lire », « Continuer » disparaissent des trois langues. Un widget connaît la
   page (le même modèle que l'accueil) : « Reprendre page N » ou « Commencer page 1 », quel que soit
   le jour (terre sèche, objectif atteint compris). Le Swift se régénère avec `npm run widgets:build`
   (rien n'a changé dans `targets/` : les mots sont dans le fichier de données du widget). Le bouton
   plus long (« Reprendre page 245 ») n'est pas mesuré dans un vrai widget moyen ou grand.
3. **Le reste de « Pour un défunt » dans le lecteur** : `MemorialShortcut`, les créneaux
   `memorialShortcut` et `memorialSection` de `ContentsScreen` (plus rien ne les utilisait : vérifié
   par recherche dans `src/`), leur test et la clé de texte `entry.shortcut` sont retirés.
4. **Le panneau « Affichage » du lecteur** emploie `settings/phonetic-choice.ts`
   (`PHONETIC_CHOICES`, `phoneticChoiceOf`, `settingsOfPhoneticChoice`) : une seule correspondance
   pour les deux endroits. Même comportement ; un test garde l'absence de copie.
5. **Chiffres arabes mêlés** : « الخطوة 3 من ٥ » devient « الخطوة 3 من 5 » (chiffres latins, D95), et
   « عند ٨٠٪ » devient « عند 80٪ » (le signe « ٪ » reste celui de l'appli). Seuls textes de
   `locales/ar` concernés : les quatre de `memorize.json`. « الفاتحة · ١ » (onboarding) est une
   marque de verset du mushaf dans un aperçu : gardée. Un test refuse désormais tout chiffre
   arabe-indien dans les textes arabes, hors cette marque.
6. **Plusieurs khatmas pour un défunt** (décision du propriétaire) : le domaine le permet déjà.
   `createMemorialKhatma` ne limite pas leur nombre, chacune a son identifiant et son code
   d'invitation, `MemorialStore.create` ajoute à la liste du téléphone, et un test les fait vivre
   côte à côte, relues après un redémarrage, sans que les parts de l'une touchent l'autre. Il ne
   manquait que l'entrée : sous « Ensemble », une ligne par khatma en cours (« Fatima, 12 juz sur
   30 »), puis les khatmas terminées, puis « + Nouvelle khatma pour un défunt », qui ouvre la
   présentation avant la première et la création (`/memorial/new`) ensuite. Réponse à la question
   du lot 5. Le premier libellé, « Pour un défunt », est remplacé par celui-ci, dit pareil avant la
   première khatma.
7. **Le temps de lecture du Profil** : le test de parcours acceptait « min » ou « Minutes ». Le profil
   écrit en vrai « 3 » seul dans la valeur, « Minutes » dessous, et dit « Temps de lecture, 3
   minutes » à VoiceOver : le test exige cette forme.

Écarts au registre (`docs/design/SKILLS.md`) : 391 à 393. Ce qui reste à voir sur un iPhone : la
ligne « + Nouvelle khatma » dans la carte « Ensemble », « Reprendre page N » dans les widgets moyen
et grand, « Commencer page 1 » sur l'accueil au plus grand texte et en arabe.

## D111 — « L'eau d'abord », le jardin : l'eau dès la première page, le plan d'or qui reste, l'île entière, les premiers moments

Partie A de la recommandation « Le premier jour et la première semaine »
(`/home/claude/gen/premier-contact/premier-jour/` : `recommandation.md`, `questions.md`, planches
`avant-apres/`, prototype `proto/`), maquettes validées par le propriétaire le 5 décembre 2026
(« Oui, on construit »). Cette décision couvre le jardin en 3D, ses images fixes et les moments de
l'accueil ; les mots, le ciel et les à-côtés sont dans D112. Aucune règle du domaine ne change :
un élément par hizb, grandi page après page ; l'eau est « à sec » tant que le hizb 1 n'est pas
fini ; un jardin sèche après le premier hizb. Seul change ce que l'on montre.

1. **L'eau dès la première page.** La première page remplit le bassin ; chacune des dix suivantes
   fait avancer l'eau d'un dixième le long des quatre bras ; à la onzième l'eau touche les quatre
   bouts (`garden3d/first-water.ts`, `firstWaterOf`, `reachOfGrowth`). L'eau est dessinée dans sa
   couleur d'eau, jamais dans celle d'un lit à sec, et révélée depuis le bassin par un rayon dans
   son propre shader (`living-three.ts`, `uWaterReach`) : une distance et un mélange par pixel,
   aucune texture, rien de reconstruit. Au-delà du rayon, l'eau montre la terre creusée ; les bords
   de pierre sont posés juste devant l'eau (0,5 m), les mêmes sur les quatre bras, sans le « pop »
   morceau par morceau d'avant ; le reste du lit reste tracé en terre creusée dès la première page.
   À la fin du hizb, l'étape reprend les canaux tels quels, sans couture.
2. **Le plan d'or reste sur ce qui n'a pas encore poussé**, tracé par tracé (`earth-plan.ts`,
   `earthPlanShown`) : les quatre parterres jusqu'à la fin de leur hizb (3, 4, 6 et 8 ; un test lit
   le modèle livré), les deux cercles du bassin jusqu'à la goutte de la première page. Un tracé
   s'efface en 0,4 s quand la chose est là. Le trait est plus fin et plein (il était pâle de jour),
   sa lueur un peu plus large ; tout le plan tient en deux dessins au lieu de douze. À la première
   eau, à un hizb terminé et au premier objectif, une vague de lumière le parcourt depuis le bassin
   (1,3 s) et blanchit le trait là où elle passe. Le plan par tracé ne vaut que pour le premier
   jardin (niveau 1), dont les parterres sont là où le plan les dessine ; les jardins des autres
   niveaux gardent le plan du premier jour seulement.
3. **La terre fonce autour de l'eau**, sur 1,1 m, aussi loin que l'eau est venue. C'est le shader de
   la terre qui le dessine (`look-three.ts`, `LOOK_EARTH`), pas un disque posé dessus comme le
   proposait la recommandation : ni dessin en plus, ni transparence à trier, ni scintillement entre
   deux surfaces proches, et la terre garde sa texture. Le dallage du hizb 2 recouvre ensuite cette
   bande.
4. **L'anneau de lumière attend sur le bassin au jour 1**, avant de lire, là où tombera la première
   goutte, et sur le jeune jardin laissé sans lecture. **Cela lève un point de D90**, qui l'avait
   retiré du premier jour. Pas de pousse au centre : au centre il y aura le bassin.
5. **Le cadrage** (décision du propriétaire) : l'île ENTIÈRE, bien droite, tant que rien n'a poussé ;
   le cadrage rapproché et débordant de D90 revient au premier parterre fini (hizb 3). **Cela lève
   un second point de D90** (le cadrage rapproché toujours). Le seuil est lu dans le catalogue (le
   premier élément qui n'est ni les canaux ni le dallage), comme la règle du jeune jardin de D112.
   Le passage de l'un à l'autre se fait **quand l'accueil n'est pas regardé** : au retour du lecteur
   le jardin est trouvé dans son nouveau cadre (son image fixe y est posée d'abord, la 3D la
   remplace sans saut), et rien ne bouge pour personne (skill `animate` › 1 : ne pas animer ce que
   personne ne regarde ; `apple-design` § 14 : éviter les grands fonds qui bougent). S'il change
   sous les yeux (un journal qui arrive d'un autre téléphone), le cadre glisse en 0,8 s sur la
   courbe aller-retour, celle du retour de « Contempler » ; d'un coup avec « Réduire les
   animations ».
6. **Le jardin revient à son angle de repos** quand on revient sur l'onglet ou dans l'appli, jamais
   pendant qu'on le regarde : un glissé du doigt le tournait et rien ne le ramenait (la dalle
   coupée de la capture du propriétaire). Au retour dans l'appli il glisse (`settleTo`, qu'un doigt
   arrête) ; au retour sur l'onglet il est déjà au repos, puisque son image fixe, au repos, est
   montrée d'abord ; d'un coup avec « Réduire les animations ». Un jardin contemplé continue de
   tourner ; le jardin d'un proche n'est pas concerné.
7. **L'eau du jour** : calme le matin (plus pâle, sans reflets), vive dès la première page du jour,
   ses reflets à l'or du fil une fois l'objectif atteint, jusqu'au lendemain (`waterMoodOf`). Elle
   se réveille quand la goutte la touche. Présentation seulement.
8. **« La première eau »**, au retour du lecteur après la toute première page, une seule fois dans la
   vie du jardin : le moment existant (caméra 0,8 s, goutte, croissance 1,1 s, pause, retour 0,6 s :
   4,3 s), où la goutte remplit le bassin ; à l'impact, le son d'eau `splash` et sa vibration
   légère sur la même image, l'onde, la vague sur le plan ; au retour de la caméra, le mot sur
   verre « La première eau de ton jardin », deux secondes. Un toucher et tout prend sa valeur
   finale (règle existante). Avec « Réduire les animations » : ni glisse, ni chute, ni onde ; 0,6 s
   après le retour l'eau arrive en fondu de 0,3 s avec son son et sa vibration (D48), puis le mot.
   VoiceOver l'entend dès le retour, avec l'état de la lecture. Jusqu'à la goutte, le haut de
   l'écran garde les mots de la terre nue (il disait « Hizb 1 : 0 page sur 11 » pendant ce temps).
   Les pages suivantes gardent le moment validé et « Une goutte pour les canaux ».
9. **Le premier objectif du jour atteint**, la première fois seulement : le mot sur verre « Rien de
   plus n'est demandé aujourd'hui », deux secondes, et une vibration « réussite » sans son (nouvel
   événement `goal`), une demi-seconde après la goutte, quand le fil du jour est devenu or. Si la
   toute première page atteint l'objectif, les deux mots se suivent, l'eau d'abord.
10. **Un hizb terminé** : au retour, la goutte tombe, l'élément s'achève (pour le hizb 1 : l'eau
    touche les quatre bouts, les bords de pierre se ferment, l'onde part du bassin), avec le son et
    la vibration « célébration », qui existaient et n'étaient joués ni ici ni pour aucun hizb. La
    feuille validée ne monte qu'après le moment (0,3 s après le retour de la caméra ; 1,5 s après
    le retour avec « Réduire les animations » ; 3 s au plus si le jardin 3D ne peut pas jouer) :
    elle le cachait.
11. **Un sol moins flou** : un grain de deux tailles calculé dans le shader de la terre (points
    fins de 4 cm, mottes de 12 cm), quelques pour cent de variation, effacé là où il serait plus
    fin qu'un pixel. Aucune texture, aucun modèle. À juger sur iPhone ; le vrai sol (B3) reste à
    maquetter.
12. **Les images fixes** : dix images de la première eau (`assets/images/garden/level-1/first-water/`,
    `tools/garden-pictures/water-steps.py`), tirées des images livrées (les canaux et leur eau)
    par la distance de chaque pixel à la fontaine, sans dessin à la main. L'image de repli les pose
    sur la terre nue à la place de la petite croix grise ; les widgets les reçoivent à la place de
    l'eau, sans changement du code Swift. 186 Ko en tout.
13. **L'eau qui revient** : quand un jeune jardin laissé sans lecture retrouve son eau, le lit reste
    à sec jusqu'à la goutte du retour, puis l'eau repart du bassin vers les bouts (1,1 s) avec le
    son d'eau. Réservé au jeune jardin : un jardin riche a d'autres eaux (fontaine, sources) que ce
    retour n'a pas été vérifié sur elles.
14. **Pour le contrôle des écrans** : quatre histoires de plus dans l'aperçu des états (première
    page, six pages, hizb 1 terminé, jeune jardin laissé quatre jours) et cinq états photographiés
    de jour et de nuit (`tools/ci/screens.py`, `-screenCheckSeed day-one`, `first-page`,
    `six-pages`, `first-hizb`, `young-left`). `tools/garden-3d/home.py` dessine le jardin de
    l'accueil avec ce qui pousse, hors téléphone, pour le regarder à côté des maquettes.

Coût : un rayon et un mélange par pixel d'eau ; sur la terre, deux bruits et, seulement quand
l'eau est là, quatre distances à une boîte ; rien n'est calculé à chaque image quand rien ne bouge
(les fondus, la vague et le retour de l'eau s'arrêtent d'eux-mêmes ; avec « Réduire les
animations » la boucle ne tourne pas). Le plan passe de douze dessins à deux.

Écarts au registre (`docs/design/SKILLS.md`) : 395 à 400. Ce qui reste à voir sur un iPhone : la
fluidité de la révélation de l'eau sur l'iPhone X, le grain du sol de près et en tournant, le dosage
des reflets d'or, le son d'eau et les deux vibrations dans la main, le cadre qui change au hizb 3,
le retour à l'angle de repos, VoiceOver sur le moment. Les deux phrases nouvelles en anglais et en
arabe sont à relire.

## D112 — « L'eau d'abord », les mots, le ciel et les à-côtés (premier jour et première semaine)

Maquette validée par le propriétaire le 5 décembre 2026 (`/home/claude/gen/premier-contact/premier-jour/`,
partie A : « Oui, on construit »). Cette décision couvre les mots, le ciel et les à-côtés ; le jardin
3D (l'eau qui avance, le plan d'or, le moment de la première eau) est un autre chantier.

1. **Le titre pendant le hizb 1** : « L'eau avance » (« The water advances », « الماء يتقدّم ») remplace
   « Les canaux se creusent » (clé `home:growing.waterAdvances`). Le compte exact reste dessous,
   pluriels arabes compris. Seul le titre du hizb 1 change : `garden:growing.channels` reste pour les
   autres endroits qui nomment l'élément.
2. **Le jeune jardin laissé sans lecture** : tant que le jardin n'a aucune plante, c'est-à-dire
   avant le hizb 3 terminé (`young-garden.ts` : le premier hizb dont l'élément n'est ni les canaux ni
   le dallage, lu dans le catalogue), le ciel reste celui de l'heure, la ligne au-dessus du titre est
   le soleil ou la date (pas de « 4 jours sans eau »), le titre est « L'eau t'attend » puis « Une page
   suffit pour que l'eau revienne », pas de pastille. VoiceOver lit « Jeune jardin, 1 hizb sur 60,
   l'eau est à sec » (clé `garden:scene.label.young`, `GardenView3D` prend un `label`). **La règle du
   domaine ne change pas** : la mise en page reste `thirsty`, l'eau est à sec, les rappels et les
   widgets ne bougent pas. Dès qu'une plante existe, tout reste comme avant. En arabe, « الماء ينتظرك »
   a sa forme au féminin (`waiting.title_female`).
3. **La pastille** : « Premier jour » reste toute la journée de la première lecture (nouveau fait du
   modèle : `isFirstReadingDay`, aucun jour arrosé avant aujourd'hui, toutes khatmas) ; son signe d'eau
   est éteint avant la première page et s'allume ensuite ; « N jours de suite » à partir de deux jours.
   « 1 jour de suite » n'est plus jamais écrit : une série de un qui n'est pas le premier jour (le
   lendemain matin, ou le retour après une pause) n'affiche aucune pastille.
4. **Pas de proches de démonstration sur l'accueil** : `useNeighbourGardens` rend une ligne vide tant
   que le client social est la démonstration (`isDemonstration`). Les exemples restent dans l'onglet
   Proches, où ils portent leur étiquette. Sans ligne de proches, le soleil descend déjà sous
   l'en-tête (`sky-place.ts` n'a pas changé ; un test garde qu'il ne touche jamais la pastille).
5. **Le grain du ciel gris** : le ciel de sécheresse garde 35 % du grain du ciel bleu
   (`droughtSkies.*.grain`). Le grain est fait pour cacher les bandes d'un dégradé bleu ; sur un gris
   uni il faisait de la poussière sur l'iPhone du propriétaire. Le ciel bleu ne change pas.
6. **La feuille du premier hizb** : une ligne de plus, entre le titre et « Prochain élément » :
   « Une page par jour suffit à la faire couler. » (clé existante `garden:water.detail.flowing`, pas de
   phrase nouvelle). Seulement au hizb 1.
7. L'accueil du jour 1 avant de lire ne change pas.

Choix faits sans réponse du propriétaire : voir le rapport du chantier ; l'écart à la maquette est
au registre (`docs/design/SKILLS.md`, ligne 394).

À voir sur un iPhone : la pastille éteinte puis allumée, le titre « L'eau avance » à deux lignes au
plus grand texte, l'arabe en miroir, le grain du ciel gris.

## D113 — La présentation courte : quatre pages au premier lancement, l'alerte juste après « Créer mon jardin », la goutte du lancement jusqu'au jardin, « Le soir » à 20:30

**Contexte** : maquette « présentation courte » du 5 décembre 2026
(`gen/premier-contact/presentation-courte/` : `recommandation.md`, `questions.md`, `avant-apres/`,
`proto/`), validée par le propriétaire le même jour, chaque question tranchée (fin de
`questions.md`). La maquette fait foi.

**Ce qui change d'autres décisions** : **D58** (« Tu lis l'arabe ? » n'est plus une page du premier
lancement ; elle reste la dixième des onze pages de la relecture), **D76 point 3** (au premier
lancement, la goutte du lancement tombe maintenant, à la fin de la présentation : c'est le seuil),
**D81** (le premier lancement n'est plus les onze pages ; elles restent dans Réglages › Revoir la
présentation) et **D100 point 7** (l'écran « Un seul rappel par jour » n'est plus ouvert au premier
lancement ; l'alerte d'iOS vient juste après « Créer mon jardin »).

**Décisions** :

1. **Quatre pages au premier lancement** (`FIRST_LAUNCH_PAGES`, `pages.ts`) : « Une terre nue. »
   inchangée ; « Lis, et l'eau coule. » (le jardin pousse seul jusqu'au bout en 2,2 s, l'étiquette
   compte avec lui, puis la caméra recule en 0,5 s et les six jardins à venir paraissent, avec la
   phrase des sept jardins) ; « Si tu arrêtes de lire, il se dessèche. » (il sèche seul en 1,4 s,
   une goutte se pose et respire au-dessus de la fontaine, la ligne « Touche ton jardin : une page
   suffit. » paraît ; au toucher la goutte tombe en 0,24 s, l'eau revient en 0,95 s, le ciel se
   réchauffe et le titre devient « Une page suffit pour le faire revivre. » ; sans toucher, l'eau
   revient en tournant la page et la page 3 reste revenue ensuite) ; « Ton objectif du jour. » avec
   l'interrupteur « Me le rappeler », les moments, et la phrase du rappel (« Un seul rappel par
   jour. À 20:30, seulement si ton objectif du jour n'est pas atteint. ») ; coupé, les moments
   pâlissent, aucun n'est choisi, et la note dit « Sans rappel. Tu pourras l'activer dans
   Réglages. » Toucher un moment rallume le rappel.
2. **Le trajet court de la scène** (`SHORT_STORY_PAGES`) : l'histoire sans la voix, Reconnaître,
   les proches et les rappels, pour que la terre morte aille à l'objectif par le seul retour de
   l'eau. Les fonctions de la scène savent qu'une histoire n'a pas ces pages (`hasFeatures`) : le
   jardin reste à l'écran jusqu'à l'objectif, pas de nuit, le fil part avec le verset. Sous le doigt
   (`linkStops`), la page 3 est toujours à sa place « revenue », pour que le retour de l'eau ne
   déplace jamais ce qui suit le doigt. Le fil d'eau en bas a quatre pas.
3. **Rien ne bloque** : un geste tourne la page à tout moment ; sur les quatre pages, tout toucher
   saute le mouvement en cours (ce qui reste se joue en un quart de seconde, le recul et les
   jardins à venir arrivent d'un coup). Avec « Réduire les animations », la scène ne marche plus :
   elle se fond vers l'état final (0,16 s pour partir, 0,22 s pour revenir), la goutte ne tombe pas,
   les mots changent par un fondu. VoiceOver : le jardin sec est un bouton (son nom : la scène ;
   son indice : « Touche ton jardin : une page suffit. »), l'interrupteur porte « Me le rappeler »,
   la note se relit quand elle change.
4. **L'alerte** : juste après « Créer mon jardin », seulement si « Me le rappeler » est allumé et si
   le système n'a jamais été demandé ; la fonction déjà employée par l'appli
   (`NotificationPermissions.request`). Quelle que soit la réponse, le jardin s'ouvre. L'écran
   D100 reste dans le code (`/notification-permission`) pour une demande plus tard.
5. **Le seuil** : la fin de « La goutte d'encre », rejouée par la couche du lancement (`askThreshold`,
   `thresholdPlan`) : l'eau monte du bouton (0,46 s, l'accueil est mis dessous à ce moment), le nom
   à l'or paraît, sa goutte tombe (0,24 s) et l'onde ouvre l'eau sur le jardin ; 2,06 s en tout, un
   toucher la fait partir en 0,32 s (jamais avant que l'eau couvre l'écran). Avec « Réduire les
   animations » : un fondu de 0,9 s. Si la couche ne dessine aucune image, des minuteurs mettent
   quand même le jardin dessous et retirent l'eau (D71).
6. **Les onze pages** restent dans Réglages › Revoir la présentation, telles qu'avant
   (`ONBOARDING_PAGES`, `REPLAY`).
7. **« Le soir » passe de 19:00 à 20:30** (`READING_MOMENT_TIMES`), partout où l'heure est écrite :
   la phrase de la page 4, le résumé des rappels de Réglages et les notifications la lisent du
   réglage. « Avant de dormir » reste à 21:30.
8. **« Tu lis l'arabe ? »** sort du premier lancement. Tant que la personne n'a pas répondu, le
   lecteur garde la valeur par défaut d'aujourd'hui : l'arabe seul, sans phonétique au toucher
   (`DEFAULT_PHONETIC_DISPLAY = 'arabic'`, `DEFAULT_PHONETIC_WORD_TAP = false`) ; vérifié par un
   test. La pose de la question dans le lecteur est le travail d'un autre lot.
9. **Le contrôle des écrans** photographie les quatre pages et la page 3 après le toucher
   (`-screenCheckSeed revived`) en français clair et sombre et en arabe, puis les onze pages de la
   relecture (`intro-revue-*`) une fois l'appli remplie. La chasse au plantage laisse chaque page
   des quatre se poser (4 s), page 2 comprise, la plus lourde en images.
10. **Deux phrases nouvelles**, dans les trois langues, à côté de leurs voisines :
    `onboarding.tapGarden` et `onboarding.setup.noReminder`.

**Écarts au registre** (`docs/design/SKILLS.md`) : 401 à 403.

**Questions au propriétaire** : coupé, « Me le rappeler » coupe le rappel du jour seulement ; le
vendredi et le « jardin assoiffé » gardent leur valeur (allumés), sans effet tant que le téléphone
n'a pas donné son accord. Faut-il les couper aussi ? La relecture des deux phrases nouvelles en
anglais et en arabe reste à faire.

**Pas vérifié sur un iPhone** : rien n'a tourné sur un téléphone ici (pas de compilateur). Le
mouvement, la goutte, le seuil et l'alerte sont à voir sur l'iPhone ; les durées sont celles de la
maquette, pas des mesures.

_Changerait si_ le propriétaire préfère que le rappel coupé coupe aussi le vendredi et le jardin
assoiffé, ou une autre durée pour la pousse et le seuil.

## D114 — Le reste se découvre dans l'appli (5 décembre 2026)

Les messages qui sortent de la présentation courte de premier lancement vivent là où ils servent,
avec leurs mots validés. Règle commune : une seule couche à la fois, jamais avant la première page
lue, chaque message une seule fois, retenu sur le téléphone et revu après un redémarrage.

1. **Le lecteur dit deux choses, une fois** (`reader/use-reader-discoveries.ts`). À la première
   ouverture, la feuille « Tu lis l'arabe ? » est posée sur la vraie page (`reads-arabic-sheet.tsx`) :
   les trois réponses et la note sont ceux de la présentation, tirés dans `reads-arabic-row.tsx`,
   que la page 10 de « Revoir la présentation » emploie aussi (elle montre la même chose). Pas sur un
   téléphone en arabe : le texte arabe seul, réglable ensuite. Elle ne bloque pas : fermée, le
   réglage garde sa valeur. Après la première page comptée, la bulle de « Réciter » (`voice-bubble.tsx`)
   dit « Lis à voix haute, l'appli te suit. » et la première phrase de la page 6. Une couche par
   visite : si la feuille est venue, la bulle attend la visite suivante, sans être dépensée.
2. **Ce qui a été montré est retenu à part du réglage** : `store/discoveries.ts`, un document
   `discoveries-seen` dans le stockage de l'appareil (comme l'astuce de contemplation, l'indice du
   jardin et l'invitation à créer un compte). Le format des données stockées n'est pas changé
   (aucune version à monter, aucun conflit avec la synchronisation). Tant que l'appareil n'a pas
   répondu, rien ne paraît : jamais d'éclair pour qui a déjà vu. Où l'appareil ne peut rien retenir
   (les tests), rien ne paraît et l'écran est comme avant.
3. **« Mémoriser » dit ce qu'il fait** avant la première sourate (« Apprends une sourate par cœur, pas
   à pas… »), puis où l'on en est une fois une sourate commencée. Le détail d'une rangée de raccourci
   peut se déployer en entier (`isDetailFull`) : une phrase n'est jamais coupée.
4. **« Reconnaître » pose sa question à la première ouverture** (« D'où vient ce passage ? », le
   bouton « Commencer l'écoute » et « Le micro reste éteint jusque-là. » dessous), que l'on vienne du
   bouton de l'appli ou d'un lien. L'écran attend la réponse de l'appareil avant de choisir son départ ;
   le microphone ne s'ouvre ni ne se demande avant le toucher (testé : ni la permission ni le
   démarrage du moteur). Dite une fois, dès qu'elle paraît.
5. **« Proches » invite tant qu'il n'y a pas de vrai proche** : « Lis avec tes proches. » comme titre,
   sa phrase, « Mon QR code » et « Scanner », les amis d'exemple s'il y en a, et la semaine d'un
   groupe en exemple, marquée « Exemple » (`example-week.tsx`, qui emploie la même carte de
   classement que la page d'un groupe : `leaderboard-card.tsx`). Les amis de la démonstration sont des
   exemples : l'onglet invite donc aussi sans serveur. Dès un vrai proche, l'écran est celui
   d'avant. L'ancien état vide est remplacé.
6. **« Lire pour un défunt »** : la ligne sous « Ensemble » existait (« Nouvelle khatma pour un défunt »).
   Avant la première khatma, elle dit « Lire pour un défunt » et sa phrase (`entry.title` et
   `entry.text`, déjà dans l'appli) ; ensuite, comme avant. Emblème en encre, pas la pastille dorée
   de la maquette (audit 53).

Choix à confirmer par le propriétaire : une personne qui a déjà fini l'ancienne présentation et dont
la phonétique est restée au réglage par défaut verra la feuille « Tu lis l'arabe ? » une fois (on ne
peut pas la distinguer de quelqu'un qui n'a rien répondu). La feuille et la bulle se comptent en
visites, pas en heures.

Écarts au registre (`docs/design/SKILLS.md`) : 404 à 408. Ce qui reste à voir sur un iPhone : la
bulle de « Réciter » (position au-dessus de la barre, lecture avec VoiceOver), la feuille sur la vraie
page, l'écran « Reconnaître » à la première ouverture, la carte d'exemple de Proches au plus grand
texte et en arabe.

## D115 — Les finitions du « premier contact » (5 décembre 2026)

Après la fusion de D111 à D114, et les décisions du propriétaire du 5 décembre 2026. Aucune
nouvelle dépendance, aucune règle du domaine changée.

1. **Les tests qui suivaient l'ancienne phrase** : l'accueil du jeune jardin laissé sans lecture
   dit « Jeune jardin, 1 hizb sur 60, l'eau est à sec » (D112) ; les tests de l'accueil et de
   l'aperçu des états le disent aussi. L'image de repli cachée sous le jardin 3D (`GardenScene`)
   prend maintenant la même étiquette que la vue 3D.
2. **Une seule règle du jeune jardin** : `FIRST_PLANT_HIZB` et `hasPlant` vivent dans le module
   du jardin (`src/domain/garden/catalog.ts`), lus dans le catalogue (le premier élément qui n'est
   ni les canaux ni le dallage : le premier parterre, hizb 3, le même dans toutes les variantes).
   Le cadre de l'accueil (`homeFramingFor`), le retour de l'eau dans le jardin 3D, les mots, le
   ciel, l'anneau et le plan (`isYoungGarden`, `src/features/home/young-garden.ts`), les rappels et
   le widget la lisent là. `HOME_FRAMING` et l'ancien `isYoungGarden` de `home-garden.ts` sont
   retirés. Le comportement ne change pas (un test le vérifie à chaque hizb de 1 à 4).
3. **`showsRing` retiré** de `home-title.ts` : l'anneau n'a qu'une source, `homeRingOf`. Il est
   donc bien sur le bassin du jeune jardin sans lecture (le reste de l'écart 394).
4. **Le titre du premier hizb** : « The water is spreading », « الماء يمتدّ » ; « L'eau avance » ne
   change pas.
5. **Le débutant sans plante laissé quatorze jours** voit l'accueil du jeune jardin qui attend
   l'eau, pas « Ton jardin s'est desséché » : pour l'accueil, un jardin mort qui n'a jamais eu de
   plante prend la mise en page `thirsty` du jeune jardin (`home-model.ts`, `layoutOf`) ; sa
   notice reste `dead`. « L'eau t'attend », le ciel de l'heure, pas de compte des jours, le plan
   d'or, l'anneau sur le bassin, et l'eau qui revient à la première page. Le jardin garde son
   sol entier, ses canaux et son dallage à sec (`groundShownOf`, `garden-picture.ts`) : sans cela
   il passait à la terre morte grise, canaux effacés, et perdait déjà son dallage entre le 10ᵉ et le
   13ᵉ jour. Même image sur la vignette du Profil et de « Mes jardins ». Dès qu'une plante
   existe, tout reste comme avant.
   - **Rappels** : pour un jardin sans plante, les rappels « soif », « fane », « s'efface » et
     « asséché » disent « L'eau t'attend » et « Une page suffit pour que l'eau revienne. » suivi
     de la page où reprendre (`notifications.json › young`, mots de l'accueil, au féminin en arabe
     quand la personne l'a dit). « L'eau s'est arrêtée », « Une page aujourd'hui suffit à ton
     jardin » et « Ton jardin est toujours là » gardent leurs mots. Le plan des rappels ne change pas.
   - **Widget** : pour un jardin sans plante, un jour de sécheresse est un jour ordinaire : ciel de
     l'heure, pas de « N jours sans eau », la note « L'eau t'attend », le sol entier. Le Swift ne
     change pas.
6. **La pastille « Premier jour »** s'allume à l'impact de la goutte de « La première eau »
   (`beforeFirstDrop` remet aussi la série à zéro tant que la goutte attend, le premier jour
   seulement). Le matin du deuxième jour, avant de lire, aucune pastille : épinglé par un test.
7. **VoiceOver pendant le premier hizb** : une fois la goutte tombée, « Jeune jardin, l'eau
   avance, 3 pages sur 11 du hizb 1 » (`garden:scene.label.firstWater`, `homeSceneLabelOf`), avec
   les pluriels arabes ; avant la goutte, « Terre nue, aucun hizb terminé ». La phrase ne
   s'adresse pas à la personne : pas de forme au féminin.
8. **Le moteur d'animation simulé** de `threshold.test.ts` : la cause était le test, pas le seuil.
   La fonction d'image de Reanimated s'inscrit par la file du « fil d'interface », que Jest fait
   tourner sur ses minuteurs ; le test rendait les vrais minuteurs avant que cette file ait tourné :
   l'inscription était perdue, et le démontage désinscrivait une fonction jamais inscrite
   (« startTime »). Le test fait tourner la file avant de rendre les vrais minuteurs.
9. **Les parcours du premier jour** (un test de parcours, `first-day-journey.test.tsx`) :
   - la première page ne compte plus pendant que « Tu lis l'arabe ? » couvre la page : sa goutte
     tombait sous la feuille, avec son son, sa vibration et son annonce VoiceOver, dès 8 s de
     feuille ouverte. Le temps de lecture attend que la feuille se ferme (`holdForQuestion`), comme
     pendant l'écoute d'un récitant ;
   - « Appuie longuement… » attend la fin du moment : elle montait 1,2 s après le retour du
     lecteur, pendant « La première eau », au même endroit que son mot sur verre. Elle attend que
     la caméra soit revenue, que la goutte soit tombée et que les mots soient partis ;
   - l'invitation à créer un compte : son moment est un seul réglage (`ACCOUNT_INVITATION_MOMENT`,
     `src/features/home/config.ts`), gardé tel qu'aujourd'hui (0,8 s après l'arrivée sur
     l'accueil, donc 1,26 s après « Créer mon jardin », pendant que l'onde du seuil ouvre l'eau,
     qui finit à 2,06 s) ; `water-opened` l'attendrait après l'ouverture de l'eau. À trancher par le
     propriétaire.
10. **Le contrôle des écrans** : 91 images (64 avant les quatre branches), aucune en double ; un
    état de plus, « jeune jardin laissé quatorze jours » de jour et de nuit (`-screenCheckSeed
young-dry`, aussi dans l'aperçu des états).

Écarts au registre (`docs/design/SKILLS.md`) : 409 à 412.

Questions au propriétaire : quand l'invitation à créer un compte doit monter ; un seul rappel
« L'eau t'attend » pour un jardin sans plante, au lieu de quatre ; l'anglais et l'arabe de la
phrase VoiceOver du premier hizb à relire.

Pas vérifié sur un iPhone : rien ne tourne sur un téléphone ici. À voir : la pastille qui
s'allume avec la goutte, la phrase VoiceOver, le jeune jardin laissé quatorze jours (accueil,
Profil, widget), la feuille « Tu lis l'arabe ? » et le compte de la première page.

## D116 — Le vrai sol et le premier arbre (5 décembre 2026)

**Contexte** : maquettes « Le sol et l'arbre » du 5 décembre 2026
(`/home/claude/gen/premier-contact/sol-et-arbre/` : `recommandation.md`, `questions.md`, planches
`avant-apres/`), validées par le propriétaire le même jour (fin de `questions.md`). Elles font foi.
Cette décision est construite sur « L'eau d'abord » (D111 à D115) et reste cohérente avec elle.

**Ce qui change d'autres décisions** : **D115 point 2** (la règle unique du jeune jardin devient
deux règles) ; **D111 point 5** (le seuil du cadrage est le premier parterre, plus « la première
plante ») ; **D111 point 11** (le grain calculé par le shader n'est plus posé sur le premier
jardin, qui a son vrai sol) ; **D111 point 2** (les parterres des hizb 3, 5, 6 et 8, lus dans le
catalogue). Le catalogue de `docs/specs/garden.md` change pour les hizb 2 à 5.

**Décisions** :

1. **Le vrai sol du premier jardin**, tel que dessiné : la terre des quatre futurs parterres
   ratissée en sillons (du vrai relief, tous les 40 cm, éclairé par le soleil du jardin, dont le
   sens tourne d'un parterre à l'autre), des allées en terre battue plus claires, un grain fin,
   des mottes, quelques cailloux, une bordure en pierres posées. Tout est calculé par l'outil
   (`tools/garden-3d/lib/soil.mjs`) : aucune image, aucun modèle, aucune licence nouvelle. Les
   maillages sont ceux de l'essai du designer, au sommet près (comparés fichier contre fichier) ;
   le code est réécrit, avec ses tests. Le grain est celui qui a été validé : l'essai voulait aussi
   des pores et des gravillons, mais ses marques ne s'écrivaient pas (un indice à virgule dans les
   pixels) ; ce que le propriétaire a vu et validé est le grain seul, gardé tel quel.
2. **Le nouvel ordre du début**, pour les sept jardins (une seule liste, `catalog.ts`) : canaux,
   **premier arbre**, premier parterre, dallage, deuxième parterre ; la suite ne change pas. La
   pousse sort à la page 11, l'arbre est fini à la page 21 (jour 5 à cinq pages par jour).
3. **Le premier arbre mesure 2,9 m** au premier jardin ; les autres grenadiers restent à 1,9 m.
4. **Une chose se tient sur le sol qui était là à son arrivée** (`lib/ground.mjs`) : l'arbre, planté
   avant son parterre, garde le pied dans la terre quand le parterre se pose autour de lui. C'est
   la même pièce avant et après : le parterre ne le fait pas repousser. Avec l'ordre d'avant,
   l'outil cuit le jardin d'avant à l'octet près (vérifié).
5. **Deux règles du jeune jardin, lues dans le catalogue** (`catalog.ts`), au lieu d'une :
   - `FIRST_PLANT_HIZB`, `hasPlant` : **la douceur s'arrête dès qu'une plante existe**, l'arbre
     fini (hizb 2). Avant : « L'eau t'attend », le ciel de l'heure, pas de compte des jours, le
     plan d'or et l'anneau sur le bassin, le sol entier même après quatorze jours, les rappels et
     le widget du jeune jardin, l'eau qui revient depuis le bassin. Le jardin sans plante est donc
     celui qui n'a que ses canaux ;
   - `FIRST_BED_HIZB`, `hasBed` : **le cadrage reste l'île entière jusqu'au premier parterre fini**
     (hizb 3), comme sur la planche validée où l'arbre seul est montré sur l'île entière ; le
     cadrage rapproché de D90 revient ensuite.
6. **Le plan d'or** lit le hizb de chaque parterre dans le catalogue (`EARTH_PLAN_ELEMENTS`,
   `EARTH_PLAN_HIZB`) : 3, 5, 6 et 8. Il encadre les carrés ratissés. **L'anneau de lumière** est
   sur ce qui pousse : au hizb 2, la place du grenadier, à 3 m de chaque axe, au bord du bassin.
7. **Un seul grain sur la terre.** La matière de la terre dit dans le modèle si elle a son vrai
   sol (`extras.soil`). Si oui, son grain est sa texture et le shader n'en calcule aucun ; sinon
   (les six autres jardins, en attendant leur sol) le grain de D111 reste. La terre qui fonce
   autour de l'eau (D111) reste dessinée par le shader dans les deux cas.
8. **Les sillons trop fins ne scintillent pas.** Tant qu'un sillon fait cinq pixels ou plus, il
   est dessiné entier (au repos sur le plus petit iPhone : environ six). Plus fin, il se fond vers
   le ton uni de la terre ratissée, couleur et lumière ensemble, jusqu'à être plat à deux pixels
   et demi (`GARDEN_3D.earth.furrows`, `look-three.ts › lookSoil`). Chaque parterre se fond selon le
   sens de ses propres sillons : en se penchant, ceux que la perspective écrase s'adoucissent, les
   autres restent dessinés. Le ton uni est la moyenne des sillons (sa clarté est écrite par
   l'outil dans chaque sommet, sa teinte une fois pour le sol) : rien ne saute quand ils se
   fondent. Mesuré par `tools/garden-3d/shimmer.py` (chiffres dans le rapport du chantier).
9. **Tout ce qui est tiré du modèle est régénéré par les outils**, jamais à la main : le modèle
   (6 704 052 octets, + 9,6 % ; 293 621 triangles pour le jardin complet, + 2,5 % ; 79 dessins
   comme avant, 5 pour la terre nue au lieu de 8), les 724 images du premier jardin, les 54
   découpes de pousse, les 5 calques de montée, les 10 images de la première eau, les 4 images de
   sécheresse et les 31 images de la présentation, la terre nue du widget, les tables
   `*.generated.ts` et les notices. Les fichiers du dépôt grossissent de 2,57 Mo (dont 2,41 Mo
   dans l'appli : 1,80 Mo d'images, la terre ayant plus de grain, et 0,59 Mo de modèle) ; son
   historique, d'environ 28 Mo, puisque chaque image est une nouvelle version.
10. **Les widgets ne gardent plus une image d'avant.** Les widgets rangent chaque image sous son
    nom et ne recopient jamais par-dessus : après une mise à jour qui redessine le jardin, ils
    auraient gardé l'ancien jardin pour toutes les étapes déjà copiées. Le nom d'un jardin porte
    maintenant le jeu de ses images (`GARDEN_PICTURE_SET`, écrit par l'outil des images ; pour un
    jardin téléchargé, le début du SHA-256 de son paquet).
11. **Les jardins des testeurs** : rien n'est à convertir, le jardin se déduit du nombre de hizb
    finis. Un jardin à 2, 3 ou 4 hizb change une fois d'aspect ; tous prennent le nouveau sol.
12. **Le contrôle des écrans** photographie deux états de plus, de jour et de nuit : le premier
    arbre qui pousse (`-screenCheckSeed tree-growing` : hizb 2, dix pages sur onze, le jour 4 de la
    planche) et le premier arbre (`first-tree` : hizb 2 terminé), 95 images en tout. Les histoires
    du contrôle fixent aussi le jardin (sa graine) : les mêmes arbres à chaque passage.
13. **L'outil des images de repli remarche** : depuis D111, `render.py` ne se chargeait plus (sa
    page n'avait pas le remplaçant de `react-native`, et le remplaçant de la pousse n'avait pas ce
    que D111 lui demande). Les images du premier jardin n'avaient donc pas pu être redessinées
    depuis. La scène est maintenant celle de l'appli, entière.

**Ce qui n'est pas fait, et pourquoi** :

- **Les six autres jardins** n'ont ni leur vrai sol (second lot, avec leurs maquettes) ni leurs
  paquets refaits. Leurs aménagements suivent le nouvel ordre et se cuisent ; leurs cinq premières
  étapes ont été regardées. Mais le manifeste des paquets n'a pas été touché : un manifeste qui
  nomme des paquets pas encore publiés sur la branche `garden-art` couperait les six jardins.
  D'ici là, un jardin des niveaux 2 à 7 qui a de 1 à 4 hizb finis montre en 3D l'élément de
  l'ancien ordre pendant que l'appli nomme celui du nouveau.
- **L'espèce du premier arbre** : la maquette dit « Un grenadier pousse ». L'appli nomme l'espèce
  du jardin de chacun (D9 : le cycle des espèces part d'un arbre différent selon la personne) :
  cinq personnes sur six liront « Un dattier pousse », « Un olivier pousse »… dès le hizb 2,
  alors que le modèle dessine le même arbre pour tous. C'était déjà vrai au hizb 5 ; c'est
  maintenant la première semaine de tout le monde. Rien n'a été changé : à trancher.

**Écarts au registre** (`docs/design/SKILLS.md`) : 413 à 417.

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir en premier : les
sillons quand on tourne et qu'on penche le jardin (le fondu, et ce qui reste de mouvement entre
cinq et sept pixels), les joints de la bordure et les mottes, très fins de loin ; la pousse de
l'arbre sur les sillons et l'arrivée du parterre autour de lui, en mouvement ; la fluidité sur
l'iPhone X ; le widget après la mise à jour.

_Changerait si_ le propriétaire veut un grenadier pour tout le monde au hizb 2, ou un autre seuil
pour la douceur du jeune jardin (par exemple tant que l'arbre n'est qu'une pousse).

## D117 — Les défauts vus sur le simulateur : l'accueil du premier jour et de la première semaine (5 décembre 2026)

**Contexte** : captures du simulateur du contrôle des écrans pour le commit 1cf9609
(`/home/claude/gen/premier-contact/ci-1cf9609/`), comparées aux maquettes validées (« L'eau
d'abord », « Le sol et l'arbre »). Les tests passaient et les rendus de l'outil étaient bons ;
l'appli réelle ne montrait pas la même chose. Méthode : la cause d'abord (`systematic-debugging`),
puis un test qui échoue, puis la correction (`test-driven-development`). La vraie appli a été
exportée pour le web avec la version du contrôle et photographiée avec les mêmes graines
(images dans `/home/claude/gen/premier-contact/defauts/`).

**Les causes, et ce qui est décidé** :

1. **Le jeune jardin sans île.** Sur un téléphone, expo-gl dessine sur son propre fil : « dessiner
   une image » ne fait que la mettre en file. Le jardin disait « prêt » dès la mise en file, l'image
   fixe était retirée, et l'écran n'avait plus de jardin tant que le fil GL n'avait pas fini
   (tous les shaders à compiler). Sur le simulateur du contrôle une image prend une dizaine de
   secondes (« GPU behind, a frame waited 11 344 ms » dans ses rapports) : la photo tombait dans
   ce trou. Sur un iPhone, c'est le temps de la première image. **« Prêt » attend maintenant le
   fil GL** (une fois, à l'image d'écran suivante) : l'image fixe reste jusque-là, aucune autre
   image n'est mise en file derrière la première, et le journal note « first frame on screen after
   N ms ». Dans un navigateur rien ne change (l'image y est dessinée aussitôt) : **ce défaut ne se
   reproduit pas sur le web**.
2. **Le plan d'or ne restait pas.** L'accueil gardait le plan seulement quand on ne lui donnait
   aucun art de jardin, ce que font les tests et l'outil ; la route, elle, donne toujours l'art du
   niveau de la personne. Dans l'appli le plan partait donc dès la première page. Le premier
   jardin se reconnaît maintenant à son art (celui de l'appli, sans voile de couleur). Reproduit
   sur le web, corrigé, et tenu par un test qui passe par la vraie route.
3. **Le plan d'or pâle de jour.** Le shader du plan écrivait son or sans le convertir pour l'écran
   (three.js ne le fait que dans ses propres matériaux) : l'or du jeton (`planGold`, F6DC9C)
   sortait EBB755, plus sombre et plus orange. Mesuré : maquette FBD992, simulateur et web avant
   E4B259, web après EED396. Le shader rend sa couleur à l'écran comme les matériaux de three.js.
   La nuit, le plan s'éclaircit de même (maquette F5E6B7, après E3CA8E).
4. **Les captures au milieu des moments.** Deux causes. (a) Le téléphone retient la pousse déjà
   montrée ; les lancements du contrôle se suivent sur la même installation, chacun avec une autre
   histoire, et chaque lancement jouait la pousse « depuis » l'histoire d'avant (la caméra partie,
   l'en-tête effacé), qu'aucune personne dans cet état ne verrait. (b) Le contrôle attendait un
   nombre de secondes. **Chaque graine écrit maintenant ce que le téléphone retient de son
   histoire, et l'accueil dit lui-même quand il est au repos** : l'appli écrit `rest` dans un
   fichier de son dossier, le contrôle l'attend (`tools/ci/wait-screen.py`, 90 s au plus, puis la
   photo est prise quand même et le journal le dit). **Une image voulue de « La première eau »**
   s'ajoute (`ecran-jeune-premiere-eau`, jour et nuit) : la graine `first-water` laisse le moment à
   voir, le jardin tourne sur une horloge que le contrôle arrête 770 ms après l'impact (l'image
   clé « L'eau monte » de la maquette), et la photo est prise là, quelle que soit la lenteur du
   simulateur. **Un moment se termine toujours** : il est compté en temps, pas en images
   dessinées ; et si la vue s'en va ou si le GL casse en plein moment, l'en-tête est rendu (il ne
   l'était pas : trou trouvé et corrigé).
5. **Les graines ne disaient pas la vérité.** « Reprendre page 3 » venait de la photo du lecteur,
   prise avant : la graine ne remettait pas la page où le bouton ouvre. Une graine pose maintenant
   tout ce que l'écran lit (journal, page de reprise, pauses, pousse montrée, moments vus,
   astuce vue). Les histoires du jeune jardin sont **une seule personne** du jour 1 au premier
   arbre (le même jardin : « Un grenadier pousse » dès que le premier hizb finit, plus « figuier »
   puis « grenadier »). Un test dit pour chaque histoire le titre, la ligne, le compte du jour,
   le bouton et la pastille qu'une vraie personne verrait. « Six pages lues » montre « 1 page sur
   5 » : c'est juste (cinq hier, une aujourd'hui) ; le libellé de la photo le dit désormais.
6. **La barre d'état la nuit.** La barre d'onglets du système monte tous les onglets au lancement.
   Le jardin et le profil écrivaient dans la même case (« onglets ») ; le profil, derrière, ne
   demandait rien, et « ne rien demander » effaçait la case : le « clair » du jardin disparaissait
   aussitôt. Chaque écran a maintenant son propre souhait ; la case suit le dernier écran qui a
   demandé. Les écrans, testés un par un, étaient justes : c'est pourquoi le défaut a tenu
   plusieurs versions. La barre d'onglets, qui suit le même souhait, en profite.
7. **La caméra de l'eau du premier hizb** (écart vu en comparant) : elle allait au bassin avec le
   gros plan d'une plante (2,9 fois l'île entière) ; les bras et le plan d'or sortaient de
   l'écran, alors que le moment est justement l'eau qui court et la vague sur le plan. Elle reste
   à 1,45 fois l'île, la caméra de la maquette validée (`sequence-premiere-page-fr.jpg`, images
   2 à 5). Le gros plan d'une plante ne change pas.
8. **« Appuie longuement… » derrière le parcours de compte** (signalé par D118) : l'astuce pouvait
   monter, et être consommée, derrière le voile du parcours de compte. Elle attend maintenant
   qu'il soit fermé.

**Outil gardé** : la version du contrôle lit ses demandes dans l'adresse de la page quand elle
tourne dans un navigateur (`?screenCheckGo=garden&screenCheckSeed=young-left&screenCheckHour=22`).
On peut donc photographier la vraie appli, avec les vraies graines, sans Mac
(`tools/ci/web-screens.py`, docs/BUILD.md). C'est en le faisant qu'un dernier défaut a été vu : le
mot d'un moment tenu ne venait pas toujours, parce qu'un jardin dont l'horloge est arrêtée ne
dessine plus rien de lui-même. Avant d'écrire son mot, l'appli demande donc au jardin de dessiner
ce qu'il est et d'attendre que ce soit à l'écran.

**Touché hors de la zone donnée** : `.github/workflows/ios-check.yml` (la boucle des photos lit
deux champs de plus et attend le mot de l'appli pour l'écran du jardin) ; sans cela le point 4 ne
pouvait pas se faire. `src/features/garden/garden3d/use-growth-playback.ts` rend maintenant
« la mémoire a répondu ».

**Écarts au registre** (`docs/design/SKILLS.md`) : 422 à 424.

**Vérifié ici** : les tests (un test qui échoue avant chaque correction, noté dans le rapport), la
vraie appli exportée pour le web et photographiée avant et après avec les graines du contrôle
(défauts 2, 3, 4, 5 et 7 reproduits puis corrigés ; le mot `rest` arrive en 2 à 4 s, `moment
first-water` en 6 s).

**Pas vérifié** : rien n'a tourné sur un iPhone ni dans le simulateur (aucun compilateur iOS
ici). À voir au prochain contrôle des écrans : l'île présente sur toutes les photos du jeune
jardin (point 1 : la cause est lue dans les rapports et tenue par des tests, pas vue réparée) ;
la barre d'état claire sur les photos de nuit (point 6 : même remarque) ; le fichier
`screen-check-state.txt` lu par la boucle (la modification du workflow n'a pas pu être lancée) ;
la durée du contrôle. À voir sur un iPhone : l'ouverture du jardin d'un proche (le fil de
l'appli attend maintenant la première image du jardin, le temps de cette image).

_Changerait si_ le propriétaire préfère le gros plan pour l'eau du premier hizb, ou si la
première image d'un jardin immobile (proche, badge) fait sentir une attente sur un vieil iPhone :
on ne garderait alors cette attente que pour le jardin vivant de l'accueil.

## D118 — Quatre décisions du propriétaire sur le compte, les rappels, la page 1 et le nom de l'arbre (5 décembre 2026)

**Contexte** : décisions du propriétaire du 5 décembre 2026, après D113 à D116. Aucune nouvelle
dépendance.

**Ce qui change d'autres décisions** : **D9** (voir le point 4 : ce qui reste de D9), **D113 point 1
et sa question** (« Me le rappeler » coupé coupe tout), **D115 point 9 et sa question** (le moment de
l'invitation à créer un compte), **D116 et l'écart 416** (le nom du premier arbre).

**Décisions** :

1. **L'invitation à créer un compte monte après la première page lue, à l'ouverture suivante de
   l'appli** (`ACCOUNT_INVITATION_MOMENT.after = 'next-opening'`, `src/features/home/config.ts`,
   toujours le seul réglage du moment ; `home-shown` et `water-opened` restent des choix possibles
   et gardent leur comportement, avec `?welcome=1`). Ce qui est retenu, précisément :
   - **Une ouverture** est un nouveau lancement de l'appli, ou un retour au premier plan après que
     l'appli est passée en arrière-plan (`useOpening`, `src/features/account/use-opening.ts`). Ce n'est
     pas le lecteur qui revient à l'accueil, ni un changement d'onglet, ni l'état « inactif » d'iOS
     (une alerte du système, le centre de contrôle).
   - **Une page avait été comptée** au début de cette ouverture : le journal n'était pas vide à cet
     instant, et cela se lit une fois, au début, et reste vrai pour toute l'ouverture. Une page
     comptée pendant une ouverture ne la rend pas éligible : elle rend la suivante éligible. Donc
     jamais le premier jour avant une page lue, et jamais au retour du lecteur après la première
     page.
   - **Elle monte seulement** sur l'accueil, au premier plan, quand le garde est calme : l'eau du
     lancement a fini de s'ouvrir sur le jardin, aucun moment du jardin ne joue ni n'a fini depuis
     moins de `afterMomentMs` (4,42 s : le retour de la caméra puis les deux mots sur verre que
     peut laisser un moment, « La première eau de ton jardin » et le premier objectif), aucune
     feuille de l'accueil n'attend de monter (un hizb terminé), le jardin n'est pas contemplé, le
     parcours du compte n'est pas déjà ouvert ; puis après `delayMs` (1 s) de calme. Un de ces
     points qui change pendant l'attente remet le délai à zéro.
   - Une seule fois, comme avant (`account-invitation-seen`, dès qu'elle monte) ; jamais pour une
     personne déjà connectée (un compte anonyme du téléphone n'est pas un compte choisi : elle est
     invitée) ; un stockage illisible veut dire « pas d'invitation ».
   - Le signal « un moment du jardin joue » vient de `src/features/home/garden-moment.ts`, dit par
     `arrival-hold.ts` (hors de ma zone : une ligne, voir le rapport) ; le reste est lu dans
     l'invitation. `?welcome=1` ne la fait plus monter.
   - Les valeurs 1 s et 4,42 s sont un jugement (écart 419).
2. **« Me le rappeler » éteint à la page 4 coupe tout** (`use-onboarding.ts`, `finish`) : le rappel
   du jour, celui du vendredi (Al-Kahf) et celui du jardin qui a soif sont tous éteints en
   terminant la présentation. La personne rallume ce qu'elle veut dans Réglages › Notifications,
   un par un, et rien d'autre ne se rallume tout seul. Allumé, rien ne change (les trois restent
   allumés, à l'heure choisie). Ne sont pas des types de notification et ne bougent pas : les heures,
   la nuit, « Autour des prières ». Réglages › Notifications et son résumé disent la vérité dans les
   deux cas (testé : trois interrupteurs éteints, pas de « prochaine notification », la phrase « Sans
   rappel, l'appli ne t'envoie aucune notification. », la rangée de Réglages dit « Aucune » ; allumé :
   « Ce soir à 20:30 », « Chaque soir à 20:30 »). Les téléphones qui ont déjà fini la présentation
   gardent ce qu'ils ont : rien n'est converti.
3. **La page 1 (« Une terre nue. ») n'a plus de pousse**, comme l'accueil du premier jour : le plan
   d'or et l'anneau sur le bassin. La pousse n'était ni dans une image ni dans un modèle : c'était du
   code, `EarthPlan` (`src/features/onboarding/stage/first-drop-layers.tsx`), une petite pousse verte
   et sa lueur posées au centre 0,38 s après l'impact de la goutte. Le plan d'or (les quatre
   parterres et les deux cercles du bassin) est tracé par le même composant : il reste. La scène
   est la même dans les onze pages de « Revoir la présentation » : la pousse y est retirée aussi.
   Retirés avec elle : sa fonction de temps (`sproutLook`), ses trois durées, ses trois couleurs et
   ses trois tailles (`src/ui/tokens.ts`). Aucune image n'est régénérée (la terre nue est déjà celle
   de D116). Pas vérifié à l'écran : voir plus bas.
4. **Le nom de l'arbre est celui de l'arbre dessiné, pour tout le monde.** État des lieux :
   - **Où le nom est choisi** : `TREE_SPECIES_CYCLE` et `buildCatalog` (`src/domain/garden/catalog.ts`)
     donnaient l'espèce de l'arbre n ; avant D118, six catalogues décalés (`catalogForTreeSpeciesOffset`),
     celui de la personne choisi par `catalogForVariant` (`variant.ts`) selon `seed % 6`, la graine
     venant de la graine de la personne et du numéro de khatma. Tout le reste lit cet état :
     `computeGardenState` (`visibleElements`, `lastUnlocked`, `nextElement`) puis le titre de l'accueil
     (`home-title.ts`), la feuille d'arrivée, le relevé du jardin (`garden-words.ts`), les mots sur
     verre du lecteur, les rappels, le widget (`widget-snapshot.ts`), la phrase VoiceOver, « Mes
     jardins » et le Profil.
   - **Où le modèle 3D choisit l'arbre** : jamais par la variante. Le jardin du niveau 1 est cuit par
     l'outil depuis `tools/garden-3d/source/layout.json` : pour l'élément `tree-n`, l'objet de rôle
     `tree.<espèce>` (les 30 arbres : `tree-1` grenadier, `tree-2` dattier, `tree-3` olivier, `tree-4`
     figuier, `tree-5` cyprès, `tree-6` oranger, puis le cycle recommence), dont `pack.json` donne
     le modèle. C'est exactement la variante de référence (décalage 0). Les images fixes (`tools/
garden-pictures`) et les widgets lisent `GARDEN_CATALOG` (le décalage 0) ou le nombre d'éléments :
     ils dessinaient déjà le grenadier. Seul le nom, lu par la variante, se séparait du dessin.
   - **Ce qui est fait** : `catalogForVariant` rend le catalogue du dessin (`GARDEN_CATALOG`) pour
     toutes les variantes ; les cinq catalogues décalés et `catalogForTreeSpeciesOffset` sont
     supprimés. Un test lit les fichiers de l'outil (`tools/garden-3d/__tests__/drawn-tree-names.test.ts`)
     et échoue si le catalogue et le dessin se séparent : mêmes 60 étapes que `layout.json`, rôle de
     chacun des 30 arbres égal à son espèce, puis, pour onze graines, huit khatmas et toutes les
     variantes, les mêmes noms que le dessin. Vu échouer (12 échecs) en remettant l'ancien code.
     Au premier arbre du premier jardin : « Un grenadier pousse », pour tout le monde.
   - **Ce que cela fait aux jardins déjà commencés** : le nom affiché change une fois pour cinq
     personnes sur six ; le dessin ne change pas ; rien de stocké n'est à convertir. Le stockage de
     l'appli ne garde que la graine de la personne et les pages lues, jamais un nom d'arbre. Testé
     (`src/store/__tests__/existing-gardens.test.ts`, une graine pour chacun des six anciens
     décalages) : aucun nom d'espèce dans le texte stocké, un nouveau chargement ne réécrit rien, les
     éléments sont les mêmes et leurs arbres ceux du dessin. Les rappels déjà programmés sont
     remplacés d'eux-mêmes (leur signature porte l'empreinte des mots) ; le widget se recalcule à
     l'ouverture.
   - **Ce qui reste de D9** : un jardin par khatma, un badge par khatma terminée qui porte la vignette
     du jardin complet, la khatma suivante repart d'une terre nue, la variante déterministe (cycle,
     thème, graine ; `gardenVariant` ne change pas). Ce qui disparaît de D9 : que l'espèce de
     l'arbre dépende de la personne et de la khatma. La graine et le thème ne changent plus rien de
     visible (le thème n'est lu nulle part).
   - **Les six autres jardins** (niveaux 2 à 7) : rien n'est régénéré. Leurs aménagements portent le
     même catalogue (testé depuis D46) mais dessinent d'autres arbres sous les mêmes numéros : par
     exemple au niveau 4 l'arbre 1 est un « Jeune pin » (rôle `tree.pine-small`), au niveau 5 un
     cerisier (`tree.blossom`), au niveau 7 un arbre aux fleurs blanches (`tree.moon`), alors que
     l'appli dit « grenadier ». Rendre les noms vrais là demande un nom par niveau, donc le niveau
     passé à tous les textes ; les aménagements ont des noms en français seulement (`label`). Pas
     fait : second lot, à trancher (question 3).
5. **Écarts au registre** (`docs/design/SKILLS.md`) : 418 à 421 (et 416 est réglé).

**Questions au propriétaire** : (1) 1 s de calme avant l'invitation et 4,4 s après un moment du jardin
vous conviennent-ils ? (2) Les téléphones qui ont fini l'ancienne présentation avec « Me le rappeler »
éteint gardent le vendredi et le jardin assoiffé allumés : faut-il les couper aussi (une conversion à
faire une fois) ? (3) Aux niveaux 2 à 7, nommer l'arbre dessiné (un nom par niveau, dans les trois
langues) dans le second lot ?

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir : l'invitation à
l'ouverture suivante (le délai, après l'eau du lancement), la page 1 sans pousse au centre (l'anneau
d'or seul sur le bassin) et le titre « Un grenadier pousse » au hizb 2 pour une graine qui disait
autre chose.

_Changerait si_ le propriétaire préfère un autre calme avant l'invitation, ou que la page 1 garde
sa pousse ailleurs que sur le bassin.

## D119 — Finitions après le TestFlight 20261206.291 : les exemples, le halo du plan d'or, l'eau qui revient, l'anglais de l'accueil (6 décembre 2026)

**Contexte** : petit lot de finitions demandé après D111 à D118. Méthode : un test qui échoue, puis
le code (`test-driven-development`) ; le halo est réglé en regardant la vraie appli exportée pour
le web à côté des maquettes validées (images dans `/home/claude/gen/premier-contact/finitions-2/`).
Aucune nouvelle dépendance, aucune règle du domaine changée.

1. **Chaque exemple le dit.** Tout ce que la démonstration des Proches invente porte la même
   étiquette « Exemple », un seul composant (`ExampleChip`, `src/ui`, qui remplace cinq copies), et
   VoiceOver l'entend d'abord (« Exemple : Taghread, Veut devenir ton proche ») : la demande de
   Taghread (carte, ou lignes à partir de deux), le groupe « Famille » sous « Ensemble » et le titre
   de sa page, le nom sur la page d'un proche, les lignes compactes (dès sept proches), « Mon code »
   de la feuille d'ajout ; les cartes des proches et la semaine d'exemple l'avaient. Sur une carte,
   la capsule prend le fond creusé de la carte (`inset`, comme la maquette `decouverte-proches` la
   dessine à côté de « Famille, cette semaine », où elle était blanche sur blanc) ; sur un ciel ou
   le papier, la capsule blanche. Le code de la démonstration ne relie aucun téléphone : sa note dit
   la ligne existante « Démonstration : les codes ne relient pas encore deux téléphones… » au lieu
   de « Qui le tape devient ton proche » (`docs/specs/social.md`, section 4 : jamais présenté comme
   réel). Ce que font les boutons d'une demande d'exemple : « Accepter » fait de Taghread un proche
   d'exemple de plus, marqué comme les autres ; « Refuser » retire la demande ; rien ne part du
   téléphone, et la démonstration repart au lancement suivant. Avec l'étiquette, rien ne laisse
   croire à une vraie personne. Il n'y a ni demande envoyée affichée, ni défi, ni notification
   sociale, ni écran des encouragements reçus ; la ligne des proches de l'accueil est vide dans la
   démonstration (D112) ; la khatma pour un défunt d'exemple n'est listée nulle part et porte déjà
   « Exemple ». Testé en français, anglais et arabe, VoiceOver compris.
2. **Le halo du plan d'or** (écart 424 réglé). Le trait garde l'or du jeton, un peu plus large
   (0,12 m au lieu de 0,075 : sur la maquette, il fait trois pixels là où l'appli en faisait un) ;
   son cœur blanchit la nuit, comme sur la maquette. Autour, une lumière douce des deux côtés,
   calculée dans le shader du plan par la distance à chaque tracé (un carré arrondi par parterre,
   un cercle par anneau du bassin : `earthPlanShapes`, `planDistance`, `planHaloAt`, le même calcul
   en GLSL) : une cloche ajoutée à la lumière de la terre, plus large, plus forte et un peu plus
   pâle la nuit, éteinte avant 0,55 m. Ni texture ni passe de plus : toujours deux dessins pour tout
   le plan (un carré par tracé pour le halo, les rubans pour le trait), sans recouvrement aux
   coins. Le halo ne touche ni l'eau des canaux ni le pied du premier arbre (testé sur le modèle
   livré : l'eau la plus proche est à plus de 0,55 m de chaque parterre, comme le pied de l'arbre).
   Le plan de l'image fixe, montrée avant la première image 3D, prend le même halo (quatre traits
   doux) et la même largeur de trait, pour que le passage à la 3D se fasse sans saut (D111).
   Mesuré sur l'export web, de jour, en travers d'un trait : maquette trois pixels à 200-209 et une
   lueur qui retombe sur six pixels ; avant un pixel à 207 ; après trois pixels à 204-210 et une
   lueur qui retombe sur quatre à cinq pixels.
3. **L'eau qui revient dans un jeune jardin à sec** est vue comme l'eau du premier hizb : la caméra
   va au bassin, à 1,45 fois l'île entière (D117), les quatre bras et le plan restent à l'écran, la
   goutte tombe sur le bassin d'où l'eau repart, et l'onde part de là. Avant, elle allait en gros plan
   sur la pousse (2,94 fois). Le gros plan reste pour une pousse dont l'eau est simplement là.
4. **VoiceOver, jeune jardin revenu de sécheresse** : à partir de six jours sans lecture, le
   module du jardin le nomme `revived` ; l'accueil disait « Jardin ranimé, 1 hizb sur 60, l'eau
   coule », faux pour un jardin sans plante (rien n'a fané). Il dit maintenant la phrase du jeune
   jardin, sans phrase nouvelle : « Jeune jardin, 1 hizb sur 60, l'eau coule » (`scene.label.young`).
   Un jardin qui avait une plante garde « Jardin ranimé ».
5. **L'anglais de l'accueil** : une seule règle pour ses titres, la casse de phrase
   (`writing.md › Best practices` : un style par type d'élément, la casse de phrase est la plus
   chaleureuse ; la plupart de ces titres sont des phrases ; les titres de ce qui pousse, les plus
   vus, l'étaient déjà, et la maquette validée en anglais écrit « A pomegranate tree is growing »).
   Changés : « Your Garden » → « Your garden », « Bare Earth » → « Bare earth », « Your Garden Is
   Thirsty / Wilting / Drying Up » → « Your garden is thirsty / wilting / drying up », « Your
   Garden Has Dried Up » → « Your garden has dried up », « Your Garden Is Complete » → « Your garden
   is complete », « The Water Is Back » → « The water is back ». Les boutons (« Water Now », « New
   Khatma », « See All ») et les titres de navigation gardent la casse de titre (`buttons.md ›
Content`). La charte est mise à jour ; le français et l'arabe ne changent pas.
6. **Reste de D111 à D118** : vérifié sur l'export web, la page 1 de la présentation sans pousse
   au centre (D118 point 3). Le reste demande le propriétaire ou un iPhone (rapport du chantier).

**Écarts au registre** (`docs/design/SKILLS.md`) : 425 à 428 ; l'écart 424 est réglé.

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir : le halo sur l'écran
d'un iPhone, de jour et de nuit, en tournant le jardin ; la caméra de l'eau qui revient ; les
étiquettes « Exemple » au plus grand texte et en arabe ; VoiceOver sur la demande d'exemple.

_Changerait si_ le propriétaire veut un halo plus fort de nuit (la maquette est un peu plus large),
la casse de titre pour l'anglais de l'accueil, ou un autre geste pour « Encourager » un exemple.

## D120 — Les défauts d'interface du lecteur et de l'onglet Coran (6 décembre 2026)

**Contexte.** Le propriétaire a signalé « des bugs dans le UI » sur la version TestFlight
20261206.291. Un relecteur en a trouvé neuf dans l'onglet Coran, le lecteur et Mémoriser
(`gen/revue-ui/lecteur/rapport.md`). Ce lot les corrige.

1. **« Reprendre » : la première lettre du verset était coupée sur l'iPhone** (« ال » pour « قال »).
   Cause : la ligne était un texte qui se coupait lui-même (`numberOfLines={1}`, coupe nette). Sa
   ligne de la page 245 est à peine plus large que la carte ; iOS pose une ligne trop large depuis le
   bord gauche de son cadre (React Native y résout l'alignement « naturel » à gauche ou à droite
   selon le sens calculé du nœud, puis le moteur de texte place la ligne qui déborde à partir de la
   gauche) : le début arabe sortait à droite. Le web garde le bord de départ d'une ligne de droite à
   gauche, d'où une ligne juste. Correction (`QuranText`, une ligne) : le texte ne déborde plus de son
   propre cadre ; il est mesuré entier dans une rangée qui « défile » (la règle de Yoga d'une
   `ScrollView` horizontale : l'enfant prend sa largeur entière ; la vue ne défile pas pour autant),
   rangée de droite à gauche qui le pose sur son bord droit et coupe ce qui dépasse à gauche, sous le
   fondu. Sur le web la rangée coupe seulement, comme avant. Seule la capture du simulateur le prouve.
2. **Barre du lecteur : le compte du jour n'est plus jamais coupé.** Quand la rangée manque de place
   (mesurée : la largeur du compte et celle des boutons avec leurs mots), « Écouter » et « Réciter »
   gardent leur symbole seul, dans un cercle de 48 points, avec le même nom pour VoiceOver ; si même
   cela ne tient pas, le compte prend sa rangée au-dessus, comme en grand texte. La largeur des
   boutons avec leurs mots est gardée pour ces mots et cette taille de texte : de nouveaux mots sont
   dessinés une fois en entier pour être mesurés (`bottom-bar-fit.ts`).
3. **« Tu lis l'arabe ? »** : la dernière ligne nomme le menu par le titre qu'il affiche, « menu
   Affichage, en haut du lecteur » (« the Display menu at the top of the reader », « قائمة العرض
   أعلى القارئ »), et non par son symbole (« AA » sur l'iPhone, « Tт » ailleurs). La même phrase
   sert la relecture de la présentation. La feuille prend le papier, les trois réponses la carte
   blanche et son ombre, comme dans la maquette.
4. **Marque-pages vides** : plus de second bouton « Reprendre page N » ; la carte au-dessus est le
   seul bouton plein de l'écran.
5. **Mémoriser › Lire** : la marque de fin de verset du lecteur (۝ et le numéro, dans l'or) et la
   basmala au-dessus du premier verset, sauf Al-Fatiha et At-Tawba (la même règle que le lecteur,
   `opensWithBasmalaLine`).
6. **Mémoriser** : « Apprendre par cœur » une seule fois, en grand titre ; la barre garde son bouton
   retour, sans titre.
7. **Un nombre reste avec son mot** : dans les textes du lecteur et de Mémoriser, l'espace entre un
   mot et un nombre est insécable (« Page 11 », « verset 75 », « 3 pages sur 5 »), gardé par un test.
   Restent ordinaires : ce que dit VoiceOver, et « Reprendre page N » / « Commencer page N », que la
   carte de l'accueil dit aussi (textes de l'accueil, pas de ce lot).
8. **La bulle de « Réciter » a sa pointe**, qui vise le milieu de « Réciter » mesuré par la barre,
   avec ou sans son mot, du côté de fin (à gauche en arabe).
9. **Écarts au registre** : 433 à 433.

**Pas changé, à confirmer par le propriétaire** : trois sourates et demie visibles dans l'onglet
Coran au lieu de cinq (D108) ; le segment choisi plus sombre que sa piste la nuit ; un « « » seul en
fin de ligne dans le sens de QuranEnc, texte qui ne doit pas être modifié.

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir sur le simulateur : la
première lettre de « Reprendre », la barre à 375 et 320 points, la pointe de la bulle sur le verre
d'iOS, et la carte des réponses la nuit.

## D121 — Les défauts d'interface de Proches, Profil et Réglages (TestFlight 20261206.291, 6 décembre 2026)

**Contexte** : relecture du 6 décembre 2026 (`/home/claude/gen/revue-ui/proches-profil-reglages/rapport.md`,
16 défauts). Méthode : un test qui échoue, puis le code ; captures web avant / après dans
`corrige/` du même dossier. Aucune dépendance nouvelle.

1. **Khatma terminée** : la page défile quand elle dépasse l'écran (375 × 667, 320 × 568, grand
   texte) ; sur un grand iPhone elle ne bouge pas (`scroll-views.md › Best practices`).
2. **Présentation revue depuis Réglages** : le titre et la flèche suivent le ciel comme l'heure et
   la batterie : clairs sur un haut sombre, à l'encre ailleurs, jamais le vert (`barInkOf`,
   `liquid-glass.md` : des mots monochromes sur le verre).
3. **Mentions et licences** : chaque fichier de notices dit, entre « --- Shown in the app --- » et
   « --- End of what the app shows --- », ce qu'une licence demande de montrer (l'œuvre, son auteur,
   sa licence et son texte quand elle l'exige, la source, les changements des œuvres sous CC BY) ;
   le reste du fichier est la note du projet, jamais dans l'appli (la notice des données du Coran,
   générée avec son empreinte par `tools/quran-data`, a sa partie publique dans
   `tools/licences/public/quran-data.txt`, ses citations vérifiées mot pour mot ; de même celle des
   images du jardin, générée par `tools/garden-pictures`). Les textes des licences Apache
   2.0, OFL 1.1 et BSD à 3 clauses (ieee754) sont donnés entiers. Les lignes coupées à 100
   caractères sont recollées pour la colonne d'un téléphone. Un test échoue si une note de travail
   (décision, chemin, « owner », tâche, commande, miroir, branche) repasse dans la page, ou si une
   mention exigée disparaît. Les crédits des œuvres CC0 (Quaternius, Kenney, les sons) restent en
   une ligne : rien ne les exige, ils remercient.
4. **Titres en arabe** : Amiri seulement pour un titre qui a des lettres arabes ; un prénom latin
   et des chiffres gardent Fraunces.
5. **« المصادر والتراخيص »** (les sources et les licences) remplace « الإشعارات والتراخيص », qui
   commençait par le mot des notifications (`ux-writing` › Naming : le nom dit ce que la page
   contient, et ne se confond pas avec la ligne voisine).
6. **La démonstration dans la langue de l'appli** : le groupe « Famille » s'écrit « Family »,
   « العائلة » ; ses personnes « مصطفى », « سارة », « تغريد », « عمر » en arabe (`friends.demo`), tant
   que personne ne les a renommées.
7. **Une seule démonstration** (règle) : partout où elle paraît, les mêmes personnes et les mêmes
   chiffres. La semaine d'exemple de Proches est la semaine du groupe « Famille » de la
   démonstration (Mostapha, toi, Sarah ; pas Taghread, dont la demande attend) ; « toi » y est,
   comme dans la page du groupe, le nombre de pages que la personne a vraiment lues pour la
   première fois cette semaine, tiré du journal du téléphone : le même que les pages du Profil.
   Les autres sont ceux de la démonstration. Reste différent : la page 8 de la présentation, qui
   montre la maquette (Mostapha 41, toi 23, Taghread 18) avant toute donnée.
8. **« Toi » dans un classement** : la pastille verte de la personne, avec sa silhouette, et son
   nom en vert, comme la maquette `decouverte-proches` ; plus de lavis d'eau sur sa ligne. Une
   personne garde sa couleur partout (l'exemple prend les identifiants de la démonstration).
9. **Rien sous la barre d'onglets au repos** dans le jardin d'un proche : la hauteur de la barre
   reste vide sous la carte (D109, point 11).
10. **Réglages** : une ligne qui ouvre une page écrit ses mots à l'encre, plus dans la teinte du
    bouton du système (`grouped-list.tsx`).
11. **Khatma pour un défunt** : la légende de l'anneau dit « En cours » (toute part en lecture,
    la mienne comprise, comme l'anneau la dessine) ; « Commencer » remplace la présentation, et le
    retour de la khatma faite mène à Proches ; les retours de secours vont à Proches, plus à Coran.
12. **Mes jardins** : les mots d'une carte s'arrêtent 80 points avant le bord de la carte, où se
    lève l'image, et passent à la ligne (la date reste entière).
13. **Profil › Mois** : une date de deux chiffres déborde de sa colonne au lieu d'être coupée.
14. **Petits mélanges** : chiffres latins dans la ligne d'heure (Android et web) ; « ≈ » avant son
    chiffre en arabe (marque droite-à-gauche) ; boutons d'une page de proche en casse de titre en
    anglais (« Read with Him », « Pin to the Top of My Friends ») et titres accordés (« His
    Gardens », « حدائقها ») ; « Notices and Licenses » (orthographe américaine, celle de
    « Recognize ») ; « Eau envoyée » une fois l'eau envoyée (un bouton garde son nom, charte ›
    Voix) ; « Lis avec tes proches. » en Title 1, le message de l'écran, sur une ligne.

Écarts au registre (`docs/design/SKILLS.md`) : 434 à 436.

**Pas vérifié sur un iPhone** : la page qui défile au plus grand texte, la couleur de la barre de la
présentation revue sur chaque ciel, l'encre des lignes de Réglages (SwiftUI), l'espace sous la
barre d'onglets du jardin d'un proche, l'arabe en miroir (Proches, Profil), la ligne d'heure du
système (le sélecteur d'iOS suit la langue du téléphone).

_Changerait si_ le propriétaire choisit un autre nom arabe pour les licences, l'anglais britannique,
ou un exemple de Proches aux chiffres de la maquette plutôt qu'à ceux de la démonstration.

## D122 — Les défauts d'interface de l'accueil et de la présentation, après le TestFlight 20261206.291 (6 décembre 2026)

**Contexte** : le propriétaire a signalé « des bugs dans le UI » sur la version 20261206.291 ; un
relecteur les a cherchés (`/home/claude/gen/revue-ui/accueil/rapport.md`). Ce lot corrige ceux de
l'accueil, de la présentation du premier lancement et de sa relecture. Méthode : pour chaque
défaut, un test qui échoue, vu en échec, puis le code (`test-driven-development`) ; chaque
correction visible regardée sur l'export web, à côté des maquettes validées (images avant et après
dans `/home/claude/gen/revue-ui/accueil/corrige/`). Aucune nouvelle dépendance, aucune règle du
domaine changée.

1. **Arabe : le haut des grands titres n'est plus coupé.** Amiri Bold demande 1,758 fois sa taille
   en hauteur de ligne (mesuré dans le fichier de la police : montée 1124, descente 634 pour 1000) ;
   les titres lui en donnaient 1,2 à 1,3 et iOS coupait ce qui dépassait en haut de la première
   ligne (« اقرأ » se lisait « اقرا »). Les quatre styles arabes prennent ce que la police demande,
   en points entiers : 40/71, 43/76, 35/62, 27/48 (`AMIRI_BOLD_LINE_EM`, `arabicTitleStyles`). Un
   test lit le fichier de la police et tient chaque titre arabe à cette règle. Partout où un titre
   passe par `AppText` (accueil, présentation, Profil, Proches, feuilles) ; les titres latins ne
   changent pas. Ce que cela pousse : un titre arabe d'une ligne grandit de 13 à 24 points (son
   bloc pousse le sous-titre de l'accueil et les mots de la présentation vers le bas ; la
   présentation les remonte s'ils n'ont plus la place, point 3) ; un titre de deux lignes a plus
   d'air entre ses lignes que la maquette (écart 437). La charte est mise à jour.
2. **Page 4 « Ton objectif du jour » : la feuille aux mesures de la maquette.** Elle faisait environ
   615 points sur un iPhone de 393 points de large, la maquette 527 (`apres-page4-fr.jpg`, proto
   `app.css` `.sheet`) : marges 20, 18 et 18, le texte 3 points sous le titre, le résultat 9 points
   sous la durée et 11 points à l'intérieur, « Me le rappeler » sur une rangée de 31 points, 12
   au-dessus et 8 au-dessous, les moments de 44 points espacés de 8, la note 9 points sous eux, le
   bouton 14 sous la note. Elle se pose à 30 points du bord bas, comme la maquette (8 au-dessus de
   la zone sûre quand il n'y a pas de barre d'accueil). Son haut ne monte jamais au-dessus de la
   pastille « Dans un mois », 8 points sous elle : plus haute que cette place (320 points de large),
   elle garde cette place et son contenu défile (choix du coordinateur).
3. **Petits écrans.** Les mots d'une page sont mesurés : sur un écran court, le jardin de l'histoire
   leur cède la place d'abord (jusqu'à 60 % de sa taille), et les mots montent, au-dessus de
   « Touche ton jardin : une page suffit. » à la page 3 ; plus hauts que leur place au-dessus du
   fil des pages, ils défilent (page de la voix à 320 points). « Tu lis l'arabe ? » finit au-dessus
   du fil : sa dernière réponse et sa note s'atteignent en faisant défiler, et la réponse coupée au
   bord montre qu'il y a une suite (`scroll-views.md › Make it apparent when content is
scrollable`) ; elle ne rebondit que si elle défile. Page 8 : l'étiquette du proche reste sous la
   tienne, jamais dessus (les jardins rétrécissent avec l'écran, les étiquettes non).
4. **« Jardin 1 sur 7 »** suit le jardin quand il recule : en haut du jardin de devant, à côté de
   lui, sur aucune île (`apres-page2-fr.jpg`). Un test vérifie qu'elle ne touche aucune île, de
   320 à 430 points de large, dans les deux sens d'écriture.
5. **Le soleil d'une page ne touche jamais ses mots** : son disque reste à 16 points au moins
   au-dessus d'eux (`storySunShape.aboveWords`). Il ne descend plus là où l'écran est court.
6. **Arabe, page des proches** : les jardins étaient retournés deux fois (par la mise en page, puis
   par `left`, que React Native retourne en arabe), les étiquettes une fois. Jardins, étiquettes et
   jardins à venir (page 3) sont posés de la même façon, dans une rangée large comme l'écran et
   déplacés par une translation (`PhysicalPlace`) : « أنت » sous ton jardin, à droite.
7. **« Me le rappeler »** : en gras, 15 points, à l'encre des mots, comme la maquette ; son
   interrupteur en face de lui. Cause vérifiée dans React Native 0.88 : `Switch.js` pose un
   interrupteur iOS en haut de sa rangée (`alignSelf: 'flex-start'`), quelle que soit la rangée ;
   la taille de sa boîte, elle, est bien celle de l'interrupteur (`IOSSwitchShadowNode.mm`).
   Corrigé pour toutes les rangées à interrupteur de la présentation.
8. **Au retour d'un hizb terminé**, le compte d'un hizb n'est jamais écrit avec le numéro du
   suivant : le compte retenu jusqu'à la goutte est celui du hizb qui pousse, ou n'est pas retenu.
9. **La feuille « Hizb terminé » sans le moment du jardin** : établi sur l'export web, avec des
   traces temporaires (retirées). Ce n'était pas seulement le web : un hizb fini sur sa dernière
   page, rien du suivant lu, l'élément suivant n'a pas encore germé, donc rien « ne poussait » ;
   la fin de la plante ne jouait pas, ni caméra ni goutte, et la feuille montait sur son repli
   (3 s ; 1,5 s avec « Réduire les animations », ce qu'avait vu le relecteur). Le même code tourne
   sur l'iPhone. Maintenant la plante finit de pousser devant la personne, avec le moment d'un hizb
   terminé (D111), la caméra la trouve (le jardin montre l'étape de la croissance dès qu'elle
   commence), le mot de la goutte nomme l'élément sur lequel elle tombe (« Une goutte pour le
   grenadier », pas le parterre à venir), puis la feuille monte 0,3 s après le retour de la caméra.
   Vu sur l'export web : caméra à 0,5 s, retour à 5,4 s, feuille à 5,7 s.
10. **Détails** : en arabe, « الفاتحة » dans la capsule « أستمع » et des initiales arabes à la
    page 9 (celles des noms que la page 8 écrit déjà, م ت س ; le français garde celles de la
    maquette) ; la date de l'accueil garde sa place sans la pastille de série (`alignContent`) ;
    « Prochain élément, au hizb 3 : parterre. » en minuscule dans la phrase.

**Pas changé ici** (redonné dans le rapport) : le titre de la fiche du compte ouverte depuis
Réglages (« Ton jardin est prêt. » pour un jardin déjà avancé : question au propriétaire) ;
« Mes jardins » et l'en-tête « Présentation » de la relecture (autre lot).

**Écarts au registre** (`docs/design/SKILLS.md`) : 437 à 442.

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir sur le simulateur ou un
iPhone : surtout les titres arabes (le web ne coupe pas : seule une capture du simulateur prouvera
le point 1), l'interrupteur en face de son libellé, la page 4 sur un iPhone SE, la feuille du hizb
après le moment, la page des proches et les jardins à venir en arabe (l'export web ne retourne pas
la mise en page).

_Changerait si_ le propriétaire préfère un interligne arabe plus serré (il faudrait alors une
marge au-dessus du titre plutôt qu'une ligne plus haute), ou une autre règle pour les écrans de 320
points.

## D123 — Amiri Bold ailleurs : aucune lettre coupée dans les noms en or, les récitants et la doua (6 décembre 2026)

**Contexte** : D122 a corrigé les grands titres arabes. D'autres textes sont écrits en Amiri Bold
(`fontFamily.quranTitle`) sur une ligne plus basse que la police : noms de sourate en or, noms des
récitants, doua d'une khatma terminée, cartouches. Sur la capture du simulateur (onglet Coran), la
madda de « آل عمران » était coupée net.

**La règle exacte, lue et mesurée** (`systematic-debugging`) :

1. **Où va le manque.** Dans React Native 0.88, une ligne plus basse que la police
   (`UIFont.lineHeight`, 1,758 fois la taille pour Amiri Bold) ne reçoit aucun décalage
   (`RCTApplyBaselineOffsetForRange` s'arrête : le réglage `enableIOSCompressedTextFrameAdjustment`
   est éteint par défaut et l'appli ne l'allume pas). TextKit garde alors le bas de la police sur le
   bas de la ligne : **tout le manque tombe en haut**. La ligne de base est à « ligne − 0,634 ×
   taille » sous le haut du texte. Une ligne au moins aussi haute que la police est centrée (iOS,
   Android, web). Vérifié sur la capture : la madda de « آل عمران » (rangée 20/30) s'arrête 17,33
   points au-dessus de la ligne de base ; la règle dit 17,32 (si le manque était partagé, 19,9).
2. **Qui coupe.** Le texte lui-même : `RCTParagraphComponentView` dessine dans une vue aussi grande
   que le cadre du texte, remplissage compris (`_textView.frame = self.bounds`), et rien n'est
   dessiné hors de cette vue. Pas un parent.
3. **La hauteur réelle des lettres** (fichier de la police, Pillow avec libraqm,
   `tools/design-qa/font_band.py --amiri-bold-texts`) : noms de sourate jusqu'à 1,005 em au-dessus
   de la ligne de base (la hamza de « الأنعام »، « الأعراف »، « الأنفال »، « الأنبياء ») et 0,662 em
   dessous (« القلم ») ; noms des récitants jusqu'à 0,795 em (« عبد الباسط عبد الصمد ») ; « تقبّل الله
   منك » jusqu'à 1,100 em (la chadda et le petit alif au-dessus de « الله »).

**Avant cette correction, sur iPhone** (calcul de la règle sur les vrais textes ; les points sont
ceux du téléphone, la carte partagée en pixels de l'image) :

| Style (où)                                                  | Coupé aujourd'hui ?                                                                                  | Corrigé comment               |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------- |
| `readerShapes.arabicName.large` 28/40 (carte « Reprendre ») | Oui, en haut, jusqu'à 5,9 pt, 13 noms sur 114 (hamza, madda, lam et kaf) ; en bas 0,8 pt (« القلم ») | `AmiriBoldText`               |
| `readerShapes.arabicName.row` 20/30 (rangées des sourates)  | Oui, en haut jusqu'à 2,8 pt, 8 noms (آل عمران، الأنعام، الأعراف…) ; en bas 0,6 pt                    | `AmiriBoldText`               |
| `reciterName` 19/26 (mur des récitants)                     | Oui, 8 noms sur 9, jusqu'à 1,2 pt en haut (le haut des alifs et lams)                                | `AmiriBoldText`               |
| `reciterName` 19/26 (téléchargements en arabe : sourates)   | Oui, 87 noms sur 114, jusqu'à 5,1 pt en haut ; en bas 0,5 pt                                         | `AmiriBoldText`               |
| `reciterNameBar` 18/24 (barre d'écoute en arabe)            | Oui, les 9 noms, jusqu'à 1,7 pt en haut                                                              | `AmiriBoldText`               |
| `reciterNameHero` 24/34 (téléchargements)                   | Oui, 2 noms, 0,3 pt en haut                                                                          | `AmiriBoldText`               |
| `reciterNameLarge` 30/44 (lecteur audio)                    | Non (1,1 pt de marge)                                                                                | `AmiriBoldText` (même règle)  |
| `surahName` 28/48 (`ArabicDisplayText` : Mémoriser, khatma) | Noms : non en haut, 0,8 pt en bas (« القلم ») ; « تقبّل الله منك » : 0,6 pt en haut                   | `AmiriBoldText`               |
| `shareCardShape.dua` 84/104 px (image partagée)             | Oui, 42 px sur les 92 de l'encre au-dessus de la ligne de base                                       | `AmiriBoldText`               |
| `OpticalArabic` 22 et 26, ligne de la police (Mémoriser)    | Non en haut ; en bas 0,6 et 0,7 pt (« القلم »)                                                       | `AmiriBoldText`               |
| Cartouches (`centredLine`, lecteur et « Comprendre »)       | Non : leur ligne tient l'encre                                                                       | `AmiriBoldText` (aucun effet) |
| Tête de page de la présentation, 21, « سورة الفاتحة »       | Non                                                                                                  | `AmiriBoldText` (aucun effet) |

**Ce qui est fait.**

1. **Un seul endroit : `AmiriBoldText`** (`src/ui/components/amiri-bold-text.tsx`). Le texte garde
   l'interligne de sa maquette ; il reçoit en haut et en bas la place que son encre demande, dans
   les deux placements (iOS en ligne courte, et centré), reprise par une marge négative : son cadre
   grandit, rien autour ne bouge (`amiriBoldRoomStyle`, construit sur `inkRoomStyle`, l'outil déjà
   employé pour le texte du Coran). La place suit la taille du texte choisie par la personne, sauf
   pour l'image partagée (`allowFontScaling={false}`). L'encre retenue est celle de tous les textes
   que l'appli écrit dans cette police (`amiriBoldInkMetrics` : 1,100 em en haut, 0,663 en bas).
   Pourquoi pas une ligne plus haute (exemple de la mission, D122) : cinq noms de récitants sur
   neuf passent sur deux lignes dans le mur ; leurs lignes s'écarteraient et le mur grandirait
   (écart 443).
2. **Tous les textes en Amiri Bold y passent** : noms des récitants (mur, barre, lecteur,
   téléchargements), noms en or de l'onglet Coran, `ArabicDisplayText` (Mémoriser, khatma
   terminée), doua de l'image partagée, Mémoriser (`OpticalArabic`), les deux cartouches et la tête
   de page de la présentation. Les quatre titres de D122 (`AppText`) ne changent pas.
3. **Les tests** : `src/ui/__tests__/amiri-bold-line.test.tsx` lit la police, trouve tous les styles
   Amiri Bold des jetons (un nouveau style échoue tant qu'il n'est pas tenu à la règle), vérifie à
   1, 1,5, 2 et 3 fois la taille qu'aucune encre ne sort du cadre et que le cadre ne prend pas de
   place, vérifie le rendu de `AmiriBoldText`, et refuse tout fichier qui écrirait la police
   lui-même. `tools/design-qa/test_design_qa.py` vérifie que `amiriBoldInkMetrics` tient l'encre de
   chaque texte (114 noms, 114 cartouches, 9 récitants, la doua des trois langues). Le test du
   cartouche du lecteur demandait « aucun remplissage » ; il demande maintenant « le remplissage
   repris par la marge » (même intention : rien ne bouge).
4. **La preuve sur le simulateur** : quatre captures de plus au contrôle des écrans (101 au lieu de
   97, les 97 inchangées) : `ecran-coran-reprendre-fr-clair` (onglet Coran, « Reprendre » sur la page
   128, « الأنعام » en or ; en français, car en arabe la carte écrit le nom comme titre, en style de
   D122, sans nom en or), `ecran-recitants-ar-clair`, `ecran-lecteur-audio-ar-clair`,
   `ecran-lecteur-ecoute-ar-clair` (page 128, « سورة الأنعام », et la barre d'écoute avec le nom en
   arabe). Les écrans d'« Écouter » sont ceux de démonstration de la version de contrôle
   (`listeningPreview`), hors ligne. Comme tous les écrans autres que l'accueil, elles attendent un
   temps fixe (9 à 13 s), pas le signal `rest` que seul l'accueil donne (D117) ; environ 1 min 20
   de plus. Le contrôle sait ouvrir la page à reprendre (`resumePageAsked`).

**Vérifié sur l'export web** (douze écrans, avant et après, à 3 pixels par point) : identiques au
pixel (sauf le temps de lecture qui avance dans la barre) ; le web ne coupe pas, il prouve seulement que rien n'a
bougé. Planches à côté des maquettes : `/tmp/amiri-measure/planche-*.jpg` (hors dépôt).

**Pas vérifié** : rien ne tourne sur iPhone ici ; la preuve sera les quatre captures du prochain
contrôle. L'image partagée n'a pas été regardée.

**Trouvé, pas corrigé ici** (questions au propriétaire) : des textes de l'interface en arabe portent
deux signes empilés sur un alif (« أُرسل » : 1,335 em, plus haut que la police elle-même) ; si l'un
d'eux est un titre (styles de D122), son haut reste coupé même avec la ligne de D122. Le texte du
Coran dans `QuranText` a déjà sa place d'encre (`useQuranInkRoom`) ; d'autres usages directs de la
police du Coran (liste groupée, rangées de détail…) n'ont pas été mesurés.

_Changerait si_ le propriétaire préfère que les noms soient placés sur iPhone exactement comme sur
le web (centrés dans leur ligne) : il faudrait alors la ligne de la police et des marges, au prix
du mur des récitants.

## D124 — Le test instable du jardin et le compte du jour du dock sur deux lignes (6 décembre 2026)

1. **Le test `garden-view-3d-first-frame` échouait au hasard : la cause est dans le test, pas
   dans le jardin.** Reproduit seul : 1 échec sur 10 (le cas « empty buffer », « Exceeded timeout
   of 5000 ms », 13,3 s). Le premier contexte GL charge three.js à la demande (`engineModules`,
   voulu pour que les écrans sans jardin 3D ne le chargent pas). Ce chargement unique tombait dans
   le temps du cas qui crée le premier contexte : mesuré à 13 294 ms à cache de transformation
   froid (chaque modification de ces fichiers le refroidit), 297 ms à chaud, davantage sous charge.
   Avec `--no-cache`, l'échec est certain (3 sur 3). Un deuxième défaut du même test est apparu sous
   charge : le cas « téléphone » supposait que la prochaine image d'écran ne passe pas pendant le
   `act` ; dans Jest une image est une minuterie de 0 ms, qui passe dès que le `act` prend une
   milliseconde de plus (avec 30 ms de retard : 3 échecs sur 3). Sur l'iPhone, ni l'un ni l'autre
   n'existe : le code de three.js est déjà dans l'appli, et que l'image vienne tôt ne change rien
   (l'image du jardin reste jusqu'à ce que le fil GL ait dessiné). **Corrigé dans le test** :
   three.js est chargé avec le fichier de test ; le cas « téléphone » tient lui-même la prochaine
   image d'écran et la donne quand il veut. Rien n'est allongé ni retiré de ce qu'il vérifie.
   Preuve : 30 réussites sur 30 seul (charge 1,3 à 2,9), 10 sur 10 avec trois autres fichiers du
   dossier en `-w 2` (charge 2,0 à 3,8), 2 sur 2 à cache froid.
2. **Le compte du jour du dock s'écrivait sur deux lignes, deux images, à chaque ouverture de
   l'accueil.** Les images du lot D122 (`hizb-retour`) ne le montrent pas : « 6 pages sur 5 » y
   est sur une ligne, au-dessus du bouton. Mesuré image par image sur l'export web (une sonde dans
   le navigateur, 6 largeurs de 320 à 430 points, fr, en, ar, 3 états) : le dock essaie d'abord le
   compte à côté du bouton (D90), le voit casser par `onLayout`, une image trop tard, puis le met
   au-dessus du bouton (D107). Le compte était donc dessiné sur deux lignes pendant 2 images dans
   39 cas sur 54 : de 320 à 375 points dans les trois langues, à 393 selon l'état, en arabe
   jusqu'à 430 ; et de nouveau à chaque nouveau compte (la goutte : « 5 » puis « 6 pages sur 5 »).
   Ce n'est pas un effet de police du web : Fraunces et Amiri sont dans l'appli. Le mécanisme
   (mesure après l'image) est le même sur l'iPhone ; qu'une image y soit vraiment montrée n'est pas
   vérifié ici. **Corrigé** : le compte est mesuré dans un effet de mise en page, avant que l'image
   soit dessinée (`measure-now.ts`, `getBoundingClientRect` des éléments de React Native comme du
   navigateur) ; `onLayout` reste en secours. Après : 0 image sur deux lignes dans les 54 cas, mêmes
   dispositions finales, dock identique à l'image près. Au-dessus du bouton, le compte le plus long
   tient sur une ligne à 320 points : 178 points en français (« 604 pages sur 60 »), 165 en
   anglais, 204 en arabe, pour 280 de place. Avec le grand texte (au-delà de 1,35), le compte est
   au-dessus du bouton et peut passer à la ligne entre deux mots, comme avant.

**Écart au registre** (`docs/design/SKILLS.md`) : 445.

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir : l'accueil sur un
iPhone SE et un 16 Pro Max, en arabe, à l'ouverture et au retour d'une page lue.

_Changerait si_ le propriétaire préfère que le compte reste toujours au-dessus du bouton (plus de
changement de disposition quand un compte plus long arrive à 393 points).

## D125 — Les titres arabes à signes empilés : la place de toute l'encre, la ligne de D122 gardée (6 décembre 2026)

**Contexte** : question 1 de D123. Deux signes empilés sur une lettre (« أُرسل » : hamza et damma
sur l'alif ; « يُحمَّل » : damma, puis chadda et fatha) montent plus haut que la boîte d'Amiri Bold
(1,124 em), donc plus haut que la ligne que D122 donne aux titres arabes de `AppText` ; iOS coupe
ce qui dépasse en haut du cadre du texte (règle de D123). Mesure du coordinateur, refaite ici
(Pillow + libraqm, contours des glyphes, variables retirées) : 2432 lignes arabes dans les
fichiers de langue, 363 au-dessus de 1,124 em ; la plus haute 1,38 em (`onboarding:scenes.voice`),
la plus basse 0,778 em sous la ligne de base (un verset dans `notifications:kinds.dead.title`).

**Quels titres arabes sont touchés aujourd'hui** (lecture du code : un texte écrit par un style de
titre de `AppText` ; 35 clés trouvées directement, 46 titres dont le texte vient d'une variable ne
sont pas suivis) :

| Titre (style)                                                               | Encre (haut / bas) | Coupé aujourd'hui |
| --------------------------------------------------------------------------- | ------------------ | ----------------- |
| `listening:failed.modelFailed.title` « لم يُحمَّل النموذج الصوتي » (title1)    | 1,160 / 0,557 em   | 1,0 pt en haut    |
| `memorial:complete.title` (title1)                                          | 1,157 / 0,301 em   | 0,9 pt en haut    |
| `memorial:born.title` (title2)                                              | 1,157 / 0,311 em   | 0,6 pt en haut    |
| `onboarding:pages.hizb40.title` « تُفتح الأبواب. » (title1, s'il est montré) | 1,157 / 0,557 em   | 0,9 pt en haut    |
| `account:profile.changeTitle` (title1)                                      | 0,735 / 0,646 em   | 0,2 pt en bas     |

Les autres chaînes hautes (`home:added.title`, 1,339 em, n'est utilisée nulle part dans le code ;
les titres des notifications, la bannière du système et l'aperçu en `subheadEmphasized` ; les
messages) sont écrites dans la police du système, pas en Amiri Bold.

**Ce qui est fait.**

1. **Une seule mesure pour tout l'Amiri Bold** : `amiriBoldInkMetrics` tient désormais 1,38 em en
   haut et 0,778 em en bas, l'encre de toutes les lignes arabes des fichiers de langue, et non plus
   seulement des titres d'aujourd'hui : une nouvelle traduction ne peut pas être coupée.
2. **Les titres arabes de `AppText`** gardent la ligne de D122 (40/71, 43/76, 35/62, 27/48) et
   reçoivent, comme `AmiriBoldText`, la place de cette encre en haut et en bas, reprise par une marge
   négative (`useAmiriBoldRoom`, sur `inkRoomStyle`) : 11, 12, 10 et 8 points en haut, 7, 7, 6 et 5 en
   bas, à la taille de texte par défaut ; la place suit la taille choisie. Les marges données par
   l'écran sont gardées. Un titre latin ne change pas.
3. **Parents qui coupent** (`overflow: 'hidden'`) : cherchés dans les fichiers qui écrivent un titre
   et dans les composants communs (`Card`, feuilles, cartes). Aucun titre n'est au ras d'un bord
   qui coupe : la carte d'un proche (`friend-card-grid`) a 16 points au-dessus du nom, pour 8
   demandés ; la carte d'un jardin (`my-gardens`) met le titre sous une ligne de note ; `Card`
   (8 ou 16 points de marge intérieure) ne porte pas de titre dans le code lu ; la carte de
   `phonetics-page` coupe sous le titre, pas autour. `AmiriBoldText` demande plus de place qu'en
   D123 (un nom de récitant 14 points en haut, le nom en or de « Reprendre » 18) : sa carte ne coupe
   pas, et les noms en arabe ne montent pas si haut.
4. **Les tests** : `tools/design-qa/test_design_qa.py` lit la police et toutes les lignes arabes des
   fichiers de langue (`font_band.arabic_locale_lines`, `ink_box`) et échoue si l'une monte ou
   descend plus loin que `amiriBoldInkMetrics` ; `amiri-bold-line.test.tsx` vérifie la place des
   quatre titres à 1, 1,5, 2 et 3 fois la taille, la mesure retenue, et le rendu d'un titre arabe et
   d'un titre latin de `AppText`.
5. **La preuve sur le simulateur** : aucune capture arabe existante ne montre un titre à signes
   empilés. Une capture de plus (102) : `ecran-ecoute-echec-ar-clair`, l'écran d'écoute quand le
   modèle vocal ne se charge pas, titre « لم يُحمَّل النموذج الصوتي ». La version de contrôle y mène
   seule : moteur simulé qui échoue ainsi (scénario `model-failed`), présentation de l'écran déjà
   vue, écran marqué comme ouvert depuis l'appli (`startsListening`) ; le moteur simulé n'ouvre aucun
   micro. Temps fixe de 11 s, comme les autres écrans que l'accueil (D117).

**Vérifié sur l'export web** : douze écrans en arabe et en français, avant et après, identiques au
pixel hors du jardin 3D (son rendu varie d'une image à l'autre) ; l'écran d'échec s'affiche avec son
titre entier.

**La police du texte courant en arabe** (`AppText` hors titres : la police du système, SF Arabic
sur iOS) : pas mesurée, elle n'est pas sur cette machine (police d'Apple). La même règle d'iOS
s'applique à elle : une ligne plus basse que la police (body 17/23) perd le haut, et les signes
empilés de « أُرسل » sont du texte courant (`friends:row.sentToast`, toasts). À regarder sur une
capture du simulateur ; pas corrigé ici.

**Pas couvert** : un nom écrit par la personne (un proche, un défunt) dans un titre peut porter
d'autres signes ; la mesure couvre les fichiers de langue, pas ce que tape la personne.

**Écart au registre** : 446.

## D126 — Ce que montrent les captures du simulateur des lots D119 à D122, et un nom de sourate en lettres latines en arabe (6 décembre 2026)

**Contexte** : le contrôle « iOS check » 47682675224 a tourné sur le commit 9d92eab (lots D119 à
D122) : 97 captures sur 97, chasse au plantage « VERDICT: OK ». Le coordinateur a regardé les
captures, à côté de celles du TestFlight 20261206.291 (commit 8a92e60).

**Vu corrigé sur le simulateur** (avant → après) :

1. Arabe, page 1 : « ارض جرداء. » → « أرض جرداء. » : la hamza n'est plus coupée (D122, point 1).
   Les autres titres arabes de l'accueil et de la présentation sont entiers.
2. Page 4, français et arabe : la feuille « Ton objectif du jour » laisse voir le jardin, et
   l'interrupteur est en face de « Me le rappeler » (D122, points 2 et 7).
3. « Jardin 1 sur 7 » est à côté du jardin de devant, sur aucune île ; le soleil ne touche plus les
   mots (D122, points 4 et 5).
4. Arabe, page des proches : « أنت » est sous ton jardin, à droite ; « مصطفى » sous le sien
   (D122, point 6).
5. Revoir la présentation : « Présentation » / « التعريف » se lit sur chaque ciel, clair et sombre
   (D121, point 2).
6. Arabe : la capsule de la page de la voix écrit « الفاتحة، الآية 5 » ; les parts de la khatma
   partagée portent des initiales arabes (D122, point 10).
7. Accueil : « Hizb 3 : 0 page sur 10 » après un hizb terminé ; la date garde sa place sans la
   pastille de série (D122, points 8 et 10).
8. Proches et jardin d'un proche : la pastille « Exemple » (D119).

**Trouvé sur ces captures et corrigé ici** : en arabe, la page « D'où vient ce passage ? » de la
présentation écrivait « Al-Kahf، الآية 10 » sous le sceau et sur la carte du passage trouvé. Elle
écrit « الكهف، الآية 10 », comme la page de la voix depuis D122 (`recognition-demo.tsx`). Test
d'abord, vu en échec (`arabic-demo-names.test.tsx`). Les autres endroits qui nomment une sourate
ont été relus : ils suivent déjà la langue.

**Vu, pas changé (questions au propriétaire)** :

- Un titre arabe sur deux lignes a plus d'air entre ses lignes qu'avant (interligne de la police,
  D122, écart 437). Avec la place d'encre de D125, on pourrait revenir à l'interligne serré de la
  maquette sans rien couper ; le risque est que les signes de deux lignes se touchent.
- Revoir la présentation, dernière page : « Me le rappeler » est une petite étiquette sans
  interrupteur, alors que la page 4 du premier lancement a l'interrupteur. C'était déjà le cas
  dans le TestFlight.
- Arabe, page « هل تقرأ العربية؟ » : la carte d'aperçu écrit « الفاتحة · ١ » en chiffres arabes
  orientaux, le reste de l'interface écrit 1, 2, 3.
- Anglais, accueil : « An orange tree is growing » passe sur deux lignes, avec « growing » seul.

**Pas vérifié** : les lots D123 à D125 ne sont pas dans ces captures (prochain contrôle : 102
captures) ; rien sur un iPhone réel ; le grand texte ; VoiceOver.

**Suite, le même soir : le second contrôle** (« iOS check » 47694149883, commit 9687d3b, lots D123
à D126) : 102 captures sur 102, chasse au plantage « VERDICT: OK », « CI » de GitHub réussie.

- Les cinq nouvelles captures, regardées à taille réelle : la hamza de « الأنعام » est entière sur
  la carte « Reprendre » et dans le cartouche du lecteur ; les neuf noms du mur des récitants, le
  grand nom du lecteur audio et le nom de la barre d'écoute sont entiers ; le titre
  « لم يُحمَّل النموذج الصوتي » garde ses signes empilés (D123, D125).
- Onglet Coran : la madda de « آل عمران », coupée à plat dans le TestFlight, est entière. C'est la
  seule différence de cette capture avec celle du contrôle précédent (une zone de 22 × 3 pixels).
- Les 97 captures communes aux deux contrôles, comparées pixel par pixel : 57 sont identiques ;
  les autres ne diffèrent que par ce qui bouge (jardin, démonstrations : 1 % des pixels au plus), par les deux
  corrections ci-dessus (« آل عمران », un signe de « تقبّل الله منك »), et trois par l'instant de
  la capture (la page « D'où vient ce passage ? » en français et en arabe, prise à un autre moment
  de son histoire ; la bulle « Lis à voix haute, l'appli te suit. » du lecteur simple).
- **Pas prouvé par le simulateur** : « الكهف، الآية 10 » (D126). La capture arabe de cette page a
  été prise pendant « أستمع... », avant la carte ; seul le test le prouve.
- Vu sur le mur des récitants en arabe, pas changé : sous chaque nom arabe, le nom est écrit une
  seconde fois en lettres latines. Question au propriétaire.

## D127 — Titres et noms arabes à la place de la maquette (6 décembre 2026)

**Contexte** : questions de D126. Le propriétaire : « suis la logique, et s'il y a des changements
d'interface, fais-les ». La logique du projet : la maquette validée fait foi. Trois points.

1. **Les titres arabes reprennent l'interligne de la maquette.** D122 leur avait donné la hauteur
   de la police (40/71, 43/76, 35/62, 27/48) : un titre de deux lignes avait plus d'air que la
   maquette et tout ce qui le suit descendait de 13 à 24 points par ligne. Depuis D125, la place
   d'encre garde toutes les lettres quelle que soit la ligne. Ils reprennent donc la ligne de la
   maquette (`kit.css` de l'audit : 1,3, et 1,2 pour le grand titre ; vérifiée aussi dans
   `44abae3e`) : **40/52, 43/52, 35/46, 27/35**, la place d'encre recalculée pour ces lignes
   (`arabicTitleStyles`).

   **Mesuré avant** (Pillow + libraqm, la police de l'appli, comme `font_band.py`) : les titres
   arabes réellement écrits dans un style de titre de `AppText` (34 clés directes, les clés derrière
   les variables quand on peut les suivre : pages de la présentation, écran d'écoute, étapes de
   Mémoriser, titre du compte, des proches…, les 114 noms de sourate, les deux titres de
   l'écran d'erreur), chaque titre coupé en lignes à chaque largeur utile de 140 à 430 points (coupe
   simple, et coupe `push-out` du point 3), chaque paire de lignes voisines dessinée à 3 pixels par
   point, alignée à droite et centrée, puis la plus petite distance entre l'encre d'une ligne et
   celle de la suivante. Pour comparer, toutes les lignes arabes des fichiers de langue (2432) ont
   aussi été mesurées dans les quatre styles, dans une première passe (de 200 à 430 points, les
   espaces insécables pris pour des espaces) : 488 clés s'y touchent, presque toutes des phrases qui
   ne sont jamais écrites en titre.
   - **De 320 à 430 points de large utile : aucun contact**, ni en coupe simple ni en `push-out` ;
     six titres y passent sur deux lignes, le plus proche à 5,0 points
     (« في منتصف الطريق ترتفع / الأسوار. »). De 225 à 430 points, aucun contact non plus ; le plus
     proche à 1,4 point (« لم يُحمَّل / النموذج الصوتي »).
   - **En dessous de 225 points de large utile, des contacts** : « هل / تقرأ العربية؟ » (grand titre,
     jusqu'à 224 points, en `push-out`), « تكفي / لتحيا من جديد. » (title1, jusqu'à 221, en
     `push-out`), « اقرئي مع / أحبّتك » (183), « اقرئي / مع أهلك. » (177), « القراءة / لمتوفّى »
     (grand titre, 173), « تُفتح / الأبواب. » (160). La hampe d'un lam ou la queue d'un ya touche la
     hamza ou le premier lam de la ligne du dessous. Une largeur aussi étroite n'arrive qu'aux tailles
     de texte d'accessibilité (une largeur utile de 327 points à AX2 sur un écran de 375 points
     vaut 213 points à la taille par défaut) ; à toutes les tailles standard, même à xxxLarge sur
     320 points, aucun contact.
   - **Donc** : la ligne de la maquette à toutes les tailles standard ; **la ligne de la police
     (D122) aux tailles d'accessibilité** (`arabicTitleStyle`, à partir de `fontScale` 1,786, AX1
     dans React Native), où aucune paire ne s'approche à moins de 3 points. La maquette ne montre
     pas ces tailles (écart 468 ; `typography` › The Dynamic Type ladder).

   Ce que D122 avait déplacé reprend sa place sans autre changement : le sous-titre de l'accueil, les
   mots mesurés de la présentation (mesurés à l'écran) et le dock lisent la ligne du jeton. Les tests
   de D122 tiennent maintenant la règle « la ligne de la maquette, et l'encre tient dans le cadre plus
   sa place » (`arabic-title-line.test.ts`, `components.test.tsx`).

2. **Sur iPhone, la même place que la maquette.** Une ligne plus basse que la police garde sur iOS
   le bas de la police sur le bas de la ligne (D123) : tout le manque tombe en haut, le texte est
   dessiné plus haut que sur le web, qui partage le manque, de la moitié du manque. Sur iOS
   seulement, le texte descend de cette moitié (`iosShortLineRise`) : 2,6 points pour une rangée de
   sourate (20/30), 3,7 pour un nom du mur des récitants (19/26), 3,8 pour la barre d'écoute (18/24),
   4,1 (24/34), 4,4 pour le lecteur audio (30/44), 4,6 pour le nom en or de « Reprendre » (28/40),
   0,6 pour `ArabicDisplayText` (28/48) ; titres : 9,2 (40/52), 11,8 (43/52), 7,8 (35/46), 6,2
   (27/35). Rien pour une ligne qui tient la police (cartouches, têtes de page, Mémoriser : iOS les
   centre déjà). **Comment** : lu dans React Native 0.88, la vue du texte
   (`RCTParagraphComponentView`) est aussi grande que son cadre (`_textView.frame = self.bounds`) et
   dessine le texte dans le cadre moins son remplissage (`getContentFrame`). Le décalage est donc un
   remplissage de plus en haut, repris par la marge du bas : les lettres descendent, le cadre
   grandit d'autant vers le bas (il garde toute l'encre), rien autour ne bouge. Pas une
   translation : celle que l'appelant donne est gardée telle quelle. Un seul endroit :
   `amiriBoldRoomStyle(…, Platform.OS)` dans `useAmiriBoldRoom`, qui sert `AmiriBoldText` et les
   titres arabes de `AppText`. Rien ne change sur le web ni sur Android (tests sur le style produit).
   Aux grandes tailles de texte, un titre suit la rampe d'Apple de son style, que React Native ne
   donne pas au JavaScript : le décalage y suit le facteur général (`fontScale`), au plus 1 point de
   trop à xxxLarge pour un title1.

3. **Pas de mot seul sur la dernière ligne d'un titre.** Les six styles de titre de `AppText`
   (display, largeTitle, title1, title2 et leurs anciens noms) demandent à iOS la coupe
   `push-out` (`lineBreakStrategyIOS`). Vérifié dans React Native 0.88 : la propriété existe
   (`TextProps.js`, valeurs `none`, `standard`, `hangul-word`, `push-out`, `none` par défaut) et
   passe au style de paragraphe du texte (`RCTAttributedTextUtils.mm`,
   `NSLineBreakStrategyPushOut` : iOS pousse un mot vers la dernière ligne plutôt que d'y laisser un
   mot seul). Android et le web l'ignorent. Le skill `typography` n'en parle pas ; c'est la
   demande de la mission, constatée sur le simulateur (« An orange tree is / growing »).

**Trouvé, pas corrigé ici (zone d'un autre agent)** : le dock de l'accueil
(`garden-panel.tsx`) juge que le compte du jour « a cassé » si la hauteur du texte dépasse 1,5 ligne
du style, mesurée par `onLayout` sur le texte lui-même. Ce cadre comprend la place d'encre (D125) :
en arabe, avec la ligne de la maquette (27/35), le cadre d'une ligne fait 68 points (74 sur iOS
avec le décalage) pour un seuil de 52,5 ; le compte passerait toujours au-dessus du bouton. Avec la
ligne de D122 il faisait 61 points pour un seuil de 72. Correction proposée : mesurer la vue qui
l'entoure (`valueBox`, dont la hauteur est celle des lignes, la place d'encre étant reprise par les
marges), comme le fait déjà l'effet de mise en page.

**Écarts au registre** (`docs/design/SKILLS.md`) : 468, 469.

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. Le prochain contrôle du
simulateur doit montrer, comparé aux captures de `9687d3b` : les noms en Amiri Bold plus bas des
valeurs ci-dessus, les titres arabes plus serrés et ce qui les suit plus haut, et les titres
coupés sans mot seul à la fin (liste dans le rapport de la mission). La coupe `push-out` face aux
espaces insécables des titres de la présentation (« pour le faire revivre » collé) n'est pas
connue : à regarder sur les captures.

_Changerait si_ le propriétaire préfère la ligne de la police aussi aux tailles standard (plus
d'air, pas la maquette), ou la ligne de la maquette même aux tailles d'accessibilité (des lettres
qui se touchent sur un écran étroit).

## D128 — Le dock garde sa disposition toute la journée, et le compte se lit pendant le gros plan du retour (6 décembre 2026)

**Contexte** : les deux questions laissées par D124. Réponse du propriétaire : « suis la logique, et
s'il y a des changements d'interface, fais-les ». La page d'accueil sera revue (nouvelle
maquette) : ici, le plus petit changement qui règle les deux défauts.

1. **La place du compte du jour ne change plus pendant qu'on regarde.** Avant, le dock choisissait
   « compte à côté du bouton » (D90) ou « compte au-dessus » (D107) d'après le compte du moment : à
   393 points, « 1 page sur 5 » était à côté du bouton et « 2 pages sur 5 » sautait au-dessus,
   pendant la goutte ; en arabe à 430 points, l'inverse (« صفحة واحدة » au-dessus, « 5 صفحات » à
   côté, « 10 صفحات » de nouveau au-dessus). **Maintenant** la disposition est choisie d'après le
   compte le plus large que la journée peut raisonnablement écrire avec l'objectif du jour, dans la
   langue et la taille de texte en cours : une forme par pluriel de la langue sous 100 pages, avec
   le plus de chiffres que cette forme prend, puis les chiffres les plus larges de la police du
   compte (`widestDayCounts` : français 0 et 40, anglais 1 et 40, arabe 0, 1, 2, 10 et 40 ; largeur
   des chiffres de Fraunces dans `DAY_COUNT_DIGIT_WIDTHS`, Amiri Bold a des chiffres de même
   largeur). Ces comptes sont posés, invisibles et muets, dans la largeur du compte, et mesurés
   avant l'image comme en D124. Un compte à trois chiffres reste possible : il passe alors au-dessus,
   une fois, et y reste jusqu'au changement de langue, d'objectif, de taille de texte ou de bouton.

   **Changement visible : sur les iPhone courants (393 et 402 points), le compte est maintenant
   toujours au-dessus du bouton**, en français, en anglais et en arabe. Il n'est à côté qu'à 430
   points en français et en anglais (avec l'objectif de 5 pages et « Reprendre page 7 »).

   | Largeur | fr avant                         | fr après  | en avant                    | en après  | ar avant                          | ar après  |
   | ------- | -------------------------------- | --------- | --------------------------- | --------- | --------------------------------- | --------- |
   | 375     | au-dessus                        | au-dessus | au-dessus                   | au-dessus | au-dessus                         | au-dessus |
   | 393     | à côté à 1, au-dessus dès 2      | au-dessus | à côté à 1, au-dessus dès 2 | au-dessus | au-dessus                         | au-dessus |
   | 402     | à côté à 0 et 1, au-dessus dès 2 | au-dessus | à côté à 1, au-dessus dès 2 | au-dessus | à côté à 0 et 2, au-dessus sinon  | au-dessus |
   | 430     | à côté jusqu'à 99                | à côté    | à côté jusqu'à 99           | à côté    | au-dessus à 1 et 10, à côté sinon | au-dessus |

   Mesuré sur l'export web, objectif 5 pages, bouton « Reprendre page 7 » : place à côté du bouton
   375 → 105 points (fr), 393 → 123, 402 → 132, 430 → 160 ; compte le plus large 149 points en
   français (« 40 pages sur 5 »), 136 en anglais, 175 en arabe (« صفحة واحدة من 5 »).

   **Reste possible** : le bouton change de largeur quand son numéro de page prend un chiffre
   (« page 9 » → « page 10 », « page 99 » → « page 100 », et « Commencer page 1 » → « Reprendre
   page 2 ») : à la limite (anglais, 430 points, « Continue on page 21 »), le compte peut alors passer
   au-dessus, une fois.

2. **La hauteur du compte est lue sur la boîte des lignes, pas sur le cadre du texte** (signalé par
   l'agent des titres arabes, D127). Un titre arabe en Amiri Bold porte la place de son encre en
   remplissage, reprise par une marge négative (D125) : son cadre est plus haut que ses lignes
   (export web, 430 points : cadre 61 points, lignes 48). `onLayout` était posé sur le texte ; avec
   la ligne de D127, une seule ligne aurait été jugée « cassée » et le compte arabe serait toujours
   passé au-dessus. `onLayout` est maintenant sur la boîte qui entoure le texte, déjà lue par
   `getBoundingClientRect` dans l'effet de mise en page (vérifié : 48 points, la ligne).

3. **Le compte se lit pendant le gros plan du retour.** Ce que montraient les images de D124
   (`hizb-retour`, 0,9 s, 1,5 s, 2,5 s ; 393 points, français, jour) : le « 6 » de « 6 pages sur 5 »
   (title2, Fraunces 22 points, encre `heading` #1D2A23) posé sur le flanc brun de l'île
   (environ #8A6747, le dixième le plus sombre #77583C) : **2,9:1, et 2,3:1 au plus sombre**, sous le
   3:1 d'un grand texte ; « Objectif atteint » (13 points) touchait le bord. Les images de D124
   placent ce moment entre 0,3–0,9 s et 2,5–3,5 s après le retour ; sur nos enregistrements, la
   caméra est près du jardin d'environ 0,3 s à 4,2 s. Le cadrage varie d'un enregistrement à
   l'autre : l'île passe tantôt sous le compte, tantôt juste au-dessus du fil. Cause : au repos,
   l'île garde 16 points avec le dock (D75) et le voile du pied n'est épais que pour le ciel de
   l'heure (rapport 4.1, D106) : 0 de jour. Pendant le gros plan, l'île déborde sous les mots.

   **Corrigé selon la règle déjà validée** (les mots posés sur le jardin restent lisibles par un
   voile calculé sur ce qu'il y a derrière, comme le voile du titre qui s'épaissit sous le halo du
   soleil) : pendant que la caméra est près du jardin, un second voile du pied, le même
   (`ScrollEdgeVeil`, même place), vient sur le premier au rythme où l'en-tête s'efface et revient
   (`away`, 260 et 420 ms, D90), et repart avec lui. Son épaisseur (`footVeilClose`) est calculée par
   `veilOpacityFor` : les mots lisibles à 4,5:1 sur le ciel et sur quelque chose d'aussi sombre que
   les mots eux-mêmes (de nuit, aussi clair). Total : 0,48 de jour en clair, 0,61 à 0,62 en sombre et
   de nuit (la vitre du dock est à 0,62). Sur le brun de l'île : 2,2:1 → 6,3:1 de jour. Mesuré sur
   l'export web après : au plus bas 6,9:1 à côté du compte, l'île passant sous lui. Le jardin 3D et
   la caméra ne changent pas. Ce voile vient à chaque retour avec gros plan (chaque goutte), pas
   seulement à la fin d'un hizb. Avec « Réduire les animations », la caméra ne bouge pas : pas de
   gros plan, pas de voile.

**Tests, vus en échec d'abord** : `widest-day-count.test.ts` (module absent),
`garden-panel-one-line.test.tsx` (comptes les plus larges absents ; le compte arabe jugé sur son
cadre : « Received: onValueLayout »), `close-up-veil.test.tsx` (champ et voile absents).

**Vérifié sur l'export web** : tableau ci-dessus avant et après (dispositions mesurées et prévues
identiques dans les 12 cas) ; sonde de D124 image par image après : 36 cas (4 largeurs, 3 langues,
3 états), 0 image du compte sur deux lignes ; planche avant / après du dock ; retour d'un hizb avant
et après, enregistré.

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir : l'accueil à 393 et
402 points (le compte au-dessus), le retour d'une page lue en clair et en sombre (le voile qui vient
avec le gros plan), en arabe.

**Écarts au registre** : 470, 471.

_Changerait si_ le propriétaire préfère garder le compte à côté du bouton sur les iPhone courants
(il faudrait alors un compte plus court, ou un bouton plus étroit), ou trouve le voile du gros plan
trop présent (option : ne l'épaissir que pour le brun mesuré de l'île, environ 0,3 de jour).

## D129 — Petits changements logiques : un nom écrit une fois en arabe, les chiffres de l'interface, « Me le rappeler » dans la relecture, le titre du compte ouvert depuis Réglages (6 décembre 2026)

**Contexte** : quatre points vus sur les 102 captures du simulateur (D126). Réponse du propriétaire :
« suis la logique, et s'il y a des changements d'interface, fais-les ». La logique du projet : la
maquette validée fait foi ; l'interface parle la langue de la personne ; un même réglage se
présente partout de la même façon. Chaque point : un test qui échoue, vu en échec, puis le code.
Aucune nouvelle dépendance.

1. **En arabe, un nom n'est écrit qu'une fois.** Relu partout où un récitant ou une sourate est
   nommé : le lecteur audio, la barre d'écoute, les téléchargements, Mémoriser, le sommaire et la
   carte « Reprendre » de l'onglet Coran suivaient déjà la règle de `pick-screen.tsx`. Seul le mur
   des récitants écrivait encore le nom latin sous le nom arabe : en arabe il écrit le nom arabe
   seul (`reciters-view.tsx`), et VoiceOver lit ce nom arabe (« ماهر المعيقلي، كلمةً كلمة », phrase
   `recitations:reciters.spoken`, avec la virgule de chaque langue) au lieu du nom latin. Français
   et anglais : rien ne change (la maquette montre les deux noms). Vu sur l'export web en arabe,
   avant et après : chaque case garde sceau, nom et « كلمةً كلمة » serrés, sans trou dans la
   rangée ; le mur est plus court et la place reste sous lui, au-dessus du pied de la feuille.
   Pas changé : le cartouche calligraphié de « Comprendre ce passage » à côté de « سورة الكهف »
   (un emblème de la maquette D56, pas un nom écrit deux fois en lettres ; question 1).
2. **Les chiffres de l'interface.** L'étiquette de la carte d'aperçu de « هل تقرأ العربية؟ » écrit
   « الفاتحة · 1 » : c'est une étiquette de l'interface, pas le mushaf. Le test des chiffres arabes
   n'a plus d'exception. Cherché ailleurs : trois formateurs prenaient la langue seule et
   auraient pris les chiffres orientaux sur un iPhone réglé en arabe d'une région qui les écrit
   (les nombres de Proches, le rang du classement, le jour de la semaine des rappels, qui n'a pas
   de chiffre mais suit la règle) : ils demandent les chiffres occidentaux (`-u-nu-latn`). Un test
   lit les sources et échoue si un formateur de nombre ou de date reçoit une langue sans cette
   demande. Les numéros de verset à l'intérieur du texte du Coran viennent de la couche de données
   et ne changent pas.
3. **« Me le rappeler » dans Revoir la présentation.** Relu : D113 (point 6, « les onze pages
   restent telles qu'avant ») gardait la relecture comme elle était sans décider qu'elle devait
   rester sans interrupteur ; D118 dit « rien ne se rallume tout seul » ; D122 point 7 règle
   l'interrupteur de toutes les rangées de la présentation. Rien ne justifie l'écart, et le code
   en cachait un vrai défaut : « Terminé » dans la relecture rallumait le rappel du jour même s'il
   était éteint dans Réglages. Maintenant la dernière page de la relecture montre la même rangée que
   la page 4 (`asksReminder`), avec la même note dessous ; l'interrupteur part de l'état réel du
   rappel du jour (`settings.reminders.dailyEnabled`) ; « Terminé » l'enregistre comme le ferait
   Réglages › Notifications : il change le rappel du jour seul, et le vendredi et le jardin
   assoiffé restent comme la personne les a laissés (au premier lancement, éteint coupe toujours
   les trois, D118). Comme l'objectif et le moment de cette page, le choix est enregistré à
   « Terminé ». La relecture ne demande jamais l'accord du système (D113 : premier lancement
   seulement). Toucher un moment rallume le rappel, comme à la page 4.
4. **La fiche du compte ouverte depuis Réglages.** « Ton jardin est prêt. » reste le titre de
   l'invitation du premier jour (D118), qui l'ouvre maintenant en le disant
   (`openAccountFlow({ kind: 'choice', isInvitation: true })`). Ouverte d'ailleurs (Réglages, et de
   même « Continuer avec Apple » depuis Proches, qui montre ce même choix), elle dit
   **« Garde ton jardin. »** / **« Keep your garden. »** / **« احفظ حديقتك. »**, puis la phrase de
   l'invitation, déjà validée, « Crée un compte pour le retrouver sur tous tes appareils. » /
   « Create an account to find it on all your devices. » ; en arabe « أنشئ حسابًا لتجدها على كل
   أجهزتك. » (la phrase de l'invitation, « حساب واحد يحفظها لك… », redirait « يحفظ » sous le titre).
   Le verbe est celui des mots validés de Réglages (« Un compte garde ton jardin et tes proches… »,
   « An account keeps… », « الحساب يحفظ… ») ; le skill `ux-writing` : un titre qui porte seul le but
   de l'écran (PACE › Purpose), vrai pour tout jardin, sans répétition. Un état de plus pour les
   photos web : `?accountPreview=choice-settings`.

**Captures** : aucune ajoutée. Les points 1 à 3 seront dans les captures existantes au prochain
contrôle (`ecran-recitants-ar-clair`, `intro-revue-10-ar-clair`, `intro-revue-11-*`). Le point 4 n'a
aucun état du contrôle qui y mène : l'aperçu des états du compte ne se lit que sur le web, et
ouvrir le vrai parcours demande le service de compte. Le plafond de 103 captures n'est pas touché.

**Écarts au registre** (`docs/design/SKILLS.md`) : 465 à 467.

**Questions au propriétaire** : (1) « Comprendre ce passage » en arabe : le cartouche
calligraphié à côté de « سورة الكهف » est-il un nom écrit deux fois ? Je l'ai gardé (emblème de la
maquette). (2) Dans la relecture, le rappel s'enregistre à « Terminé », comme l'objectif ; faut-il
qu'il change dès le toucher, comme dans Réglages ?

**Pas vérifié sur un iPhone** : rien ne tourne sur un téléphone ici. À voir au prochain contrôle :
le mur arabe (l'export web ne retourne pas la mise en page), la rangée « Me le rappeler » de la
relecture (place de la feuille sous « Dans un mois », le soleil), la fiche du compte depuis Réglages.

_Changerait si_ le propriétaire préfère garder les deux noms en arabe sur le mur, ou un autre titre
pour la fiche du compte.

## D130 — Ibn Kathir sans les notes de l'éditeur

**Contexte** : le tafsir d'Ibn Kathir de la fiche « Comprendre ce passage » (édition `ibn-kathir-ar`,
Release publique `data-ibn-kathir-ar-v1`) porte, dans le texte, l'apparat de l'édition imprimée dont
le Tafsir Center l'a tiré : l'édition de Hikmat Bashîr Yâsîn (Dâr Ibn al-Jawzî, 1431 H), reconnue à
quatre notes de 1:1 (`gen/sources-coran/asbab-2/rapport.md`, 0.5). Ces notes sont le travail d'un
éditeur contemporain ; rien ne dit que la CC BY 4.0 du Centre les couvre. D99 (point 5) les
montrait en encre secondaire. Le propriétaire a choisi l'option recommandée : **ne plus montrer les
notes, garder le texte d'Ibn Kathir** (mort en 774 H, texte libre).

**Décisions** :

1. **Retrait à la lecture du fichier, dans le domaine** : `withoutEditorNotes`
   (`src/domain/understanding/editor-notes.ts`), appelé par le dépôt des commentaires
   (`commentary-repository.ts`) pour toute édition marquée `marksEditorNotes`, avant la mise à part
   de l'introduction et la recherche des versets commentés ensemble. Aucun autre chemin (écran,
   VoiceOver, une copie ou un partage futurs) ne reçoit une note. La fiche ne connaît plus de
   « morceau de note » : `editorNoteParagraphs`, `CommentaryRun` et l'encre secondaire des notes de
   `CommentaryBlock` sont retirés ; un paragraphe est une ligne de texte.
2. **La règle**, dans l'ordre :
   - le balisage web : `<br>` est un saut de ligne, `&nbsp;` une espace ;
   - une note va de « ¬ » au « ¥ » suivant et est retirée, sauts de ligne compris (le texte de
     l'auteur autour reste d'un seul tenant) ; les notes ne s'emboîtent jamais (aucun texte apparié
     de la v1 n'en a) ;
   - les appels de note restés dans le texte, hors des accolades du Coran : un nombre entre
     parenthèses juste après « ] », « ) » ou des guillemets (« العابد] (2) ») ; en début de ligne
     devant « [ » ou « ( » (« (19) [وخمسة ») ; après un mot sans voyelles et devant une ponctuation
     ou la fin de la ligne (« اللغات (1). »), sauf après « رقم », « الآية », « آية » (un numéro de
     verset) ; et « [_] », « (_) » (appel d'une note du préparateur de la Shamela, 10:79 à 10:82) ;
   - aux coutures seulement : pas d'espace devant une ponctuation ou un saut de ligne, ni en début de
     ligne, ni deux espaces entre deux mots. Rien d'autre n'est touché (les 138 doubles espaces qui
     restent sont ceux de la source, hors coutures).
3. **Règle de secours** (signes non appariés) : dans le doute, ce qui pourrait être une note n'est
   pas montré, le texte de l'auteur n'est coupé qu'à un signe, et **jamais un sens faux ne lui est
   prêté** (demande du coordinateur, 6 décembre) :
   - un « ¬ » suivi d'une espace ou de « ) » n'ouvre rien : signe isolé, retiré seul (avec ses
     parenthèses vides dans « (¬) ») ; il ne cache rien, donc pas de marque ; cas de 1:1
     « (¬ الرازي) » et de 2:58 « (¬) » (et 2:59, même texte) ;
   - une note encore ouverte quand vient le « ¬ » suivant finit là (son « ¥ » s'est perdu) ; la
     note suivante **et la fin de sa phrase** (jusqu'au point, au point d'interrogation ou
     d'exclamation, au saut de ligne, ou avant une citation du Coran, jamais coupée) sont cachées
     avec elle, car elles peuvent dépendre du passage caché : 19:56 (et 19:57), 21:87, 39:36 ;
   - une note encore ouverte à la fin du texte finit avec lui : 3:1, 3:90 ;
   - un « ¥ » sans ouverture cache ce qui le précède sur sa ligne, jusqu'à la dernière note (aucun
     cas dans la v1).
     Là où ces trois dernières règles cachent un passage dont on ne sait pas s'il est de l'éditeur ou
     de l'auteur, l'appli met **« […] »**, la marque d'omission des éditions savantes, une seule,
     précédée d'une espace (sauf en début de ligne), sans espace devant la ponctuation qui suit. Les
     notes bien fermées n'en ont pas : ce sont les notes de l'éditeur, pas une omission.
     Les « 73 paragraphes » de D99 venaient de la lecture ligne à ligne : chaque texte non apparié
     n'a en fait qu'**un seul** signe en trop (7 textes distincts). Comptes sur les 6 236 versets :
     3 signes isolés, 6 notes non fermées, **1 517 caractères cachés par la règle de secours**.
     Les six passages relus après correction :
   - 3:1 : « … واللّه أعلم.\r\n[قال الطبراني […] » : la fin du texte annonce un récit d'aṭ-Ṭabarânî
     dont la suite manque ; rien n'est prêté à l'auteur (le « [ » ouvert est celui de la source).
   - 3:90 : « هكذا رواه، وإسناده جيد […] » : le jugement est bien d'Ibn Kathir (la note cachée le dit).
   - 19:56 et 19:57 : avant « قال: السماء الرابعة، وهكذا قال الضحاك » (faux : ad-Daḥḥâk parlait du
     sixième ciel, avec al-'Awfî) ; après « قال: السماء الرابعة […].\r\nوقال الحسن … » : le dire de
     Mujâhid reste juste, celui d'al-'Awfî et la phrase qui en dépend sont cachés, l'omission est
     visible.
   - 21:87 : « … والحسن، وقتادة […]. قال ابن مسعود وابن عباس وغيرهما: … » : le dire de Sâlim ibn
     Abî l-Ja'd est caché, la liste et la phrase suivante restent justes.
   - 39:36 : « "أفلح من هُدِيَ إلى الإسلام وكان عيشه كفافًا وقنع به" […]. » : le hadith reste
     entier ; la mention de ses rapporteurs (at-Tirmidhî, an-Nasâ'î) est cachée.
4. **Comptes** : 33 534 notes retirées (en comptant chaque verset d'un groupe ; sans les 6 notes cachées dans une omission), 88 appels, 22,4 %
   des caractères. Par sourate : 1 : 721 notes ; 2 : 7 171 ; 3 : 1 491 ; 18 : 429 ; 112 : 88.
5. **Fichiers sans notes pour une prochaine Release** : `tools/understanding-data/without_notes.py`
   (même règle, en Python ; les deux tests partagent `src/domain/understanding/__fixtures__/
editor-notes-cases.json`). Lancé le 6 décembre hors du dépôt : `gen/ibn-kathir-v2/` (114
   fichiers, `meta.json`, `SHA256SUMS`, `report.json`, `report.md`) ; 24,78 Mo devenus 19,40 Mo
   (Al-Baqara 3,48 → 2,41 Mo). **Rien n'est publié** ; l'adresse et les empreintes de l'appli
   restent celles de la v1 : le coordinateur décidera. Le jour où la v2 est publiée, il suffit de
   changer `IBN_KATHIR_RELEASE_URL` et `IBN_KATHIR_RELEASE_SHA256` (empreintes du `SHA256SUMS`) ;
   la règle ne change rien aux fichiers sans notes (vérifié sur les 6 236 versets).
6. **Crédit** : la fiche écrit toujours « تفسير ابن كثير », « أبو الفداء إسماعيل بن كثير (ت. 774هـ) »,
   « مركز تفسير للدراسات القرآنية (tafsir.net)، بترخيص CC BY 4.0 » ; c'est juste (la source et la
   licence du texte montré). La page des licences (`assets/understanding/NOTICE.txt`, régénérée) dit
   maintenant le changement exigé par CC BY : notes de l'éditeur et appels retirés, balisage lu.
   `docs/DATA_SOURCES.md` est à jour. **Proposition, non appliquée** : nommer dans la fiche
   l'édition dont vient le texte établi (« بتحقيق حكمت بشير ياسين، دار ابن الجوزي ») ; c'est l'usage
   savant, mais cela affiche aussi la réserve sur le texte établi lui-même (rapport, 0.5) : à
   trancher avec la réponse du Tafsir Center.

**Vérifié** (6 décembre) : tests d'abord, vus en échec (`editor-notes.test.ts` : module absent ;
`downloaded-commentary.test.ts` : notes encore là ; `test_without_notes.py` : module absent), puis
verts ; la règle de l'appli (TypeScript, lancée par node) sur les 114 fichiers de la v1 : aucun signe
restant, 0 changement au second passage, et **les 6 236 textes identiques, caractère pour caractère,
aux fichiers écrits par l'outil Python** (relancé après l'ajout de « […] ») ; `without_notes.py --check` : 0 problème ; export web
(393 × 852, en arabe) avant (main 91f92116) et après pour 1:1, 2:255 et 18:10 (clair, et sombre
pour 18:10) : plus de note ni de signe, aucun paragraphe vide, aucun double espace, aucune espace
en début ou fin de paragraphe due au retrait (une seule, celle de la source dans 2:255) ; 1:1 passe
de 184 à 137 paragraphes.

**Pas vérifié** : rien n'a tourné sur un iPhone ; VoiceOver réel ; la v2 n'a pas été lue par l'appli
au travers du téléchargement (ses empreintes ne sont pas dans l'appli).

_Changerait si_ le Tafsir Center confirme que ses droits couvrent les notes (on pourrait les
remontrer, en nommant l'édition), ou si le propriétaire veut nommer l'édition dans le crédit.

## D131 — Écran de lancement : le nom reprend l'or clair de la maquette validée (7 décembre 2026)

**Contexte** : le propriétaire, le 7 décembre : « Les couleurs de l'écran de lancement sont très
moches et simples. » Une nouvelle maquette du lancement est à l'étude (`gen/accueil-v2/`, rien de
construit avant son accord). En l'étudiant, l'agent de design a trouvé un défaut de construction,
que le coordinateur a vérifié dans le code.

**Le défaut** : depuis D76, le nom « جنتك » du lancement était écrit avec `palette.goldInk.light`
(#86590F), l'or fait pour le papier. Sur l'eau sombre du lancement (#0B3C44, #072C33 la nuit), c'est
un brun terne, à 2:1 environ. La maquette validée (« La goutte d'encre », D61, D76) et le
commentaire du code lui-même annonçaient l'or clair, « 8,9:1 sur l'eau ».

**La correction** : `launchInk.ink.gold` est `palette.goldLight` (#F3DCA2), l'or fait pour l'eau
profonde. Test d'abord, vu en échec (`launch-overlay.test.tsx` : la valeur, et 8,9:1 au moins sur
les deux eaux, pour l'or comme pour le blanc). Rien d'autre ne change : ni l'eau, ni la feuille, ni
la goutte, ni le mouvement.

**Pas vérifié** : aucune capture du contrôle ne montre le lancement ; rien sur un iPhone. Le
propriétaire le verra dans le TestFlight. La question des couleurs elles-mêmes reste entière : elle
se règle par la nouvelle maquette.

## D132 — Ce que montre le simulateur pour les lots D127 à D131 (7 décembre 2026)

**Contexte** : « iOS check » 47747257433 et « CI » 47747257266 sur le commit b498d07 (lots D127 à
D131) : réussis ; 102 captures sur 102, chasse au plantage « VERDICT: OK ». Tests sur la machine du
coordinateur, même arbre : 7 480 + 5 025 réussis, aucun échec. Le coordinateur a comparé les 102
captures au pixel avec celles du commit 9687d3b, puis regardé à taille réelle celles qui changent.

**Vu sur le simulateur** :

1. **D127** : les noms en Amiri Bold sont quelques points plus bas, à la hauteur du nom latin
   voisin (rangées de l'onglet Coran, carte « Reprendre », grand nom du lecteur audio, barre
   d'écoute), entiers ; les titres arabes ont l'interligne de la maquette, sans contact entre deux
   lignes (« صفحة واحدة تكفي لتحيا / من جديد. ») ; l'accueil anglais écrit « An orange tree / is
   growing ».
2. **D128** : le compte du jour est au-dessus du bouton sur tous les états de l'accueil, jeune
   jardin compris ; le jardin remonte d'autant.
3. **D129** : en arabe, le mur des récitants écrit chaque nom une fois ; la dernière page de
   « Revoir la présentation » a la rangée « Me le rappeler » avec son interrupteur et sa note.
4. Rien de coupé ni de chevauché sur les captures regardées.

**Différences qui ne viennent pas du code** : le contrôle a tourné un lundi (les captures
précédentes, un dimanche) : la date, « Fin de ta khatma », et la semaine du Profil (un seul jour
lu, « ≈ 16 290 ») changent avec le jour.

**Pas vérifié** : le lancement (D131) et la fiche du compte (D129) n'ont pas de capture ; Ibn
Kathir sans notes (D130) n'est vu que sur l'export web ; rien sur un iPhone réel ; grand texte ;
VoiceOver.

**TestFlight** : pas envoyé. Le propriétaire a répondu « suis la logique » à la question de
l'envoi ; l'envoi a été refusé au coordinateur par le contrôle des permissions, qui demande son
accord explicite. Commit à envoyer : b498d0705bd49a50206e6feb6c1127febc873ff9.

## D133 — Le portrait du jardin pour le Profil : une image fixe de la scène de l'accueil, ses lueurs d'or, un seul contexte GL tant que le Profil est devant (8 décembre 2026)

Décidé le 8 décembre 2026 (agent « portrait », branche `work/profil-jardin`), pour la maquette
« La semaine au jardin » validée le même jour (`/home/claude/gen/profil-v2/`, contrat
`contrat-construction.md`). L'écran qui s'en sert est l'affaire de D134.

**Ce qui est construit** : `GardenPortrait` (`src/features/garden/garden-portrait.tsx`, exporté par
`src/features/garden/index.ts`), avec l'interface du contrat, et deux réglages en plus, facultatifs :
`art` (le jardin d'un niveau autre que le 1, donné par `useGardenArt(styleId).art` ; absent, le jardin
du niveau 1, comme l'accueil tant que le paquet n'est pas là) et `isActive` (faux quand l'écran du
Profil n'est pas devant : le contexte GL est rendu, comme celui de l'accueil, D52 point 7 et D57).
`GardenVariantId` est `GardenStyleId`, la valeur par laquelle l'accueil choisit son jardin.

1. **La scène de l'accueil, pas une copie.** Le portrait se sert du même modèle, des mêmes
   matériaux, de la même lumière de l'heure (`buildGardenThree`, `skyStateAt`), de l'eau et de
   l'ombre sous l'île de l'accueil vivant, arrêtés à un instant (3 s, comme les rendus de la
   maquette), sans le ciel derrière (l'écran dessine le sien), sans luciole, oiseau ni anneau.
   L'île entière, à l'angle de l'accueil, à 16 points des bords : environ 90 % de la largeur.
   `PORTRAIT_ASPECT_RATIO` donne la hauteur (1,27 : 309 points de haut pour 393 de large ; la bande
   du haut garde la place des plus grands éléments des jardins suivants).
2. **Une image fixe par état, aucune boucle.** Une image quand le Profil s'ouvre, une autre quand le
   soir (`hizbDone`, `pagesInHizb`), l'heure, les lueurs ou l'élément éclairé changent ; entre deux,
   rien n'est dessiné. Le passage d'une image à l'autre est un fondu de 0,15 s (courbe ease-out du
   système), le même avec « Réduire les animations » (un fondu ne déplace rien) ; la plante qui
   pousse ce soir-là est montrée à sa taille, jamais en mouvement.
3. **La dernière demande gagne.** Une demande remplace celle qui attend ; au plus une image est
   dessinée par image d'écran, la dernière demandée. Une demande pendant un fondu garde l'image telle
   qu'elle est à l'écran à ce moment, et la nouvelle se fond par-dessus (pas de saut).
4. **Le jardin d'un autre soir** est demandé au module du jardin (`computeGardenState`) : les hizb
   finis, et la part du hizb suivant lue (pages lues sur pages du hizb, d'après le mushaf). Le jardin
   est montré comme un soir où l'on a lu : en pleine santé, l'eau qui coule (le contrat ne donne pas
   la soif d'un soir passé ; voir la question 2).
5. **La lueur d'or vient de la scène.** Les silhouettes des éléments demandés (leurs morceaux, tirés
   du modèle, feuilles découpées selon leur texture, sur les mêmes tampons que la scène) sont
   dessinées dans un petit masque (moitié de la taille), floutées (un quart de la taille), puis l'or
   (`goldA`) est posé autour de chaque silhouette, jamais sur elle : l'élément n'est pas teinté, la
   lumière semble venir de derrière, comme `outils/lueurs.py`. Plus douce la nuit (0,8 contre 0,95).
   Un identifiant que le catalogue n'a pas est refusé ; un élément pas encore arrivé ce soir-là ne
   luit pas (il n'est pas là).
6. **Un élément éclairé** (`focus`) : lui seul garde sa lueur (plus forte), le reste du jardin est
   assombri de 38 % le jour, 20 % la nuit (les valeurs de l'outil de la maquette), sauf une large
   zone autour de lui.
7. **Sans GL et pendant le chargement** : l'image figée du même soir (les images de `garden-images`,
   sans lueur), posée exactement où la scène dessine l'île, en fondu de 0,15 s d'un soir à l'autre,
   sans passer par les soirs du milieu. Jamais un cadre vide. Trouvé sur l'export web : la vue GL
   d'expo-gl lève une erreur dans un navigateur sans WebGL (« Browser does not support WebGL ») et
   l'écran entier tombait sur « Un problème est survenu » ; le portrait la garde maintenant dans une
   barrière d'erreur et reste sur son image. **Le jardin de l'accueil (`GardenView3D`) a la même
   faiblesse ; non corrigé ici** (hors du périmètre ; voir la question 4).
8. **VoiceOver** : le portrait est une image décorative, cachée (`voiceover.md` › Exclude purely
   decorative images) ; l'écran porte les mots.

**La mémoire (le choix)** : un seul contexte GL, celui du portrait, tant que l'écran du Profil est
devant et l'appli au premier plan ; rendu quand on change d'onglet, qu'on pousse une page ou que
l'appli passe en arrière-plan, et rien n'est gardé de lui. Pourquoi ce choix plutôt que les autres :

- _Partager le contexte de l'accueil_ : impossible proprement, une vue GL d'expo-gl a son contexte ;
  et l'accueil rend déjà le sien quand on le quitte (D52 point 7, `GardenView3D` : la vue GL est
  retirée dès que l'onglet n'est plus devant). Quand le Profil est devant, l'accueil n'a donc plus de
  contexte : les deux ne vivent jamais ensemble, sauf l'instant du changement d'onglet.
- _Dessiner puis relâcher à chaque image_ : chaque soir sous le doigt referait le contexte, les
  programmes et la carte d'ombres (sur le simulateur de la CI, la première image de l'accueil attend
  des secondes, D117) ; le doigt qui glisse verrait l'image figée sans lueur, puis la scène.
- _Capturer l'image et libérer le contexte_ : même problème pour le glissement, plus une capture
  écrite en fichier à chaque soir.
  Ce que le contexte du portrait tient, **calculé** (pas mesuré) pour 393 × 309 points à 2 pixels par
  point (786 × 618 pixels, le plafond de D52) : l'écran du contexte ≈ 4 Mo, l'image de la scène et sa
  profondeur ≈ 4 Mo, les deux copies du fondu ≈ 4 Mo, masque et flous < 1 Mo, la carte d'ombres
  1024² ≈ 8 Mo (celle de l'accueil est en 2048², 32 Mo) : ≈ 20 Mo, plus les tampons du modèle et ses
  textures (le fichier fait 6,7 Mo ; leur taille dans le GPU n'est pas mesurée), les mêmes que ceux de
  l'accueil, que l'accueil a rendus.

**Mesuré sur l'export web** (Chromium, rendu logiciel SwiftShader, `EXPO_PUBLIC_STATE_PREVIEW=1`,
page de développement `?portraitPreview=…`) : un seul contexte WebGL créé pour un portrait, toile de
786 × 618 ; tas JavaScript 68 Mo avec un portrait, 77 Mo après le glissement ; le glissement simulé
(sept soirs par seconde pendant trois secondes, 21 demandes) a montré 20 images, et la dernière
montrée est la dernière demandée (aucune file). Sans WebGL : l'image figée du même soir, sans
lueur, au même endroit. **Rien de cela n'est mesuré sur un iPhone** : la mémoire réelle du contexte,
le temps de la première image, le temps d'une image pendant le glissement et l'absence de saccade
restent à mesurer sur un téléphone (le journal de la session note « garden portrait: GL context »,
« GL released » et « first frame on screen after … ms »).

**Changé dans le jardin pour cela, sans rien changer à l'accueil** : `buildGardenThree` prend une
taille de carte d'ombres et prête sa géométrie et ses textures (`resources`) ; `GardenScene` et
`GrowingSprite` savent montrer une image fixe par état (`fadeMs`, `animates`) ; `bufferSize`,
`instanceMatrix` et le type `Curve` sont exportés. Les tests de `src/features/garden` et de
`src/features/home` passent.

**Questions pour le propriétaire**

1. Quand un mot est touché, les cinq autres lueurs s'éteignent (comme le rendu « un mot touché » de
   la maquette) ; le contrat dit « cet élément garde sa lumière et sa lueur ». Garder aussi les
   autres lueurs, plus faibles ?
2. Le jardin d'un soir passé est montré en pleine santé, l'eau qui coule. Un jardin qui a soif
   aujourd'hui doit-il paraître assoiffé dans le portrait d'aujourd'hui ? (Le contrat ne le donne pas.)
3. L'image figée (sans GL, ou le temps du chargement) est celle des images de l'appli, à la lumière
   du jour : la nuit, elle se montre de jour jusqu'à ce que la scène soit dessinée. Acceptable, ou
   faut-il un jeu d'images de nuit ?
4. Corriger aussi l'accueil (`GardenView3D`) pour un navigateur sans WebGL ?

_Changerait si_ la mémoire ou le temps mesurés sur un iPhone ne suivent pas (alors l'option (b) de la
question 5 de la maquette : des images rendues à cet angle) ; si le propriétaire répond autrement aux
questions ci-dessus.

## D134 — Le nouvel écran Profil : « La semaine au jardin » (8 décembre 2026)

**Contexte** : le propriétaire trouvait le Profil « moche ». La maquette « La semaine au jardin »
est validée le 8 décembre 2026 (`/home/claude/gen/profil-v2/`, « Vas-y fait »). Deux agents ont
construit en même temps : le portrait du jardin (D133) et le reste de l'écran (ici). Plan :
`docs/plans/2026-12-08-profil-semaine-au-jardin.md`.

**Ce qui est fait** :

1. **L'en-tête** : le ciel de l'heure fondu dans le papier, avec le soleil (ou la lune) comme sur
   l'accueil ; le prénom (pseudo du compte, sinon « Profil ») en Fraunces ; « Niveau 1 » et le nom
   du jardin sur une ligne avec l'étoile d'or ; le bouton rond des réglages en verre.
2. **Le jardin** : le portrait de D133, avec la lueur sur les nouveautés de la période, l'élément
   éclairé quand un mot est touché, et le jardin du soir choisi quand le doigt est sur le canal.
3. **La période en menu** sous le jardin (« Aujourd'hui », « Cette semaine », « Ce mois-ci »,
   « Depuis le début ») : un nouveau contrôle `MenuPicker` (le menu du système sur iPhone, une liste
   maison ailleurs). La barre de quatre boutons disparaît. « Aujourd'hui » montre aujourd'hui parmi
   les sept derniers jours ; le mois, ses jours en 28 à 31 dalles ; « Depuis le début », douze mois.
4. **La phrase des nouveautés** : un module pur, `src/domain/period-growth` : les éléments du jardin
   en cours dont le hizb s'est terminé dans la période (le n-ième hizb terminé apporte le n-ième
   élément de `catalog.ts`, daté du jour de sa dernière page), et l'élément qui pousse avec ses
   pages restantes. Un à six noms : « Six nouveautés : un olivier, la fontaine… et des sources. » ;
   au-delà : « 14 nouveautés, dont un cyprès et des sources » (les deux plus récents) ; aucun :
   « Rien de neuf encore : l'oranger t'attend, encore 7 pages. » Les 26 noms « dans une phrase »
   sont écrits en trois langues. Chaque nom est souligné d'or et est un bouton : il éclaire
   l'élément tant que le doigt reste posé (VoiceOver : un double toucher l'éclaire).
5. **Le canal** (`src/ui/components/water-canal.tsx`, react-native-svg) : rives de pierre fines,
   sans cadre, bouts fondus dans le papier ; l'eau s'élargit avec les pages ; aujourd'hui ouvert
   jusqu'à la goutte ; l'étoile d'or du meilleur jour ; la lettre et les pages sous chaque jour.
6. **Le geste** : le doigt qui glisse le long du canal (ou qui s'y pose un instant) tient chaque
   jour : la dalle s'éclaire, les autres pâlissent, une vibration de sélection, la ligne « Mardi 1er
   décembre · 10 pages · la fontaine », le chiffre d'or du jour, le jardin de ce soir-là ; le doigt
   levé, tout revient à aujourd'hui. Rien ne bouge seul : « Réduire les animations » n'a rien à
   arrêter (le portrait passe d'une image à l'autre en fondu). VoiceOver : le canal est un réglage
   ajustable qui dit « Mardi 1er décembre, 10 pages, environ 52 150 hasanat, la fontaine est arrivée ».
7. **Les hasanat** en or avec « ≈ » et « Meilleur jour » sur la même ligne, le filet, les quatre
   faits (versets, mots, pages, minutes) qu'on ne touche plus, la phrase de la source mot pour mot
   avec son filet d'or.
8. **« Tes jardins »** : une bande, le jardin en cours sous le ciel de son heure puis six ciels
   numérotés, la fin estimée de la khatma et « Les six jardins suivants restent une surprise » (le
   nombre suit le niveau). Toute la bande ouvre « Mes jardins ». Les badges et la carte des khatmas
   quittent le Profil : rien ne disparaît de l'appli, vérifié dans le code : « Partager » un badge
   reste sur chaque niveau achevé de « Mes jardins » (`my-gardens-screen.tsx`) et sur « Khatma
   terminée » (`khatma-celebration-screen.tsx`). `stats-sections.tsx` est retiré.
9. **« Montrer mon niveau »** comme avant.
10. **Le premier jour** : la terre nue, « Ta première page t'attend », la phrase de la maquette, le
    canal vide jusqu'à aujourd'hui, « Commencer page 1 » (ou « Reprendre page N ») ; aucun zéro.
11. **Le contrôle des écrans** : un nouvel état `-screenCheckSeed week` (l'histoire de la
    démonstration avec aujourd'hui le dernier dimanche, pour le Profil seulement) : la semaine est
    remplie du lundi au dimanche quel que soit le jour où le contrôle tourne. `-screenCheckPage 2`
    tient le deuxième jour du canal (mardi). Captures : le Profil en français clair et sombre et en
    arabe, « le doigt sur mardi », « premier jour » (l'histoire `day-one`).

**Choix pris sans maquette** (questions au propriétaire) :

- La phrase parle du jardin en cours seulement (même « Depuis le début ») : c'est le jardin montré
  au-dessus. Le jour où une khatma se termine, avant la première page de la suivante, le Profil
  montre le jardin nu du niveau suivant, comme avant.
- Un jour sans lecture sous le doigt : « Jeudi 3 décembre · Pas de lecture », sans lueur.
- La bande garde l'ordre des sept jardins : les jardins achevés avant le jardin en cours, sans
  marque à part (un badge et son partage sont dans « Mes jardins »).
- Les phrases arabes nouvelles viennent de `questions.md` ; celles qu'il n'avait pas (deux à cinq
  nouveautés, les jardins suivants pour un autre nombre que six, « لا قراءة », les noms et « وصلت »
  des 26 éléments) sont de moi. **Rien n'a été relu par un arabophone.**
- En anglais, « l'oranger t'attend » reprend le mot déjà dans l'appli : « the orange tree is
  waiting for you » (la maquette dit « is waiting »).

Écarts au registre (`docs/design/SKILLS.md`) : 490 à 497.

**Vérifié** : les tests (domaine, modèle, phrase, canal, geste, menu, écran : états, VoiceOver,
miroir, grand texte, sombre, hôtes SwiftUI), `tsc`, eslint et prettier sur les fichiers touchés,
`python3 -m pytest -q tools/ci`. L'export web, à côté de la maquette :
`/home/claude/gen/profil-v2/construit/` (clair, sombre, arabe, petit écran, premier jour, le doigt
sur mardi, un mot touché, bas de page).

**Pas vérifié** : rien sur un iPhone (ni le menu du système, ni la vibration, ni le geste au doigt,
ni VoiceOver pour de vrai). Le web ne met pas l'arabe en miroir (le canal et les rangées y restent de
gauche à droite ; seule la phrase suit son sens) et ne connaît pas le grand texte : ces deux états
ne sont vus que dans les tests. La suite complète de jest n'a pas été lancée (le coordinateur la
lance après la fusion).

**Après la fusion (coordinateur)** : la suite complète a trouvé deux échecs, corrigés à la cause.
(1) La phrase des nouveautés lisait elle-même le sens d'écriture de la langue ; la règle du dépôt
(`settings/__tests__/direction-sources.test.ts`) veut un seul endroit qui le sache : la phrase
demande maintenant à `isLaidOutFor` (réglages) si la mise en page est déjà celle de la langue.
Même comportement, test « l'arabe garde son sens » inchangé et vert. (2) Le test du parcours de
lecture (`reading-progress-routes.test.tsx`) cherchait encore les chiffres de l'ancien Profil ; il
lit maintenant ceux du nouveau (pages, hasanat, minutes de la semaine). En passant : le test du
doigt sur le canal attend la mise à jour de l'écran (`act`), plus d'avertissement dans la sortie.

## D135 — Ibn Kathir sans les notes : la Release v2 est publiée, l'appli la télécharge ; le TestFlight des corrections est envoyé (8 décembre 2026)

**Contexte** : le propriétaire, le 8 décembre, en réponse à la liste des décisions qui
l'attendaient (envoyer le TestFlight ; publier les fichiers d'Ibn Kathir sans notes ; construire le
Profil ; le lancement ; l'accueil posé sur l'eau) : « Vas-y fait ».

**Fait** :

1. **TestFlight** : le commit b498d0705bd49a50206e6feb6c1127febc873ff9 (lots D119 à D131, vérifié
   par D132) est envoyé par le workflow « Quran — TestFlight » (exécution 48011474723).
2. **Release `data-ibn-kathir-ar-v2`** : publiée par le workflow `publish-ibn-kathir-v2` (branche
   `work/data-fetch`, exécution 48012050959). Il télécharge les 114 fichiers de la v1 et vérifie
   leurs empreintes, lance `tools/understanding-data/without_notes.py` au commit b498d07, puis
   `--check`, compare les empreintes obtenues à celles faites sur la machine du coordinateur
   (identiques), et crée la Release : 114 fichiers, `meta.json`, `SHA256SUMS`, `report.md`, avec la
   source, la licence CC BY 4.0, l'attribution et le changement décrits. Vérifié après coup : le
   `SHA256SUMS` publié est celui de `gen/ibn-kathir-v2/`, et `001.json` téléchargé a l'empreinte
   attendue.
3. **L'appli télécharge la v2** : `IBN_KATHIR_RELEASE_URL` et les 114 empreintes
   (`ibn-kathir-release.ts`, les mêmes que `tools/understanding-data/ibn-kathir-ar-v2.SHA256SUMS`).
   Tests d'abord, vus en échec. Un téléphone qui garde des fichiers de la v1 continue à les lire :
   un fichier gardé n'est pas vérifié de nouveau, et les notes sont retirées à la lecture (D130).

**Ce qui reste** :

- La Release `data-ibn-kathir-ar-v1`, avec les notes, est toujours publique : les versions
  TestFlight déjà envoyées (dont celle de ce jour) la téléchargent. Elle sera à supprimer par le
  propriétaire quand une version qui télécharge la v2 les aura remplacées.
- La branche publique `data/asbab-tafsir-center` reste à supprimer par le propriétaire.
- Le lancement : la direction « La page enluminée », enrichie, est à lui montrer avant de
  construire. L'accueil posé sur l'eau : après le Profil et le lancement.

**Pas vérifié** : le téléchargement de la v2 par l'appli sur un iPhone.

## D136 — Le Profil sur l'iPhone : ce que les captures du simulateur ont montré, et que l'export web ne montrait pas (8 décembre 2026)

Les captures de `d1a29f19` (« iOS check » 48029319345, 105 sur 105, VERDICT OK) ont été regardées
une par une à côté de la maquette. Le nouveau Profil y avait trois défauts que ni les tests ni
l'export web ne pouvaient montrer :

1. **L'île trop grande, poussée d'un côté et coupée par le bord de l'écran** (de l'autre côté en
   arabe), le titre de la période posé sur sa pointe. Cause : l'en-tête donne au portrait une
   largeur et une hauteur, et le portrait gardait en plus ses propres proportions
   (`aspectRatio`). Avec les trois, le moteur de mise en page du téléphone (Yoga) recalcule la
   largeur à partir de la hauteur : 402 points devenaient 477 (mesuré sur la capture : centre de
   l'île à 241 points au lieu de 201, bord gauche à 17, bord droit hors de l'écran). Un navigateur
   ignore les proportions dans ce cas. Correction : quand un écran donne une largeur **et** une
   hauteur, le portrait prend cette boîte et laisse ses proportions (`garden-portrait.tsx`).
2. **La phrase des nouveautés sans espaces en arabe** (« إضافات:شجرة زيتون،والنافورة »). Cause :
   chaque espace terminait un texte, et l'iPhone ne compte pas l'espace qui termine un texte écrit
   de droite à gauche. Correction : les mots sont séparés par l'écart de la rangée
   (`profileShapes.wordSpace`, qui grandit avec la taille du texte), dans toutes les langues.
3. **Des captures prises trop tôt** : la roue des chiffres et l'image fixe à la place du jardin 3D
   (une image du jardin prend dix secondes sur le simulateur). Comme l'accueil depuis D117, le
   Profil dit maintenant lui-même quand il peut être photographié : `profile-rest` (ses chiffres
   sont à l'écran) et `garden-portrait-rest` (l'image 3D demandée est entière à l'écran, ou
   l'image fixe quand le 3D ne peut pas venir). `tools/ci/screens.py` : les captures du Profil
   attendent ce mot, 90 secondes au plus.

**Reste à corriger (vu sur les mêmes captures)** : en apparence sombre, le nom du jardin
(« Cour à fontaine ») est presque illisible sur le ciel (environ 2 pour 1, moins encore devant le
halo de l'astre, qui passe derrière la ligne du niveau). La maquette place l'astre en haut à
l'opposé du nom. L'accueil a déjà la règle (astre à place fixe, voile derrière les mots) : le
Profil doit la prendre.

**Autres écarts de cette exécution, sans lien établi avec le code** : le jardin d'un proche
photographié sur son image fixe et l'écran d'échec de l'écoute photographié pendant « Un
instant… ». Dans le journal, l'attente fixe de 11 secondes a duré 38 secondes à cet endroit : la
machine de GitHub s'est figée. À revoir sur l'exécution suivante avant de conclure.

**Vérifié** : les tests écrits d'abord et vus échouer (boîte du portrait, espaces de la phrase en
français et en arabe, mot du Profil, mot du portrait, repos de la surface, signal, plan des
captures) ; la suite complète (7 492 + 5 119 tests), `tsc`, eslint, prettier, pytest (84),
unittest (12), licences.

**Pas vérifié** : l'effet sur l'iPhone. Les deux causes sont établies par la mesure des captures
et par la lecture du code, pas par une exécution : la preuve sera la capture suivante. Je n'ai
pas pu rejouer le calcul de Yoga sur cette machine.

**Suite : les captures de `999a56a0`** (« iOS check » 48057198213, 105 sur 105, VERDICT OK),
regardées une par une :

- l'île est entière et centrée (premier jour : bords à 16 et 384 points sur 402, centre à 200 ;
  il était à 241), sa pointe au-dessus du titre, en français comme en arabe ;
- la phrase arabe a ses espaces (« ستّ إضافات: شجرة زيتون، والنافورة، … ») et la phrase française
  est dans l'ordre ;
- les huit captures du Profil ont attendu le mot de l'appli (13 à 33 secondes) : l'histoire de la
  semaine, les lueurs d'or, le doigt sur mardi (« Mardi 1er décembre · 10 pages · la fontaine »)
  et le premier jour sont à l'écran ;
- le jardin d'un proche et l'échec de l'écoute sont de nouveau identiques au pixel à ceux de
  `b498d07` : l'écart de l'exécution précédente venait bien de la machine figée ;
- le défaut de l'apparence sombre est toujours là sur ces images : sa correction est D137.

Le contrôle « CI » de `999a56a0` a échoué sur un seul test, sans lien avec ces changements : le
test de vitesse de la reconnaissance chronométrait une seule fois ses 2 000 mots, et une pause de
la machine partagée a donné 264 ms (45 ms pour 1 000 mots). Chaque longueur est maintenant
chronométrée trois fois, le meilleur temps est gardé, la limite ne change pas.

## D137 — Profil : l'astre à sa place et les mots lisibles sur le ciel

**Le défaut** (captures du simulateur, 8 décembre 2026). Dans l'en-tête du Profil : (1) à 10 h, le
halo du soleil passait derrière « Niveau 1 Cour à fontaine » ; (2) en apparence sombre, le nom du
jardin (encre secondaire) se lisait à environ 2,2 pour 1 sur le ciel, 1,4 pour 1 devant le halo.

**La cause.** (1) `SkyLights` était posé sans place : il suivait l'arc de l'heure. L'écart 496
(D134) disait « comme l'accueil », mais l'accueil fixe la place de l'astre depuis l'audit A à Z.
(2) Aucun voile derrière les mots du Profil : sur le ciel de jour assombri par le mode sombre, et à
l'aube et au crépuscule, l'encre secondaire n'avait pas son contraste.

**La correction.**

- L'astre suit la règle de l'accueil (`homeSkyBodyCentre`, `src/features/profile/profile-sky.ts`) :
  centre à 59 points du bord côté fin (à droite en français, à gauche en arabe), à côté de la ligne
  du niveau (sur son milieu) si elle lui laisse la place et si le nom au-dessus est dégagé, sinon
  22 + 20 points sous la ligne. Rien n'est dessiné tant que l'en-tête n'est pas mesuré
  (`useProfileHeadSky`). Le nom et la ligne du niveau sont maintenant aussi larges que leurs mots
  (`alignSelf: 'flex-start'`), pour que la mesure dise où ils finissent ; rien ne bouge à l'écran.
- Les mots ont le voile de l'accueil (`ScrollEdgeVeil`, même calcul `veilOpacityFor`) : l'ombre
  bleue sous les mots clairs (au moins 0,26, comme l'accueil), la teinte du verre sous les mots
  foncés (0 quand le ciel suffit). Son épaisseur se calcule sur le ciel réellement derrière les mots
  dans le dégradé du Profil (échantillonné tous les 2 points), plus la lumière du soleil ou de la
  lune à l'endroit des mots le plus proche (`sunLightOver`, `moonLightOver`, tirés de l'accueil).
  Le nom doit avoir 3 pour 1 (grand titre), « Niveau N » et le nom du jardin 4,5 pour 1. Le voile
  part du haut du ciel et sa partie pleine (62 %, jeton `scrollEdgeVeilSolid`) descend jusqu'au bas
  des mots. Le nom du jardin garde l'encre secondaire : la hiérarchie de la maquette reste.
- Sur le web, les dégradés de l'astre avaient le même identifiant sur l'accueil et le Profil : le
  soleil du Profil prenait celui de l'accueil et ne se voyait pas. Chaque `SkyLights` nomme
  maintenant les siens (`useId`) ; rien ne change sur iPhone.
- Écarts : 496 corrigé ; 498 (l'astre se règle sur la ligne du niveau, pas sur le nom) ; 499 (le
  voile pâlit l'astre quand l'heure demande un voile épais).

**Vérifié.** Tests `profile-sky.test.ts` (chaque quart d'heure, clair et sombre, six en-têtes dont
l'arabe et les noms longs en grand texte : pire cas 4,50 pour 1 sur le nom du jardin ; le disque ne
touche ni le nom, ni la ligne, ni le bouton des réglages), `profile-screen.test.tsx`,
`sky-lights-ids.test.tsx`, tests du ciel de l'accueil ; `tsc`, eslint, prettier. Export web
photographié (français clair et sombre, arabe clair, 10 h et 22 h) : planches dans
`gen/profil-v2/ciel/planche-ciel-*.jpg`.

**Pas vérifié.** Rien sur un iPhone (pas de compilateur ici). Le web ne met pas l'arabe en miroir
(l'astre y reste à droite), ne montre ni la barre d'état ni le grand texte. L'île d'autres niveaux
(arbres plus hauts) n'a pas été regardée près de l'astre.

## D138 — Le portrait du jardin ne reste plus vide quand son jardin change sous lui (8 décembre 2026)

**Vu** sur les captures de `cb431e4c` (« iOS check » 48082175211, deuxième tentative, 105 sur 105,
VERDICT OK) : une capture du Profil sur huit (« Niveau 2, Oasis », français clair) montrait le
ciel sans aucun jardin, alors que l'appli avait dit « rest ». Les sept autres sont bonnes, dont
les deux autres de l'oasis.

**Cause** (établie par la lecture du code et par un test qui la rejoue ; le journal de l'appli
n'est pas gardé pendant les captures) : le premier dessin d'un jardin de niveau est celui du
premier jardin, qui tient la place pendant que le paquet du niveau arrive (`useGardenArt`).
Quand le paquet arrive après que l'image 3D est déjà à l'écran, le modèle change et la vue GL
est remplacée. Le portrait gardait alors son état « image 3D montrée » : il cachait son image
fixe au-dessus d'une vue GL qui n'avait encore rien dessiné, et sa surface, jamais prévenue,
répondait encore « au repos » avec l'ancien contexte. Le portrait vide pouvait durer le temps
que le nouveau contexte arrive ; le contrôle l'a photographié. Sur un iPhone, ce serait un
éclair de ciel vide à l'ouverture du Profil pour un jardin de niveau 2 ou plus.

**Correction** (`garden-portrait.tsx`) : le portrait lâche son GL et revient à son image fixe
dès que la vue GL s'en va, quelle qu'en soit la raison (écran plus devant, échec, **changement
de jardin**), et ne la cache de nouveau qu'une fois la nouvelle image 3D dessinée et fondue.
Pour le contrôle : le Profil ne dit « rest » qu'une fois le dessin propre du jardin arrivé
(`profile-art-rest`), pour ne pas photographier le jardin qui tient la place.

**D137 sur le simulateur** (mêmes captures) : l'astre est du côté opposé au nom (à gauche en
arabe), jamais sur les mots ; contrastes mesurés sur les captures : « Cour à fontaine » 5,2 pour
1 en sombre (1,4 à 2,2 avant), 5,9 en clair ; « Oasis » 4,6 en sombre ; « Niveau 1 » 9,4 et 11.
Les soleils et les lunes de l'accueil sont inchangés (écart au pixel de 0,06 % au plus). L'île
reste entière et centrée.

**Deux autres écarts de cette exécution, sans cause trouvée dans le code** : la page 3 de
l'introduction « l'eau revenue » photographiée blanche (les trois autres captures de la page 3
sont bonnes), et la page du lecteur photographiée sans sa bulle d'aide. Cette exécution a tourné
pendant une pénurie de Mac chez GitHub (la première tentative n'a pas trouvé de machine). À
revoir sur l'exécution suivante.

**Vérifié** : le test du changement de jardin, écrit d'abord et vu échouer (le GL n'était pas
lâché) ; ceux du signal et du Profil ; la moitié « écrans » de la suite (5 143 tests), `tsc`,
eslint, prettier. **Pas vérifié** : l'effet sur le simulateur (exécution suivante) ; rien sur un
iPhone.

**Suite : les captures de `53dde9b8`** (« iOS check » 48139105402, 105 sur 105, VERDICT OK ; CI
48139105522 vert), regardées une par une : les huit captures du Profil ont attendu le mot de
l'appli (12 à 29 secondes) et montrent toutes leur jardin, l'oasis comprise. La page 3 de
l'introduction « l'eau revenue » et la page du lecteur sont de nouveau identiques au pixel à
celles de `999a56a0` : la page blanche et la bulle absente ne se sont pas reproduites. Hors du
Profil, rien d'autre ne change que la démonstration animée de l'introduction et le bruit du
dessin des jardins (0,3 % au plus).

## D139 — Les réponses prises à la place du propriétaire, à sa demande (9 décembre 2026)

Le propriétaire, le 9 décembre : « Continue et réponds aux questions toi-même ». Voici les
réponses, avec leur raison. Chacune peut être reprise s'il en décide autrement.

**L'écran de lancement « La page enluminée »** (`gen/accueil-v2/questions.md`) : on le construit.

1. Richesse : **le niveau moyen** (un seul médaillon riche autour du nom, la page calme autour).
2. Icône : **l'icône d'aujourd'hui est gardée**. C'est la seule des quatre réponses que les gens
   voient hors de l'appli et qu'on ne reprend pas discrètement ; elle se juge sur un téléphone,
   une fois le lancement vu en main.
3. L'eau qui s'ouvre : **un bord d'eau sur le papier**, pas un cercle.
4. Durée : **la version entière (1,7 s) à la première ouverture du jour, la courte (0,9 s)
   ensuite**.

**L'accueil « posé sur l'eau »** : oui, après le lancement (le jardin sur un lac qui rejoint le
ciel, le ciel lisse, le bas en un seul bloc ; mêmes mots, même ordre, même bouton).

**La lune** : oui, on reprend son dessin (le rond d'ombre ne doit plus se voir sur son halo, le
croissant est crème comme sur la maquette), sur l'accueil aussi puisque c'est le même dessin.
**Le soleil du Profil en apparence sombre de jour** : oui, l'astre se dessine au-dessus du voile,
et le contraste des mots reste calculé avec sa lumière.

**Le TestFlight** : un seul, groupé, comme il l'a demandé pour tout le travail en cours. Rien ne
part sans son oui, demandé quand le groupe sera prêt.

**Les questions laissées par les lots**

- D127 (titres arabes : l'interligne de la police gardé aux tailles d'accessibilité) : gardé.
- D128 (le compte au-dessus du bouton à 393 et 402 points ; la force du voile) : gardé, vu sur le
  simulateur.
- D129 : le cartouche calligraphié à côté de « سورة الكهف » reste (c'est l'emblème de la maquette
  D56) ; dans la relecture, le rappel s'enregistre à « Terminé », comme l'objectif de la même page.
- D133 : (1) quand un mot est touché, les autres lueurs s'éteignent, comme le rendu validé ;
  (2) le portrait d'aujourd'hui devra montrer la soif du jardin quand il a soif (l'accueil la
  montre ; les soirs passés restent tels qu'ils étaient) : **décidé, pas construit**, à faire avec
  le lot de l'accueil ; (3) l'image figée de jour pendant le chargement de nuit est acceptée
  (elle dure un instant sur un téléphone ; pas de second jeu d'images) ; (4) l'accueil n'est pas
  repris pour un navigateur sans WebGL (l'appli ne sort pas sur le web).
- D134 : la phrase ne parle que du jardin en cours ; « Pas de lecture » pour un jour sans
  lecture ; pas de marque pour les jardins achevés dans la bande (le badge est dans « Mes
  jardins ») ; l'anglais garde le mot déjà dans l'appli.

**Ce que je ne peux pas décider à sa place**

- La relecture des phrases arabes nouvelles (D134 et les suivantes) : il faut un arabophone.
  La liste lui sera donnée avant le TestFlight.
- Le nom de l'édition imprimée d'Ibn Kathir dans le crédit (D130) : c'est un fait à établir, pas
  un goût.
- Les histoires : rien ne se montre dans l'appli avant la relecture par une personne qualifiée
  qu'il choisit.
- La suppression de la branche publique `data/asbab-tafsir-center` : elle m'a été refusée, c'est
  à lui de la faire.

## D140 — L’écran de lancement « La page enluminée » (8 décembre 2026)

**Ce qui est construit** (branche `work/lancement`, d'après la maquette `gen/accueil-v2/` et les
réponses de D139), dans `src/features/launch` :

- **La page** : le papier de l'appli (`#F4F0E6`, le noir chaud `#171512` en sombre), éclairé au
  centre ; le filet d'or de la page et ses quatre fleurons ; au centre un seul médaillon riche (le
  niveau moyen) : seize festons d'or mat au grain léger, la bande au bleu de l'eau et ses deux
  rubans d'or entrelacés, l'étoile à huit branches, des rayons fins à pointe d'or. Le nom « جنتك »
  est le tracé de l'icône (jamais un texte), à l'encre de l'appli, la feuille verte, les points
  bleus. Tracés calculés une fois (`page-geometry.ts`), dessinés une fois ; seule leur opacité
  change.
- **Le mouvement** (les instants de la maquette) : 0 s l'aplat de l'écran d'iOS ; de 0,05 à 0,45 s
  l'or se pose en tournant depuis le haut et le grain du papier paraît ; de 0,1 à 0,55 s le nom
  s'écrit au calame de D76, lumière d'or à la pointe ; de 0,55 à 0,65 s la feuille et les points ; de
  0,65 à 0,85 s le point du jim tombe, une vibration à l'impact ; puis la page boit la goutte : un
  bord d'eau irrégulier s'étend sur le papier (D139, 3), le médaillon et le nom s'effacent en 0,18 s
  (la maquette n'en montre plus rien à 1,0 s), le filet pâlit puis part ; tout est ouvert à 1,6 s.
  Tout tourne sur le fil de l'interface (Reanimated) ; le seul tracé recalculé à chaque image est le
  bord de l'eau.
- **L'eau s'ouvre sur la fontaine, pas sur l'accueil fini** (deuxième tour, 9 décembre 2026).
  Pendant que la page est encore là, la caméra du jardin de l'accueil attend serrée sur la fontaine,
  à l'endroit même où la goutte est tombée : l'eau s'ouvre sur un bijou au milieu du papier. De
  1,0 à 1,6 s elle recule jusqu'à la vue normale de l'accueil, sur la forte sortie de l'appli
  (écart 508). Le mécanisme est celui de la glisse de retour (`glide.ts`, `GardenSurface`) : le
  lancement dit « tiens-toi là » puis « reviens en tant de temps » (`launch-session.ts`), le jardin
  écoute. Un doigt sur le jardin le reprend, comme pour toute glisse ; l'accueil qui revient au
  premier plan sous la page ne défait pas cette tenue.
- **Les mots de l'accueil n'arrivent qu'à la fin.** Rien du haut ni du bas de l'accueil (le titre,
  la ligne du jour, la barre, le bouton, les voiles) ne se voit tant que le papier est à l'écran :
  ils arrivent en fondu de 0,32 s à partir de 1,35 s, et sont là quand le dernier du papier part
  (`use-launch-words.ts`, `LAUNCH_WORDS`). La barre d'onglets du système s'efface avec eux
  (écart 511).
- **Le bord de l'eau n'a plus de liseré** (écart 505) : la page est coupée le long du bord
  irrégulier, et la bande en dedans (42 % de l'ouverture, 112 points au plus) est redonnée au papier
  par **vingt traits très faibles** du même tracé (`wetFadeSteps`), du plus large et du plus faible
  au plus étroit et au plus fort, avec dessous deux traits très faibles de l'eau. Aucun ne vaut plus
  d'un vingtième du voile, et leurs profondeurs sont posées le long de la rampe de la maquette
  (`1 - s³`) : rien ne se voit plus en marches. Le liseré clair du premier tour faisait bon marché en
  sombre (décision du propriétaire du 9 décembre) ; les six traits du premier essai laissaient voir
  leurs marches autour de la fontaine en apparence sombre (lecture des planches, 10 décembre).
  L'ouverture suit l'opération à la puissance 1,6 au lieu de 1,4 : à 1,0 s le papier entoure encore
  l'eau, comme l'image clé.
- **Version courte** (0,9 s) aux ouvertures suivantes du jour : la page arrive déjà dessinée
  (0,12 s depuis l'aplat), la goutte tombe tout de suite. Le jour de la dernière version entière est
  gardé sur le téléphone (`launch-day.ts`) ; si la mémoire ne répond pas en 0,3 s, la version
  entière.
- **Un toucher** saute tout en 0,32 s, comme avant. **« Réduire les animations »** : rien ne tourne
  ni ne tombe ; la page paraît, reste, puis l'accueil arrive en fondu de 0,4 s (1,7 s en tout, 0,9 s
  aux ouvertures suivantes), sans vibration.
- **L'écran d'iOS** (`app.json`) : l'aplat du papier, du noir chaud en sombre, sans image. La
  première image de l'animation est cet aplat exact (mesuré sur l'export web : 244, 240, 230 et
  23, 21, 18 partout).
- **VoiceOver** : l'écran reste caché et muet, comme avant ; le nom n'est pas dit.
- **Le seuil** (D113, après « Créer mon jardin ») rejoue la fin de ce lancement : le papier monte du
  bouton, la page paraît, la goutte tombe, l'eau boit la page ; mêmes durées qu'avant.
- **L'icône** ne change pas (D139, 2).

**Photos dans le contrôle des écrans** : `-screenCheckSeed launch-gold`, `launch-page`,
`launch-water` tiennent la version entière à 0,35 s, 0,64 s et 1,0 s sur le jardin de la
démonstration — `launch-water` tombe exactement à l'instant où la caméra quitte la fontaine, donc
la photo montre la fontaine de près ; tenu à un instant plus tard, le lancement tient aussi sa
caméra et les mots de l'accueil au bon endroit de leur chemin (`stopAt`, version de contrôle
seulement), ce qui permet de photographier le recul ; l'appli écrit `moment launch-…` quand l'instant est à l'écran (mécanisme de D117).
Quatre photos : `ecran-lancement-or-fr-clair`, `ecran-lancement-page-fr-clair`,
`ecran-lancement-page-fr-sombre`, `ecran-lancement-eau-fr-clair` (109 photos en tout). Pour l'export
web seulement, `screenCheckLaunchAt=<ms>` tient n'importe quel instant. Rien de cela n'existe dans
l'appli publiée (`door.ts`, CHECK BUILD ONLY).

**Écarts** (registre, 500 et 502 à 511) : l'or tourne à vitesse constante (trois quarts à 0,35 s au
lieu de trois cinquièmes) ; le grain en tuile calculée ; le nom au calame de D76 ; le bord de l'eau
en traits superposés, sans liseré ; le seuil sur le papier ; le fondu de 0,4 s avec « Réduire les
animations » ; le recul de la caméra sur la forte sortie ; la fontaine là où la goutte est tombée ;
le fondu des mots de l'accueil (0,32 s) ; la barre d'onglets effacée pendant l'arrivée. L'écart 501
(« pas de recul de la caméra ») est levé.

**Contraste du nom** (test) : 13,1:1 sur le papier, 15,2:1 sur le noir chaud ; sur le champ du
médaillon, 13,6:1 de jour et 14,3:1 de nuit (la maquette annonçait 15:1 sur la page, pas sur le
champ).

**Vérifié** (deuxième tour, 9 décembre 2026) : les tests du lancement, du jardin 3D, de l'accueil,
du contrôle des écrans, de `src/ui` et de `src/app` ; `tsc` ; eslint et prettier sur les fichiers
touchés ; `tools/ci`. L'export web de la version de contrôle, photographié (Chromium, 393 × 852 et
375 × 667, deux pixels par point) en clair, en sombre, de nuit, petit écran et « Réduire les
animations », aux instants 0 ; 0,35 ; 0,80 ; 1,0 ; 1,15 ; 1,35 ; 1,5 s, et comparé à la maquette
(`gen/accueil-v2/construit/`). Le coût du bord redessiné à chaque image, mesuré seul dans le
navigateur (393 × 852, deux pixels par point, tracé recalculé à chaque image) : 60 images par
seconde avec trois traits comme avec vingt (16,7 ms en médiane et au neuvième dixième) ; avec vingt,
une à deux images perdues sur 180 dans trois mesures sur quatre (pire image 33,3 ms), ce que trois
et six ne faisaient pas.

**Pas vérifié** : rien sur un iPhone ni sur le simulateur (les quatre photos viendront au prochain
contrôle) ; la fluidité réelle sur le téléphone (le papier, son grain et le bord de l'eau sont
redessinés à chaque image pendant 0,75 s, pendant que la caméra du jardin glisse) ; la vibration ;
la version courte et le seuil ne sont pas photographiés (seulement testés) ; le motif du grain et le
dégradé du papier sur iOS ; la barre d'état sur le papier (elle suit l'écran du dessous, D76) ; la
barre d'onglets qui s'efface et revient (l'export web ne la dessine pas comme iOS).

**Questions au propriétaire** : (1) le seuil sur le papier, d'accord ? (2) l'or à vitesse constante,
d'accord ? (3) la fontaine posée exactement là où la goutte est tombée (la maquette la met plus près
du milieu de l'écran) : on garde ? (4) la barre d'onglets effacée pendant l'arrivée, d'accord ?
(5) le bord est passé à vingt traits très faibles : plus de marches en sombre.

## D141 — Le « rectangle sans grain » du quart haut-gauche, à 0,35 s (10 décembre 2026)

**Ce qui a été signalé** : sur la capture iPhone `ecran-lancement-or-fr-clair.png` (l'instant « l'or
se pose », 0,35 s), tout le quart haut-gauche de la page paraît un rectangle plat, un peu plus
clair, sans grain, avec un bord droit net vers x ≈ 600 pixels et un bord bas net vers y ≈ 1160.

**La cause établie** : ce n'est pas le grain. C'est **ce qui cache l'or pas encore posé**
(`GoldCover`, le masque en part de tarte de D140). À 0,35 s l'or a fait trois quarts du tour ; le
quart qui reste caché est celui du haut-gauche. Les deux bords nets sont les deux rayons de la part,
au centre du médaillon : x = largeur / 2 = 201 points = 603 pixels, y = 0,445 × hauteur = 389 points
= 1167 pixels — exactement les x ≈ 600 et y ≈ 1160 mesurés. Ce que ce quart cache, ce sont **le filet
d'or de la page et le quart haut-gauche du médaillon**, pas le papier : le filet s'arrête au milieu
du bord haut et ne reprend qu'à mi-hauteur du bord gauche, et l'œil lit ce vide comme un rectangle.

**Les preuves** (mesures sur les captures du commit 5f451a76, canal clair) :

1. _Le grain est là, et aussi fort qu'ailleurs._ Sur deux zones de papier nu en miroir autour de
   x = 603 (donc sous la même lumière du papier), hors du médaillon et hors du filet — x 110–330 et
   x 876–1096, y 220–560 — l'écart-type du grain, une fois la lumière du papier retirée, vaut
   **1,145 dans le quart caché** contre **1,088 hors de lui**. En sombre : 0,496 et 0,489.
2. _Rien du papier ne change entre 0,35 s et 0,64 s._ Les deux captures sont **identiques au pixel**
   partout sauf là où le filet et le médaillon sont cachés. Les mêmes zones donnent exactement les
   mêmes moyennes et écarts-types dans les deux images.
3. _Il n'y a pas de marche de clarté._ De part et d'autre de x = 603, sur le papier nu
   (y 200–560), les couleurs moyennes diffèrent de 0,15 niveau sur 255 : rien de visible.
4. _Les écarts-types signalés (4,65 contre 8,0) ne mesurent pas le grain._ La zone x 120–560,
   y 700–1100 est **dans le médaillon** : à 0,64 s elle est pleine de festons et de bande bleue
   (d'où le grand écart-type), à 0,35 s elle est cachée par la part. Et la zone de référence
   x 150–560, y 1700–2100 est plus loin du cœur de lumière du papier : sa pente de lumière suffit à
   élever son écart-type. Zone à zone, à lumière égale, les deux donnent le même grain (preuve 1).
5. _Piste (a) écartée_ : le grain n'est pas une image à décoder. C'est un motif SVG de 70 traits
   calculés une fois d'une graine fixe (`launch-grain.ts`) ; les 70 traits sont dans l'arbre dès la
   première image, et il n'y a aucune image dans la page.
6. _Piste (b) écartée_ : ce qui cache l'or est peint **sous** le grain, pas dessus. L'ordre est
   papier → filet → médaillon → le cache de l'or → grain → bord de l'eau → le nom.
7. _Ce n'est pas propre à l'iPhone._ Le même tracé (un cercle au trait aussi large que son rayon,
   coupé par un tiret) dessiné dans Chromium donne exactement le même quart couvert, les mêmes deux
   bords, le même filet coupé.
8. _La maquette montre la même chose._ Sur `gen/accueil-v2/planche-lancement-mouvement.jpg`, l'image
   « 0,35 s — L'or se pose » a le même quart de médaillon manquant, le filet absent en haut-gauche et
   le filet de gauche qui ne reprend qu'à mi-hauteur.

**Le correctif** : aucun changement de rendu. Il n'y a pas de défaut de grain à réparer, et ce qui
se voit est ce que la maquette validée demande. Ce qui est ajouté est un **garde** pour que le grain
ne puisse plus être perdu par un de ces deux chemins : `src/features/launch/__tests__/launch-grain-whole.test.tsx`
(22 cas). Il tient quatre propriétés à chaque instant où l'or se pose (60, 150, 250, 350, 440 ms) :
le grain est étendu sur toute la page et jamais sur une part ; sa force est celle de la lumière du
papier, jamais celle de l'avancement de l'or ; ce qui cache l'or reste sous lui ; rien ne peint du
papier après lui. Deux `testID` ont été ajoutés pour cela (`launch-grain`, `launch-gold-cover`) ;
rien d'autre n'a bougé.

**Vu en échec d'abord** : le test a été écrit avant les `testID` et échouait (22 sur 22). Puis,
le code remis en place, les deux pistes ont été injectées exprès : le cache de l'or peint après le
grain → 10 cas en échec ; le grain multiplié par l'avancement de l'or → 5 cas en échec ; le grain
étendu sur un quart de la page → 6 cas en échec. Le code du dépôt les passe tous.

**Vérifié** : les 22 cas du nouveau fichier et les tests du lancement (`src/features/launch`) ;
`tsc` ; eslint et prettier sur les deux fichiers touchés ; les mesures ci-dessus sur les captures
iPhone du commit 5f451a76 et le tracé du cache rendu dans Chromium.

**Pas vérifié** : rien n'a tourné sur un iPhone ni sur le simulateur depuis ce travail (le rendu ne
change pas, donc les 109 captures de 5f451a76 restent valables) ; la suite complète de jest n'a pas
été lancée (une seule machine, partagée).

**Question au propriétaire** : le filet d'or de la page est emporté par la part de tarte comme le
médaillon ; c'est ce qui donne le rectangle. Faut-il l'en sortir, pour qu'il paraisse d'un seul
tenant pendant que l'or du médaillon tourne ? C'est une ligne d'ordre de dessin, mais c'est un
changement du mouvement et un écart à la maquette : rien n'a été touché sans sa réponse.

**Décision du coordinateur** : on garde le dessin tel quel. Le filet d'or de la page part avec le
même tour que l'or du médaillon ; c'est ce que montre la maquette validée, et c'est cohérent :
tout l'or de la page arrive d'un seul mouvement. Le « rectangle » que j'avais cru voir sur la
capture était ce vide du filet, pas un défaut.

**À retenir pour la méthode** : j'ai conclu trop vite à un défaut à partir de deux mesures prises
dans des zones qui n'étaient pas comparables (l'une tombait dans le médaillon). La bonne mesure
est celle de l'agent : deux zones de papier nu en miroir autour du rayon de la part, à la même
distance du cœur de lumière. Vérifié ici aussi : écart-type 3,89 dans le quart caché contre 3,70
hors de lui, moyennes 720,03 et 720,13.

## D142 — L'accueil de Jannatuk posé sur l'eau

D'après la maquette « accueil v2 » du 6 décembre 2026 (`planche-accueil-avant-apres.jpg`,
`accueil-option/planche-accueil-etats.jpg`, `recommandation.md`, partie « accueil »), choisie par
le propriétaire : le jardin n'est plus une dalle qui flotte dans un brouillard, il est posé sur un
lac calme qui rejoint le ciel. Les mots validés, leur ordre et le bouton ne changent pas.

### Ce qui est construit

**1. Le lieu.** Un plan sous l'île (`src/features/garden/garden3d/lake-three.ts`, le seul objet
ajouté à la scène) qui dit l'état du jardin avant qu'on lise :

- **le lac** quand l'eau du jardin coule : l'eau proche profonde, l'eau lointaine pâle, de fines
  rides couchées, une ligne de lumière là où l'eau rejoint le ciel, et le jardin qui s'y reflète ;
- **la terre sèche** quand le jardin a soif ; **la terre nue** avant la première eau, pour un jeune
  jardin qui attend l'eau, et pour un jardin mort (`homeGroundOf`, `src/features/home/home-garden.ts`).

Ses couleurs suivent l'heure comme tout le reste du jardin (`lake-look.ts`) : l'eau proche va vers
le haut du ciel, l'eau lointaine vers son milieu, là où est l'horizon. Sans cela le lac gardait les
couleurs de dix heures et de vingt et une heures trente et virait au gris sale entre les deux.

Le reflet est un **second dessin du jardin** dans une texture de 512 × 512 (`Reflector` de
three.js, déjà dans le dépôt, licence MIT). Il n'est refait que lorsque quelque chose qu'il montre
a bougé (la caméra, le ciel, le jardin, une pousse) : au repos, l'accueil le paie une fois.

**2. Le ciel lisse.** Le grain de D88 devient un tramage d'un niveau sur 255 : il ne se voit plus.
Le soleil prend la taille et le halo de la maquette (107 points au lieu de 170, cœur à 0,62 au lieu
de 0,92) : un astre, plus une tache. Son reflet court sur l'eau sous lui, placé par l'écran et non
par la scène, parce que le soleil de l'accueil est posé par la mise en page et non par la lumière
du jardin.

**3. Le quai en un seul bloc.** « Aujourd'hui » au début de la ligne, « 3 pages sur 5 » au bout de
la même ligne, le fil d'eau juste dessous, le bouton sur toute la largeur. Une seule mise en page :
la bascule « côte à côte / empilé » de D124 et D128, et les comptes mesurés en cachette,
disparaissent avec le défaut qu'ils gardaient.

**4. La série sans capsule.** « 26 jours de suite » est écrit au bout de la ligne de la date, avec
son signe d'eau, sans verre dessous.

**5. La lune redessinée** (`sky/moon-shape.ts`) : un croissant dessiné comme un croissant, crème,
posé sur une lueur bleutée. Rien n'est peint là où est l'ombre, donc le rond sombre qui se voyait
sur le halo n'existe plus. Même dessin pour l'accueil et pour le Profil.

**6. Le soleil du Profil au-dessus du voile.** En apparence sombre de jour, le voile bleu profond
éteignait le soleil. L'astre seul (le disque du soleil, le croissant de la lune) se dessine
au-dessus du voile ; l'air qu'il répand reste dessous. L'astre est plus petit que la place que D137
garde autour des mots, donc il n'en touche aucun : les contrastes de D137 (4,5 pour 1 sur la ligne
du niveau, 3 pour 1 sur le nom) sont tenus par le même calcul qu'avant, et ses tests restent verts.

**7. Le portrait du Profil a soif** quand le jardin a soif (décision D139, point D133-2) : le
portrait d'aujourd'hui prend l'eau et les jours sans lecture du vrai jardin. Les soirs passés de la
bande restent arrosés.

### Les choix

- **La caméra reste à 38°**, alors que la maquette la pose à 30°. Les 724 images fixes du jardin
  sont rendues à 38°, et l'image fixe est posée exactement dans le cadre du jardin 3D : à 30°, le
  passage image → 3D sauterait à chaque ouverture de l'accueil. Les refaire demande le rendu complet
  du jeu, impossible ici. Le jardin grandit tout de même : il occupe maintenant autant de place que
  sa chambre le permet, jusqu'à 1,85 largeur d'écran (`GARDEN_3D.homeRest.widthShare`) ; sur un
  téléphone d'aujourd'hui c'est la hauteur qui décide, et il passe de 1,46 à 1,54 largeur. Le quai
  en un bloc, plus court, lui rend de la place. **Question au propriétaire** (écart 512).
- **La lumière du jardin n'est pas touchée** : à 12 h 30 elle est exactement celle avec laquelle les
  images fixes ont été rendues. **Question au propriétaire** (écart 513).
- **L'arrivée du lancement** (D140) vise le repos de l'accueil, quel que soit son cadre : elle
  arrive donc juste avec le nouveau cadre. Deux tests le vérifient, sur le cadre que l'écran mesure
  vraiment (`garden-surface-launch-arrival.test.ts`) : la caméra se pose exactement sur le cadre du
  repos, et l'eau s'ouvre toujours sur la fontaine seule.
- **Le contrôle des écrans** gagne deux photographies : l'objectif du jour atteint
  (`ecran-jardin-objectif`, sa propre histoire) et le Profil d'un jardin qui a soif
  (`ecran-profil-sec`). La nuit, la soif et la terre nue y étaient déjà.

### Vérifié

- Les tests des fichiers touchés : `src/features/home`, `src/features/garden`,
  `src/features/profile`, `src/features/onboarding`, `src/ui/__tests__`, `src/features/screen-check`,
  et `python3 -m pytest -q tools/ci` ; `npx tsc --noEmit -p .` ; eslint et prettier sur les fichiers
  touchés.
- **Regardé** : le jardin rendu par la scène de l'appli elle-même, aux huit états et à quatre heures
  (outil de la maquette, pointé sur la copie de travail) ; et l'**export web** de la branche,
  photographié à 393 × 852 points en français, anglais et arabe, en clair et en sombre, de jour, de
  nuit, en sécheresse, au premier jour et à l'objectif atteint. Les planches sont dans
  `gen/accueil-v2/construit-accueil/`.
- À noter pour le dépôt : un export web **réussit** depuis une copie dont `node_modules` est un lien,
  si l'on recopie `expo-router` pour de vrai dans un `node_modules` de liens (docs/BUILD.md dit
  qu'il ne trouve aucune route ; c'est ce seul module qui manque).

### Pas vérifié

- **Rien n'a tourné sur un iPhone ni sur le simulateur.** Le coût du reflet du lac sur un iPhone 13
  n'est pas mesuré : c'est un second dessin du jardin, et il n'y a pas de repli automatique sans
  reflet (écart 521). À régler sur TestFlight.
- La suite complète de jest n'a pas été lancée (une seule machine, partagée).
- Le très grand texte et VoiceOver ne sont vérifiés que par les tests, pas à l'œil sur un appareil.

### Les faiblesses qui restent

1. Le ciel de l'appli reste plus délavé que celui de la maquette (`mid` à 46 % est #C3DCEC contre
   #A9CBE7) : le soleil blanc y ressort moins. Changer les images clés du ciel touche toutes les
   heures, la sécheresse, le lancement et tous les voiles : pas fait sans l'avis du propriétaire.
2. Le jardin lui-même n'a pas changé (modèles du kit, herbe floue de près) : la recommandation le
   disait déjà, c'est le prochain chantier.
3. L'horizon est un fondu, pas une vraie perspective (la caméra est orthographique).

### Questions au propriétaire

1. **La caméra à 30° et le jardin à 1,85 largeur** : faut-il refaire les 724 images fixes du jardin
   pour les y amener ? C'est un lot à part (rendu complet, quelques Mo dans l'historique).
2. **La lumière plus franche** de la maquette (moins de diffuse, plus de soleil, ombres plus
   marquées) : à faire, en acceptant que le jardin de midi ne soit plus exactement l'image fixe ?
3. **Le ciel plus bleu** de la maquette (point 1 ci-dessus) : on y va ?
4. **Le reflet du lac** : garder un repli sans reflet pour les vieux iPhone, ou mesurer d'abord sur
   TestFlight et décider ensuite ?

**Décisions du coordinateur sur les quatre questions de D142** (le propriétaire a demandé le
9 décembre que je réponde moi-même) :

1. **La caméra à 30° et le jardin plus grand** : plus tard, dans un lot à part, après le
   TestFlight. Il faut refaire les 724 images fixes du jardin, et l'image fixe doit rester posée
   exactement dans le cadre du jardin 3D : c'est un gros rendu, pas une retouche. L'île est donc
   encore coupée sur les côtés, comme aujourd'hui.
2. **La lumière plus franche de la maquette** : même lot que (1), pour la même raison (le jardin
   de midi doit rester l'image fixe).
3. **Le ciel plus bleu de la maquette** : oui, mais dans un tour court et à part, parce qu'il
   touche toutes les heures, la sécheresse, le lancement et tous les voiles — donc avec les tests
   de contraste refaits.
4. **Le reflet du lac** : on mesure d'abord sur TestFlight, sur de vrais iPhone, avant d'écrire
   un repli sans reflet. L'écart 521 reste ouvert jusqu'à cette mesure.

**Regardé par le coordinateur** avant la fusion : les trois planches de l'agent à côté de la
maquette. L'accueil est beaucoup plus près de la maquette que de l'accueil d'aujourd'hui, et il
est beau. Le Profil montre bien l'astre net en apparence sombre et le portrait qui jaunit quand
le jardin a soif. Sur la planche du Profil, la phrase française des nouveautés paraît écrite à
l'envers : c'est le même artefact de l'export web que l'agent du lancement avait signalé ; les
captures du simulateur (`captures-aca44ae8`) montrent la phrase dans le bon ordre.

## D143 — Le ciel de jour reprend le bleu de la maquette

Dernière faiblesse écrite par D142 (point 1) et tranchée par le propriétaire : « le ciel de l'appli
reste plus délavé que celui de la maquette ». La maquette « accueil v2 » du 6 décembre 2026 dit
elle-même que son ciel de jour est « celui de 10 h de l'appli » (`gen/accueil-v2/proto/accueil.js`,
`SKIES.day`) : c'est donc à 10 h que les deux doivent coïncider.

### Ce qui change

Trois images clés du plein jour, dans `src/ui/sky-tokens.ts` :

| heure   | haut du ciel      | milieu (46 %)     |
| ------- | ----------------- | ----------------- |
| 8 h     | #7DB0D8 → #72A7D4 | #CDE0EA → #B2CEE5 |
| 12 h 30 | #6CAADB → #61A1D7 | #B7D8EE → #9CC6E9 |
| 16 h    | #76ACD8 → #6BA3D4 | #C9DDEA → #AECBE5 |

Un seul pas, le même pour les trois, celui qui amène 10 h exactement sur les deux couleurs de la
maquette : **le haut passe de #76ADD9 à #6BA4D5, le milieu de #C3DCEC à #A9CBE7**. Les heures
gardent donc leur ordre et leurs distances : le matin reste le plus clair, midi le plus profond.
L'aube (5 h 42, 6 h 30) et le crépuscule (17 h 36) ne sont pas touchés : ce sont des images clés
chaudes, validées à part (D88), et le propriétaire n'a demandé que le bleu du jour.

Rien d'autre ne bouge : ni la caméra (38°, écart 512), ni la taille du jardin, ni la lumière de la
scène 3D (écart 513), ni les images fixes.

### Ce qui a suivi tout seul

- **Le lac** bleuit avec le ciel sans une ligne de code : son eau lointaine va vers le milieu du
  ciel (`lakeColors.water.takesSky.far`, D142) et son eau proche vers le haut.
- **Les voiles** sont recalculés par le même mécanisme (`veilOpacityFor`) : en apparence claire,
  l'accueil n'a toujours besoin d'aucun voile (0 avant, 0 après) — un bleu plus profond sous des
  mots sombres, c'est plus de contraste, pas moins. En apparence sombre, le voile de l'en-tête
  reste à 0,26 à 8 h, 10 h et 12 h 30, et **descend** de 0,28 à 0,26 à 16 h.
- **Les contrastes de D137** (4,5 pour 1 sur la ligne du niveau, 3 pour 1 sur le nom), vérifiés au
  quart d'heure sur les vingt-quatre heures, en clair et en sombre, sur six têtes de Profil :
  verts, sans toucher au calcul.
- **La sécheresse** (`droughtSkies`), **la nuit**, **la terre nue** et **le lancement** gardent
  leurs couleurs : leurs ciels ne sortent pas des images clés du jour.
- **Le fichier Swift des widgets** (`targets/widgets/Generated.swift`) est réécrit par
  `npm run widgets:build` : son ciel de repli est celui de 12 h 30.

### Vérifié

- Un test d'abord, vu en échec (`src/features/garden/sky/__tests__/sky-maquette-blue.test.ts`) :
  à 10 h le haut et le milieu sont ceux de la maquette ; à toutes les heures pleines du jour le haut
  reste un vrai bleu, plus profond que le milieu ; midi reste le plus profond, le matin le plus
  clair.
- `npx jest` sur `src/features/garden`, `src/features/home`, `src/ui/__tests__`,
  `src/features/profile`, `src/features/onboarding`, `src/features/gardens`, `src/features/widgets`,
  `src/features/memorial`, `src/features/reminders`, `src/features/friends`,
  `src/features/screen-check` : tout vert (2 562 + 1 455 tests).
- `npx tsc --noEmit -p .`, eslint et prettier sur les fichiers touchés.
- **Regardé** : l'export web de la branche, photographié à 393 × 852 points, avant et après, sur
  l'accueil, le Profil, l'accueil de nuit, la sécheresse, la terre nue et le lancement, en clair et
  en sombre, plus l'accueil à neuf heures de la journée. La planche est dans
  `gen/accueil-v2/construit-ciel/`. Le ciel de jour est bien celui de la maquette ; les heures se
  suivent sans saut ; rien d'autre n'a changé.

### Pas vérifié

- **Rien n'a tourné sur un iPhone ni sur le simulateur** : pas de compilateur ici. Le ciel est un
  dégradé plat, identique dans le navigateur et sur le téléphone (les captures du simulateur de
  6ce1645e donnent exactement les valeurs calculées), mais l'œil du propriétaire sur son écran
  reste le juge.
- La suite complète de jest n'a pas été lancée (machine partagée) : les dossiers ci-dessus
  seulement.

### Questions au propriétaire

1. **Le bas du ciel** (`low`, 82 %) garde la crème chaude de la maquette-wow, alors que la maquette
   « accueil v2 » met là une brume #EEF1EA puis une eau #C6DAE3. Sur l'accueil il est caché par le
   lac, mais il nourrit la brume, la teinte du soleil et la couleur de l'eau. On y va aussi
   (écart 523) ?
2. **Les ciels de l'histoire de l'introduction** (`storySkies`, D61) copiaient les heures de
   l'accueil : son matin garde l'ancien bleu. On le rebleuit, ou l'introduction reste sa propre
   maquette (écart 525) ?
3. **Le ciel de la sécheresse** reste le gris de D90, qui est déjà celui de la maquette. Rien à
   faire, sauf avis contraire.

**Décisions du coordinateur sur les trois questions de D143** (le propriétaire a demandé le
9 décembre que je réponde moi-même) :

1. **Le bas du ciel** (`low`, 82 %) garde sa crème chaude. Il est caché par le lac sur l'accueil,
   et il nourrit la brume, la teinte du soleil et la couleur de l'eau : le changer toucherait la
   sécheresse et le lancement pour un gain qu'on ne voit pas. À revoir si le propriétaire trouve
   l'horizon faux sur un vrai iPhone.
2. **Les ciels de l'introduction** (`storySkies`) ne bougent pas : l'introduction a sa propre
   maquette (D61) et ses propres contrastes vérifiés.
3. **Le ciel de la sécheresse** reste le gris de D90 : d'accord, il est déjà celui de la maquette.

**Piège à connaître, signalé par l'agent** : `-screenCheckHour` n'accepte que `HH` ou `HH:MM`
(`parse.ts`, `parseCheckHour`). Une heure décimale (`12.5`) est ignorée sans rien dire et la photo
sort à l'heure de la machine. L'agent y a perdu neuf captures.

**Regardé par le coordinateur** avant la fusion : la planche à côté de la maquette. Le bleu est
celui de la maquette, les neuf heures se suivent sans saut, et ce qui dépend du ciel (Profil clair
et sombre, accueil sombre, nuit, sécheresse, terre nue, eau du lancement) ne change que du bleu
attendu.

## D144 — La lumière du récitant va mot par mot, jamais sur le verset entier

**Ce que voyait le propriétaire** (11 décembre 2026) : « Quand le récitateur vient réciter le
Coran, on dirait que c'est toute la ayah qui est highlight en premier, après mot par mot. Moi je
veux pas que toute la ayah soit highlight. Tu commences à highlighter mot par mot. »

**La cause.** Au tout début de chaque verset, l'enregistrement joue un instant avant le premier
mot minuté (le souffle, la fin du verset précédent). Pendant cet instant, `followAt`
(`src/domain/audio/word-timings.ts`) ne trouvait aucun segment commencé et renvoyait « le verset
entier » ; le lecteur peignait donc toute la ayah, puis passait mot par mot dès le premier
segment. C'est le clignotement que le propriétaire décrit.

**Ce qui change.**

1. **Avant le premier mot d'un verset, la lumière attend sur son premier mot.** `followAt` renvoie
   le premier segment du verset au lieu du verset entier. Dès que les minutages existent pour ce
   verset, la lumière est donc toujours mot par mot, du début à la fin.
2. **Quand les minutages ne peuvent pas servir, rien n'est allumé.** Trois cas : aucun minutage
   pour la sourate ; les minutages désignent plus de mots que le verset affiché (c'est le cas des
   récitants dont les fichiers comptent le numéro de verset comme un mot) ; en écriture simple, un
   verset dont les deux orthographes ne comptent pas le même nombre de mots (61 versets). Dans ces
   cas, `listeningLook` renvoie `null` : le texte garde son encre, et seul le repère de lecture
   (`listeningTarget`) suit la voix, donc la page continue de descendre avec le récitant. Le
   lecteur sait déjà dessiner un verset sans lumière (c'est ainsi que sont dessinés les versets que
   la voix n'a pas encore atteints), donc il n'y a pas d'erreur à l'écran.
3. Le spec (`docs/specs/recitations.md`, règle 8 et « Le mot suivi ») est réécrit, et l'écart au
   registre de design porte le numéro 526.

**Ce qui ne change pas.**

- **Le silence « À toi »** (`sayBack`, pendant « Répéter pour mémoriser ») : là, le texte attend la
  voix de la personne, et une décision des jours précédents allume **le verset entier**. C'est un
  autre sujet, laissé tel quel. `ListeningLight` porte maintenant un drapeau `sayBack` pour
  distinguer ce cas de « aucun mot nommé » ; c'est le seul endroit où un verset entier s'allume
  pendant l'écoute. Le propriétaire tranchera s'il veut aussi que ce verset-là ne soit plus peint.
- **Le suivi au micro** (la personne récite, `verseLook` dans `src/features/reader/follow-model.ts`)
  garde sa règle du verset entier pour les 61 versets de l'écriture simple : ce n'est pas l'écoute
  d'un récitant, et le propriétaire n'en a pas parlé.

**Vérifié** : `npx jest` sur `src/domain/audio/__tests__/word-timings.test.ts`,
`src/features/recitations/__tests__/listening-light.test.ts`,
`src/features/recitations/__tests__/reader-listening.test.tsx` et
`src/data/audio/__tests__/timing-files.test.ts` ; `npx tsc --noEmit -p .` ; eslint et prettier sur
les fichiers touchés. Le test du lecteur monte le vrai écran : à la position 0 d'un verset, le
premier mot porte la flaque de lumière et le verset entier n'a aucun fond.

**Pas vérifié** : rien ne tourne sur un iPhone ici (pas de compilateur ; l'appli se compile sur
GitHub). L'effet n'a pas été regardé en vidéo sur un vrai enregistrement : le début d'un verset
n'a été vérifié qu'en test.

## D145 — La lumière du récitant atteint les versets qui en étaient privés

**Ce que le propriétaire a demandé** (11 décembre 2026, après D144) : « répare les 64 ». Depuis
D144, quand les minutages ne pouvaient pas être rapportés au texte affiché, `listeningLook`
renvoyait `null` : aucune lumière. Il connaissait le risque d'une lumière décalée d'un mot ; c'est
ce que ce travail devait rendre impossible.

### La cause, une seule pour tout

Les minutages ne comptent pas les mots du texte que le lecteur affiche. **Ils comptent les mots du
texte Tanzil uthmani** : les deux notices le disent (`assets/recitation-timings/NOTICE.txt` pour
quran-align, `NOTICE-quranlab.txt` pour QuranLab, « verbatim Tanzil Uthmani text »). Le lecteur
affiche les données Hafs du complexe du roi Fahd (v18), en uthmani ou en écriture simple. Les trois
textes ne coupent pas toujours leurs mots au même endroit.

**Les trois versets au « segment de trop » (15:7, 27:20, 36:22).** Ce n'est ni un marqueur, ni la
basmala : Tanzil écrit « لَو ما », « ما لِىَ » et « وَما لِىَ » en **deux** mots, là où notre uthmani
écrit « لَّوۡمَا », « مَالِيَ » et « وَمَالِيَ » en **un**. Le segment de trop est la seconde moitié d'un
mot que notre texte soude. La preuve est dans le dépôt : l'appli embarque déjà le texte Tanzil
(`assets/data/verses/uthmani-minimal.json`, qui sert à l'index de recherche) et, sur les 6 236
versets, il ne diffère de notre uthmani qu'à ces trois endroits — exactement les trois où les
minutages nomment un mot de plus. Il n'y a donc aucun segment à ignorer : il y a une
correspondance à faire, et les deux mots des minutages allument le mot affiché.

**Correction à D144** : D144 disait « les trois voix QuranLab ». C'est faux. **Les neuf voix**
comptent 8, 12 et 8 mots à ces trois versets ; le test de D144 ne regardait que les trois voix
QuranLab. En uthmani, le verset s'allumait jusqu'au septième mot puis s'éteignait au dernier.

**Une troisième cause, trouvée en chemin : six versets à lettres détachées.** 10:1, 11:1, 12:1,
13:1, 14:1 et 15:1, pour quatre voix de quran-align (Abdul Basit, Al-Husary, Alafasy,
Al-Minshawi) : là, les minutages découpent eux-mêmes les lettres du premier mot (الٓرۚ, الٓمٓرۚ) en
deux ou trois mots, et ne donnent de segment qu'au premier. Neuf (voix, verset) en tout. Vérifié
sur les neuf voix et les 6 236 versets : ce sont les **neuf seuls** endroits du Coran où un
minutage nomme un mot que son propre texte n'a pas, et dans les neuf, les mots en trop sont
exactement ceux restés sans segment juste après le premier mot (le premier segment tient les
lettres, dites d'un seul souffle, six secondes ou plus). Ces mots allument le premier mot du
verset.

Au total, 70 versets étaient privés de lumière, et non 64 : 61 en écriture simple, 3 en uthmani (en
partie) et 6 selon la voix.

### La voie choisie pour les 61 : une table engendrée

Une **table engendrée**, pas un alignement calculé à l'affichage :

- le dépôt le fait déjà ainsi (« le texte du Coran est une donnée générée, jamais écrite à la
  main », `docs/ARCHITECTURE.md` ; `licence-notices.generated.ts`, les fichiers des widgets) ;
- elle est minuscule : 61 lignes, 1,9 Ko de source (moins de 1 Ko de données dans le paquet) ;
- un humain peut la relire verset par verset, ce qu'un alignement calculé ne permet pas ;
- l'alignement à l'affichage aurait demandé de faire descendre le texte simple jusqu'à la lumière
  et de normaliser l'arabe à chaque changement de mot.

La table est écrite **par un test**, comme `npm run widgets:build` :
`TIMED_WORDS_WRITE=1 npx jest src/data/audio/__tests__/timed-words.test.ts`. Le même test la
refait à chaque passage de la suite et la compare au fichier : elle ne peut pas dériver du texte.

**La correspondance est trouvée, pas supposée.** Pour chaque verset, on cherche la position où, en
collant deux mots de l'autre texte, on retrouve le mot entier (comparaison par `normalizeArabic`,
le normaliseur du module de reconnaissance, écrit exprès pour comparer les deux écritures). Sur les
6 236 versets, 61 comptent leurs mots autrement, et **chacun n'a qu'une seule position possible** :
rien à trancher à la main.

### Ce qui change dans le code

- `src/domain/audio/word-alignment.ts` (nouveau) : `shownWordsOf` dit où tombe un mot des minutages
  dans le texte affiché — pur, sans donnée, tout lui est passé.
- `src/data/audio/timed-words.generated.ts` (engendré) : les 58 versets où l'écriture simple écrit
  un de leurs mots en deux, et les 3 où notre uthmani écrit deux de leurs mots en un.
- `src/data/audio/timed-words.ts` : `verseWordCuts` lit la table pour un verset et une écriture.
- `src/domain/audio/word-timings.ts` : `followAt` ne reçoit plus le nombre de mots affichés et ne
  juge plus de la lumière ; il rend les mots **des minutages**, avec deux faits du verset (combien
  de mots ils nomment, combien restent sans segment juste après le premier).
- `src/features/recitations/listening-light.ts` : `listeningLook` lit ces mots sur le texte affiché.

**Le garde-fou reste, plus fin.** `shownWordsOf` n'allume que les formes qu'il connaît : si les
comptes ne se répondent pas (une écriture qui compte ses mots autrement sans que la table le dise),
si les mots en trop ne sont pas les lettres restées sans segment, si un mot nommé sort du verset,
il renvoie `null` et **rien n'est allumé**, comme en D144. La lumière ne peut donc pas se décaler
d'un mot : au pire elle ne s'allume pas.

**Ce qui ne change pas** : le silence « À toi » (`sayBack`) allume toujours le verset entier ; le
suivi au micro (`verseLook`, D64) garde sa règle du verset entier pour les 61 versets de l'écriture
simple — ce n'est pas l'écoute d'un récitant et le propriétaire n'en a pas parlé. Aucun caractère
d'`assets/data/verses/` n'a été touché.

### Vérifié

- **Un test d'abord, vu en échec** : `src/features/recitations/__tests__/reciter-light-whole-quran.test.ts`
  parcourt les 6 236 versets, pour les **neuf voix** et les **deux écritures**, à la position 0 et
  au début de chaque segment (1 505 222 regards en tout). Avant le travail : 64 versets sans
  lumière pour six voix, 68 pour trois d'entre elles, 70 pour Al-Minshawi. Après : **aucun**, sauf
  le seul verset sans aucun segment (12:76 chez Saud Al-Shuraim, que le même test épingle). Le test
  vérifie aussi qu'une seule flaque est allumée, d'un seul tenant, et que la lumière n'y revient
  jamais en arrière.
- `src/domain/audio/__tests__/word-alignment.test.ts` : chaque cas de la règle et ses bords (compte
  inconnu, mot hors du verset, entrée invalide).
- `src/data/audio/__tests__/timed-words.test.ts` : la table refaite depuis les trois textes, les 58
  et les 3, aucun verset dans les deux tables, et les neuf places à lettres détachées.
- `src/data/audio/__tests__/timing-files.test.ts` : les neuf voix nomment un mot de plus à 15:7,
  27:20 et 36:22, et la lumière tombe sur le mot affiché.
- `src/features/recitations/__tests__/reader-listening.test.tsx` : sur le **vrai écran du lecteur**,
  2:77 en écriture simple (la flaque couvre les deux mots, le mot suivant garde sa place) et 36:22
  en uthmani (deux segments de suite allument le même mot, le mot suivant n'est pas sauté).
- `npx jest` sur `src/domain/audio`, `src/data/audio`, `src/features/recitations` (280 tests) et
  `src/features/reader` (442 tests) : tout vert. `npx tsc --noEmit -p .`, eslint et prettier sur les
  fichiers touchés.

### Pas vérifié

- **Rien n'a tourné sur un iPhone** (pas de compilateur ici ; l'appli se compile sur GitHub) et
  **l'effet n'a pas été regardé sur un vrai enregistrement** : la lumière n'est vérifiée qu'en test,
  aux temps que les fichiers donnent. Les enregistrements eux-mêmes ne peuvent pas être écoutés
  depuis cette machine (everyayah.com est bloqué).
- **Les six versets à lettres détachées** : la place des mots en trop est établie par la forme des
  fichiers (les mots sans segment juste après le premier, le premier segment long de six secondes
  ou plus), pas par l'écoute. C'est le seul endroit où la correspondance s'appuie sur la forme des
  minutages et non sur les textes. Si elle était fausse, la lumière y serait décalée d'un ou deux
  mots sur ces neuf (voix, verset) ; aujourd'hui elle n'y était pas du tout.
- **Le repère de lecture** (`listeningTarget`) vise toujours le mot des minutages, sans passer par
  la correspondance : dans ces 70 versets il peut viser un mot à côté. Il ne sert qu'à garder le
  verset à la ligne de lecture, donc cela ne se voit pas ; à reprendre si le propriétaire voit la
  page se placer d'un mot de travers.
- La suite complète de jest n'a pas été lancée (machine partagée) : les dossiers ci-dessus
  seulement.

### Questions au propriétaire

1. **La flaque sur deux mots** (58 versets en écriture simple) : la maquette ne tient qu'un mot. Les
   deux mots affichés sont un seul mot récité ; n'en allumer qu'un laisserait la moitié du mot dans
   le noir. À regarder sur TestFlight (écart 528).
2. **12:76 chez Saud Al-Shuraim** reste sans lumière : quran-align ne lui a donné aucun segment.
   Faut-il, pour ce seul verset et cette seule voix, allumer le verset entier, ou laisser le texte
   dans son encre (ce qui est fait) ?
3. **Le silence « À toi »** allume encore le verset entier (laissé tel quel par D144). Le
   propriétaire voulait-il aussi que ce verset-là ne soit plus peint ?

## D146 — La lumière du lecteur : la flaque, la page, le verset qu'on peut toucher

Le 11 décembre 2026, le propriétaire a tranché les trois questions de la maquette validée
`/home/claude/gen/lecteur-v2` (planches 1 à 3, `recommandation.md`) : **1 A** (la flaque de
lumière), **5 A plus l'état pressé** (le numéro s'allume une fois, et sous le doigt), **3 A et 4 A**
(la page tient sa lumière, le fil d'eau se tait sur la page du lecteur). Le sillage (question 2)
n'est pas tranché : il est construit comme la recommandation A, derrière une seule constante.

**La flaque de lumière.** Le mot récité ne porte plus un fond beige plein : il est posé dans une
lumière chaude, ronde, sans bord. L'encre du mot ne change pas de couleur, elle se densifie à peine
(`followNowInk` passe de `#18261F` à `#11201A` le jour, de `#FFF3D6` à `#FFF7E8` la nuit, les
valeurs de la maquette). Les mots à venir gardent leur encre : le Coran n'est jamais grisé (D103).

**Cette lumière est l'ombre du mot lui-même**, pas un dessin posé derrière lui (écart 529). React
Native ne sait pas poser un dégradé sur un morceau de texte — `backgroundImage` n'est pas un
attribut de texte sur iOS (`TextAttributes.h` ne connaît que `backgroundColor` et `textShadow…`) —
et la place d'un mot dans une ligne arabe justifiée ne se mesure pas. L'ombre donne la même image,
ne coûte ni vue, ni mesure, ni nouvelle mise en page, et suit le mot partout où la justification le
met. Un seul rôle la porte, `followNowLight`.

**Le sillage.** Les deux mots dits juste avant gardent la même lumière à 40 % puis 15 % de sa force
(`fadedColor`). Tout tient dans **une seule liste nommée**, `READER_CONFIG.recitedLight.trailShares` :
`[0.4, 0.15]` donne deux mots, `[0.4]` un seul, `[]` aucun — rien d'autre ne bouge. Un mot déjà
vert (« tu l'as bien dit », quand c'est la personne qui récite) ne prend pas de sillage : deux
signes sur un mot se contrediraient. Le sillage ne sort pas de son verset (écart 530).

**La page tient sa lumière.** Un large halo chaud sur la ligne de lecture et un assombrissement
d'un cheveu aux bords, aux valeurs de la maquette (`readerPageGlow`, `readerPageEdge`,
`readerShapes.pageGlow` et `pageEdgeShade`). Le papier cesse d'être plat, et le mot récité peut s'y
poser au lieu d'être peint par-dessus.

**Le fil d'eau se tait, sur la page du mushaf seulement.** La même eau à 46 %, sans sa lueur, sur
une piste teintée de l'encre de la page (`threadOnPage`, `threadTrackOnPage`). Partout ailleurs
dans l'appli, l'eau garde sa pleine couleur.

**On apprend qu'un verset se touche.** Une fois, après la première page lue : le numéro doré du
premier verset de la page lue s'allume de la lumière de la récitation et une bulle de verre dit
« Touche le numéro d'un verset pour le comprendre. » ; elle part seule au bout de six secondes, une
fois et jamais deux (`verse-number-bubble`, la machinerie de D114). **Et à chaque fois, le numéro
s'allume sous le doigt pendant qu'on le presse.** Rien n'est ajouté à la page le reste du temps.
La bulle n'est dépensée que lorsqu'elle est **vraiment dessinée** : elle a besoin de la ligne de son
numéro, que la page donne une fois mise en page ; une astuce jamais montrée n'est jamais dépensée.

**Ce que ça coûte.** Mesuré dans le navigateur (Chromium sans carte graphique, 393 × 852, deux
pixels par point, une page entière de 127 mots) : un pas de la lumière coûte **0,44 ms** en moyenne
sur le fil principal (médiane 0,25 ms, 1,7 ms au pire centile), contre 0,02 à 0,12 ms pour le fond
plat d'aujourd'hui et 0,34 ms pour le dégradé par mot de la maquette. Avec la lumière qui avance
**soixante fois par seconde**, les 60 images par seconde sont tenues et aucune image ne dépasse
20 ms. L'ombre ne touche pas les mesures du texte : aucune ligne n'est recalculée. Rien n'a été
mesuré sur un iPhone.

**Contrastes mesurés sur le rendu** (export web, texte rendu transparent pour lire la lumière
seule, méthode de `proto/mesures.py`) : l'encre du mot récité `#11201A` sur le cœur de sa lumière
`#F7E3B9` = **13,4 pour 1** le jour ; `#FFF7E8` sur `#5A4C34` = **7,8 pour 1** la nuit. La page :
l'encre `#1D2A23` de 12,9 à 14,3 pour 1 sur le papier du jour (`#F4EEE0` à `#FFFAEB`), le numéro
doré `#86590F` de 5,3 à 5,8 pour 1 ; la nuit, l'encre `#F1EADB` de 10,2 à 14,8 pour 1 (`#1B1814` à
`#3E3426`), le numéro `#D9A441` de 5,4 à 7,9 pour 1. Minimum demandé : 4,5 pour 1 ; le pire cas de
la nuit (10,2) est à l'endroit le plus clair du halo.

**Vérifié** : `npx jest` sur `src/features/reader`, `src/features/recitations`, `src/ui` et
`src/store` (99 suites, 2 004 tests) ; `npx tsc --noEmit -p .` ; eslint et prettier sur les
fichiers touchés. L'export web photographié (page 3, clair et sombre, et la page de nuit) montre la
page avec sa lumière, le fil d'eau calme, le numéro doré allumé, et la flaque sur un mot touché
(`text-shadow: rgb(230, 174, 56) 0px 0px 13px`, aucun fond).

**Pas vérifié** : rien ne tourne sur un iPhone ici. La bulle n'a pas pu être photographiée à sa
vraie place : `react-native-web` n'émet pas `onTextLayout`, donc ni les repères de marge (D95, D104)
ni cette bulle ne se placent dans l'export web ; elle a été regardée à une place fixe, dans une
version jetable non livrée. Le sillage n'a pas pu être photographié non plus : il ne paraît que
pendant « Écouter », qui demande un vrai son. Les phrases arabes écrites ici sont à relire par un
arabophone (`arabe-a-relire.md`).

## D147 — Au micro aussi, la lumière va mot par mot

**Ce que le propriétaire a demandé** (11 décembre 2026, après D145) : que le suivi au micro
(« Réciter », D64) aille mot par mot sur les 61 versets où l'écriture simple écrit un mot uthmani
en deux. D145 l'avait fait pour la lumière du récitant et avait laissé le micro sur son ancienne
règle (« le verset entier ») ; c'est ce qui change ici.

### La même correspondance que D145, prise de l'autre côté

Au micro, la voix est comparée aux **mots uthmani de l'appli** (`followRecitation`), pas au texte
Tanzil des minutages. Mais la table engendrée de D145 dit tout ce qu'il faut, pour les deux
familles de versets :

- les **58** versets où l'écriture simple écrit en deux un mot du texte Tanzil
  (`SIMPLE_SPLIT_WORDS`) : là notre uthmani compte ses mots comme Tanzil, donc le mot coupé est le
  même ;
- les **3** versets où notre uthmani soude deux mots de Tanzil (`UTHMANI_JOINED_WORDS` : 15:7,
  27:20, 36:22) : là l'écriture simple les coupe comme Tanzil, donc vu depuis notre uthmani c'est
  encore un mot écrit en deux, à la même place.

Dans les deux cas, du point de vue du texte suivi, l'écriture simple **coupe un mot en deux**.
C'est tout ce que `shownWordCut(ref, script)` (`src/data/audio/timed-words.ts`) renvoie, et c'est
`shownWordsOf` — la fonction de D145, inchangée — qui place ensuite chaque mot suivi sur le texte
affiché. Vérifié sur les 6 236 versets : les deux écritures comptent leurs mots autrement dans
**61 versets exactement**, toujours un mot de plus en écriture simple, et ce sont exactement les
61 de la table. Rien à trancher à la main.

### La règle des états soudés

Au micro, un mot n'a pas seulement « allumé ou pas » : il est `read`, `current`, `reread` ou
`upcoming`. Quand plusieurs mots suivis tombent sur un seul mot affiché (ou l'inverse), les états
se combinent ainsi (`mergedLook`, `src/domain/audio/word-looks.ts`), du plus fort au plus faible :

1. **`reread` gagne sur tout.** C'est le seul état qui demande quelque chose à la personne
   (« Relis ce mot »). Le cacher serait mentir : elle relirait sans savoir quoi.
2. **puis `current`** : si l'un des mots soudés est le mot du moment, le mot affiché est le mot du
   moment.
3. **puis `read` + `upcoming` ensemble → `current`** : la voix est au milieu de ce mot affiché, une
   moitié dite, l'autre pas. Ni « lu » ni « à venir » ne serait vrai ; « le mot du moment » l'est.
4. **puis `read`**, **puis `upcoming`**.

C'est la règle qui ne ment pas : elle ne peut qu'attirer l'œil sur un mot où il y a quelque chose
à faire, jamais l'en détourner. Elle redonne exactement l'état d'origine quand un seul mot suivi
tombe sur un seul mot affiché, donc elle ne change rien aux 6 175 autres versets.

Aujourd'hui, dans les 61 versets, un mot suivi donne deux mots affichés et jamais l'inverse : la
règle ne sert donc qu'à dédoubler l'état. Elle est écrite entière parce que `shownWordsOf` sait
déjà faire les deux sens (les 3 versets soudés en uthmani) et qu'un futur texte affiché pourrait
en avoir besoin.

### Le garde-fou de D144 et D145 tient

`shownWordLooks` rend **null** dès que la correspondance ne tient pas : un nombre de mots affichés
que la table n'explique pas, une coupe hors du verset, un mot affiché que personne n'atteint.
`verseLook` retombe alors sur l'ancien repli — le verset entier, d'un seul état — exactement comme
avant D147. La lumière ne peut donc pas se décaler d'un mot : au pire elle ne va pas mot par mot.
Le test de la suite existante qui le prouve est resté tel quel et passe toujours
(`follow-model.test.ts` › « lights the whole verse when the two scripts count its words
differently »).

### Ce qui change dans le code

- `src/domain/audio/word-looks.ts` (nouveau) : `shownWordLooks`, les états des mots affichés à
  partir des états des mots suivis, et la règle de combinaison. Pur, sans donnée.
- `src/data/audio/timed-words.ts` : `shownWordCut(ref, script)`, où le texte affiché coupe un mot
  autrement que l'uthmani de l'appli. Lit la même table engendrée que D145.
- `src/features/reader/follow-model.ts` : seule la fonction `verseLook` change (et ses imports).
- `docs/specs/reader.md` : la puce « Écriture simple » du suivi au micro.
- `package.json` : le script `timed-words:build` qui manquait à côté de `widgets:build`.

Aucun caractère d'`assets/data/verses/` n'a été touché, et la table engendrée n'a pas bougé
(`npm run timed-words:build` la refait à l'identique).

### Vérifié

- **Un test d'abord, vu en échec** :
  `src/features/reader/__tests__/mic-light-whole-quran.test.ts` parcourt les 6 236 versets, dans
  les **deux écritures**, à chaque mot du verset (environ 162 000 regards), et exige à chaque fois
  `kind: 'words'`, autant d'états que de mots affichés, une seule flaque d'un seul tenant, rien que
  `read`/`reread` avant et `upcoming` après, et une lumière qui ne revient jamais en arrière. Avant
  le travail : l'écriture simple échouait sur les **61** versets (30 nommés, 31 comptés en plus) ;
  l'uthmani passait déjà. Après : les deux écritures passent. Le même fichier recompte les 61 et
  les éclaire un par un, et vérifie 2:77 avec un mot à relire.
- `src/domain/audio/__tests__/word-looks.test.ts` : chaque marche de la règle de combinaison, les
  deux sens de coupe, et quatre formes où rien n'est allumé.
- `npx jest -w 1` sur `src/domain/audio` et `src/data/audio` (185 tests) et sur les quatre tests du
  suivi dans `src/features/reader/__tests__` (44 tests) : tout vert. `npx tsc --noEmit -p .`,
  eslint et prettier sur les fichiers touchés. `npm run timed-words:build` lancé : il passe et ne
  change pas le fichier engendré.

### Pas vérifié

- **Rien n'a tourné sur un iPhone** (pas de compilateur ici) et **personne n'a récité devant le
  micro** : la lumière n'est vérifiée qu'en test, sur des états de suivi fabriqués. L'effet à
  l'écran (une flaque sur deux mots au lieu d'un) n'a pas été regardé.
- La **piste de reconnaissance** elle-même n'a pas changé : la voix est toujours comparée aux mots
  uthmani. Dans ces 61 versets, la personne qui lit l'écriture simple voit deux mots là où le
  moteur attend un mot ; elle dit le mot une fois et les deux s'allument ensemble, ce qui est
  juste, mais le décompte des mots récités (`recitationRecap.wordsSaid`) reste celui de l'uthmani.
- Le **défilement** (`followScrollOffset`) est calculé sur le paragraphe affiché, donc il suit ;
  mais le mot visé vient du rang uthmani, à un mot près dans ces 61 versets. Comme pour le repère
  de lecture de D145, cela ne se voit pas à l'œil.
- La suite complète de jest n'a pas été lancée (machine partagée) : les dossiers ci-dessus
  seulement.

### Questions au propriétaire

1. **La flaque sur deux mots** vaut maintenant aussi pour le micro (écart 531) : à regarder sur
   TestFlight, comme la question 1 de D145.
2. **Le décompte de fin de récitation** compte les mots uthmani : dans ces 61 versets, la personne
   voit un mot de plus que ce qui est compté. Faut-il compter les mots affichés ?

## D148 — Le lecteur devient « la page reliée »

**Ce que le propriétaire a dit** (11 décembre 2026). Après la refonte de D146 : « Le UI est trop
moche. Tout, c'est à reprendre. » Deux directions ont été dessinées (`/home/claude/gen/lecteur-v3/
mushaf/`). Il a choisi « le mushaf noble », variante A, « la page reliée », et a écrit : « Vas-y
avec ce modèle ». Pour tourner les pages : « comme aujourd'hui » — on fait défiler vers le bas, pas
de pagination. Là où A contredit D146, A gagne.

### Ce qui change

- **Chaque page du mushaf est une feuille.** Une feuille d'ivoire (de vélin brun la nuit, `readerPage`)
  posée sur un pourtour plus sombre (`readerSurround`), à 9 points des bords de l'écran. Autour du
  texte, le **jadwal** : un filet d'or de 1,3 point, un filet plus fin à 3,4 points dedans, les coins
  doublés sur 13 points. En tête du cadre, le **bandeau** de la sourate (un lavis d'or qui s'efface,
  un filet d'or dessous, le nom en or entre deux losanges et deux filets qui s'effacent). Sous le
  cadre, le **folio** : « AL-BAQARAH ◆ PAGE 3 ». À côté de la feuille, la **tranche dorée**
  (`mushaf-sheet.tsx`).
- **Le bandeau remplace la capsule du titre et le cartouche.** En tête d'une feuille, il porte le nom
  de la sourate de la page (« البقرة »). Quand une sourate commence en haut de la page, le bandeau
  _est_ son ouverture (« سورة البقرة », un titre pour VoiceOver avec le lieu de révélation et le
  nombre de versets), et elle n'est pas dessinée une seconde fois. Une sourate qui commence plus bas
  s'ouvre dans un bandeau de la même famille, filet d'or dessus et dessous (page 604 : trois).
- **La tranche dorée remplace le fil d'eau sur la page.** Elle se dore à mesure que la page accumule
  son temps de lecture, dorée en entier quand le temps est atteint ou que la page a compté ; trois
  paliers fixes avec « réduire les animations ». La goutte se forme sur la tranche et tombe dans la
  pastille, comme avant (D65). Le compte du jour garde son anneau d'eau, dans la reliure (écart 540).
- **Les commandes quittent le texte.** En haut, dans la marge de tête (le papier de la feuille, qui
  s'efface sur ses 12 derniers points), trois glyphes nus : retour, marque-page, « Aa », 44 points
  chacun ; VoiceOver y entend toujours le titre (sourate, juz, hizb, page). En bas, **la reliure** :
  une bande de cuir pleine largeur, un filet d'or en haut et un plus fin dedans, son ombre sur les
  feuilles qui glissent dessous. Elle porte l'anneau d'eau avec le compte du jour dedans, « sur 5
  pages », « Écouter » (casque et mot) et « Réciter » (mot d'or dans un filet d'or, écart 541).
  Pendant « Écouter », elle porte la barre du récitant : le transport d'abord, lecture/pause dans un
  filet d'or, le nom en fin de rangée (écart 546). Pendant « Réciter », la barre verte du micro, telle
  quelle (écart 548). Le cuir est sombre dans les deux apparences : ce qu'il porte prend les encres
  de nuit. Un toucher sur le texte écarte les glyphes et les outils ; la reliure reste et le numéro de
  page s'y inscrit (écart 547).
- **Le texte descend de 26 à 19,5 points** (`quranTextStyles.mushafPage`, 49 points de ligne ;
  l'écriture simple à 17,5 sur 41, dans la même proportion qu'avant). Une ligne tient ainsi 15 à
  16 em entre les filets, la proportion d'un mushaf imprimé.

### Ce qui reste de D146, et ce qui est remplacé

Restent, sans aucune ligne changée : la lumière du mot récité (l'ombre du mot, `followNowLight`), le
sillage sur deux mots, le mot par mot (D144, D145, D147), la bulle « touche le numéro d'un verset »
et le numéro qui s'allume sous le doigt. `src/domain/audio/` et `listening-light.ts` ne sont pas
touchés. Sont remplacés : le halo et l'ombre de la page (la feuille a son propre papier, le pourtour
sa propre lumière), le fil d'eau calmé (la tranche), la capsule du titre, les barres de verre et
les fondus haut et bas (la marge de tête et la reliure).

### La jonction de deux feuilles

Le défilement reste continu : les feuilles se suivent l'une sous l'autre, comme une pile de
feuillets. Sous le jadwal d'une page, son folio, puis le pied de la feuille ; puis 14 points de
pourtour, où tombe l'ombre de la feuille ; puis la feuille suivante, sa marge, son bandeau. La
première feuille, au repos, a sa marge du haut cachée sous la marge de tête (le même papier) : son
jadwal commence juste sous les glyphes, comme sur la maquette. Les feuilles passent sous la marge
de tête et s'effacent dans son papier ; elles passent sous la reliure, qui est opaque. Capture :
`/home/claude/gen/lecteur-v3/construit-d148/jonction-et-ouvertures.jpg`.

### La taille du texte et la justification

Le cadre et les marges ne dépendent pas de la taille : le jadwal grandit en hauteur avec le texte,
le bandeau avec le nom. La justification reste celle d'iOS (`textAlign: 'justify'`, CoreText) :
**aucun tatweel ajouté, aucune lettre étirée, aucun mot modifié** ; le texte est celui de la donnée.
Ce qui change : elle ne dépend plus du seul réglage « Aa » mais de ce qu'une ligne tient vraiment —
les versets sont justifiés tant qu'une ligne tient au moins 10,5 em à la taille où le texte est
dessiné, « Aa » et taille du téléphone comprises (`sheet-measure.ts`, `READER_CONFIG.
justifyMinEmPerLine`). C'est la limite d'avant D148 exprimée en em (26 × 1,2 points sur une ligne de
333 : 10,7 em). Sur un iPhone de 393 points : justifié de « Aa » le plus petit (16,6 points, 18,6 em)
à l'avant-dernier (27,3 points, 11,3 em) ; aligné à droite au plus grand (32,2 points, 9,6 em) ou
dès que la taille du téléphone double le texte. Vu sur l'export web au plus petit et au plus grand :
`tailles-arabe-micro.jpg`.

### Le mode arabe

La feuille suit la direction de l'interface (le `direction: 'ltr'` forcé sur la page est retiré) :
en arabe, la tranche dorée et les repères de marge (quarts de hizb, sajda) passent à droite, le
retour à droite, le marque-page et « Aa » à gauche, la rangée de la reliure en miroir (anneau à
droite, « اتلُ » à gauche). Le texte du Coran se lit de droite à gauche dans toutes les langues ; le
folio arabe n'est ni espacé ni en capitales. La goutte part de la tranche, à droite en arabe.
L'export web ne met pas l'arabe en miroir : ce miroir n'est **pas vu**. Une capture est ajoutée au
contrôle du simulateur (`ecran-lecteur-uthmani-ar-clair`).

### Ce que ça coûte

Une feuille ajoute environ 23 vues et un petit dessin vectoriel (les rayures de la tranche), compté
sur l'export web (53 nœuds par feuille, dont 25 pour le texte) ; la liste en garde environ six. Rien
n'est flouté ni masqué : l'ombre de la feuille est deux dégradés dans l'interstice, pas une
`boxShadow`. Sur iOS, une `boxShadow` de React Native 0.88 est un calque d'ombre sous un calque de
masque (`RCTBoxShadow.mm`, lu dans `node_modules`) ; un masque fait dessiner Core Animation hors
écran à chaque image du défilement, deux fois par feuille. Les deux dégradés donnent la même image
sans ce coût. Mesuré dans Chromium (sans carte graphique, 393 × 852, deux pixels par point), 4
secondes de défilement continu, trois passes : **241 images, aucune au-delà de 20 ms** ; le travail de
dessin par image (peinture, trame, mise en page, composition) est de **0,25 ms** avec l'habit comme
sans lui, la peinture et la trame seules **0,07 ms** contre 0,05 ms sans habit ; avec une vraie ombre
floue à la place des dégradés, le navigateur ne montre pas de différence (il ne masque pas comme
iOS). Rien n'a été mesuré sur un iPhone.

### Contrastes, mesurés sur le rendu

Export web, texte rendu transparent, pire pixel du fond : encre du Coran 13,4:1 le jour et 14,1:1 la
nuit ; or des numéros 5,5:1 et 7,5:1 ; nom de sourate dans le bandeau 5,2:1 et 6,2:1 ; folio 4,8:1 et
5,9:1 ; glyphes de tête 7,2:1 et 7,7:1 ; « sur 5 pages » sur le cuir 7,3:1 et 8,8:1 ; compte dans
l'anneau 13,4:1 ; « Réciter » or sur le cuir 6,4:1 et 7,9:1. Minimum : 4,5:1. La lumière du mot récité
n'a pas pu être photographiée (elle demande une voix) : elle est celle de D146 (13,4:1 et 7,8:1 sur
un papier à un point près du nouveau).

### Les nouvelles captures du contrôle

`ecran-lecteur-jonction-fr-clair` et `-sombre` (un écran neuf du contrôle, `reader-junction` : la
page s'ouvre avec son dernier verset à la ligne de lecture), `ecran-lecteur-reliure-ecoute-fr-clair`
et `-sombre`, `ecran-lecteur-uthmani-ar-clair`.

### Vérifié

- Tests d'abord, vus en échec : `mushaf-sheet.test.tsx` (la feuille, le jadwal, le bandeau, le
  folio, la tranche, l'ombre, les ouvertures des pages 2 et 604), `page-reliee-chrome.test.tsx` (la
  marge de tête, la reliure), `sheet-measure.test.ts` (la mesure, la justification), la barre
  d'écoute sur le cuir (`reader-listening.test.tsx`), la géométrie (`reading-moment.test.ts`), les
  écrans du contrôle (`parse.test.ts`, `test_screens.py`). Les tests du fil d'eau sont réécrits pour
  la tranche, ceux de la barre du bas pour la reliure.
- `npx jest` sur `src/features/reader`, `src/features/recitations`, `src/features/screen-check`,
  `src/ui`, `src/i18n` et `tools` ; `python3 -m pytest tools/ci` ; `npx tsc --noEmit -p .` ;
  eslint et prettier sur les fichiers touchés.
- L'export web photographié, jour et nuit, lecture et écoute, la jonction, les pages 1, 2 et 604,
  « Aa » au plus petit et au plus grand, l'arabe, le micro, à côté de la maquette :
  `/home/claude/gen/lecteur-v3/construit-d148/`.

### Pas vérifié

Rien ne tourne sur un iPhone ici. Pas vus : la marge de tête et la reliure avec les vraies zones sûres
(le web n'en a pas), le miroir arabe, la justification de CoreText sur ces nouvelles mesures, la
lumière du mot récité et le sillage sur la feuille, la bulle sur le numéro (elle dépend de
`onTextLayout`), le texte agrandi par le téléphone (le web n'a pas Dynamic Type), la performance et
la mémoire sur un iPhone. La suite complète de jest n'a pas été lancée (consigne du chantier).

### Laissé en place, à retirer si le propriétaire le veut

`page-thread-view.tsx` et `surah-cartouche.tsx` ne sont plus dessinés par le lecteur ; leurs tests
passent toujours. Les jetons du halo de D146 (`readerPageGlow`, `readerPageEdge`,
`readerShapes.pageGlow`, `pageEdgeShade`) et ceux du fil sur la page (`threadOnPage`,
`threadTrackOnPage`) ne servent plus qu'à eux. Ils ne sont pas supprimés sans accord.

## D149 — L'entrée « On descend dans le jardin » (11 décembre 2026)

**La demande.** Le propriétaire n'aimait pas l'entrée dans l'appli (« la landing page, l'animation »).
Deux directions lui ont été montrées ; il a choisi celle-ci (« Oui, celle-là me plaît », maquette
`gen/entree-v3/jardin/`), et pour les ouvertures suivantes du même jour : « Directement l'accueil ».
Elle remplace entièrement « La page enluminée » (D140).

**Ce qui est construit** (`src/features/launch`) :

- **La première ouverture du jour** (1,5 s) : la première image est l'écran fixe d'iOS, un aplat de
  brume (`#E8ECEC` en clair, `#10152B` en sombre, `app.json`) ; le relief du nuage paraît ; « جنتك »
  s'écrit de droite à gauche à la feuille d'or (le tracé de l'icône, `mark-geometry.ts`, jamais un
  texte), un reflet passe sur l'or, le point du jim est une goutte d'eau ; le nom s'efface en
  grandissant, la goutte se détache et tombe ; les nuages s'ouvrent de l'intérieur et s'écartent ; on
  descend avec la goutte (l'île grandit de 26 % à sa taille, l'horizon descend) ; la goutte touche la
  fontaine : un éclat, deux anneaux, la lumière court dans les quatre canaux ; les mots de l'accueil
  arrivent en fondu de 1,22 à 1,5 s. Les courbes et les temps sont ceux de la maquette
  (`config.ts`, `entrance-timeline.ts`, testés contre les expressions de la maquette).
- **Les autres ouvertures du jour** : rien, l'accueil tout de suite (l'écran fixe d'iOS part quand
  l'accueil est au repos). Le jour est gardé sur le téléphone (`launch-day.ts`). **Retour de
  l'arrière-plan** : rien.
- **Un toucher** : tout part en 0,25 s. **« Réduire les animations »** : pas de descente ; la brume
  reste un aplat sur l'accueil déjà en place et part en fondu de 0,3 s ; les mots sont là dessous.
  **VoiceOver** : la brume et le nom sont cachés et muets ; à la fin, le focus va sur le titre de
  l'accueil.
- **L'animation n'attend jamais la 3D.** L'île de la descente est l'image fixe du jardin du jour,
  agrandie (la caméra du jardin est orthographique : descendre, c'est agrandir). Elle se pose sur
  l'accueil tel qu'il est avant sa 3D : l'image fixe sur un **lac dessiné en 2D** (`still-lake.tsx`,
  le même dans la descente et sous l'image fixe de l'accueil), teintée la nuit (`nightCast`). Le
  jardin 3D (modèle et contexte GL) **ne démarre qu'après l'entrée** et se pose en fondu sur l'image
  fixe, comme avant (écart 558) : jamais deux contextes GL, et la descente ne partage pas le
  démarrage avec la lecture du modèle de 6,7 Mo.
- **Les nuages** ne sont pas du GL : 16 images par thème (jour, nuit), cuites une fois par
  `tools/launch-clouds/make_clouds.py` avec l'algorithme de la maquette (le relief éclairé, l'ordre
  d'ouverture, le seuil, le bord doré le jour), aucune image prise ailleurs. Deux images voisines
  superposées donnent tous les seuils entre elles ; le zoom est une transformation. Poids : 577 Ko
  pour les 32 images (les deux thèmes sont dans le paquet). En apparence claire la nuit, la brume
  claire de l'écran d'iOS se fond dans les nuages de nuit pendant les 0,22 s où leur relief paraît,
  avant qu'ils s'ouvrent (rien de plus).
- **Le contrat avec l'écran d'arrivée** (pour D150) : l'écran du jardin au repos dit où il se pose
  par `publishLaunchLanding` (`launch-session.ts`) : son image fixe (une fonction qui la dessine),
  son cadre, le bassin, les bouts des canaux, l'horizon, son ciel, son sol, la part de nuit, ses
  astres, et comment mettre le focus sur son titre. C'est aussi le signal « repos atteint » : tant
  qu'il n'est pas dit, le nom attend dans la brume (0,43 s) ; s'il ne vient pas 0,8 s après que
  l'appli est prête, la descente se pose sur le ciel seul. L'accueil le dit (`use-launch-landing.tsx`)
  ; un écran qui se pose ailleurs (la terre nue du premier jour) passe `landsLaunch: false` au jardin
  de l'accueil et publie le sien. `isLaunchCovering`/`onLaunchUncovered` disent quand les mots
  peuvent venir ; `isEntranceShown`/`onEntranceGone`, quand l'entrée est partie.
- **Le seuil** (D113) ne rejoue plus rien : `askThreshold` pose le jardin tout de suite (écart 560).

**Photos du contrôle des écrans** (bloc D149 de `tools/ci/screens.py`) : `-screenCheckSeed
launch-name`, `launch-clouds`, `launch-arrival` (0,36 s, 0,72 s, 1,3 s), de jour en clair et de
nuit (22 h) en sombre : six photos `ecran-lancement-{nom,nuages,arrivee}[-nuit]-fr-{clair,sombre}`
(118 en tout). L'entrée tenue attend l'appli et son jardin au repos, pas la 3D.

**Supprimé** (ne servait plus) : `launch-overlay.tsx`, `launch-page.tsx`, `launch-mark.tsx`,
`launch-grain.ts`, `launch-ink.ts`, `launch-timeline.ts`, `page-geometry.ts`, `use-launch.ts` et
leurs tests ; le bloc de jetons `launchPage` ; dans le jardin 3D, la caméra tenue sur la fontaine
(`setLaunchArrival`, `holdOnFountain`, `glide.arrive`) et son test ; le signal `noteGardenDrawn`
(plus personne ne l'écoutait) ; la constante `LAUNCH_WORDS` de l'accueil. Gardés : `mark-geometry.ts`
et `brand-mark.tsx` (l'accueil et l'introduction s'en servent).

**Mesuré** (export web, Chromium sans carte graphique, 393 × 852, deux pixels par point) : de
l'apparition de l'entrée à l'accueil utilisable, 1,6 à 2,0 s (dont l'attente de l'appli) ; images de
16,7 ms en médiane, mais 18 à 24 images sur 60 à 70 au-dessus de 20 ms pendant l'ouverture des
nuages (pire 117 à 167 ms) ; avec le processeur ralenti quatre fois, 3,6 s et 50 ms en médiane. Dans
le navigateur, Reanimated tourne sur le fil JavaScript, en même temps que l'accueil se monte dessous,
et tout est peint par le processeur : ces chiffres ne disent rien de l'iPhone, où l'animation tourne
sur le fil d'affichage et se compose sur le GPU. Avant de différer la 3D, la même mesure donnait
3,9 s et des images figées jusqu'à 1,4 s.

**Regardé** : la descente image par image (tous les 100 ms de jour, dix instants de nuit, l'apparence
claire la nuit, le petit écran 375 × 667, l'arabe, « Réduire les animations »), côte à côte avec la
vidéo de la maquette : `gen/entree-v3/jardin/construit/` (planches, `comparaison-pas-a-pas.mp4`).

**Pas vérifié** : rien sur un iPhone ni sur le simulateur ; la fluidité réelle ; la transparence et
l'ombre du nom sur iOS (ombre d'une vue sur un dessin SVG) ; la vibration ; la mémoire des 16 images
décodées (≈ 22 Mo pendant 1,5 s) ; le temps réel de chargement du jardin 3D après l'entrée ; le
focus VoiceOver sur le titre (testé par un test, pas à l'oreille) ; la barre d'état sur la brume
claire la nuit en apparence claire.

**Questions au propriétaire** : (1) pas de reflet de l'île dans le lac avant la 3D (écart 556) : on
s'en passe ? (2) la 3D qui ne démarre qu'après l'entrée : son fondu arrive donc après 1,5 s, sur une
image fixe identique — d'accord ? (3) le premier jour, tant que l'introduction (D150) ne publie pas
sa terre nue, la descente se pose sur le ciel seul.

## D150 — L'introduction du premier jour : c'est l'accueil lui-même qui raconte

Le 11 décembre 2026, le propriétaire : « J'aime pas le onboarding page. » Devant la planche
`gen/entree-v3/jardin/intro-premier-jour.jpg` : « Oui, construis-la. »

### Ce qui est construit

- Plus de pages qu'on tourne au premier lancement. L'appli s'ouvre sur l'accueil (`/(tabs)`), et
  l'accueil raconte le premier jour (`src/features/first-day`), au cadrage de l'accueil, la ligne
  du haut (« Jour 1 », « Hizb 40 », « 9 jours sans lecture ») et « Passer » à sa place, le titre
  sur le ciel, le geste du moment à la place du panneau du jour. La barre d'onglets attend la fin.
- Quatre moments (`story.ts`, un automate pur testé) :
  1. **La terre** : terre nue à l'aube, l'anneau d'or sur le bassin. « Touche la terre. » (un
     toucher sur le jardin, ou la consigne elle-même, qui est un bouton).
  2. **L'eau** : la goutte tombe du ciel dans le bassin (celle du lecteur, `DropOverlay`), l'eau
     du premier hizb remplit les canaux sur place (sans le glissé de caméra), puis la plaine
     devient le lac en partant de l'île pendant que le jour se lève.
  3. **Le temps** : le fil d'eau devient le fil des hizb (1, 30, 60). Doigt posé et glissé : le
     jardin pousse hizb après hizb. Doigt levé : un jour passe toutes les 0,18 s, le jardin se
     dessèche, le ciel grisonne. Doigt reposé : l'eau revient.
  4. **L'objectif** : le jardin revient au jour 1 de l'accueil, la feuille de verre monte
     (rythme, pages par jour et fin, rappel, « Créer mon jardin »). L'alerte du système suit,
     comme avant (D113). La feuille descend : on est sur l'accueil, rien à rejouer.
- Le lac qui arrive : un rayon dans `lake-three.ts` (l'eau ne se montre qu'en deçà, la terre nue
  au-delà) ; avec « Réduire les animations », un fondu.
- Le fil du temps tient en 3D : le bouton suit le doigt sur le fil d'affichage (Reanimated), le
  jardin reçoit une étape par hizb franchi, sans rendu React (`previewStage`). Aucune image n'est
  chargée pendant le glissé (mesuré : 0 requête). Pas les 244 images fixes.
- « Passer » mène toujours à l'objectif, jamais hors de l'introduction (règle de D113 : pas de
  jardin sans rythme). VoiceOver : le fil est réglable (5 hizb par pas) avec l'action
  « Continuer » ; chaque moment est annoncé.
- Réglages › Revoir la présentation garde les onze pages (inchangées).

### Retiré de l'introduction, gardé dans l'appli

La voix, la reconnaissance, les proches, le jardin pour un défunt, les sept jardins ne sont plus
présentés le premier jour. Aucune fonction n'est supprimée. Ont déjà leur découverte sur place :
la voix (bulle sur « Réciter »), « Tu lis l'arabe ? », « Reconnaître », le numéro d'un verset ;
Proches, Mémoriser et « Lire pour un défunt » ont leur état vide. **Les sept jardins n'ont pas de
découverte** : aucune n'est inventée ici.

### Écarts (registre 561 à 569)

Le jardin de l'objectif est le vrai jour 1 (sans eau) ; le cadrage est celui de l'accueil (île
entière), pas celui, plus grand, de la maquette ; la sécheresse s'arrête à 9 jours (les règles du
jardin : à 14 jours la terre est morte et vide, alors que la maquette dessine tous les arbres) ; le
rappel est un bouton à menu, avec sa phrase dessous ; un voile en bas d'écran, mesuré.

### Fichiers retirés

`src/features/onboarding/stage/waiting-drop.tsx` (la goutte de la page 3), les quatre pages et
leur piste courte (`FIRST_LAUNCH_PAGES`, `SHORT_STORY_PAGES`, `FIRST_LAUNCH`, `revived`,
`skyPlace`, `pagesAsShown`), l'état « l'eau revient » de `useOnboarding`, la phrase
`tapGarden`, l'argument du contrôle `-screenCheckSeed revived`, et les tests de ces quatre pages
(`short-presentation`, `short-track`, `short-screen-words`, `first-launch-pages`). Les règles du
rappel et de l'alerte sont testées sur la feuille de l'objectif (`goal-sheet.test.tsx`,
`reminders-after-presentation.test.tsx`, `app-routes.test.tsx`).

### Jonction avec l'entrée (D149)

- La descente de la première ouverture du jour se pose sur le premier moment, **la terre nue à
  l'aube**. Ce premier moment est le jardin même de l'accueil : c'est lui qui publie
  l'atterrissage (`publishLaunchLanding`, par `use-launch-landing.tsx`), avec l'image fixe du jour 1
  (`h00-f0`), le ciel d'aube de l'histoire, la terre nue (pas d'eau, pas de canal), et le focus de
  VoiceOver sur « Une terre nue. ». L'histoire dit au jardin de publier seulement tant que ce moment
  est à l'écran (`HomeStory.landsLaunch`) : pas de second écran qui publierait la même chose.
- **La nuit** : la descente se pose aussi sur l'aube de l'histoire (le premier moment est toujours
  l'aube, éclairée par le matin) ; ses nuages sont donc ceux du jour.
- L'anneau d'or, le plan et « Touche la terre. » attendent que l'entrée soit partie
  (`isEntranceShown`). Tant que le jardin 3D n'est pas dessiné (il ne démarre qu'après l'entrée),
  l'eau et le lac du deuxième moment suivent leurs horloges sur l'image fixe au lieu de piloter la
  3D.
- `askThreshold` n'était plus appelé par personne : retiré avec son test.
- Testé avec la vraie publication (`first-day-landing.test.tsx`).
- Corrigé en chemin, pour tout accueil : l'image fixe et son sol (dessiné depuis D149) restent sous
  le jardin 3D jusqu'à la fin de son fondu (0,2 s). Avant, ils partaient à sa première image et le
  ciel restait seul pendant le fondu (vu dans l'enregistrement de l'arrivée du premier jour).
- **L'entrée ne jouait pas au premier lancement** (vu dans l'export web, cause trouvée) : le premier
  lancement redémarre l'appli une fois pour son sens d'écriture (sur le web à chaque premier
  lancement, sur un téléphone en arabe), et l'entrée avait déjà inscrit le jour comme « vu » en le
  lisant (`launch-day.ts`). Après le redémarrage, plus d'entrée : la brume, puis l'accueil. Le jour
  n'est plus inscrit qu'une fois l'entrée vue jusqu'au bout (`rememberFullDay`, testé). Vu ensuite
  en temps réel dans l'export web : la brume, le nom en or, les nuages qui s'ouvrent, la descente
  sur la terre nue, la goutte, « Une terre nue. ». L'appli ensemencée joue toujours la sienne.
- **La terre de l'aube** : l'aube de l'histoire garde ses couleurs et son soleil bas mais éclaire le
  jardin avec la lumière du matin (`dawnInMorningLight`, sans part de nuit : ni voile de nuit sur
  l'image fixe, ni nuages de velours). La terre 3D reçoit une lueur de sa propre couleur
  (`GARDEN_3D.lake.earthGlow`, 0,12 au loin, 0,18 près de nous) : éclairée, elle a la couleur que
  l'image fixe dessine. Mesuré dans l'export web, juste avant et juste après le fondu de la 3D :
  dessus de l'île 139/100/64 → 138/98/64 ; sol hors de l'ombre portée 211/191/153 → 211/190/159 ;
  sol entier, ombre portée de l'île comprise, 209/186/148 → 202/175/139 (l'image fixe n'a pas
  d'ombre portée : réglé plus bas, « L'ombre de l'île sur l'image fixe »).
- **La largeur de l'île** : mesurée à la règle, 368 points sur 402 sur la capture du simulateur
  (91,5 %), 358 sur 393 dans l'export (91,1 %), soit 359,8 contre 358 à largeur égale. L'île de la
  maquette est plus grande que l'écran (environ 125 % de sa largeur, pointes coupées) : c'est un
  autre cadrage que celui de l'accueil au jour 1 (l'île entière, décision du 5 décembre).
- Le contrôle peut tenir l'entrée au-dessus du premier jour sans remplir l'appli
  (`-screenCheckGo first-day -screenCheckSeed launch-arrival -screenCheckLaunchAt …`).

### L'histoire a son propre cadrage : celui de la maquette

- **Pourquoi** : la maquette validée raconte les trois premiers moments de près, l'île plus large
  que l'écran (ses pointes coupées), parce que l'histoire montre des détails (le bassin et son
  anneau d'or, l'eau qui suit les canaux, les arbres qui poussent) à une personne qui découvre
  l'appli ; l'accueil du jour 1, lui, montre l'île entière (décision du 5 décembre), et il ne change
  pas. Les deux se croisent sans se gêner : l'histoire a son cadrage (`StageFraming` `'story'`,
  `GARDEN_3D.storyRest.widthShare` = 585/402, la boîte des images de la maquette), et revient en
  glissant au cadrage de l'accueil à l'objectif (`StoryScene.framing`, `'island'` pour l'objectif et
  la suite ; le glissé est celui de tout changement de cadrage, `GARDEN_3D.framing.changeMs`, sans
  mouvement avec Réduire les animations).
- L'atterrissage publié pour l'entrée du premier jour porte ce cadrage rapproché : la descente se
  pose sur l'île telle que le premier moment la montre (testé, `first-day-landing.test.tsx`).
- Mesuré côte à côte (`gen/entree-v3/intro-construite/mesure-largeur-ile.jpg`), à la même échelle :
  le dessus de l'île de la terre nue fait 336 points de haut sur la maquette, 337 dans l'export
  (+0,3 %, même inclinaison, donc même largeur, environ 145 % de l'écran) ; son milieu est à 448
  points du haut sur la maquette, 462 dans l'export (14 points plus bas).
- **La goutte de lumière** : la première goutte est celle de l'entrée (D149), pleine et lumineuse,
  avec sa traînée, qui tombe du ciel au bassin en accélérant, puis le même éclat et les mêmes deux
  anneaux (`light-drop.tsx` ; le dessin est partagé avec l'entrée : `DropPicture`, `TrailPicture`,
  `SplashRings`). Elle remplace le symbole d'eau du lecteur.
- **L'ombre de l'île sur l'image fixe** : au matin, l'île 3D pose une ombre douce juste devant elle ;
  l'image fixe n'en avait pas, et le fondu de la 3D assombrissait le sol. On garde l'ombre de la 3D
  et l'image fixe en reçoit une semblable : une ellipse plate et douce au pied de la boîte de
  l'image (`IslandShadow`, `entranceLook.islandShadow`), sur la terre seulement, jamais sur le lac
  (l'accueil sur son lac est inchangé : sa capture d'arrivée est identique au pixel près). Mesuré
  dans l'export web, juste avant et juste après le fondu de la 3D, sol entier, ombre comprise
  (sous l'horizon, hors de l'île et du pied) : 211,5/190,3/154,1 → 207,8/186,3/154,8, soit au plus
  4 niveaux. Dans la seule bande devant l'île (65 à 80 % de la hauteur), le bleu reste à 9,7
  niveaux : le dégradé du sol dessiné est un peu plus chaud que la terre 3D à mi-profondeur, ce que
  l'ombre ne corrige pas.
- **Le voile du bas** : remesuré dans le cadrage de l'histoire et la lumière du matin, voile retiré.
  En clair, l'encre se lit déjà sur la terre nue (7,0:1) et sur le lac (5,3:1) ; en sombre, l'encre
  claire demande 0,47 du verre sombre sur la terre, 0,22 sur le lac. Minimums ramenés de 0,3 à 0,1
  (clair) et de 0,6 à 0,5 (sombre) : juste assez, avec un peu de marge. Plus faible contraste mesuré
  au pied : 4,82:1 (repères du fil sur la terre sèche, en sombre).
- Vérifié pour ce cadrage (export web, Chromium) : les planches `arrivee-premier-jour/planche-tenue.jpg`
  et `planche-temps-reel.jpg`, la planche côte à côte `intro-construite-vs-maquette.jpg`, les vingt
  captures au repos, le glissé vers le cadrage de l'accueil à l'objectif
  (`parcours/retour-cadrage-objectif.jpg`) ; jest sur `first-day`, `launch`, `garden`, `home`,
  `screen-check`, `onboarding`, `src/ui`, `tools` ; pytest dans `tools/ci` ; `tsc`, eslint,
  prettier. Pas vérifié : un iPhone (le glissé et la goutte à 60 images par seconde, l'ombre sous
  la lumière d'un vrai GPU).

### Vérifié

- jest sur `src/features/first-day`, `onboarding`, `garden`, `home`, `screen-check`, `settings`,
  `src/i18n`, `src/store`, `tools` ; `python3 -m unittest` dans `tools/ci` ; `tsc`, eslint,
  prettier.
- L'export web : les cinq moments au repos (fr, en, ar en clair, fr en sombre) et le parcours
  entier joué dans Chromium (toucher, goutte, eau, lac, glissé, lâcher, objectif, « Créer mon
  jardin », accueil) ; comparaison à la maquette :
  `gen/entree-v3/intro-construite-vs-maquette.jpg`. Contrastes mesurés sur ce rendu : tout est à
  4,5:1 au moins (le plus juste : « 9 jours sans lecture », 4,56:1, encre de la soif).

### Pas vérifié

Rien ne tourne sur un iPhone ici : le coût d'un hizb franchi sur un vrai GPU (sur le rendu
logiciel du navigateur, une image passe de 83 à environ 220 ms pendant le glissé), le miroir
arabe du fil et des lignes (le web ne retourne pas les rangées), Dynamic Type, la barre d'onglets
du système qui se cache et revient, VoiceOver, la vibration et le son à la goutte. Les instants en
mouvement (la goutte, l'eau, le lac) ne sont pas photographiés par le contrôle.

## D151 — La sonde des modules Expo a une minute, pas cinq secondes

**Ce qui s'est passé.** Le 12 décembre 2026, le contrôle iOS du lecteur relié (`e36c7d0e`) a
échoué au travail « First screen », à la compilation pour le simulateur, alors que la compilation
« iPhone build » du même commit était verte et que toute la suite de tests passait. Le journal
dit : « `ExpoModulesMacros scan-modules` timed out after 5000 ms », puis, une heure plus tard,
« Scanning for @ExpoModule classes didn't complete […] Build again to retry the scan ». Aucune
capture n'a été prise (116 images manquantes au travail « iOS screens »).

**La cause.** Ce n'est pas le code de l'appli : c'est un délai de 5 secondes, écrit en dur dans
`expo-modules-autolinking` 58.1.0, que la sonde dépasse sur un Mac lent. Chaque échec coûte une
heure de Mac et une heure d'attente au propriétaire.

**Ce qui change.** Un correctif `patch-package` (`patches/expo-modules-autolinking+58.1.0.patch`)
porte ce délai à 60 secondes. Rien d'autre ne change. Licence d'`expo-modules-autolinking` :
MIT ; aucune dépendance ajoutée.

**Vérifié.** Le correctif s'applique à partir des fichiers d'origine, avec celui de whisper.rn.
L'outil honore le délai (`expo-modules-macros` le passe à `execFile`).

**Pas vérifié.** Qu'il suffise sur un Mac lent : le prochain contrôle iOS le dira. Détail dans
`docs/BUILD.md`, « La sonde des modules Expo ».

## D152 — L'introduction du premier jour, réparée d'après le simulateur

**Ce que le simulateur a montré** (contrôle iOS de `04b7cf25`, premières photos de l'introduction
de D150) : (1) aux moments 2 et 3, l'île flotte sur le dégradé de la page, sans lac ; (2) à
l'objectif, et au 4e moment en arabe, le sable coupé en biais par un triangle de ciel ; (3) en
arabe, plus de bouton rond sur le fil du temps ; (4) en sombre, une bande presque noire en bas et un
ciel gris terne au 4e moment ; (5) la chasse au plantage `INCOMPLETE`, arrêtée à `auto-run: start`.

### Défaut 1 — le sol absent (moments 2 et 3)

- **L'hypothèse de départ** (« l'état du lac n'est transmis que comme une animation jouée une fois,
  la 3D qui arrive tard ne le reçoit pas ») **est réfutée** : (a) le contrôle ouvre l'histoire
  directement au moment du lac (`?introAt=lake`), aucune animation n'y joue, le sol `lake` est un
  état donné à la 3D dès son premier dessin ; (b) dans l'export web, la 3D retardée de 20 à 25 s
  (chargement du modèle retenu exprès), le lac est là à chaque moment, avant comme après l'arrivée
  de la 3D (`gen/entree-v3/intro-d152/chasse-web-sombre-3d-en-retard.jpg`).
- **Ce qui est prouvé** : sur ces photos, l'île, l'eau des canaux et les nuages du ciel (tous
  dessinés par la même vue GL) sont là ; seul le sol (lac ou terre) manque. Le même défaut est sur
  les photos de l'accueil du jeune jardin, au hasard d'une course à l'autre, depuis au moins
  `e36c7d0e` (`ecran-jeune-jour-1` avait sa terre à `e36c7d0e`, pas à `04b7cf25` ; `hizb-1`,
  `a-sec`, `1-page` n'en ont à aucune des deux). C'est le dessin GL du sol sur ce simulateur sans
  carte graphique (une image y prend 2,7 s) ; sa cause exacte dans le GPU ne peut pas être prouvée
  ici, sans simulateur.
- **Ce qui change** : le sol de l'histoire ne dépend plus du dessin GL. Le sol dessiné en 2D de
  D149 (`StillLake`, que le simulateur dessine : c'est celui des photos de l'entrée) reste sous la
  3D pendant toute l'histoire, de la sorte que dit le moment (terre nue, lac, terre sèche) : il se
  déduit de l'état, jamais d'une animation. Son horizon suit le glissé du cadrage (histoire, puis
  objectif). Quand la 3D dessine son sol, elle le couvre. L'accueil hors histoire est inchangé.
  Écart 570. Test : `garden3d/__tests__/story-ground.test.tsx` (rouge avant, vert après), et la 3D
  qui arrive en retard au moment du lac, dans l'export web.
- La 4e photo n'est pas fautive : la maquette pose la sécheresse sur la terre sèche, pas sur le lac.

### Défaut 2 — le bord du sol

- **L'hypothèse « un plan de sol trop petit » est réfutée pour ces photos** : mesuré
  (`ground-footprint.test.ts`), au cadrage de l'objectif de la photo (l'île sur 87 % de la largeur),
  tout ce que voit la caméra reste à 63 m au plus du centre, le plan faisait ±130 m. La coupe est le
  même défaut de dessin que le 1, et le sol 2D gardé dessous la comble.
- **Mais la mesure a trouvé un vrai défaut, caché** : avec un grand texte, la feuille de l'objectif
  laisse une île si petite que le bas de l'écran voit le sol à 186 m (au-delà du plan) et **devant
  le plan proche de la caméra** (coupé par lui). Corrigé : plan de 600 m, caméra à 240 m (caméra
  orthographique : l'image ne change pas ; la brume, mesurée depuis elle, non plus). Test :
  `ground-footprint.test.ts`, sur 375 × 667, 402 × 874 et 440 × 956, aux deux cadrages et au grand
  texte (rouge avant, vert après).

### Défaut 3 — le bouton du fil en arabe

- **Cause prouvée** : le bouton était posé à `left: 0`, que React Native bascule à droite dans une
  mise en page de droite à gauche, puis déplacé par une translation qu'aucune mise en page ne
  retourne : en arabe, son centre tombait à près de deux largeurs d'écran, hors de l'écran (sauf au
  hizb 60). **Corrigé** : posé à `start: 0`, la translation porte le sens elle-même
  (`thread-geometry.ts`). Le doigt : glisser vers la gauche fait avancer en arabe (inchangé, épinglé).
  Test : `first-day/__tests__/time-thread.test.tsx` (la position aux hizb 1, 30, 40 et 60 dans les
  deux sens, et `left` jamais utilisé ; rouge avant, vert après).

### Défaut 4 — l'apparence sombre

- Le voile du pied de l'histoire prend en sombre l'ombre bleue de la nuit (celle du haut de
  l'écran) au lieu du verre neutre, et il dépend du sol : 0,25 sur le lac, 0,5 sur la terre
  (mesures de D150 : 0,22 et 0,47). Écart 573.
- En sombre, le ciel de la sécheresse de l'histoire est mêlé à moitié à la nuit de l'entrée
  (couleurs seulement). Écart 572.
- Contrastes mesurés sur l'export web (402 × 874) : en sombre, la consigne et les repères du fil
  4,86:1 à 4,93:1, les sous-titres 7,2 à 12,5:1 ; en clair 5,6:1 au moins. La ligne du haut est
  cachée par la barre d'onglets du web : non mesurée (sur le ciel plus sombre, l'encre claire n'y
  perd rien). Tests : `story-sky.test.ts` (rouges avant, verts après).

### Défaut 5 — la chasse au plantage

- **Cause prouvée** : depuis D150, `-screenCheckGo onboarding` sur une installation neuve renvoie à
  l'accueil (`onboarding/index.tsx` : pas d'introduction finie et pas une relecture), le feuilletage
  n'est jamais monté, `pager-done` ne vient jamais.
- **Ce qui change** : la chasse se lance avec `-screenCheckGo garden -screenCheckAutoSwipe 1` et
  (a) joue le premier jour par les fonctions que les gestes appellent (`first-day-run.ts`, la
  poignée `first-day` de `use-first-day.tsx`) : touche la terre, attend le lac, court sur le fil
  d'un bout à l'autre quatre fois, hizb par hizb, lâche au hizb 40, attend l'objectif, « 3 mois »
  sans rappel (l'alerte du système ne peut pas être répondue dans le simulateur), « Créer mon
  jardin » ; au-delà de 60 s (une image prend 2,7 s là-bas), le doigt saute au bout de chaque aller ;
  (b) ouvre Réglages › Revoir la présentation et feuillette ses onze pages, puis les 30 coups
  rapides ; (c) le jardin du proche, comme avant. `crash-report.py` donne aussi le pic de mémoire
  pendant les allers-retours sur le fil ; l'étape attend jusqu'à 10 minutes. `docs/BUILD.md` à jour.
- Joué en entier dans l'export web (sombre, 3D retardée) : `auto-run: DONE` en 276 s
  (`gen/entree-v3/intro-d152/chasse-web-lignes.txt`). Tests : `first-day-run.test.ts`,
  `first-day-handle.test.tsx` (la vraie histoire jouée par la poignée jusqu'à l'accueil),
  `test_crash_report.py`.

### En plus, demandé par le propriétaire : l'horizon de l'entrée adouci

Le sol dessiné commence transparent et prend sa couleur sur 16 points ; la lueur de l'horizon
s'étend 16 points de part et d'autre, à 0,30 au plus le jour, 0,10 la nuit (`entranceLook.horizonLine`).
Rien d'autre ne change dans `src/features/launch/`. Mesuré dans l'export web : l'horizon de l'image
fixe et celui de la 3D de l'accueil au repos sont à la même hauteur, à 5 niveaux près. Avant/après :
`gen/entree-v3/intro-d152/entree-horizon-avant-apres.jpg`. Test : `still-lake-horizon.test.tsx`.
Écart 571.

### Vérifié

jest sur `first-day`, `screen-check`, `launch`, `onboarding`, `garden`, `home`, `src/ui`,
`tools` ; `python3 -m pytest -q tools/ci` ; `tsc` ; `expo lint` ; prettier. Export web (Chromium,
402 × 874 et 440 × 956, clair et sombre) : `gen/entree-v3/intro-d152/`.

### Pas vérifié (seulement sur le simulateur ou un iPhone)

Que le sol 2D comble bien le défaut du simulateur ; la cause GPU du sol manquant (et les photos de
l'accueil du jeune jardin, hors de cette mission, qui l'ont aussi) ; le bouton du fil en arabe à
l'œil (le web ne met pas l'arabe en miroir) ; la durée réelle de la chasse sur le simulateur ;
VoiceOver ; ce qui dépend de `onTextLayout`. Non fait : la démonstration « Yusuf, verset 80 » du
lecteur (pas le temps).

## D153 — Le sol du jardin qui manque sur les photos du simulateur : ce qui est prouvé, et le contrôle qui le dira

**Le fait.** Sur les photos du contrôle iOS, l'île du jeune jardin flotte souvent dans le dégradé du
ciel : ni lac, ni terre. D152 avait conclu « le dessin GL du sol sur ce simulateur, cause non
prouvable ici » et gardé un sol 2D sous l'histoire du premier jour. La question du propriétaire
restait : un vrai iPhone voit-il aussi l'île flotter ?

### Le tableau des photos (402 × 874, français clair ; « nuit » = 22 h)

Le sol attendu est celui que le code donne à chaque histoire (`homeGroundOf`), lu dans l'export web
avec les mêmes graines. P = sol présent, A = absent.

| Écran                                                                      | Sol attendu                                                  | `e36c7d0e` jour / nuit | `04b7cf25` jour / nuit |
| -------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------- | ---------------------- |
| `jardin` fr, en, ar, sombre, `jardin-nuit`, `jardin-objectif` (jardin mûr) | lac                                                          | P                      | P                      |
| `jardin-sec` (jardin mûr)                                                  | terre sèche                                                  | P                      | P                      |
| `jeune-jour-1`                                                             | terre nue                                                    | P / P                  | A / A                  |
| `jeune-1-page`                                                             | terre nue                                                    | A / A                  | A / A                  |
| `jeune-6-pages`                                                            | terre nue                                                    | A / A                  | A / A                  |
| `jeune-hizb-1`                                                             | lac                                                          | A / A                  | A / A                  |
| `jeune-a-sec`                                                              | terre nue (D115 : un jeune jardin n'a jamais la terre sèche) | A / A                  | A / A                  |
| `jeune-14-jours`                                                           | terre nue                                                    | A / A                  | A / A                  |
| `jeune-arbre-pousse`                                                       | lac                                                          | A / A                  | A / **P**              |
| `jeune-arbre`                                                              | lac                                                          | A / A                  | A / A                  |
| `jeune-premiere-eau` (moment tenu, horloge arrêtée)                        | terre nue                                                    | P / P                  | P / P                  |
| `intro-02-eau`, `intro-03-pousse` (histoire)                               | lac                                                          | (autre introduction)   | A                      |
| `proche-jardin`                                                            | aucun (le jardin d'un proche n'a pas de sol, D142)           | —                      | —                      |
| `mes-jardins`                                                              | images fixes, pas de 3D                                      | —                      | —                      |

Jardin mûr au repos : 7 sur 7 avec son sol, dans les deux séries. Moment tenu : 2 sur 2. Jeune
jardin au repos : 2 sur 16 à `e36c7d0e`, 1 sur 16 à `04b7cf25`, et ce ne sont pas les mêmes écrans.
Le même écran, au même cadrage, a son sol une fois et pas l'autre (`jeune-jour-1`,
`jeune-arbre-pousse` de nuit) ; à `04b7cf25`, `jeune-arbre-pousse` l'a de nuit et pas de jour.

### Les causes possibles, ce que chacune prédit, ce qu'on en sait

- **(a) La photo est prise trop tôt** (le repos n'attend pas le sol). Prédit : le sol manque dans
  les premières images puis arrive. **Réfuté côté appli** : le sol est donné à la scène avant sa
  première image et il est dans chaque image donnée au GL (`garden-surface-ground-check.test.ts`,
  « the very first frame already holds the ground… », vert dès l'écriture : il décrit le code tel
  qu'il est) ; dans l'export web, avec les mêmes graines, le repos arrive après 4 à 8 images et le
  sol est dans l'image à chaque écran. **Non réfuté au niveau du GPU du simulateur** (un sol qui
  n'arriverait à l'écran qu'après plusieurs images) : le prochain contrôle le dira (`later ground`).
- **(b) Un shader du sol qui ne compile pas, une extension GL absente.** Prédit : un échec constant
  pour un programme donné, sur ce simulateur. **Réfuté comme échec constant** : dans la même série,
  le même programme de l'eau dessine le lac du jardin mûr, et celui de la terre la terre sèche et la
  terre nue de la première eau. Un échec au hasard reste possible : `shader=`, `gl=`, `three=`,
  `programs=` le diront.
- **(c) Un ordre de dessin, une profondeur ou un plan de coupe qui dépend du cadrage.** Prédit : même
  cadrage, même résultat. **Réfuté comme cause seule** : mêmes états, mêmes cadrages, résultats
  différents d'une série et d'une heure à l'autre. **Mais un fait mesuré** : le coin du plan du sol
  le plus proche du regard est derrière la caméra (profondeur −23,7 m à `04b7cf25`, −93 m depuis
  D152 ; caméra à 38° d'élévation, 45° d'azimut), et depuis D152 le coin le plus loin est au-delà du plan lointain (575 m pour 400 ; il était à 266 m avant) : le GPU
  doit découper les deux grands triangles du sol. Un GPU logiciel qui raterait ce découpage
  effacerait le sol et rien d'autre. Et la coupe en biais vue par D152 (« le sable coupé en biais
  par un triangle de ciel ») suit une ligne droite du monde, ce qu'une image prise trop tôt ne fait
  pas. Le contrôle le tranchera : un troisième essai redessine le sol avec le plan proche reculé
  (`unclipped=`, verdict `clipped`).
- **(d) Un vrai défaut d'état pour certains jardins.** Prédit : même graine, même défaut partout.
  **Réfuté dans l'export web** : à chaque écran, le sol attendu est le sol de la scène, visible et
  vu (lignes ci-dessous) ; et sur le simulateur le même état a son sol une fois sur deux.

**Ce que le tableau soutient** : un défaut du dessin GL du simulateur (pas de l'appli), qui va et
vient, et qui frappe le jeune jardin au repos. Pourquoi le jardin mûr et le moment tenu y échappent
n'est **pas expliqué** : la part d'écran couverte par le sol n'y suffit pas (mesurée dans le web :
40 % pour le jardin mûr, 51 % pour le jeune jardin, 50 % pour la première eau, qui a toujours son
sol). Différences notées pour le prochain contrôle : le jeune jardin dessine 9 à 56 appels par
image, le jardin mûr 79 ; le moment tenu ne dessine plus rien après sa photo.

**Reproduction.** Non reproduit dans l'export web (Chromium, GL logiciel SwiftShader, 402 × 874,
mêmes graines que `tools/ci/screens.py`) : sol vu partout. Un contrôle négatif injecté dans le
navigateur (le GL ne dessine pas le sol dans les images de l'écran, et le dessine dans les essais)
donne exactement l'aspect des photos du simulateur, l'île dans le dégradé du ciel, et la ligne dit
`ground missing-on-screen … screen=0%`, puis `later ground missing-on-screen` 8 s après.

### Ce qui change

**Rien dans l'appli livrée.** Aucune correction au hasard (skill `systematic-debugging` : pas de
correction sans cause). La protection de D152 (le sol 2D sous l'histoire) reste.

**Le contrôle parle (version du contrôle seulement).** Juste avant son mot (`rest`, `moment …`),
l'accueil écrit :

```
ground <verdict> expected=lake scene=lake in-scene=yes visible=yes water=yes earth=no shown=1.00
opacity=1.00 frames=7 since=1.1s last-frame=2712ms programs=water:yes,earth:no calls=18
probe=632pts unclipped=632pts screen=100% probe-error=- gl=- shader=- three=-
```

- ce que la scène tient du sol (sa sorte, s'il est dans la scène, visible, l'eau, la terre, leur
  opacité) ; les images données au GL depuis que le sol a sa sorte ; l'attente de la dernière image
  (2,7 s sur le simulateur) ; si three.js a fait un programme pour l'eau et pour la terre ; les appels
  de dessin ;
- les erreurs : `gl.getError()` (toutes celles en attente), `renderer.debug.onShaderError`, et ce que
  three.js dit dans sa console (`setConsoleFunction`) ;
- la lecture du GL : la scène redessinée avec son sol, sans lui, puis avec le plan proche reculé
  (`ground-probe.ts`), chacune lue sur une grille de 24 × 52 points ; puis l'image de l'écran
  redessinée (c'est elle qui est photographiée) et lue de même. `screen=` est la part des points
  du sol que l'image de l'écran montre.
- Verdicts : `seen`, `missing-on-screen` (le GL sait le dessiner, l'image de l'écran ne l'a pas :
  côté présentation ou temps), `not-drawn` (le GL ne le dessine pas du tout), `clipped` (il ne le
  dessine qu'avec le plan proche reculé : la coupe des triangles), `not-in-scene` (défaut d'état),
  `drawn-unread`, `unknown`.
- Sol pas vu : l'appli regarde encore 8 s après son mot (`later ground …`) : le sol arrive-t-il ?
- **Où le lire** : `ios-check.yml` rassemble les lignes dans `screen-notes.txt` (artefact
  `ios-first-screen`) ; `publish-screens.py` le vérifie (lignes de la forme de l'appli seulement,
  noms de la liste) et le publie sur `ci-screens`, avec un résumé dans le README (« Le sol du jardin
  à chaque photo » : combien vus, combien manquants, et pour chaque manquant son verdict, sa part
  d'écran, ses images, sa dernière image, et ce que dit le regard d'après). L'export web les donne
  aussi (`web-screens.py … --viewport 402x874`).
- Coût : environ quatre images de plus par photo de jardin (≈ 11 s sur le simulateur), et jusqu'à
  30 s d'attente pour une photo dont le sol manque : de l'ordre de 10 à 20 minutes de plus pour le
  contrôle (aujourd'hui 1 h 40, limite 2 h 30).

### Un vrai iPhone voit-il l'île flotter ?

**Probablement non (certitude moyenne).** Prouvé : l'appli donne le sol à la scène avant la première
image et le met dans chaque image ; aucun état ne le perd. Ce qui manque est côté dessin GL du
simulateur, qui n'a pas de carte graphique, et le même programme y dessine le sol d'autres écrans.
Pas prouvé : la cause exacte sur ce simulateur, donc qu'elle ne puisse pas toucher un GPU d'iPhone.
Le prochain contrôle dira laquelle : `missing-on-screen` puis `seen` plus tard (le temps : sur un
iPhone, une image dure 16 ms, invisible) ; `clipped` (la coupe des grands triangles : les GPU des
iPhone la font en matériel ; on pourrait alors aussi l'éviter en rapprochant le plan du sol de la
caméra) ; `not-drawn` sans erreur (le GPU du simulateur lui-même).

### L'accueil du jeune jardin hors histoire

Si le défaut existait sur un iPhone, il se verrait à chaque ouverture et juste après « Créer mon
jardin » : hors histoire, le sol 2D n'est sous la 3D que jusqu'à la fin de son fondu. **Protection la
plus simple, proposée et non construite** : garder le sol 2D (`StillLake`) sous la 3D de l'accueil
tant que la caméra est au repos (comme D152 pour l'histoire), et le faire partir en fondu dès que la
caméra tourne, s'incline, zoome ou contemple (son horizon ne suit pas la caméra). Plus d'une heure
avec la vérification, et inutile si le prochain contrôle montre que c'est le simulateur : à décider
après sa lecture.

### Vérifié

jest sur `garden`, `screen-check`, `first-day`, `home`, `tools` et les gardes de `src/ui` ;
`python3 -m pytest -q tools/ci` ; `tsc` ; `expo lint` ; prettier. Export web (402 × 874, mêmes
graines) : les lignes de tous les écrans `jeune-*`, `jardin-*`, `intro-02-eau` (`seen`), le contrôle
négatif (`missing-on-screen`), les photos inchangées par les essais.

### Pas vérifié

Rien n'a tourné sur le simulateur ni sur un iPhone : la lecture du GL d'expo-gl (image multiéchantillonnée
résolue puis lue) n'a été essayée que dans un navigateur ; si elle échoue sur le simulateur, la
ligne le dit (`probe-error=`) au lieu de mesurer. Le flux `ios-check.yml` n'a pas tourné. La
publication ne prend effet qu'une fois `publish-screens.py` sur `main`. Aucun écart de design (rien
d'interface ne change).

## D154 — Le contrôle iOS a quatre heures au lieu de deux et demie, le temps du diagnostic

**Ce qui s'est passé.** Le contrôle iOS de `255ec05f` (run 49137329919) a été coupé par sa limite
de 150 minutes pendant la preuve vocale : la compilation avait pris 52 minutes, puis les 122 photos
97 minutes au lieu de 60 environ. Les photos étaient prises, mais un contrôle coupé ne publie rien
(« iOS screens » n'accepte qu'un contrôle réussi, exprès) : ni les images, ni les lignes du sol, ni
la chasse au plantage, qui n'a pas tourné.

**La cause.** Le diagnostic du sol de D153 redessine la scène trois fois et relit l'écran à chaque
photo d'un écran à jardin, sur un simulateur qui met plusieurs secondes par image, et attend huit
secondes de plus quand le sol manque. D153 estimait 10 à 20 minutes de plus ; c'est 35 à 40.

**Ce qui change.** La limite du travail « First screen » passe à 240 minutes. Rien d'autre.

**À défaire.** Quand la cause du sol manquant est connue, alléger le diagnostic (une ligne sans
redessin) ou le retirer, et ramener la limite à 150 minutes : un contrôle de près de trois heures
est trop long pour le travail de tous les jours.

**Pas vérifié.** Que 240 minutes suffisent : le prochain contrôle le dira (attendu : environ 2 h 50).

## D155 — La sonde du sol retirée, l'essai à variantes qui dira la cause, la chasse qui finit

### Ce que le passage `ecdfba8a` a appris (run 49154003608, 122 photos)

- **La sonde ne lisait rien** : 33 lignes `probe-error="Cannot read property 'width' of undefined"`,
  12 `no GL context` (l'entrée, avant la 3D). **Et elle abîmait les photos** : un ciel de bruit bleu
  et blanc (tous les `ecran-jeune-*` sauf `hizb-1` de jour, `intro-01`, `intro-05` en arabe et en
  anglais), un ciel tout blanc (`intro-02-eau-fr-clair`). Les photos sans ligne (jardin mûr,
  `intro-03`, `intro-04`) sont intactes.
- **Sur ces mêmes photos, le jeune jardin a son sol** (`jeune-jour-1`, `hizb-1`, `arbre`), qu'il
  n'avait pas à `04b7cf25` ni à `e36c7d0e`.
- L'état est bon partout (`in-scene=yes visible=yes shown=1.00 opacity=1.00`, programme du sol fait,
  `shader=-`, 5 à 8 images dessinées). Une erreur `gl=1282` (INVALID_OPERATION) à la première
  lecture de 30 lignes, plus rien 8 s plus tard. three.js prévient :
  `EXT_color_buffer_float extension not supported`.
- La chasse au plantage : `INCOMPLETE`, arrêtée à `stuck at drying` (130 s), puis
  `opening Réglages › Revoir la présentation` et plus rien pendant 6 minutes, jusqu'à la limite de
  l'étape (10 min).

### Pourquoi la sonde abîmait les photos (cause prouvée)

La sonde finissait par `renderer.resetState()`. three.js y lit `gl.canvas.width`
(`WebGLState.reset`), et le contexte d'expo-gl n'a pas de `canvas` : c'est exactement le message
du simulateur. La remise à zéro s'arrête donc **au milieu** : elle a déjà mis le GL à ses valeurs
de départ (mélange coupé, test de profondeur coupé, fonction de profondeur `LESS`, faces cachées
coupées, décalage de polygones à 0, programme à rien…), mais three.js n'a pas encore oublié ce
qu'il en croyait. À l'image suivante (celle que `settle` dessine, celle qui est photographiée), il
croit le mélange allumé et ne le rallume pas : les couches transparentes du ciel sont écrites
telles quelles. La plus visible est le grain (`sky-three.ts` : noir ou blanc, avec un alpha de
quelques pour cent) : c'est le bruit ; écrit sans mélange au-dessus d'une vue transparente, iOS le
compose comme du blanc. Prouvé avec le vrai `WebGLRenderer` de three.js sur un contexte sans
`canvas` (`garden3d/__tests__/three-reset-state.test.ts` : l'erreur, `disable(BLEND)` déjà fait,
puis aucun `enable(BLEND)` à la couche suivante ; `depthFunc(LESS)` fait, three.js croit `LEQUAL` ;
avec un `canvas`, la remise à zéro va au bout).

**Conséquence pour la piste du sol.** Le point 3 de la mission (« avec ce dessin direct, le sol est
là ») ne tient pas tel quel : le dessin d'un trait de la sonde est effacé par l'image suivante (sa
passe du ciel efface tout, couleur comprise) ; la photo est celle du chemin normal à deux passes,
**dessiné juste après une remise à zéro partielle de l'état du GL**. Ce que ces photos soutiennent :
« le sol revient quand une partie de l'état du GL est remise à ses valeurs de départ dans le dos de
three.js » (ou par hasard, ou grâce à D152). L'essai le départage (variante `partial-reset`, qui
refait exactement cela à chaque image, sans rien relire).

### Ce que dit la lecture de three.js (r187) et d'expo-gl (58)

- **Aucune cause certaine du sol manquant** dans three.js. Sur un GL qui suit la norme, les deux
  chemins dessinent le même sol : la passe du ciel efface couleur, profondeur et pochoir (son
  `background.render` remet d'abord test, masque de profondeur et masque de couleur), ses matériaux
  n'écrivent pas de profondeur (`depthTest: false`), `clearDepth()` rouvre le masque avant
  d'effacer, et chaque matériau remet mélange, faces et profondeur d'après un cache cohérent. Un
  écart ne peut venir que d'un état changé dans le dos de three.js, ou du GL du simulateur lui-même.
- **Les setters de three.js ne font rien quand son cache dit déjà la même chose** : remettre
  « l'état que three.js croit avoir » par `state.buffers.depth.setTest/setMask` ne change rien dans
  ce cas, qui est justement celui qu'on veut essayer. La variante `depth-state` le met donc dans le
  GL lui-même (`gl.enable(DEPTH_TEST)`, `gl.depthMask(true)`, `gl.depthFunc(LEQUAL)`), puis dans le
  cache.
- **`EXT_color_buffer_float`** : c'est le `Reflector` du lac (`three/examples/jsm/objects/Reflector.js`,
  cible `HalfFloatType`). Sans cette extension, dessiner dans cette cible donnerait au plus une
  réflexion vide et l'erreur 1286, pas 1282 ; et la terre nue, qui n'a pas de reflet, manque aussi.
  Pas la cause.
- **L'erreur 1282, piste probable (non prouvée)** : quand la vue GL change de taille, expo-gl
  (`GLView.swift`, `resizeViewBuffersToWidth`) détruit son tampon multiéchantillonné puis rattache
  « le tampon d'avant »… qu'il vient de détruire : en OpenGL ES 3, lier un nom détruit lève
  INVALID_OPERATION. Sans effet sur l'image (le nouveau tampon reste lié). Le prochain contrôle dira
  à quelle étape elle tombe.
- **Ce que vaut `getError` sur expo-gl** (D52, `gl-thread.ts`) : les appels GL ne sont que mis en
  file ; `getError` est un appel bloquant d'expo-gl, qui attend que le fil GL ait exécuté tout ce
  qui précède puis lit l'erreur là-bas. Une lecture après chaque étape dit donc bien quelle étape
  l'a levée, pour ce que le JavaScript a demandé ; ce qu'expo-gl fait lui-même sur le même fil (la
  copie de l'image vers l'écran après un vidage, le redimensionnement de la vue) tombe dans la
  lecture suivante. Une erreur reste en attente jusqu'à ce qu'on la lise : toutes sont lues (8 au
  plus).

### A. Ce qui est retiré, ce qui reste

- **Retiré** : `ground-probe.ts` et son test, le redessin et la relecture de l'écran, le
  `resetState`, le second regard 8 s après le mot (`later ground`) et son attente de 30 s dans le
  flux. Plus aucun `renderer.render` hors du dessin d'une image ; aucune photo ne dépend plus du
  diagnostic.
- **Reste, passif** : la ligne `ground <verdict> variant=… expected=… scene=…` puis `in-scene=…`,
  `visible=…`, `water=…`, `earth=…`, `shown=…`, `opacity=…`, `frames=…`, `since=…`, `last-frame=…`,
  `programs=…`, `calls=…`, `gl=…`, `gl-steps=…`, `shader=…`, `three=…`. Verdicts : `in-scene`, `not-in-scene`, `no-gl`, `none` (la photo dit si le sol
  est à l'écran). `gl-steps=` : les erreurs lues après chaque étape des trois premières images de
  chaque contexte (`before`, `sky`, `clear-depth`, `garden`, `fade`, `present`, et `reset` dans les
  variantes qui en font une), par exemple `1.before:1282`.
- **Le jardin mûr sans ligne** : rien dans le code ne l'en privait (même poignée, même jardin
  vivant). La ligne s'écrit juste avant le mot `rest` ; or le contrôle n'attend ce mot que 90 s, et
  le jardin mûr (79 appels de dessin, 3 à 4,5 s par image) et les moments 3 et 4 de l'histoire
  (jardin poussé) y arrivent les derniers, ou pas (et la sonde ajoutait une dizaine de secondes avant
  le mot). Probable, pas prouvé (le journal du flux n'est pas lisible d'ici). Désormais, quand le mot
  tarde (70 s pour un repos, 130 s pour un moment), la ligne est écrite quand même, suivie de ce
  qui retient le repos : `rest=not-yet home=calm|busy|absent`, puis
  `garden=moving(picture:…,ready:…,loaded:…,revealed:…,still:…)`. Le flux garde toutes les lignes
  `ground` ; le README résume la dernière et dit « pas au repos » quand il y en a eu une.

### B. L'essai à variantes (version du contrôle seulement)

`-screenCheckGroundVariant <variante>` (lu par `rest-signal.tsx`, qui seul importe
`garden3d/ground-experiment.ts` : un paquet publié ne le contient pas). Chaque image de l'accueil
est alors dessinée par les images du contrôle (`CheckFrames`, à la place de `drawFrame`) ; avec
`normal`, appel pour appel comme l'appli (test). `jeune-hizb-1` (lac) et `jeune-jour-1` (terre
nue), de jour, en français, avec chaque variante, le témoin au début et à la fin :
`essai-sol-<écran>-<variante>.png` (24 photos), dans leur section du README, hors du compte des
écrans de l'appli. Chaque photo écrit sa ligne `ground … variant=<variante> …`.

Les variantes : `normal` (témoin) ; `one-pass` (le jardin seul, `autoClear` vrai, sans la passe du
ciel) ; `depth-state` (l'état de profondeur mis dans le GL lui-même avant l'effacement) ;
`clear-depth-stencil` (profondeur et pochoir effacés ensemble, au lieu de la profondeur seule, dans
leur tampon commun multiéchantillonné) ; `reset-state` (la remise à zéro complète de three.js entre
les passes, le contexte recevant d'abord le `canvas` qui lui manque) ; `partial-reset` (la remise à
zéro arrêtée en route, comme la sonde, au début de chaque image : le **contrôle** qui doit refaire
les photos de `ecdfba8a`, bruit compris) ; `opaque-ground` (le sol opaque : sans mélange, dessiné
avec les objets opaques) ; `blend-replace` (le sol toujours transparent et dessiné à sa place, mais
écrit sans mélange) ; `double-side` (le sol jamais écarté comme vu de dos) ; `near-back` (les plans
proche et lointain autour de tout le plan du sol pendant la passe du jardin) ; `old-camera` (la
caméra à 120 m et le plan de 260 m, comme avant D152, pendant la passe du jardin).

**Ce que chaque variante prédit, selon la cause** (O : le sol est sur la photo ; N : il n'y est
pas ; ? : dépend du détail, dit dessous). Lire la colonne de la photo, trouver la ligne qui colle.

| Cause supposée                                                                    | normal | one-pass | depth-state | clear-depth-stencil | reset-state | partial-reset | opaque-ground | blend-replace | double-side | near-back | old-camera | normal (fin) |
| --------------------------------------------------------------------------------- | ------ | -------- | ----------- | ------------------- | ----------- | ------------- | ------------- | ------------- | ----------- | --------- | ---------- | ------------ |
| A1. état de profondeur du GL faux entre les passes, caché par le cache            | N      | O        | O           | N                   | O           | O             | N             | N             | N           | N         | N          | N            |
| A2. le GL du simulateur rate l'effacement « profondeur seule »                    | N      | O        | N           | O                   | N           | N             | N             | N             | N           | N         | N          | N            |
| C. un autre état du GL changé dans le dos de three.js (mélange, faces, décalage…) | N      | ?¹       | N           | N                   | O           | O⁵            | N             | N             | N           | N         | N          | N            |
| D. le mélange du sol transparent sur la vue transparente                          | N      | ?²       | N           | N                   | N           | ?³            | O             | O             | N           | N         | N          | N            |
| E. le sol écarté comme vu de dos (faces cachées)                                  | N      | N        | N           | N                   | N           | ?⁵            | N             | N             | O           | N         | N          | N            |
| F. le découpage des grands triangles par les plans de la caméra                   | N      | N        | N           | N                   | N           | N             | N             | N             | N           | O         | ?⁴         | N            |
| G. D152 (caméra à 240 m, plan de 600 m) l'a déjà réglé                            | O      | O        | O           | O                   | O           | O             | O             | O             | O           | O         | N          | O            |
| H. le hasard (le temps du GPU du simulateur)                                      | ?      | ?        | ?           | ?                   | ?           | ?             | ?             | ?             | ?           | ?         | ?          | ?            |

¹ O si l'état faux est laissé par la passe du ciel. ² O si c'est le mélange avec ce que le ciel a
laissé dans l'image ; N si c'est le mélange lui-même. ³ La remise partielle laisse le mélange à
« remplacer » ou correct selon le dernier matériau de l'image d'avant. ⁴ Le plan de 260 m sort encore
derrière la caméra (−23,7 m) mais plus du plan lointain : O si c'est le plan lointain qui coupe mal.
⁵ La remise partielle ne vaut que pour ce que three.js remet avant son erreur, et seulement jusqu'à
ce qu'un matériau dessiné avant le sol change cet état (un matériau à deux faces rallume les faces
cachées, par exemple).

Comment lire : si `normal` et `normal (fin)` n'ont pas le sol et qu'une seule ligne colle, c'est
elle. Si `normal` l'a déjà : D152 ou le hasard ; `old-camera` sans sol désigne D152. Si les deux
écrans, ou les deux témoins, se contredisent : le hasard (H), et l'essai est à refaire avec plus de
photos par variante. **Si `partial-reset` n'a pas le sol** (alors qu'il a le bruit), le sol des
photos de `ecdfba8a` ne venait pas de l'état remis : il venait du dessin d'un trait de la sonde
resté dans l'image, donc d'un effacement qui ne se fait pas, à chercher de ce côté.

Un vrai iPhone a le même expo-gl et le même three.js : une cause de la famille A1, C, D ou E y
vaudrait aussi ; A2, F (découpage matériel) et H sont propres au GL logiciel du simulateur.

**La limite du travail « First screen »** : 185 minutes au lieu de 240. Le calcul : compilation
≈ 52 ; premier lancement 1 ; 122 photos de l'appli × 30 s sans sonde = 61 ; 24 photos de l'essai
× 45 s (jeunes jardins qui disent leur repos) = 18 ; preuve vocale ≈ 5 ; chasse ≈ 15 (elle s'arrête
à sa fin, ou après 5 minutes sans une étape, 25 au plus) ; envoi 1 ; total 153, plus 30 de marge.
Une fois la cause connue, l'essai s'enlève et la limite redescend d'une vingtaine de minutes.

### C. La chasse au plantage

**(a) Du dessèchement à l'objectif.** Un vrai lecteur y passe tout seul : la sécheresse avance d'un
jour toutes les 180 ms (9 jours), puis l'objectif monte 3,2 s après (`use-first-day.tsx`) ; il peut
aussi appuyer sur « Passer », présent jusqu'à l'objectif. Aucun état ne reste coincé : le test du
vrai accueil (`first-day-handle.test.tsx`) va de la terre nue à l'accueil, et un nouveau test y
montre les jours qui passent pendant la sécheresse et « Passer » qui mène à l'objectif. **La chasse
ne l'a pas vu parce qu'elle attendait une durée** (120 s) : sur le simulateur, chaque image tient le
fil JavaScript 2,7 à 4,5 s (l'attente du GL, D52), et chaque jour de sécheresse est un tour de React
et un nouveau stade du jardin à dessiner ; les 5 s d'un téléphone y deviennent des minutes (la
goutte, l'eau et le lac, 5 s sur un téléphone, y ont pris 45 s). Ce n'est pas un défaut de l'appli :
rien à corriger dans l'histoire.

**(b) Pourquoi « Revoir la présentation » n'aboutissait pas.** La première journée n'étant pas
finie, l'introduction ne l'était pas : la route `/onboarding` renvoie un premier lancement à
l'accueil (`src/app/onboarding/index.tsx`), le feuilletage ne monte jamais, `pager-done` ne vient
jamais, et la chasse l'attendait 15 minutes, au-delà des 10 minutes de l'étape.

**Ce qui change (version du contrôle seulement).** Les attentes suivent un état (skill
`systematic-debugging`, `condition-based-waiting.md`) : la poignée de l'histoire donne `progress()`
(phase, jours, hizb) et `skip()` (« Passer ») ; la chasse attend tant que l'histoire avance ; un
moment qui ne bouge plus pendant 60 s, ou plus long que ce qu'un lecteur pressé attendrait (150 s),
elle fait ce que ferait ce lecteur, « Passer » jusqu'à l'objectif, puis « 3 mois » et « Créer mon
jardin », et l'écrit (`first-day: the drought drags, « Passer » as a hurried reader would`). Elle
n'ouvre la présentation que si l'introduction est finie (sinon elle l'écrit et passe au proche), et
attend ses pages tant qu'elles tournent (3 minutes sans un pas au plus). Le flux attend la chasse
tant que son fichier d'avancement grandit (fin, mort, ou 5 minutes sans ligne ; 25 au plus).

### Vérifié (ici, sans simulateur)

- jest : `src/features/garden`, `screen-check`, `first-day`, `home`, `tools`, et les gardes de
  `src/ui` (164 suites vertes, 15 tests ignorés d'avant). Dont : la remise à zéro de three.js sur un
  contexte sans `canvas` (vrai three.js) ; chaque variante, appel pour appel, sur un faux renderer ;
  chaque variante dessinant deux images du **vrai jardin** par le **vrai** `WebGLRenderer` sur un
  contexte qui note tout, caméra et sol rendus tels qu'ils étaient ; le chemin `normal` identique à
  `drawFrame` ; la ligne passive ; la ligne écrite quand le mot tarde ; la chasse qui passe un lac ou
  une sécheresse qui traînent, et attend une sécheresse lente qui avance.
- `python3 -m pytest -q tools/ci` (73) ; `ios-check.yml` est du YAML valide et chaque script de
  « First screen » passe `bash -n` ; `tools/ci/screens.py plan` donne 146 lignes de 13 champs, dont
  les 24 photos `essai-sol-…` avec leur variante ; `tsc` ; eslint et prettier sur les fichiers
  touchés.

### Pas vérifié (seul le simulateur le dira)

Rien n'a tourné sur le simulateur ni sur un iPhone, ni dans un navigateur (pas d'export web : le
disque est trop plein). Ce que montreront les photos de l'essai, donc la cause ; à quelle étape
tombe le 1282 ; que le jardin mûr ait enfin sa ligne et ce qui retient son repos ; que la chasse
aille au bout (`auto-run: DONE`) en moins de 25 minutes ; que 185 minutes suffisent ; que
`Object.defineProperty(gl, 'canvas', …)` soit accepté par le contexte d'expo-gl (sinon la ligne
de `reset-state` le dit : `variant-error=…`). Aucun écart de design (rien d'interface ne change).

## D156 — Le film de l'ouverture du jardin

### Ce qu'on a vu

Au contrôle de `3454b1a6`, deux photos prises avant le repos de l'appli montrent l'île 3D sans son
lac : `ecran-jardin-fr-clair` (le jardin mûr, premier lancement rempli, prise à 90 s sans que l'appli
ait dit `rest`) et `intro-03-pousse-ar-clair`. Toutes les photos prises au repos ont leur lac. Sur ce
simulateur le jardin se dessine très lentement (une image toutes les 5 à 10 s).

### Ce que le film doit dire

Le lac manque-t-il seulement sur les premières images, ou par moments, ou durablement ? On le lit
image par image, sur les quatre premières minutes du lancement.

### Ce qui change

- Deux films de 16 images : une capture toutes les 15 s, de 15 s à 240 s après le lancement, pour
  `ecran-jardin-fr-clair` (le premier lancement rempli, à froid) et `ecran-jardin-en-clair` (un
  lancement à chaud, pour comparer). Les images s'appellent `essai-film-<écran>-<SSS>.png` et
  paraissent dans leur propre groupe du README ; elles ne comptent pas parmi les 122 écrans de
  l'appli. Le plan (`tools/ci/screens.py plan`) a une 14e colonne : `15x16` pour un écran filmé,
  `-` sinon.
- Les 24 photos de l'essai D155 (`essai-sol-*`) sortent du plan : elles ont donné leur réponse. Son
  code dans l'appli, ses tables dans `screens.py` et sa colonne `variant` restent jusqu'au ménage
  complet de l'essai.

### Ce que ça coûte

Deux lancements tenus 240 s au lieu de 90 s : environ 5 minutes de plus. Vingt-quatre photos en
moins : environ 14 minutes de moins. La limite de 185 minutes ne change pas.

### Pas vérifié ici

Rien n'a tourné sur un simulateur : seul le contrôle sur GitHub dira si les 32 captures sortent.

## D157 — Pourquoi l'eau 3D du lac n'arrive pas à l'écran : l'essai du reflet

Une expérience dans la version du contrôle, pas une correction : l'appli publiée ne change pas.

### Les faits (photos du simulateur, contrôle de `2b76b008`)

- Le jardin 3D y est très lent (une image toutes les 6 s environ). Dans la version du contrôle, les
  images du jardin de l'accueil sont dessinées par `checkFrames.draw` (`ground-experiment.ts`,
  variante `normal` : le chemin de l'appli, appel pour appel).
- Les deux films de D156 (ouverture du jardin mûr, une capture toutes les 15 s pendant 240 s, `fr` à
  froid et `en` à chaud) disent la même chose : jusqu'à 45-60 s, l'image fixe et son lac 2D ; puis la
  3D dessine l'île **sans le lac** (le dégradé du ciel se voit au travers) pendant 2 minutes environ ;
  vers 195-210 s, le lac 3D et le reflet de l'île arrivent et restent. La scène bouge tout ce temps
  (l'anneau de la plante qui pousse pulse).
- Pendant ce temps sans lac, la ligne écrite au repos dit que la scène a son lac :
  `expected=lake scene=lake in-scene=yes visible=yes water=yes shown=1.00 opacity=1.00 frames=6`,
  puis `programs=water:yes … gl=- gl-steps=1.garden:1282` (photo `ecran-jardin-objectif-fr-clair`,
  sans lac). La même ligne, mot pour mot, sort pour `ecran-jardin-nuit-fr-clair`, qui a son lac. L'état
  JavaScript est le même : c'est le dessin GL de l'eau qui n'arrive pas à l'écran.
- C'est variable : au même contrôle, à 90 s, le lac manque en `fr` clair, `en` clair et objectif
  (clair), il est là en `fr` sombre, `ar` clair et nuit ; au contrôle d'avant (`3454b1a6`), il ne
  manquait qu'en `fr` clair. Sur 12 photos : clair, 4 sans lac sur 8 ; sombre ou nuit, 0 sur 4. Les
  jeunes jardins photographiés au repos ont leur sol depuis D152.
- **La conclusion de D155 (« c'est l'ancienne caméra ») est au mieux partielle** : la caméra de
  D152 est en place et le lac du jardin mûr manque encore, par moments.

### Une objection, vérifiée dans le code

Le reflet n'est pas redessiné « seulement de temps en temps » : **il l'est à chaque image de
l'accueil**. `drawNow` (`garden-surface.ts`) appelle `setOrbit` avant chaque image ; `setOrbit`
redonne au lac son azimut (`lake.setAzimuth`), qui rend le reflet périmé sans regarder si l'azimut a
changé. Mesuré sur le vrai three.js (`ground-experiment-three.test.ts`, « on the app's path, the
reflection is drawn again at every frame ») : un reflet par image, dans le rendu du jardin.

- Conséquence pour l'hypothèse : sur le chemin de l'appli, il n'y a **aucune** image où le reflet
  n'est pas redessiné. Or le lac est là au repos la nuit, et après 195 s alors que la scène bouge
  encore : la forme stricte de l'hypothèse (« l'eau n'arrive que sur les images sans reflet
  redessiné ») est déjà contredite par les photos. Ce que l'essai peut encore trancher : **le rendu
  imbriqué fait-il manquer l'eau, par moments ou pendant un temps ?** Les variantes le disent.
- Trouvé en passant, non corrigé ici (aucun changement de l'appli) : l'accueil dessine le jardin
  deux fois à chaque image (le reflet, puis l'image), sur un téléphone aussi. Le commentaire de
  `lake-three.ts` (« au repos, le jardin le paie une fois ») est faux pour l'accueil. À décider
  après l'essai.

### L'hypothèse éprouvée (telle quelle)

« Sur le GL du simulateur, quand le reflet est redessiné par un rendu imbriqué dans le rendu
principal, l'eau de cette image n'arrive pas à l'écran ; elle n'y arrive que sur les images où le
reflet n'est pas redessiné. » Elle prédit : sans aucun rendu de reflet, le lac est là dès la
première image 3D ; avec le reflet dessiné dans sa propre passe avant le rendu principal (pas
imbriqué), aussi ; sur le chemin normal, il manque souvent.

### Ce qui est construit (version du contrôle seulement)

- **Trois variantes** de `-screenCheckGroundVariant` (`ground-experiment.ts`) : `no-reflection`
  (l'eau ne redessine jamais son reflet : elle garde ses couleurs, sans l'image de l'île, la texture
  vide de three.js ayant un alpha nul) ; `reflection-first` (le reflet périmé est dessiné dans sa
  propre passe au début de l'image, avant celle du ciel et celle du jardin : plus aucun rendu
  imbriqué ; ses erreurs GL sont lues après cette passe dans les trois premières images,
  `…reflection:…`) ; `reflection-8bit` (le reflet reste imbriqué comme dans l'appli, mais sa cible
  de rendu est en 8 bits par canal au lieu de demi-flottants ; elle est refaite ainsi une fois, avant
  la première image : test sur le vrai three.js, `RGBA8`/`UNSIGNED_BYTE` au lieu de
  `RGBA16F`/`HALF_FLOAT`). Les variantes de D155 restent.
- **La couture dans `lake-three.ts`** : `LakeView.reflection` (`redrawn()`, `setNested()`,
  `drawNow()`, `target()`). Sans variante, rien ne change : même suite d'appels GL qu'avant (empreinte des 4 524
  appels de six images du vrai jardin par `drawFrame`, identique avant et après ; et `normal` égal à
  `drawFrame` appel pour appel, test). `drawNow` fait ce que le rendu fait d'abord (matrices du monde
  de la scène et de la caméra à jour) ; le `Reflector` lui-même cache l'eau dans son propre reflet,
  garde les ombres, remet la cible de rendu et le viewport (tests). Cette couture est dans le paquet
  publié, inerte (comme `inspect()` et `materials()` de D153) ; les variantes et le relevé n'y sont
  pas (`ground-experiment.ts`, importé par le seul `rest-signal.tsx`).
- **Le relevé passif par image** : pour les 60 premières images de chaque contexte GL, le temps de
  l'image depuis la première demandée à ce contexte, et `1` si le reflet y a été redessiné. Ligne
  `frames variant=normal ctx=1 t0=38.2 n=23 reflect=1111… t=0.0,6.1,…` (`t0` : l'horloge de
  l'appli, en secondes, celle des tampons `… ms` des lignes), écrite dans le fichier d'état à chaque
  changement. Rien n'est lu du GL pour elle.
- **Le plan** (`tools/ci/screens.py`) : juste après les écrans remplis en français clair, dix-sept
  lancements de l'accueil au jardin mûr (même histoire et même heure que `ecran-jardin-fr-clair`),
  chacun filmé 15 s × 8 et photographié au repos, en alternant les variantes pour ne pas confondre
  une dérive dans le temps avec une variante : `normal`, `no-reflection`, `reflection-first`,
  `reflection-8bit`, `blend-replace`, `normal`, `no-reflection`, `reflection-first`,
  `reflection-8bit`, `normal`, `no-reflection`, `reflection-first`, `reflection-8bit`,
  `blend-replace`, `normal`, `no-reflection`, `reflection-first` (`essai-eau-<variante>-<n>.png`). Le film long de `ecran-jardin-fr-clair` reste ; celui de
  `ecran-jardin-en-clair` sort. Ces images ne comptent pas parmi les écrans de l'appli (toujours 122)
  ; le README de `ci-screens` les montre lancement par lancement, avec la ligne du sol et la ligne
  `frames`.
- **Le flux** (`ios-check.yml`) : pour un lancement filmé, une fois le film fini et avant de fermer
  l'appli, la dernière ligne `frames` rejoint `screen-notes.txt`. Limite du travail « First screen » :
  210 minutes (153 au dernier passage, −4 pour le film retiré, +37 pour 17 lancements de 130 s
  environ : 187 attendues). Une fois toutes les photos prises, les images des films seules sont
  réduites de moitié (`sips -Z 1311` : 603 × 1311 pour 1206 × 2622, toujours en PNG, même nom) ;
  les photos des écrans et les `essai-eau-*.png` restent en taille réelle. Attendu sur `ci-screens`
  : environ 280 Mo de photos pleine taille (139 de 2 Mo) et 152 images de film de 0,5 Mo environ,
  soit environ 355 Mo (non mesuré). `publish-screens.py` accepte les lignes `frames` et une image de
  603 × 1311 ; sa limite de taille totale passe de 400 à 700 Mo : même si `sips` échouait en silence
  (291 images de 2 Mo, environ 580 Mo), rien ne serait refusé.

### Le tableau des prédictions

Lire, pour chaque lancement, la première capture où le lac 3D est là, et sa ligne `frames`. « Tôt » :
le lac est sur la première capture où la 3D a remplacé l'image fixe. `reflect=` attendu : `1` à
chaque image pour `normal`, `reflection-first`, `reflection-8bit` et `blend-replace` (le reflet est
redessiné à chaque image, voir l'objection), `0` partout pour `no-reflection`.

| Ce que montrent les films                                                                            | Ce qu'on conclut                                                                                                                   | Ce qu'on fait ensuite                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reflection-first` tôt 4 fois sur 4, `no-reflection` tôt 4 sur 4, `normal` sans lac au moins 2 sur 4 | **La cause est le rendu imbriqué** (l'hypothèse, sous sa forme faible)                                                             | Correction candidate : dessiner le reflet dans sa propre passe avant l'image (le chemin de `reflection-first`), et ne le rendre périmé que quand l'azimut change vraiment ; la vérifier par les mêmes films |
| `reflection-8bit` tôt 3 fois sur 3, `normal` sans lac au moins 2 sur 4                               | **La cible en demi-flottants est la cause** (ce simulateur n'a pas `EXT_color_buffer_float`, D155)                                 | Correction candidate : une cible du reflet en 8 bits par canal. Pour un vrai iPhone, rien n'est prouvé : son GPU n'est pas celui du simulateur ; à vérifier sur l'appareil avant de corriger                |
| `no-reflection` tôt 4 sur 4, `reflection-first` et `reflection-8bit` sans lac comme `normal`         | Ce n'est ni l'imbrication ni le type de la cible : c'est le dessin du reflet lui-même                                              | Regarder ce que le reflet dessine (ses programmes, ses erreurs GL) ; sinon, pas de reflet sur ce GL                                                                                                         |
| `blend-replace` tôt, `normal` non                                                                    | L'eau est dessinée mais avec un alpha nul au début : ses uniformes de fondu (`uFade`, `uDir`, `uSpread`) ne sont pas encore justes | Chercher l'ordre où l'accueil donne ces valeurs avant les premières images, pas le reflet                                                                                                                   |
| Toutes les variantes sans lac comme `normal`, arrivée vers le même moment                            | Le reflet n'y est pour rien                                                                                                        | Comparer le moment d'arrivée du lac avec `t=` et `n=` (un nombre d'images ? un temps ?) ; regarder l'erreur `1282` de la passe du jardin (`1.garden`), le programme de l'eau, la passe du ciel              |
| `normal` a le lac tôt 4 fois sur 4                                                                   | Le défaut ne s'est pas montré : rien n'est tranché                                                                                 | Refaire l'essai avec plus de lancements par variante                                                                                                                                                        |
| Résultats mêlés (une variante tantôt tôt, tantôt non, sans ligne qui colle)                          | Le hasard du GL du simulateur domine                                                                                               | Plus de lancements ; ne rien corriger dans l'appli sur cette base                                                                                                                                           |

Un `0` dans `reflect=` de `normal` serait une surprise (une image sans `setOrbit`) : comparer alors
ces images-là avec la présence du lac, c'est la forme stricte de l'hypothèse.

### Pas vérifié ici

Rien n'a tourné sur un simulateur ni sur un iPhone. Le flux n'a pas tourné : son script a été
exécuté ici avec de fausses commandes (`xcrun`, `sleep`, `sips`, `wait-screen.py`) sur un plan
réduit (un lancement filmé avec variante, un écran ordinaire) : captures du film, photo, ligne
`frames` recopiée (la dernière écrite avant la fermeture), `terminate` en dernier ; l'écran ordinaire
fait les mêmes commandes qu'avant ; `sips` est appelé une fois par image de film et pour elles seules,
après la dernière photo ; un `sips` qui échoue n'arrête rien, un plan sans film ne l'appelle pas. Que
`sips` donne bien 603 × 1311 sur les Mac de GitHub. `t0` est la première image demandée au contexte (dans le même tour que
l'arrivée du contexte, sauf si la vue n'a pas encore de taille), pas l'instant exact de sa création.
Que 210 minutes suffisent, que la branche `ci-screens` (environ 355 Mo attendus) se pousse comme
avant. Aucun
écart de design (rien d'interface ne change).

## D158 — Le lac manque quand l'accueil est mesuré avant la première image : l'essai de la première image

Une expérience dans la version du contrôle, pas une correction : l'appli publiée dessine comme avant.

### Ce qu'a dit l'essai du reflet (D157, contrôle de `c09f8c84`)

- 17 lancements filmés (15 s × 8) de l'accueil au jardin mûr, variantes alternées, plus le film long
  de `ecran-jardin-fr-clair`. Sans lac 3D : `normal-2`, `no-reflection-3`, `blend-replace-1` et le
  film long. Avec le lac dès la première capture 3D : les 14 autres (`normal` 3 sur 4,
  `no-reflection` 3 sur 4, `reflection-first` 4 sur 4, `reflection-8bit` 3 sur 3, `blend-replace`
  1 sur 2). **Le reflet n'y est pour rien**, ni sa cible en demi-flottants, ni l'alpha.
  `reflect=` : `1` à chaque image, `0` partout pour `no-reflection`. `gl-steps=1.garden:1282` sort à
  tous les lancements qui ont une ligne du sol.
- **Le fait, 18 sur 18** (hauteur de la zone verte de l'île sur les captures de 1311 px, mesurée par
  le coordinateur). Les 14 lancements avec lac commencent par une image fixe à 529 px, le cadrage non
  mesuré (`stageFrameFor(view, null, …)`), tenue 30 à 45 s, puis ~472 px quand la 3D arrive. Les 4
  sans lac commencent par une image fixe déjà mesurée (483, 483, 468, 468 px), puis 472. Au contrôle
  d'avant (`2b76b008`) : film `fr` 478 → 474 sans lac ; film `en` 495 → 430 sans lac lui aussi.
- **Limites** : une corrélation, pas une preuve ; un seul contrôle ; 495 n'est pas 529 (mesure
  partielle ? on ne sait pas). Dans les lancements sans lac, le lac revient plus tard (vers 120 s,
  vers 195 s) quand la zone verte bouge de quelques pixels. Et dans les lancements « mesurés »,
  l'image fixe passe elle aussi de 483 (ou 468, 478) à 472 après coup : un dernier petit changement de
  cadre. Si la 1re image 3D est partie avant lui, la projection a changé entre la 1re et la 2e image là
  aussi, et l'hypothèse de l'envoi perdu ne suffirait pas. Le journal `events` le dira (les `anchor`
  par rapport à `first-queued`).

### Ce que dit le code

- **L'hypothèse « le sol est absent de la 1re image dans les lancements 529 » est contredite.** Le sol
  est dans la 1re image dans les deux cas. L'accueil donne `ground = homeGroundOf(model)` dès son
  premier rendu (`lake` pour le jardin mûr) ; `GardenView3D` le donne à la surface par un effet, dès
  son montage ; la vue GL n'est montée qu'après (modèle chargé, vue mesurée, entrée partie) ; et
  `GardenSurface.attach` donne le sol au moteur (`three.setGround`) avant la 1re image. Le premier
  dessin du sol est donc toujours dans la 1re image du contexte.
- **Ce qui diffère vraiment, c'est le cadre de la caméra.** Lancements « 529 » : la 1re image est
  dessinée avec le cadre non mesuré, le JavaScript reste pris 43 à 75 s par cette image, puis la
  mesure arrive (`setAnchor`), et la 2e image a une autre projection (peut-être aussi la place du
  soleil, `setSunPlace`, qui vient de l'en-tête). Lancements « mesurés » : toutes les images ont le
  même cadre.
- **Pourquoi ça compte (three.js r187).** Chaque programme garde la dernière valeur qu'il a envoyée
  pour chaque uniforme (`WebGLUniforms`) et ne la renvoie que si elle change. Mesuré avec le vrai
  three.js sur un faux GL qui déclare les uniformes (`ground-first-frame-three.test.ts`). Ordre
  « mesuré » : la 1re image envoie les 23 uniformes de l'eau, puis plus rien (sur le téléphone, seul
  `uTime` avance). Ordre « 529 » : la 2e image renvoie `projectionMatrix` et `textureMatrix` à l'eau,
  et rien d'autre.
- **expo-gl** : les appels sont exécutés dans l'ordre sur le fil GL, les emplacements d'uniformes
  sont de vrais emplacements, et une image n'est montrée qu'après `endFrameEXP`. Rien n'y explique un
  envoi perdu. Le `1282` (INVALID_OPERATION) de la passe du jardin de la 1re image est la seule trace
  d'un appel refusé. Un `glUniform*` refusé ne change rien dans le GL, mais three.js le croit fait.

### L'hypothèse retenue

« Dans la 1re image d'un contexte GL, sur le simulateur, un envoi de la caméra au programme de l'eau
(sa projection, ou la matrice de son reflet) n'arrive pas au GL ; le 1282 en serait la trace. three.js
le croit fait et ne le renvoie que si la valeur change. Pièce mesurée avant la 1re image : le cadre ne
bouge plus, l'eau reste sans projection (rien n'est dessiné, on voit le ciel) jusqu'au premier
mouvement du cadre. Pièce mesurée après : la projection est renvoyée à la 2e image et le lac paraît. »
Une projection nulle ne dessine rien, ce qui est l'aspect des captures ; une matrice de reflet fausse
abîmerait les couleurs sans rendre l'eau invisible. Pas expliqué : pourquoi l'eau et pas l'île, ni
quel appel est refusé.

### Ce qui est construit (version du contrôle seulement)

- **Six variantes** de `-screenCheckGroundVariant` (`ground-experiment.ts`). `settled-first` : la
  1re image de chaque contexte attend que le cadre de l'accueil n'ait plus bougé depuis 5 s
  (`groundCheck.settledMs`), soit le mauvais ordre, forcé. Les cinq autres en font autant, puis
  changent une seule chose. `settled-first-errors` : les erreurs du GL lues aussi autour du dessin du
  sol (ci-dessous). `settled-ground-later` : le sol absent de la 1re image, dessiné dès la 2e. À la 3e
  image (`groundCheck.healFrame` ; la 4e partait 60 à 99 s après la 1re à D157, trop près de la fin du
  film de 120 s), une seule guérison : `settled-heal-camera` (le cadre un
  cheveu plus large pendant une image, `healNudge` = 1e-4 : three.js renvoie la projection à chaque
  programme, comme dans les lancements 529), `settled-heal-uniforms` (three.js oublie ce qu'il croit
  avoir envoyé aux programmes de l'eau et de la terre, et renvoie tout), `settled-heal-dispose` (les
  deux matières refaites, donc de nouveaux programmes).
- **Remplacé dans la demande** : (a) le sol caché une image puis remontré, et (b) `needsUpdate` sur
  les deux matières. Mesuré sur le vrai three.js : ni l'un ni l'autre n'envoie quoi que ce soit de
  nouveau au programme de l'eau (même programme, même mémoire des valeurs envoyées). Pour le GL,
  c'est comme ne rien faire. Leurs places vont à `settled-heal-camera` et `settled-heal-uniforms`, qui
  éprouvent l'hypothèse directement.
- **Le relevé, sans rien lire du GL.** La ligne `frames` dit en plus, pour chaque image, le sol montré
  (`ground=WWW…` : `W` l'eau, `E` la terre, `B` les deux, `-` rien), puis à quelle image changent la
  sorte du sol, le cadre (`anchor=1:0.940/0.470,2:0.840/0.430`), le zoom et le tampon. Une ligne
  `events` donne le journal de ce que l'accueil dit au jardin, avec l'heure sur l'horloge de `t0` :
  `size`, `ground`, `sun`, `sky`, `anchor`, `ctx`, `view`, `stage`, `growth`, `first-queued`,
  `first-shown`, `detach`, et ce que fait la variante (`hold`, `held`, `ground-hidden`, `heal:…`). La
  surface ne l'écrit que si les images du contrôle sont là.
- **Les erreurs du GL autour du sol**, dans `settled-first-errors` seulement, aux 3 premières images :
  `garden.before-ground` (juste avant le sol), `garden.reflection` (après le reflet que l'eau dessine
  alors), `garden.ground` (juste après son propre dessin). Exemple : `gl-steps=1.garden.ground:1282`.
  Ces lectures vident la file d'expo-gl juste avant et juste après le dessin du sol : elles
  pourraient changer le résultat. Toutes les autres variantes, `normal` compris, gardent exactement
  les lectures par passe de D155 et D157 (test : les mêmes appels `getError` qu'au code de D157).
- **Le plan** : les 17 lancements `essai-eau-*` sortent (leurs tables restent). Dix-huit lancements
  `essai-premiere-<variante>-<n>.png` entrent, au même endroit et sur le même écran, filmés 15 s × 8 :
  deux tours des sept variantes, puis un troisième de `settled-first`, `settled-ground-later`,
  `settled-heal-camera` et `settled-heal-uniforms`. Cela fait `normal` ×2, `settled-first` ×3,
  `settled-first-errors` ×2, `settled-ground-later` ×3, `settled-heal-camera` ×3,
  `settled-heal-uniforms` ×3, `settled-heal-dispose` ×2. Le film long reste. Il y a
  300 noms, toujours 122 écrans de l'appli. Le flux recopie la dernière ligne `frames` et la dernière
  ligne `events` (1500 caractères chacune) ; `publish-screens.py` accepte les lignes `events` et
  montre chaque lancement dans son groupe. Limite : 210 minutes (183 mesurées à `c09f8c84`, un
  lancement de plus : environ 185 attendues).
- **Sans variante, rien ne change** : la suite d'appels GL de l'appli est la même (tests d'empreinte
  verts), le journal de la surface ne s'écrit pas sans les images du contrôle, et le paquet publié ne
  contient pas l'essai (`door.test.ts`).

### Le tableau des prédictions

Pour chaque lancement : la première capture où le lac 3D est là, les lignes `frames` et `events`
(vérifier que `anchor` est mesuré avant `held`), et `gl-steps`.

| Ce que montrent les films                                                            | Ce qu'on conclut                                                                                                                                                        | Ce qu'on fait ensuite                                                                                    | Correction candidate dans l'appli                                                                                |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `settled-first` sans lac 3 fois sur 3                                                | L'ordre est la cause : la corrélation de D157 devient une cause                                                                                                         | Lire les guérisons (lignes suivantes)                                                                    | Selon la guérison qui marche                                                                                     |
| `settled-first` avec lac au moins 2 fois sur 3                                       | L'ordre n'est pas la cause ; la corrélation venait d'autre chose                                                                                                        | Comparer les journaux `events` des `normal` sans lac et avec lac                                         | Aucune ; le filet D159                                                                                           |
| `settled-heal-camera` : lac dès la 3e image, 3 sur 3 (`settled-heal-uniforms` aussi) | Un envoi de la caméra à l'eau perdu à la 1re image, gardé par three.js                                                                                                  | Vérifier sur un iPhone si le défaut existe (sans doute pas)                                              | Après la 1re image d'un contexte, faire renvoyer une fois les uniformes de l'eau (vider leur mémoire, une ligne) |
| `settled-heal-uniforms` guérit, `settled-heal-camera` non                            | Un envoi à l'eau perdu, mais pas celui de la caméra                                                                                                                     | Chercher lequel (le reflet ? `uSunPath` ?)                                                               | La même ligne : vider une fois la mémoire de l'eau                                                               |
| `settled-heal-dispose` seul guérit (2 sur 2)                                         | Pas un uniforme : un état du programme de l'eau ou de ses attributs (VAO) cassé à la 1re image                                                                          | Lire `gl-steps` (`garden.ground`) ; comparer avec `settled-ground-later`                                 | Refaire le programme de l'eau après la 1re image (une compilation de plus)                                       |
| `settled-ground-later` : lac dès la 2e image, 3 sur 3                                | Ce qui est dessiné dans la toute 1re image du contexte se perd (la forme « 1re image » de l'hypothèse du coordinateur)                                                  | Voir si les guérisons concordent                                                                         | Ne pas dessiner le sol dans la 1re image d'un contexte (le sol 2D de D159 le couvre)                             |
| `settled-ground-later` sans lac                                                      | La perte suit le premier usage du programme, pas la 1re image                                                                                                           | Les guérisons disent laquelle                                                                            | Selon la guérison                                                                                                |
| Aucune guérison : tous les `settled-…` sans lac jusqu'au bout                        | L'ordre compte, mais ni un uniforme ni le programme : autre chose                                                                                                       | `events` et `gl-steps` ; idée suivante : le reflet dessiné à la 1re image                                | Le filet D159 seulement                                                                                          |
| `settled-first-errors` : `gl-steps` dit `1.garden.ground:1282`                       | Le 1282 vient du dessin du sol lui-même : il soutient l'hypothèse                                                                                                       | —                                                                                                        | —                                                                                                                |
| `settled-first-errors` : `1.garden.before-ground` ou `1.garden` (après le sol)       | Le 1282 vient d'un autre objet du jardin : l'hypothèse perd sa seule trace                                                                                              | Chercher l'objet                                                                                         | —                                                                                                                |
| `settled-first-errors` a le lac, `settled-first` non                                 | Vider la file d'expo-gl juste avant et juste après le sol suffit à le faire dessiner : c'est l'ordre d'exécution côté expo-gl (ce qui part dans quel lot), pas three.js | Lire où tombe le 1282 ; regarder ce qu'expo-gl fait entre deux lots (redimensionnement, copie à l'écran) | Vider la file (`flushEXP`) avant le dessin du sol dans la 1re image d'un contexte ; à vérifier sur un iPhone     |
| Résultats mêlés                                                                      | Le hasard du GL du simulateur domine                                                                                                                                    | Plus de lancements                                                                                       | Rien dans l'appli sur cette base                                                                                 |

Un vrai iPhone a le même three.js et le même expo-gl, mais pas le même GL : un appel refusé au
simulateur peut ne pas l'être sur l'appareil. Aucune correction sans l'avoir vu sur un iPhone.

### Vérifié (ici, sans simulateur)

- Sur le vrai three.js (faux GL qui déclare les uniformes) : ce que chaque ordre et chaque variante
  envoie au programme de l'eau, image par image ; (a) et (b) n'envoient rien de nouveau ; une erreur
  levée pendant le dessin de l'eau est lue sous `garden.ground`. Sur le faux renderer : l'attente de la
  1re image, le sol caché puis remis, chaque guérison à la 3e image seulement, le relevé, le journal,
  les longueurs (1500 caractères au plus), les lectures autour du sol dans `settled-first-errors`
  seulement. La surface donne le cadre et le zoom, et tient le journal. `normal` reste égal à
  `drawFrame`, appel pour appel, et lit les erreurs comme au code de D157 (même compte, vérifié sur ce
  code).
- Le flux exécuté ici avec de fausses commandes (`xcrun`, `sleep`, `sips`, `wait-screen.py`) sur un
  plan réduit (un lancement de l'essai, un écran ordinaire) : captures du film, photo, puis les lignes
  `ground`, `frames` et `events` recopiées avant `terminate`. Avec le flux d'avant, les mêmes
  commandes ; seule la ligne `events` en plus.

### Pas vérifié

Rien n'a tourné sur un simulateur ni sur un iPhone, et le flux n'a pas tourné sur GitHub. Non
vérifiés :

- les 529 px et 483 px, mesurés par le coordinateur, pas ici ;
- que 5 s d'attente suffisent pour que le cadre soit mesuré (le journal le dira : `anchor` avant
  `held`) ;
- que la 3e image tombe dans les 120 s du film (attendue vers 60 à 95 s) ;
- ce que changent les lectures `getError` autour du sol : c'est justement ce que `settled-first-errors`
  dira, en face de `settled-first` ;
- que 210 minutes suffisent.

Aucun écart de design (rien d'interface ne change).

## D159 — Un filet : à l'accueil, le sol dessiné à plat reste sous le jardin 3D

### Pourquoi

Sur le simulateur, l'accueil du jardin mûr montre par moments l'île 3D **sans son lac** pendant une à
trois minutes : la vue GL dessine l'île, pas l'eau, et le dégradé du ciel se voit à travers (D156,
D157). La cause dans le dessin 3D n'est pas trouvée (D158 la cherche) ; on ne sait pas si un vrai
iPhone le montre. En attendant, il ne doit jamais y avoir de trou : si la 3D ne dessine pas son sol,
on voit le sol dessiné à plat dessous, comme pendant l'histoire du premier jour (D152).

### Ce qui change

- **À l'accueil, le sol à plat reste monté sous la vue GL après la révélation de la 3D**, du genre
  que dit l'état : lac, terre sèche, terre nue (rien s'il n'y a pas de sol). Quand la 3D dessine son
  sol, elle le recouvre ; quand elle ne le dessine pas, on voit celui-ci. C'est `LivingGarden.keepsFlatGround`,
  que seul l'accueil (`living-home.tsx`) met à vrai. Le jardin d'un proche, le mémorial, les bandes,
  les insignes : inchangés (pas de propriété, donc pas de sol gardé). L'histoire du premier jour :
  inchangée (`tellsStory` garde son sol comme avant, sans le filtre de la caméra ci-dessous).
- **Pour le contrôle** : lancé avec `-screenCheckGroundVariant <quoi que ce soit>` (même `normal`),
  l'accueil ne garde pas son sol à plat, comme avant : ces lancements montrent ce que le GL dessine
  seul. La couture est un champ du lancement lu par `parse.ts` (`glGroundAlone`), que l'accueil lit
  par `screenCheckLaunch`, nul dans tout paquet publié ; aucun code du contrôle n'entre dans le
  paquet (`door.test.ts` inchangé et vert).
- **L'horizon du sol à plat suit le cadre de l'accueil** (`ground-follow.ts`, `useGroundGlide`) :
  même durée et même courbe que le cadre 3D, rien dans la boucle de rendu.
  - pièce mesurée de nouveau : l'horizon va là tout de suite (la 3D saute aussi) ;
  - « île entière » ↔ « jardin proche » (D111) : glissé de 800 ms, comme `setAnchor` ;
  - contemplation : glissé de 1 100 ms vers l'horizon du cadre contemplé, de 800 ms au retour,
    comme `contemplate` (l'ombre de l'île suit le cadre contemplé, sans glissé) ;
  - un pied de la couleur du bas du sol sous la boîte : quand l'horizon descend, la boîte est
    d'abord remontée et laissait une bande de ciel en bas d'écran (cela valait déjà pour l'histoire :
    D152). Seulement visible pendant un glissé.
- **Le sol à plat s'efface quand l'horizon de la caméra n'est plus celui du repos** : caméra
  inclinée par un doigt, zoomée (pincement, double toucher), décalée, ou en route vers la plante qui
  pousse / « regarder ce qui pousse ». Ces cas ne peuvent pas être suivis proprement sans lire la
  caméra à chaque image (interdit) ni toucher `garden-surface.ts` (D158). Le comportement le plus sûr :
  **le sol à plat ne dépasse jamais au-dessus de l'horizon du lac 3D et ne laisse jamais de bande
  vide, parce qu'il n'est plus là**. La caméra est lue 5 fois par seconde (`GARDEN_3D.groundFollow`,
  quelques nombres du contrôleur, seulement quand le sol est gardé, la révélation faite, l'écran
  devant ; aucune lecture dans la boucle de rendu), et le sol revient dès que l'inclinaison, le zoom
  et le décalage sont ceux du repos. Le tour (azimut) ne déplace pas l'horizon : tourner ne le retire
  pas.

### Ce que ça ne fait PAS

- **Ce n'est pas la correction de la cause.** Le reflet de l'île manque tant que le lac 3D n'est pas
  dessiné : on ne voit que le sol à plat, sans reflet.
- Pas de sol à plat pendant les cas ci-dessus : si la 3D n'y dessine pas son sol, le trou y revient
  (comme avant D159). Jusqu'à 200 ms de retard (une lecture) au début d'un geste : le sol à plat peut
  y rester un instant à l'horizon du repos ; il est alors sous la 3D, qui bouge peu au début.
- Pendant les glissés de cadre (800 ms, 1 100 ms), l'ombre de l'île du sol à plat (terre seulement)
  est déjà à sa place finale, pas en route avec l'île ; invisible si la 3D dessine sa terre.
- Aucun changement de couleur, de texte ni de composant. Le sol 2D est celui de D149 (`StillLake`).

### Tests (rouges avant, verts après)

`garden3d/__tests__/home-ground.test.tsx` (sol gardé : lac, terre sèche, terre nue ; pas gardé hors
accueil, ni avec la variante du contrôle ; histoire inchangée ; pied ; horizon au repos, à
« jardin proche », à la pièce remesurée, à la contemplation ; glissé de départ ; retrait et retour
selon la caméra), `ground-follow.test.ts`, `home/__tests__/home-keeps-ground.test.tsx` (l'accueil le
demande ; pas avec le contrôle), `screen-check/__tests__/parse.test.ts` (le champ). Le test de
`story-ground.test.tsx` qui disait « le jardin de l'accueil n'a pas de sol à plat » dit maintenant
« un jardin vivant qui n'est pas l'accueil » : l'accueil, lui, en a un depuis D159.

### À vérifier sur les vraies captures du simulateur (rien ne tourne ici)

Clair, sombre, nuit, arabe, à sec (terre sèche), terre nue : (1) que la 3D recouvre bien le sol à
plat quand elle dessine son lac (pas de bande ni de ligne d'horizon doublée : l'eau 3D fond dans le
ciel à son horizon, et le sol à plat est dessous) ; (2) que, sans lac 3D, on voit le lac à plat
à la hauteur de l'horizon 3D, jusqu'au bas de l'écran ; (3) le glissé vers « jardin proche » et la
contemplation (entrée et retour) ; (4) l'inclinaison au doigt et le zoom : le sol à plat part sans
laisser de bande, et revient au repos ; (5) la lecture à 5 par seconde ne se voit pas sur la
fluidité. Le rendu web ne fait pas foi. Aucun écart de design (rien d'interface ne change).

## D160 — Le cheveu de la caméra : après le premier dessin du sol, la projection change d'un cheveu pendant une image

Une correction dans l'appli, petite, et de quoi la prouver dans le contrôle iOS.

### Ce qu'a montré l'essai de D158 (contrôle de `6beef785`)

122 écrans sur 122, chasse au plantage OK. Les 18 lancements filmés (accueil, jardin mûr, français
clair ; sans le filet D159), lus sur les films :

- `normal` 2 sur 2 avec lac : la 1re image part avec le cadre non mesuré (ancre 1.850/0.538), la
  2e avec le cadre mesuré (1.455/0.520).
- `settled-first` 3 sur 3 **sans** lac, `settled-first-errors` 2 sur 2 sans lac,
  `settled-ground-later` 3 sur 3 sans lac : dès que toutes les images ont le même cadre (ancre
  1.455/0.520, zoom 1.000, relevé sur 12 à 15 images), le lac manque, que le sol soit dans la 1re
  image ou seulement à partir de la 2e. Le 1282 tombe avant le sol (`1.garden.before-ground:1282`) :
  il n'est pas sur le dessin du sol.
- `settled-heal-camera` 3 sur 3 : le lac revient à l'image de la guérison (le cadre ×(1+1e-4)
  pendant une seule image, la 3e) et reste ensuite, alors que le cadre est revenu exactement à sa
  valeur.
- `settled-heal-uniforms` 0 sur 3 (les 19 uniformes de l'eau renvoyés à l'identique : rien),
  `settled-heal-dispose` 0 sur 2 (matières refaites : rien). Dans deux de ces lancements, plus longs
  (~300 s), le lac est revenu tout seul vers 150 à 220 s, sans changement d'ancre ni de zoom.
- Pendant la période sans lac, la scène est dessinée et `uTime` de l'eau change à chaque image : un
  uniforme du fragment qui change ne guérit pas ; la projection qui change, si.

### La lecture retenue, et ce qui reste une hypothèse

Pour un programme dont les uniformes de la caméra (étage des sommets : `projectionMatrix`,
`modelViewMatrix`, `textureMatrix`) ne changent plus de valeur après son premier dessin, le premier
envoi n'a pas d'effet côté GPU, et un renvoi à l'identique est ignoré ; un envoi d'une valeur
différente prend. Seuls les programmes du sol sont dans ce cas : un seul objet chacun, jamais
redessinés pour le reflet avec une autre caméra. Les autres programmes reçoivent une autre
projection à chaque image (celle du reflet, puis celle de l'écran).

**C'est une hypothèse sur le GL du simulateur, pas une preuve.** On ne sait pas pourquoi le premier
envoi se perd, ni si un vrai iPhone le fait. three.js n'a rien de faux ici : il garde la dernière
valeur envoyée et ne la renvoie que si elle change (r187, `WebGLUniforms`), ce que la norme permet.
Il n'y a donc pas de cause à supprimer dans notre code : on contourne. Renvoyer les mêmes valeurs
(vider la mémoire de three.js) ne suffit pas : `settled-heal-uniforms`, 0 sur 3.

### La correction

- **Où** : dans le moteur du jardin, `garden-three.ts` `setOrbit`, qui pose `camera.left/right/
top/bottom` à chaque image. Le moteur tient un petit compte : la sorte de sol montrée et le nombre
  d'images dessinées depuis qu'il a cette sorte (ou depuis sa construction, donc depuis le contexte
  GL : un nouveau contexte refait le moteur). Il ne sait pas seul qu'une image est dessinée : la
  surface de l'accueil le lui dit (`frameDrawn()`, après chaque image vraiment donnée au GL). Pourquoi
  pas compter les appels à `setOrbit` : la surface l'appelle aussi pour des images qui ne partent pas
  (tampon vide, première image retenue par le contrôle) ; le cheveu reste dû jusqu'à une image
  dessinée avec lui.
- **Quand** : pendant une image, la 2e image dessinée de chaque contexte GL, et la 2e image dessinée
  depuis que le sol a changé de sorte (`setGround` : `none`, `bare`, `dry`, `lake`), donc l'image qui
  suit le premier dessin de l'eau ou de la terre en cours de séance (l'eau qui arrive après la
  première page, le jardin qui sèche). L'image suivante reprend le cadre exact : three.js renvoie
  alors la valeur d'origine, différente de celle du cheveu, puis plus rien. La même sorte redite
  n'est pas un changement.
- **De combien** : ×(1 + `GARDEN_3D.cameraHair`), 1e-4, la valeur éprouvée par
  `settled-heal-camera` (la même constante que `groundCheck.healNudge`, test). Mesuré : un bord
  bouge de 0,13 à 0,19 pixel sur les cadres de l'accueil (tampon de 1206 × 2622, zoom 1 à 2,5),
  0,4 au plus ailleurs, pendant une image : invisible.
- **Coût** : aucun appel GL de plus hors de ces images ; une comparaison et un compte par image. Aux
  deux images du cheveu, three.js renvoie la projection (et la matrice du reflet) aux programmes
  dessinés : quelques dizaines d'envois de 16 nombres.
- **Ce qui ne change pas** : l'orbite, l'ancre, le zoom ; les points rendus à l'interface (les
  ancres des bulles sont calculées depuis l'orbite par `projectGardenPoint`, jamais lues sur la
  caméra : test, la bulle n'est pas redite à l'image du cheveu) ; les oiseaux (ils lisent
  l'orientation de la caméra, pas son cadre) ; le sol à plat du filet D159 (il lit le contrôleur) ;
  le portrait (il ne dit jamais `frameDrawn` : jamais de cheveu).

### Ce qu'elle ne fait pas

- Elle ne supprime pas la cause (inconnue, dans le GL du simulateur). Si la perte touchait aussi un
  envoi d'une autre image que la première d'un programme, le cheveu ne la verrait pas.
- Elle ne couvre que le sol. Un autre programme qui n'aurait qu'un objet et une seule caméra
  pourrait avoir le même défaut ; aucun n'a été vu.
- Le filet D159 (le sol à plat sous la 3D) reste : il couvre ce que le cheveu ne couvrirait pas.

### La preuve dans le contrôle (version du contrôle seulement)

- **Variante `settled-first-no-nudge`** : le mauvais ordre forcé comme `settled-first`, et le cheveu
  coupé (la surface ne dit pas au moteur que ses images sont dessinées : `CheckFrames.cutsHair`). C'est
  le témoin : on doit y revoir le défaut. `settled-first` garde le mauvais ordre forcé **avec** le
  cheveu de l'appli : on doit y voir le lac dès la première capture 3D. `normal` reste le chemin de
  l'appli, appel pour appel (test sur la vraie surface, le vrai three.js et le faux GL : mêmes
  appels, le cheveu compris).
- **Le journal** : la ligne `events` dit l'image du cheveu, `nudge:2@51.1` (la 2e image du contexte,
  à 51,1 s sur l'horloge de `t0`).
- **Le plan** : les 18 lancements de D158 sortent (leurs tables et les variantes de guérison restent
  dans le code jusqu'au ménage). À leur place, 8 lancements filmés 15 s × 8, en alternance :
  `settled-first`, `settled-first-no-nudge`, `normal`, deux fois, puis `settled-first` et
  `settled-first-no-nudge` (`essai-cheveu-<variante>-<n>.png`, groupe « L'essai du cheveu de la
  caméra (D160) »). Hors des écrans de l'appli : toujours 122. Le film long de
  `ecran-jardin-fr-clair` reste. 130 lignes de plan, 210 noms.
- **La limite du travail** : 210 minutes gardées. 184 mesurées à `6beef785` avec 18 lancements et le
  film long ; 10 lancements de moins, d'environ 2,2 minutes chacun : environ 162 attendues. Seul le
  commentaire de `ios-check.yml` change (aucune commande).
- Rappel : avec `-screenCheckGroundVariant`, le filet D159 n'est pas gardé (le GL seul).

### Le tableau des prédictions du prochain contrôle

Pour chaque lancement : la première capture où le lac 3D est là, et la ligne `events` (`nudge:2@…`
attendu pour `settled-first` et `normal`, absent pour `settled-first-no-nudge`).

| Ce que montrent les films                                                   | Ce qu'on conclut                                                            | Ce qu'on fait ensuite                                                                             |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `settled-first` avec lac 3 sur 3, `settled-first-no-nudge` sans lac 3 sur 3 | **La correction est prouvée sur le simulateur**                             | La garder ; ménage des essais D155 à D158 ; décider du filet D159                                 |
| Les deux avec lac                                                           | Le défaut ne s'est pas montré (le témoin ne le refait pas) : rien de prouvé | Plus de lancements du témoin                                                                      |
| Les deux sans lac, `nudge:2` présent pour `settled-first`                   | Le cheveu à la 2e image ne suffit pas, alors qu'à la 3e il suffisait (D158) | Mettre le cheveu à la 3e image (le premier dessin pas encore pris par le GL à la 2e ?) et refaire |
| `settled-first` sans lac et pas de `nudge:` dans son journal                | Le cheveu n'a pas été fait : un défaut de la chaîne (surface, moteur)       | Lire le journal et le code ; rien de conclu sur le GL                                             |
| `normal` sans lac                                                           | Le cheveu ne couvre pas l'ordre de l'appli                                  | Comparer son journal (`anchor`, `nudge`) à celui des `settled-first`                              |
| Résultats mêlés (une variante tantôt avec, tantôt sans)                     | Le hasard du GL du simulateur domine                                        | Plus de lancements ; ne rien conclure                                                             |

Pour un vrai iPhone, aucune de ces lignes ne prouve rien : son GL n'est pas celui du simulateur.
Le cheveu y coûte une image au cadre décalé de moins d'un cinquième de pixel à l'accueil, invisible.

### Tests (rouges avant, verts après)

- `camera-hair-three.test.ts` (vrai three.js, faux GL qui déclare les uniformes et garde les valeurs
  envoyées) : dans l'ordre « mesuré », la 2e image renvoie `projectionMatrix` et `textureMatrix` à
  l'eau avec une autre valeur, la 3e la valeur d'origine, les suivantes plus rien ; le cadre rendu est
  exactement celui de `frustumOf`, ×(1+1e-4) à l'image du cheveu ; une orbite donnée sans image
  dessinée garde le cheveu dû ; le jardin qui sèche (la terre dessinée à la 4e image) : cheveu à la 5e,
  origine à la 6e ; la même sorte redite : pas de cheveu ; un sol changé avant le cheveu le repousse.
- `garden-surface-hair.test.ts` (la vraie surface de l'accueil, le vrai moteur, le vrai renderer, la
  file d'expo-gl) : l'eau à la 2e et 3e image ; la terre quand le jardin sèche ; les ancres de
  l'interface sans cheveu, dites une fois (ce test-là était déjà vert : il garde ce qui ne doit pas
  changer) ; `normal` égal à l'appli appel pour appel ; `settled-first` avec cheveu ; le témoin sans
  (vu rouge en forçant `cutsHair` à faux).
- `ground-experiment.test.ts` : la liste des variantes, `cutsHair` pour le seul témoin, `nudge:<image>`
  au journal pour une image dessinée seulement.
- `tools/ci/test_screens.py` : le plan (8 lancements, 14 colonnes, 122 écrans de l'appli, 210 noms),
  la publication de l'essai avec sa ligne `events`.
- **Les tests d'empreinte existants n'ont pas changé**, contrairement à ce qu'on attendait : ils
  dessinent par `three.setOrbit` et `drawFrame` sans dire `frameDrawn` (ce que seule la surface fait),
  donc sans cheveu. Ceux de D158 (`ground-first-frame-three.test.ts`) décrivent désormais three.js
  seul, ce que faisait l'appli avant D160 (dit en tête du fichier). Le test qui compare `normal` à
  l'appli passe donc par la vraie surface.

### Pas vérifié ici

Rien n'a tourné sur un simulateur ni sur un iPhone, ni le flux sur GitHub. Que le lac revienne
avec le cheveu à la 2e image (D158 l'a vu à la 3e) ; que le témoin refasse le défaut ; que
162 minutes suffisent. Aucun écart de design (rien d'interface ne change).

## D161 — Le cheveu de la caméra : dès la 2e image, et pour de bon

Une retouche de la petite correction de D160 dans l'appli, et un essai dans le contrôle iOS pour la
prouver.

### Ce qu'a montré le contrôle de `d337e2a1` (D160)

122 écrans sur 122, chasse au plantage OK. Lus sur les films et les lignes `frames` et `events` :

- `settled-first` (le mauvais ordre forcé, avec le cheveu) : lac revenu 1 fois sur 3. Le film long
  de `ecran-jardin-fr-clair` (ordre mesuré de lui-même, avec le cheveu) : lac 3D dès la première
  capture 3D. Donc 2 sur 4.
- `settled-first-no-nudge` (le témoin, sans cheveu) : sans lac 3 fois sur 3. `normal` : lac 2 sur 2
  (la 1re image part avec le cadre non mesuré 1.850/0.538, la 2e avec 1.455/0.520).
- **Le cheveu tombait-il à la 3e image ? Non, il était bien dans la 2e.** Le contrôle compte lui-même
  ses images (`nudge:2`). C'est l'heure écrite au journal qui trompait : `nudge:` était noté à la fin
  de la composition de l'image, après ses lectures d'erreurs du GL. Dans les trois premières images
  d'un contexte (`watchedFrames`), ces lectures (`getError`) attendent que le fil GL ait exécuté
  tout ce qui précède : la 2e image entière, une dizaine de secondes au simulateur. L'heure notée est
  donc celle où la 3e image se compose (`t` de la 3e). Reproduit dans un test (un fil GL de 13 s par
  image : `t=0.0,13.0,26.0` et `nudge:2@26.0`). L'idée « la 1re image, mise en file à part, ne dit
  pas `frameDrawn` » ne tient pas : `drawNow` dit `frameDrawn` avant de mettre la 1re image en file
  (`confirmFirstFrame`) ; test sur la vraie surface (il était déjà vert sur `d337e2a1`).
- Conséquence : les « +13,4 s et +18,7 s après `first-shown` » des deux échecs mesurent le temps du
  fil GL pour dessiner la 2e image (elle part juste après `first-shown`), pas un retard du cheveu.
  Pour `settled-heal-camera` (D158), `heal:camera@` est noté au début de la 3e image, donc au même
  instant à peu près. Ce qui distingue vraiment les deux essais : à D158, le cadre a changé à la 3e
  image (3 sur 3) ; à D160, à la 2e puis de nouveau à la 3e (retour à la valeur exacte), 1 sur 3.

### Ce qui change dans l'appli

- **Où** : `garden-three.ts` (`setOrbit`, `frameDrawn`, `setGround`). La surface n'a pas changé.
- **Quoi** : la 1re image dessinée d'un contexte GL a le cadre exact ; dès la 2e, le cadre est
  ×(1 + `GARDEN_3D.cameraHair`) **et le reste** (plus de retour à la 3e image). À chaque vrai
  changement de sorte de sol (`setGround` : `none`, `bare`, `dry`, `lake`), l'image qui suit le
  premier dessin du nouveau sol retourne le cheveu (porté → retiré, retiré → porté), et ça reste
  jusqu'au changement suivant. La même sorte redite ne change rien ; deux changements avant une image
  dessinée retournent le cheveu une seule fois.
- **Pourquoi** : imiter le seul cas toujours bon (22 lancements sur 22 depuis D157) : l'accueil
  mesuré après la 1re image. Là, le cadre change une seule fois, tout de suite (à la 2e image), et
  garde sa nouvelle valeur. D160 le changeait deux fois.
- **Ce que ça coûte** : moins qu'avant. Les programmes reçoivent une autre projection à la 2e image,
  puis plus rien (D160 en renvoyait aussi une à la 3e). Le cadre est plus large d'un dix-millième en
  permanence : un bord bouge de 0,13 à 0,19 pixel à l'accueil (0,4 au plus ailleurs), invisible ; dit
  dans `config.ts`. Aucun coût par image hors d'une comparaison.
- **Ce qui ne change pas** : les ancres dites à l'interface sont calculées depuis l'orbite, sans le
  cheveu (test existant, toujours vert) ; le portrait ne dit jamais `frameDrawn` : jamais de cheveu ;
  le filet D159.

### Ce qui reste une hypothèse

Tout se passe au GL du simulateur : rien n'est prouvé sur un vrai iPhone. Que le retour à la valeur
exacte à la 3e image soit ce qui a fait échouer D160 n'est pas prouvé non plus : sept lancements,
c'est peu. **Le filet D159 (le sol à plat sous la 3D) reste la garantie pour l'utilisateur.**

### L'essai (version du contrôle seulement)

- **Trois variantes de plus** de `-screenCheckGroundVariant`, qui coupent le cheveu de l'appli
  (`cutsHair`) et portent le leur (le cadre ×(1+1e-4) pendant la passe du jardin) :
  `settled-hair-once-2` (à la 2e image seulement, retiré à la 3e : ce que l'appli faisait à D160),
  `settled-hair-once-3` (à la 3e seulement, retiré à la 4e : ce que faisait `settled-heal-camera` à
  D158), `settled-hair-window` (une image sur deux, les images paires de la 2e à la 40e : le cadre
  change de valeur à chaque image ; au rythme du simulateur, 10 à 15 images tiennent dans le film de
  120 s, donc tout le film). Toutes forcent le mauvais ordre comme `settled-first`.
- **Le relevé** : la ligne `frames` dit le cheveu image par image (`hair=0111…`, celui de l'appli ou
  de la variante). La ligne `events` dit chaque image où le cadre de la caméra change de valeur
  (`frame:2@50.1`), datée quand l'image est composée (la même heure que son `t`), dix au plus par
  contexte, puis un compte (`frame-more:30`). `nudge:` n'existe plus.
- **Le plan** : les 8 lancements de D160 sortent (leurs tables restent jusqu'au ménage). À leur
  place, 14 lancements filmés 15 s × 8, en alternance : deux tours de `settled-first`,
  `settled-hair-once-2`, `settled-hair-once-3`, `settled-hair-window`, `settled-first-no-nudge`, puis
  `settled-first`, `settled-hair-once-2`, `settled-hair-window`, `settled-first`. Cela fait ×4, ×3,
  ×2, ×3, ×2 (`essai-cheveu2-<variante>-<n>.png`, groupe « L'essai du cheveu, deuxième tour
  (D161) »). Hors des écrans de l'appli : toujours 122 ; 136 lignes de plan, 264 noms. Le film long
  reste.
- **La limite du travail** : 210 minutes gardées. 163 mesurées à `d337e2a1` avec 8 lancements et le
  film long ; 6 lancements de plus d'environ 2,2 minutes : environ 176 attendues. Seul le
  commentaire de `ios-check.yml` change.
- Rappel : avec `-screenCheckGroundVariant`, le filet D159 n'est pas gardé (inchangé).

### Le tableau des prédictions

Pour chaque lancement : la première capture où le lac 3D est là ; `hair=` et les `frame:` du
journal. Attendu : `settled-first` `hair=0111…` et `frame:2` seul ; `settled-hair-once-2`
`hair=0100…`, `frame:2,frame:3` ; `settled-hair-once-3` `hair=0010…`, `frame:3,frame:4` ;
`settled-hair-window` `hair=010101…`, `frame:2` à `frame:11` puis `frame-more` ; le témoin
`hair=000…`, aucun `frame:`. « Plein » : le lac dès la première capture 3D à chaque lancement de la
variante (4 sur 4, 3 sur 3, 2 sur 2, 3 sur 3).

| Ce que montrent les films                                                  | Ce qu'on conclut                                                                   | La façon qui devient celle de l'appli                                                                                                       |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Le témoin a le lac                                                         | Le défaut ne s'est pas montré : rien de conclu sur ce tour                         | Aucune nouvelle ; plus de lancements du témoin                                                                                              |
| `settled-first` plein (4 sur 4), le témoin sans lac                        | Un seul changement de cadre, tout de suite et durable, suffit au simulateur        | Celle de D161, gardée ; ménage des essais D155 à D161 ; le filet D159 reste tant qu'un iPhone n'a rien dit                                  |
| `settled-first` pas plein, `settled-hair-once-3` plein, `once-2` pas plein | Le changement doit venir à la 3e image (le 1er dessin pas encore pris par le GL ?) | Le cheveu porté dès la 3e image, pour de bon ; un tour de contrôle pour le vérifier                                                         |
| `settled-first` pas plein, `settled-hair-window` plein                     | Un seul changement ne suffit pas toujours ; plusieurs, oui                         | Le cheveu une image sur deux pendant les 40 premières images d'un contexte (une projection renvoyée par image pendant ce temps), puis porté |
| `settled-hair-once-2` plein, `settled-first` pas plein                     | Contredit D160 (1 sur 3) : le hasard domine                                        | Aucune ; plus de lancements                                                                                                                 |
| Plusieurs pleines                                                          | Plusieurs façons marchent                                                          | La plus simple : celle de l'appli si elle en est, sinon `once-3`, sinon `window`                                                            |
| Aucune pleine                                                              | Le cheveu n'est pas un remède sûr                                                  | Aucune : on garde le filet D159, on retire le cheveu de l'appli et on arrête de chercher de ce côté                                         |

Pour un vrai iPhone, aucune ligne ne prouve rien : son GL n'est pas celui du simulateur.

### Tests (rouges avant, verts après)

- `camera-hair-three.test.ts` (vrai three.js, faux GL qui déclare les uniformes) : dans l'ordre
  mesuré, la 2e image envoie à l'eau une `projectionMatrix` et une `textureMatrix` d'une autre
  valeur, les suivantes plus rien ; le cadre exact à la 1re image, ×(1+1e-4) ensuite et pour de bon ;
  une orbite sans image dessinée ne compte pas ; le jardin qui sèche (le cheveu retiré après le
  premier dessin de la terre, une projection de plus à la terre, puis rien) ; le retour du lac le
  remet ; la même sorte redite, deux changements d'un coup, un changement avant le cheveu.
- `garden-surface-hair.test.ts` (la vraie surface, avec la file d'expo-gl) : la même chose sur le
  chemin de l'appli ; la 1re image passée par la file compte (vert sur `d337e2a1` aussi : il dit
  pourquoi l'idée de la file est fausse) ; les ancres sans cheveu ; `normal` égal à l'appli appel pour
  appel ; ce que chaque variante envoie à l'eau (`once-2` : 1re, 2e, 3e images ; `once-3` : 1re, 3e,
  4e ; `window` : chaque image ; le témoin : la 1re seule).
- `ground-experiment.test.ts` : les variantes, `cutsHair`, `hair=`, `frame:` daté à la composition
  (avec un fil GL de 13 s), la fenêtre et son compte, les autres variantes sans cheveu à elles.
- `tools/ci/test_screens.py` : le plan (14 lancements, 14 colonnes, 122 écrans de l'appli, 264 noms),
  la publication de l'essai.

### Pas vérifié ici

Rien n'a tourné sur un simulateur ni sur un iPhone, ni le flux sur GitHub (seul son commentaire
change). Que le lac revienne avec le cheveu porté pour de bon ; que le témoin refasse le défaut ; que
176 minutes environ suffisent. Aucun écart de design (rien d'interface ne change).

### Résultat du contrôle (15 décembre 2026)

Contrôle iOS de `ca87902e`, run 49378131512 (3e essai : les deux premiers annulés par GitHub faute
de machine Mac, sans rien exécuter), fini le 15 décembre 2026 à 02:30 UTC. 122 images sur 122,
chasse au plantage `VERDICT: OK`.

Les 14 lancements `essai-cheveu2-*` (mauvais ordre forcé, GL seul), lus sur les films (une image
toutes les 15 s) et la photo finale, et sur les lignes `frames` (`hair=`) :

| Façon                                              | `hair=`    | Lac 3D à la fin | Remarque                                                                                  |
| -------------------------------------------------- | ---------- | --------------- | ----------------------------------------------------------------------------------------- |
| `settled-first` (l'appli : dès la 2e image, gardé) | `0111111…` | 4 sur 4         | dans 2 films, la 1re image 3D (sans cheveu) est prise sans lac ; lac dès l'image suivante |
| `settled-hair-once-2` (une image, la 2e)           | `0100000…` | 1 sur 3         | comme D160 (1 sur 3)                                                                      |
| `settled-hair-once-3` (une image, la 3e)           | `0010000…` | 2 sur 2         |                                                                                           |
| `settled-hair-window` (une image sur deux)         | `0101010…` | 3 sur 3         |                                                                                           |
| `settled-first-no-nudge` (témoin)                  | `0000000…` | 0 sur 2         | le défaut se reproduit                                                                    |

Ligne du tableau de D161 : « Plusieurs pleines » → la plus simple, celle de l'appli. La façon de
D161 est gardée ; le filet D159 reste ; on arrête de chercher de ce côté. Avec les tours
précédents, « un changement de cadre à la 2e image, qui reste » : 26 lancements sur 26.

La première image 3D reste sans lac par construction (le cheveu ne peut venir qu'à la 2e image) :
dans l'appli elle est couverte par le sol 2D gardé dessous (D159) et par le fondu de la révélation.

Les écrans de l'accueil (jardin mûr clair, sombre, nuit, en, ar, objectif ; à sec ; jeunes
jardins ; première eau ; intro 01 à 05) : un sol partout, pas de trou.

Preuve vocale : suivi 14 mots sur 52 (22 sur 52 au contrôle de `d337e2a1`), reconnaissance 2 sur 5
(inchangée). Le Mac de ce contrôle était plus lent (étalon : 5 s de silence lues en 6120 ms, contre
3957 ms) ; aucun fichier de la voix n'a changé entre les deux commits (`git diff --stat`). Non
prouvé autrement.

Reste à faire : ménage du code d'essai D155 à D161 ; limite « First screen » à ramener vers 185 min.

## D162 — Le jardin d'un proche : toujours le sien, en 3D, qui tourne au doigt

Signalement du propriétaire (14 décembre 2026, TestFlight 148) : chez un proche qui en est à son
deuxième jardin, « je dois voir son deuxième jardin et je dois pouvoir le pivoter et le tourner.
C'est pas je vois son premier jardin et que c'est une photo statique. » Ses règles : le profil
montre aux autres le jardin en cours ; on visite et on fait tourner en 3D le jardin des proches ;
chaque niveau a son jardin (D46).

### La cause (établie, skill `systematic-debugging`)

1. **Le premier jardin à la place du bon, par construction.** `useGardenArt` rendait l'art du
   niveau 1 (avec une teinte) tant que le paquet du niveau n'était pas installé, et pour de bon s'il
   échouait. Le paquet du niveau 3 pèse 37 Mo (783 fichiers) ; il est téléchargé, vérifié, puis
   dépaqueté. Pendant tout ce temps, la page du proche montrait le jardin 3D du niveau 1. Photos du
   contrôle (`ecran-proche-jardin-fr-clair`, 4 décembre et `d337e2a1`) : Mostapha, niveau 3, avec la
   cour à fontaine. Sur la même page, les badges du proche demandaient en même temps les paquets
   de leurs niveaux (deux ou trois paquets à la fois sur le réseau).
2. **Le jardin d'un proche ne recevait aucun doigt, quel que soit le niveau.** Depuis D94
   (`71a592ba`), le calque du jardin est dans une vue `pointerEvents="none"`, sous le titre et une
   vue vide qui le couvrent. Sur iOS (React Native 0.88, Fabric), une telle vue met
   `userInteractionEnabled` à NON et son `hitTest` rend `nil` (`RCTViewComponentView.mm`) ; les
   gestes de react-native-gesture-handler sont des `UIGestureRecognizer` posés sur la vue du jardin
   (`RNGestureHandler.mm › bindToView`) : aucun toucher ne les atteint. D'où « photo statique ».
   Le contrôle ne le voyait pas : sa chasse au plantage tourne le jardin par son contrôleur
   (poignée `garden-controller`), jamais par un doigt.
3. **Pas prouvé** : que le dépaquetage gèle le fil JavaScript. Chaque écriture d'expo-file-system 58
   est un appel natif asynchrone : le fil reprend la main entre deux fichiers. Mesuré ici, sous Node :
   783 écritures en 0,23 s, SHA-256 du paquet en 0,17 s, téléchargement en 3,1 s ; sur un iPhone,
   pas mesuré. Le dépaquetage passe quand même par lots (ci-dessous).

### Ce qui change

- **Le modèle 3D seul** de chaque niveau (`level-N.glb`, 4 à 6 Mo, les mêmes octets que le
  `garden.glb` du paquet) est publié à côté des paquets, avec taille et SHA-256 dans le manifeste
  (`levels.N.model`, écrit par `tools/garden-3d/pack.mjs`, que `--verify` contrôle aussi).
  `loadGardenModelFiles` : le modèle du paquet s'il est installé, sinon le modèle seul (téléchargé,
  vérifié, gardé sous son SHA-256), sinon le paquet entier. Un seul téléchargement à la fois ; un
  modèle avant les paquets qui attendent (`download-queue.ts`).
- **`useGardenArt` ne rend plus jamais un autre jardin** : `ready` (son art ; `hasPictures` faux
  quand seul son modèle est là), `loading` (pas d'art), `unavailable` (pas d'art, `retry`). Ce que
  demande chaque écran : `model` (page d'un proche, visionneuse), `both` (accueil, profil : la 3D
  d'abord, les images ensuite), `pictures` (vignettes, widget), `pictures-on-device` (cartes de la
  liste : rien n'est téléchargé). La 3D ne se relit pas quand les images arrivent après son modèle
  (`GardenArt.modelKey`).
- **L'attente et l'échec** (`GardenWaiting`, habitudes de D88) : l'indicateur d'activité du système
  et « Le jardin de Mostapha arrive » / « Ton jardin arrive » ; « Jardin pas encore téléchargé »,
  « Pour le télécharger une première fois, il faut une connexion. Vérifie-la, puis réessaie. » et
  « Réessayer ». Sur la page d'un proche, la visionneuse, l'accueil, le profil ; dans une vignette,
  la silhouette du terrain avec l'indicateur ; le widget n'a pas d'image de jardin tant qu'il attend.
- **Le jardin d'un proche tourne au doigt** : le calque laisse passer les touchers (`box-none`), le
  titre et la vue vide au-dessus aussi (`none`) ; un glissé de côté tourne, un pincement zoome, un
  glissé vertical fait défiler la page (`ownsVerticalDrag: false`, gestures.md › Best practices).
- **Dépaquetage** par lots de 8 fichiers avec une pause entre eux, repris là où il s'était arrêté
  (le paquet vérifié reste dans le cache jusqu'au dernier fichier ; `progress.json`).
- **À l'avance**, une fois par niveau, modèles seulement : ceux des proches dès que la liste est
  connue ; celui du niveau suivant à partir du hizb 50 (`FETCH_NEXT_GARDEN_FROM_HIZB`).
- **Les cartes de la liste** : le jardin du niveau du proche si ses images sont sur le téléphone,
  sinon la silhouette du terrain (écart 575). P3 proposé, pas fait (ci-dessous).
- La teinte provisoire (`placeholderTint`, `useGardenTint`) n'est plus lue ; laissée en place
  jusqu'à accord pour la retirer.
- **Le contrôle iOS** : la page d'un proche dit son repos (`friend-rest`, `friend-garden-rest`) une
  fois le jardin du niveau 3 dessiné en 3D, attente 180 s ; une seconde photo
  (`ecran-proche-jardin-tourne-*`, `-screenCheckPage 2`) le montre tourné d'un huitième de tour,
  par le même `turnBy` que VoiceOver. La ligne `friend-garden level=… art=… art-ready=… page-open=…`
  va dans `screen-notes.txt` et dans le README des photos. 124 écrans de l'appli (122 avant).

### P3 chiffré (pas fait)

Les images de fond et d'eau d'un niveau, réduites à 390 points de large (WebP 80, mesuré sur un
échantillon d'un huitième du niveau 3) : fonds 3,8 Mo, eaux 1,8 Mo, 5,6 Mo par niveau, 34 Mo les six.
Trop pour l'appli. Un jeu plus petit (une image par hizb, feuillage plein, eau comprise : 61 images,
environ 0,9 Mo par niveau, 5,5 Mo les six) tiendrait dans l'appli ou se téléchargerait avec le modèle.

### Pas vérifié

Rien n'a tourné sur un iPhone ni sur le simulateur : que le doigt tourne bien le jardin (la cause est
lue dans le code de React Native, pas observée) ; la durée réelle du téléchargement et du dépaquetage
sur un téléphone ; l'aspect de l'attente sous le ciel. Les fichiers `level-N.glb` ne sont pas encore
en ligne : sans eux, l'appli prend le paquet entier (plus lent, même jardin).

_Changerait si_ le propriétaire préfère que la liste télécharge les images des proches, ou valide P3.

### Résultat du contrôle (15 décembre 2026)

Contrôle iOS de `f2afa33d` (run 49463710226, 176 min) : 124 images sur 124, chasse au plantage
`VERDICT: OK`. Les photos `ecran-proche-jardin-fr-{clair,sombre}` montrent le jardin du niveau 3
de Mostapha (le verger au bord de l'eau) dessiné en 3D, et `ecran-proche-jardin-tourne-*` le même
jardin tourné d'un huitième de tour. Lignes du contrôle : `friend-garden level=3 art=model`,
modèle prêt en 306 à 408 ms, page au repos après 92 à 168 s (le GL du simulateur). Les cartes de
la liste montraient la silhouette du terrain, comme prévu avant D163.

Non prouvé par le contrôle : que le doigt tourne le jardin (le contrôle le tourne par la poignée) ;
c'est à confirmer sur un iPhone.

Preuve vocale : suivi 22 mots sur 52, étalon 4609 ms. Le 14 sur 52 du contrôle de `ca87902e`
(étalon 6120 ms) tenait donc à la lenteur du Mac de ce contrôle-là.

## D163 — Les vignettes des jardins 2 à 7 livrées avec l'appli

Décision du coordinateur (15 décembre 2026), suite de D162 (P3) : le propriétaire ne doit jamais
voir une liste de proches faite de silhouettes. Un petit jeu d'images par niveau 2 à 7 est livré
avec l'appli, pour les cartes des proches et pour toutes les vignettes (`GardenThumb` : badges,
« Mes jardins », profil, célébration). Plus aucun paquet entier n'est téléchargé pour une carte,
un badge ou la page d'un proche ; les paquets ne servent plus qu'au jardin du propriétaire
(image fixe de l'accueil et du profil, widget). Le niveau 1 ne change pas ; un proche qui cache
son niveau garde le premier jardin (D46).

### Ce qui est livré, et pourquoi ce choix

- **Le bon niveau, puis le bon état, puis l'étape approchée.** Pour chaque étape échantillonnée :
  les quatre états du feuillage (plein, terne, à moitié nu, nu) et les deux eaux (qui dort, qui
  coule), posées sur l'image sèche comme dans le jeu complet. Un proche qui a soif se voit donc sur
  sa carte comme au niveau 1. L'eau du feuillage plein sert aux quatre feuillages : elles diffèrent
  d'environ 1 % par canal (mesuré sur le niveau 3, hizb 12 et 40).
- **13 étapes** (hizb terminés) : 0, 1, 2, 4, 8, 14, 22, 27, 32, 38, 45, 52, 60. Serrées au début
  (l'eau, le premier arbre, le premier parterre, le dallage changent le jardin d'un coup d'œil),
  puis plus larges ; l'appli prend la plus proche (la plus basse à égalité), jamais la terre nue
  pour un jardin qui a son eau ; 4 hizb d’écart au plus. Un hizb sur quatre (18 étapes) aurait
  pesé environ 8,8 Mo (estimé : 0,49 Mo par étape pour les six niveaux).
- **500 pixels de large**, WebP qualité 72. Tailles affichées mesurées dans le code : carte d'un
  proche 250 points (750 pixels à @3x), ligne d'un proche 60 points, badge 71 points (fenêtre de
  60 % d'un badge de 92 points, image à 128 %), « Mes jardins » 172 et 230 points, profil un tiers
  d'écran, célébration 64 points. 500 pixels font @2x sur la carte (écart 577). Le jardin du
  propriétaire en grand (« Mes jardins », profil, feuille d'un hizb fini) prend les images de son
  paquet quand elles sont sur le téléphone (`prefersPack`).
- **Poids ajouté à l'appli : 6 356 928 octets** (456 images) : niveau 2 1 006 766, niveau 3
  1 188 636, niveau 4 1 174 726, niveau 5 1 074 958, niveau 6 1 082 016, niveau 7 829 826. Premier
  essai à 10 étapes : 4 604 748 octets.

### Fabrication

`python3 -I tools/garden-pictures/garden-thumbs.py` lit les réglages de
`src/features/gardens/garden-thumbs-config.json`, prend chaque paquet dans `dist/garden-art` ou le
télécharge depuis le manifeste (un à la fois, vérifié par sa taille et son SHA-256, supprimé
après usage), écrit `assets/images/garden/thumbs/level-N/` et
`src/features/gardens/garden-thumbs.generated.ts` (un `require` par image). `--verify` (sans
Pillow) échoue si une image manque. Le test `thumbnail-art.test.ts` échoue aussi si une image
manque pour un niveau, un état ou une étape (vérifié en retirant une image).

### Le reste

- `useGardenArt` : nouveau besoin `thumbnail` (immédiat, rien de chargé) ; avec le modèle seul, il
  donne aussi `pictureArt`, les vignettes du niveau.
- **Partager depuis « Contempler »** pendant que les images d'un nouveau niveau arrivent : l'image
  partagée prend les vignettes du niveau (le bon jardin, à l'étape la plus proche), jamais un jardin
  vide. Pas de test du branchement dans l'accueil (le crochet est testé).
- La ligne du contrôle `friend-garden …` dit aussi `packs-started=N` : les paquets entiers que la
  page a fait télécharger (0 attendu).
- **Licences** : mêmes œuvres que les paquets (Quaternius et Kenney CC0, objets Higgsfield).
  `assets/images/garden/thumbs/NOTICE.txt` dit leur provenance ; `assets/models/garden/NOTICE.txt`
  dit que des images des niveaux 2 à 7 sont dans l'appli (les vignettes et les jardins à venir de
  `mist/`). Le bloc public (« The pictures of the garden are drawn from the 3D garden ») les couvre
  déjà ; `compliance/THIRD_PARTY_NOTICES.md` ne note que les exceptions et les attributions
  obligatoires : rien à y ajouter pour du CC0.
- La teinte provisoire morte (`placeholderTint`, `use-garden-tint.ts`) reste, en attendant le
  propriétaire.

### Pas vérifié

Rien n'a tourné sur un iPhone ni sur le simulateur : la netteté des vignettes à @2x sur une carte,
l'aspect de l'eau partagée entre les feuillages. Le contrôle iOS devrait montrer, sur la photo
« proches », le jardin du niveau 3 sur la carte de Mostapha et celui du niveau 4, mourant de soif
(nu, sans eau), sur celle de Sarah.

_Changerait si_ le propriétaire trouve les vignettes trop floues sur les cartes (750 pixels :
environ 1,75 fois le poids) ou veut l'étape exacte.

### Résultat du contrôle (15 décembre 2026, `594db96c`)

Contrôle iOS de `594db96c` (run 49492710806, 157 min pour 143 attendues, limite 185), fini le
15 décembre 2026 à 10:34 UTC : 124 images sur 124 (149 avec les films et le garde-fou), chasse au
plantage `VERDICT: OK`.

`ecran-proches-fr-{clair,sombre}` montrent sur la carte de Mostapha le jardin du niveau 3
et sur celle de Sarah le jardin du niveau 4 desséché ; plus de silhouette. « Mes jardins » et le
profil montrent le bon jardin. Page d'un proche : `friend-garden level=3 art=model … packs-started=0`.

Preuve vocale : suivi 14 mots sur 52 (étalon 4788 ms), reconnaissance 2 sur 5. Sur quatre
contrôles sans changement du code de la voix : 22 (3957 ms), 14 (6120 ms), 22 (4609 ms), 14
(4788 ms). L'écart vient d'un seul enregistrement (faraj-27 : 9 mots sur 13 ou 1 sur 13) ; la
vitesse du Mac ne l'explique donc pas seule. Cause inconnue, à chercher à part.

## D164 — Ménage : le code des essais du lac est retiré, un seul garde-fou reste

Les essais de D155 à D161 ont trouvé la cause (le cadre de la caméra mesuré avant la première image)
et la correction est dans l'appli (D160, D161 : le cheveu, 26 lancements sur 26). Leur code ne sert
plus : il alourdissait l'appli du contrôle et le contrôle lui-même (175 minutes). Rien de ce que fait
l'appli ne change.

### Ce qui est retiré

- **Dans l'appli du contrôle** : les vingt et une variantes d'image de `ground-experiment.ts` (le
  fichier est supprimé), l'argument `-screenCheckGroundVariant`, les lignes `frames …` et `events …`,
  le journal de l'accueil (`noteCheck`, `cutsHair`…), la lecture des erreurs du GL à chaque étape des
  premières images, la passe du reflet « imbriquée » nommée et ses accès (`LakeView.reflection`,
  `redrawn`, `setNested`, `drawNow`, `target`), les repères de `config.ts` qui ne servaient qu'aux
  variantes (`healFrame`, `healNudge`, `watchedFrames`…). `garden-renderer.ts` est revenu à sa
  forme de D152.
- **Dans le contrôle iOS** : les tables et les fonctions de `essai-sol-*` (D155), `water_trial`
  (D157), `first_frame_trial` (D158), `hair_trial` (D160), `hair2_trial` (D161, quatorze lancements
  `essai-cheveu2-*`), la copie des lignes `frames` et `events`, leur lecture dans
  `publish-screens.py`. Les champs de la ligne sur le sol qui ne servaient qu'aux essais (`variant=`,
  `since=`, `last-frame=`, `programs=`, `calls=`, `gl-steps=`) ne sont plus écrits.
- **Dans les tests** : `ground-experiment.test.ts`, `ground-experiment-three.test.ts`,
  `ground-first-frame-three.test.ts` (ce que three.js fait sans cheveu : l'essai D158, couvert par
  `camera-hair-three.test.ts`), `three-reset-state.test.ts` (la sonde de D155 sur three.js), et les
  parties des autres fichiers qui ne portaient que sur ces variantes.

### Ce qui est gardé

- **Le comportement de l'appli** : le cheveu de D161 (`GARDEN_3D.cameraHair`, `setOrbit`,
  `frameDrawn`), le filet de D159 (`keepsFlatGround`, `ground-follow.ts`, `useGroundGlide`) et le
  chemin de dessin. Les tests du cheveu (`camera-hair-three.test.ts`, `garden-surface-hair.test.ts`)
  et du filet restent, ceux du cheveu sans leurs variantes. Le contrôle dessine désormais l'accueil
  par le même code que l'appli (`engine.drawFrame`), sans chemin à part.
- **Un seul garde-fou pour D161** : `garde-cheveu-jardin-fr-clair`, un lancement filmé (15 s × 8) de
  l'accueil du jardin mûr dans le cas provoqué de `settled-first` : `-screenCheckHairGuard 1`. La
  première image du contexte GL est retenue (`src/features/screen-check/hair-guard.ts`) jusqu'à ce
  que le cadre de l'accueil n'ait plus bougé depuis 5 s, et le sol plat 2D n'est pas gardé. La seule
  exception dans l'appli est une option de la surface, `holdsFirstFrame`, donnée par le seul
  contrôle, et deux lignes dans `drawNow` ; un test montre que, une fois la première image lâchée,
  les appels GL sont ceux de l'appli. Le README des photos dit en une phrase ce qu'on y regarde : le
  lac 3D doit être là à la fin. Il ne compte pas dans les 124 écrans attendus (préfixe `garde-`).
- Le film long de l'ouverture (D156, `15x16`), la ligne sur le sol à chaque photo (D153, allégée :
  sol attendu, sol de la scène, images, erreurs du GL), tout ce que D162 et D163 ont ajouté
  (`friend-rest`, `friend-garden-rest`, la ligne `friend-garden … packs-started=…`, la photo
  `proche-jardin-tourne`). Les décisions D155 à D161 restent telles quelles.

### La durée

Le dernier contrôle complet (`ca87902e`) a pris 175 minutes avec les quatorze lancements de D161
(environ 2,5 minutes chacun, tenus par leur film de 120 s). On en retire treize et on garde le
garde-fou : environ 143 minutes attendues. Le temps permis de l'étape « First screen » passe de 210
à 185 minutes (une marge d'environ 40 minutes pour un Mac plus lent).

### Pas vérifié

Rien n'a tourné sur un iPhone, sur le simulateur ni sur GitHub : le contrôle de cette version n'a pas
encore eu lieu. L'étape « Open the app on each screen… » a été jouée ici avec de fausses commandes
`xcrun`, `simctl` et `sips` ; elle n'a pas été jouée sur un Mac.

_Changerait si_ le garde-fou montre un lac absent à la fin : la correction de D161 ne tient plus, et
il faut rouvrir D160 et D161 plutôt que remettre les variantes.

### Résultat du contrôle (15 décembre 2026, `594db96c`)

Contrôle iOS de `594db96c` (run 49492710806, 157 min pour 143 attendues, limite 185), fini le
15 décembre 2026 à 10:34 UTC : 124 images sur 124 (149 avec les films et le garde-fou), chasse au
plantage `VERDICT: OK`.

La photo `garde-cheveu-jardin-fr-clair` et les images de son film à partir de 60 s montrent
le jardin en 3D avec son lac et le reflet de l'île, alors que le sol 2D est retiré dans ce
lancement. NON prouvé : que la première image y a bien été retenue (le cas provoqué) ; ce
lancement n'a pas de ligne du sol (« no ground line », comme `ecran-jardin-fr-clair` et d'autres
écrans, déjà avant le ménage). À faire : une ligne du garde-fou qui dise la retenue (durée) et le
sol dessiné, et comprendre pourquoi la ligne du sol manque sur certains écrans de l'accueil.

## D165 — Le lit du lac : le sol sans eau de l'accueil

Le 14 décembre 2026, le propriétaire a signalé, capture de son iPhone à l'appui : « Regarde la
différence de couleur. Hop, d'un coup c'est gris foncé. On est d'accord, c'est moche. » Sans eau
(jeune jardin, jardin assoiffé), la terre était la nuit un aplat gris plus clair que le ciel, la
barre du bas virait au marron, le jardin flottait, le texte du bas se lisait mal et le halo de la
lune était coupé par le sol. Le 15 décembre, il a validé la direction A de la maquette « sol-nuit »
(« Oui, construis-la ») : **quand l'eau n'est pas là, on voit le fond du lac**. Branche
`work/sol-lit`.

### Ce qui est construit

- **Une seule description du lit** (`src/features/garden/garden3d/ground-bed.ts`, pure) que suivent
  les deux dessins du sol : le 3D (`lake-three.ts`) et le sol à plat posé sous l'image fixe et sous
  la 3D (`still-bed.tsx`, D159). `bedColorAt` dit l'ordre des couches : la couleur du lit de
  l'horizon au pied, la lueur sous la lune, la lumière et l'ombre de la matière, l'ombre de contact
  de l'île, la brume. Les couleurs se mélangent en sRGB, comme un dégradé à l'écran.
- **Les couleurs de la maquette** (`lakeColors.bed`) : la nuit, terre nue `#191729` → `#242139`,
  terre sèche `#15142A` → `#201F3A`, lueur `#7F8CCB` à 14 % ; le jour, le sable garde sa couleur.
  La brume de l'horizon est la couleur du ciel à la hauteur de l'horizon (`skyColorAt` : le dégradé
  de l'écran et la brume du ciel 3D). Entre jour et nuit, le lit passe par un mauve pâle en OKLCH,
  jamais par un brun ; au crépuscule il prend les tons de l'heure (son pied le haut du ciel, son loin
  le milieu, ses crêtes la lumière du bas du ciel) ; son pied est sombre quand les mots du pied
  deviennent clairs (luminance du haut du ciel). C'est la reprise du coucher et de l'aube demandée.
- **La matière** : deux petites textures répétables faites par nous, par
  `tools/ground-bed/make_bed.py` (bruits à graine fixe, aucune ressource externe, `--check` et
  `test_make_bed.py`) : les rides de vent de la terre nue (320 × 320, tuile de 6,3 m) et les
  craquelures de la terre sèche (512 × 512, tuile de 6,9 m). Le programme 3D lit la hauteur au point
  et à ses deux voisins (3 lectures par pixel) et éclaire la pente du côté de la lune, même quand on
  tourne le jardin ; le sol à plat pose la même lumière, cuite pour la caméra au repos, en motifs
  SVG (`assets/images/ground/*.png`), en miroir quand la lune est à gauche (l'arabe).
- **Le lit abaissé** : `GARDEN_3D.lake.earthY` passe de −0,04 à −0,30 m ; le bord de l'île se voit,
  avec l'ombre de contact. Les images fixes montrent l'île jusqu'à son pied : le sol à plat est posé
  par-dessus elles sous le niveau du lit (`wallBelowBed`), à l'accueil et dans l'entrée, pour que
  l'image et la 3D montrent le même bord. L'ellipse d'ombre de D150 n'est plus dessinée sur la terre.
- **La lune jamais coupée** (`homeSkyBodyCentre` reçoit l'horizon) : elle remonte pour que son
  halo (46 points, le plus large de la lune et du soleil bas) finisse 12 points au-dessus de
  l'horizon, sans monter à moins de 12 points des mots de l'en-tête ; les astres sont dessinés
  au-dessus de la couche du jardin, leur halo n'est jamais coupé par le sol.
- **Le voile du pied calculé sur le sol** (`chromeOf(..., { ground })`, `bedBehindFoot`) : la couleur
  du lit sous les mots, ses crêtes et ses creux (95 % de la tuile), plus seulement le ciel. Le lac et
  l'absence de sol gardent le calcul d'avant.
- **La sécheresse ne grise plus le ciel de nuit** (`skyInDrought`) : entière le jour, en partie au
  crépuscule, plus du tout la nuit, comme sur l'écran validé « Ton jardin se dessèche, la nuit ».
- Le lac, quand il y a de l'eau, ne change pas : son programme et ses valeurs sont tenus par un test
  (empreinte de main 594db96c). La lune, elle, remonte aussi au-dessus du lac quand il la coupait.
- Contrôle iOS : quatre écrans de plus (128) : `ecran-jeune-a-sec-nuit-ar-clair` (l'écran du
  signalement), `ecran-jeune-a-sec-aube-fr-clair` (7 h 05 UTC), `ecran-jardin-sec-nuit-fr-clair`,
  `ecran-jardin-sec-coucher-fr-clair` (16 h 25 UTC, le ciel de 18 h 12 en décembre).

### Le coût

Deux textures d'un octet par texel (100 Ko et 256 Ko de mémoire, mipmaps en plus), 3 lectures et
une quarantaine d'opérations par pixel du sol, sur la moitié basse de l'écran ; aucun second
dessin. Le sol à plat : 4 images en niveaux de gris (179 Ko), dessinées une fois. Rien n'a été
mesuré sur un iPhone.

### Pas vérifié

Rien n'a tourné sur un iPhone ni sur le simulateur. Le 3D est rendu par le code de l'appli dans
Chromium (dessin logiciel) ; le sol à plat par la même description, dessinée en SVG par Chromium et
non par react-native-svg sur iOS (motifs, masques de luminance, découpe) ; le verre, le ciel React
Native et l'interface sont imités dans l'outil (`gen/sol-lit/tool`).

_Changerait si_ le propriétaire veut le ciel gris de D90 aussi la nuit, un lit plus clair, ou si le
contrôle iOS montre un sol à plat différent du 3D au passage.

### Résultat du contrôle (16 décembre 2026, `ccb6f3b8`)

Contrôle iOS de `ccb6f3b8` (run 49692541787, 174 min, limite 185) : 128 images sur 128 (157 avec
les films et le garde-fou), chasse au plantage `VERDICT: OK`. Vraies captures : de nuit, la terre
nue et la terre sèche sont le lit indigo du lac avec ses rides, l'horizon fondu, la barre du bas en
verre de nuit, le halo de la lune entier (l'écran du signalement, en arabe, comme la maquette
validée) ; de jour le sable et ses rides ; à l'aube le lit suit le rose du ciel. Le film du lit à
plat (15 à 60 s après le lancement) montre les motifs bien dessinés par react-native-svg sur iOS. Le
lac, les proches et le garde-fou sont inchangés.

Un défaut, corrigé par D166 : jardin mûr qui se dessèche au coucher (`ecran-jardin-sec-coucher`),
les ombres des palmiers s'étiraient sur le lit jusqu'à l'horizon, vers le soleil dessiné.

Le contrôle « CI » du même commit a échoué une fois sur un délai de test dépassé
(`first-day-handle.test.tsx`, 2,5 s ici, plus de 5 s là-bas ; même durée avant D165) ; relancé, il
passe. Preuve vocale : suivi 14 mots sur 52 avec un Mac rapide (étalon 2768 ms).

## D166 — Le lit du lac ne reçoit plus les ombres du jardin ; les lignes du contrôle arrivent à temps

### Le défaut

Sur la capture du contrôle iOS de `ccb6f3b8` (`ecran-jardin-sec-coucher-fr-clair`, jardin mûr qui
se dessèche, ciel de 18 h 12), les ombres des palmiers s'étiraient sur le lit du lac jusqu'à
l'horizon, vers le soleil dessiné en haut à droite.

### La cause (mesurée, pas devinée)

- La lumière 3D du jardin vient de `skyStateAt(...).sunDirection` (`sky-state.ts`, `LIGHT`) : elle
  tourne autour de la direction des images du jardin (le soleil « à gauche de l'image »,
  `x = −14, z = 22`) selon la place de l'astre dans le ciel du modèle, et s'élève avec lui. Mesuré
  avec le code de l'appli (`gen/ombres-lit/tool/probe.py`), vue depuis la caméra au repos :
  à 6 h 18, la lumière vient de la gauche et un peu de derrière, à 16° de hauteur ; à 10 h, de la
  gauche, à 47° ; à 18 h 12, de la gauche et de l'avant (du côté de celui qui regarde), à **18,5°**,
  donc des ombres **3 fois plus longues** que les arbres, qui partent vers le haut et la droite de
  l'écran ; la nuit (la lune), de la gauche et de l'avant, à 38° à 45°.
- Le soleil ou la lune de l'accueil, eux, sont toujours dessinés en haut, du côté de fin de ligne
  (à droite ; à gauche en arabe : `homeSkyBodyCentre`), quelle que soit l'heure. La lumière 3D ne
  change pas en arabe.
- Le lit (D165) recevait les ombres portées du jardin (`earth.receiveShadow = true`,
  `getShadowMask()`), et il est 0,30 m sous l'île : à jour rasant, l'ombre d'un palmier de quelques
  mètres y court sur trois fois sa hauteur. Le sol à plat (2D) n'a jamais eu ces ombres.
- Le même désaccord existe sur l'île elle-même : sa lumière vient toujours de la gauche, l'astre
  est dessiné à droite, et ses ombres partent vers la droite. Il n'est pas corrigé ici.

### Ce qui change

- **Le lit ne reçoit plus les ombres du jardin** (`lake-three.ts` : `receiveShadow = false`, plus de
  `getShadowMask` dans son programme, donc aussi plus de lecture de la carte d'ombre sur la moitié
  basse de l'écran). Il garde l'ombre de contact de l'île (D165), la même que le sol à plat. Une
  ombre portée courte, effacée à 0,5 m du bord de l'île, a été essayée : on ne la voit presque pas
  au coucher et le jour elle ne fait qu'éloigner le 3D du sol à plat ; elle n'est pas gardée.
- Le lac ne change pas d'un pixel (rendu avant/après identique, 0 pixel différent ; empreinte de son
  programme tenue par le test). La direction de la lumière du jardin ne change pas.
- **Le test long du premier jour** (`first-day-handle.test.tsx`, « goes from the bare earth to the
  home… ») a un délai de 30 s, avec un commentaire : 2 à 2,6 s ici, au-delà des 5 s par défaut sur
  la machine de GitHub (CI de `ccb6f3b8`). L'autre test du fichier prend 0,6 s ; aucun autre test du
  dossier du contrôle ne dépasse 1 s.
- **Les lignes « no ground line » de l'accueil** : ce sont exactement les quinze lancements dont le
  mot `rest` n'est pas venu en 90 s (journal du contrôle `ccb6f3b8`, run 49692541787 :
  `ecran-jardin-*`, `ecran-jardin-objectif`, `intro-03-pousse-*`, deux `intro-04-soif`, le
  garde-fou). D155 devait alors écrire la ligne « en attendant » après 70 s, comptées en
  **regards** de 250 ms. Or une image du jardin mûr bloque le fil JavaScript environ 7 s sur ce
  simulateur (`GPU behind, a frame waited 7372 ms` dans le rapport : `waitForPreviousFrame` attend
  le fil GL) : les regards s'espacent et les 280 regards n'arrivent jamais avant la photo. La ligne
  compte désormais le **temps** (`waitingAfterMs`, `performance.now`), 60 s pour un repos et 120 s
  pour un moment, soit 30 s avant la fin de l'attente du contrôle (90 s, 150 s). Un écran qui se
  repose entre 60 et 90 s aura deux lignes (l'attente, puis le repos), comme le prévoyait D155.
  Pourquoi le jardin mûr ne se repose pas en 90 s n'est pas établi : la ligne d'attente le dira
  (`garden=moving(...)`) au prochain contrôle.
- **Le garde-fou laisse une trace** : sa ligne sur le sol se termine par `guard-held=<ms>ms` (combien
  de temps la première image a été retenue, de la première demande à son lâcher),
  `guard-held=no guard-holding=<ms>ms` (encore retenue) ou `guard-held=-` (jamais demandée), puis
  `guard-contexts=<n>`. Le sol attendu, le sol en scène et les images dessinées sont déjà dans la
  ligne. Le flux la recopie sans changement (`^ground `) ; le README des photos la résume
  (« première image retenue 5,2 s »). Le garde-fou ne se reposant pas en 90 s, c'est la ligne
  d'attente qui la portera : le README dit donc « À la photo » et non plus « Au repos ».
- D164 : la majuscule de « La photo `garde-cheveu…` ».

Le contrôle iOS : aucun écran ajouté (128 écrans de l'appli, 157 images), le flux
`ios-check.yml` n'est pas touché, rien n'est allongé.

### Pas fait, proposé

- **Le soleil dessiné et la lumière du jardin** : faire venir la lumière du côté où l'astre est
  dessiné (de derrière à droite en français, à gauche en arabe) mettrait les ombres de l'île dans le
  bon sens. Mais les images fixes du jardin sont faites avec le soleil à gauche (`GARDEN_3D.light`) :
  il faudrait les refaire, ou accepter un écart au passage image → 3D. À décider avec une maquette.
- **Le jardin très éclairé au coucher sous un ciel sombre** : au coucher en sécheresse, le ciel est
  gris-bleu sombre (`skyInDrought`, haut `#2B354A`), mais la lumière du jardin est celle d'un coucher
  clair : soleil chaud `#FFCA98` d'intensité 1,77 venant de la gauche, et surtout la lumière du ciel
  (`HemisphereLight`) presque blanche `#F6EDE8` à 1,67 (la nuit : 0,75 et 1,25), plus le réglage du
  jardin (`shapedLight`, aux trois quarts au coucher). `skyInDrought` change les couleurs du ciel,
  pas la lumière. Réglage simple possible : affaiblir la lumière du ciel et le soleil avec la part de
  gris de la sécheresse (un ciel couvert), ce qui raccourcirait aussi les ombres sur l'île. Cela
  touche l'île, pas le lit : non fait, à montrer en maquette.
- **Le récit du premier jour et `chromeOf(..., { ground })`** : `storyChromeOf` ne reçoit que
  « terre » ou « lac » ; il faudrait lui passer le sol réel (`bare`, `dry`, ou `dry-if-thirsty`
  résolu dans `use-first-day.tsx`) et garder le plancher du voile du récit. Cela peut épaissir le
  voile du pied sur les vingt écrans `intro-*` : à regarder en rendu avant de le faire.

### Pas vérifié

Rien n'a tourné sur un iPhone ni sur le simulateur. Le 3D est rendu par le code de l'appli dans
Chromium (`gen/ombres-lit/`), l'interface y est imitée. La ligne d'attente à 60 s et la ligne du
garde-fou ne seront vues qu'au prochain contrôle iOS.

_Changerait si_ le propriétaire veut une ombre portée courte sur le lit, ou s'il choisit de faire
venir la lumière du côté de l'astre dessiné.
