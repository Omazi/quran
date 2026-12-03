# Défis entre proches (`src/domain/challenges`)

Règles des défis de Jannatuk (décision D101 ; maquette validée le 3 décembre 2026). Lire ensemble
quelque chose de précis, pendant un temps précis, **sans classer personne**. Deux sortes pour la
première version : la **khatma à plusieurs** et la **sourate du soir**.

TypeScript pur : le jour, les intervalles de hizb (`hizbPageRanges()`), les compteurs du serveur
et le lien entre deux personnes (`Bond`) sont donnés par l'appelant. Pas d'écran, pas de serveur :
rien n'est branché tant que Supabase n'est pas en service (voir `docs/specs`, drapeaux
`anonymous-flag.ts`, `sign-in-flag.ts`). Tout passe par `index.ts`.

**Pourquoi un module à part et pas dans `social`** : `social` a déjà vingt fichiers de règles de
paires ; les défis ont leur propre état (parts, soirs, phases) et dépendent de `social` (liens,
noms) et de `memorial` (parts), jamais l'inverse.

## Règles → fonctions

| Règle                                                                   | Fonctions                                                                                                   |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Créer (nom, durée 7 à 40 j, début au plus tôt demain, taille)           | `createChallenge`                                                                                           |
| Inviter : proches acceptés seulement, jamais d'ajout d'office           | `inviteToChallenge`, `invitationPreviewFor`                                                                 |
| Accepter, refuser **en silence**                                        | `acceptInvitation`, `declineInvitation`, `invitationSeenByCreator`                                          |
| Réinviter après 7 jours ; invitation oubliée                            | `isInvitationExpired`                                                                                       |
| Limites : 3 défis en cours, 5 créés par jour, 10 invitations en attente | `countActiveChallenges`, `canCreateChallengeToday`, `countPendingInvitations`, `incomingInvitationDelivery` |
| Parts de la khatma (30 juz = les 60 hizb du memorial)                   | `takeJuzPart`, `releaseJuzPart` (rendre sa part, anonyme)                                                   |
| Compter ce qui est lu                                                   | `recordChallengePage`, `recordEveningRead`                                                                  |
| Où en est le défi : réussi, non tenu, n'a pas eu lieu, arrêté           | `phaseOf`, `viewFor`                                                                                        |
| Prolonger (« Continuer 10 jours »), arrêter, quitter                    | `extendChallenge`, `canExtendChallenge`, `stopChallenge`, `leaveChallenge`                                  |
| Rythme estimé et avertissement au-delà de 20 pages                      | `estimateRhythm`                                                                                            |

Un refus de règle est une `ChallengeRuleError` (sous-classe de `RangeError`) avec une `reason`
(`ChallengeRefusal`) que l'écran traduit. Une valeur que seul un bogue peut produire lève un
`TypeError` ou un `RangeError` simple.

## Aucun classement

`viewFor` est la seule façon de lire un défi. Les personnes y sont toujours dans **l'ordre où elles
ont rejoint** ; les autres apparaissent par l'état des juz qu'elles tiennent (lu, en cours, libre) ou
par « a lu ce soir », jamais par un nombre de pages ou de soirs. Les seuls nombres par personne sont
ceux du lecteur lui-même (`mine`, `myEvenings`). Des tests le vérifient (`view.test.ts`).

## Hypothèses (à confirmer)

- **Seuls les proches acceptés** peuvent être invités ; la ligne « ou les membres d'un de mes
  groupes » de la recommandation n'est pas suivie (décision de la mission).
- **Taille** : 2 à 10 personnes, 2 à 30 pour la khatma (créateur compris) : la recommandation dit à
  la fois « 10 par défi » et « jusqu'à 30 ». Durée 7 à 40 jours pour les deux sortes ; « 10, 30 ou 40 »
  et « 7, 14, 30 » sont des choix d'écran.
- **Seul le créateur invite**, et seulement avant le premier jour (début au moins le lendemain de la
  création). L'invitation vit jusqu'au premier jour ou 7 jours, au plus tôt des deux.
- **Réinviter après 7 jours comptés depuis l'invitation**, qu'elle ait été refusée ou non : sinon le
  créateur déduirait un refus d'une attente plus longue. Avant : `already-invited`, dans les deux cas.
  Une personne qui a quitté n'est pas réinvitée dans ce défi.
- **Rendre sa part** garde ce qui a été lu dans le juz (« ce qui est lu reste lu ») ; le suivant
  reprend où l'autre s'est arrêté. Rien ne dit qui l'a rendue. Quitter libère les juz non terminés.
- **Un défi ne démarre qu'à deux** : au premier jour, moins de deux personnes dedans → `not-held`
  (seul le créateur le sait). Si quelqu'un quitte ensuite, le défi continue.
- **Sourate du soir** : un soir compte s'il a été lu par **au moins une** personne (pas de série qui
  « casse à cause de quelqu'un »). Réussi quand autant de soirs que de jours prévus ont été lus ;
  sinon « non tenu » et on peut continuer. Les pages d'une sourate longue entrent dans le rythme.
- **Prolonger** : une fois, 1 à 10 jours, par le créateur, à compter du jour où il le demande ; les
  lectures entre l'ancien terme et ce jour ne comptent pas dans le défi (elles comptent dans le jardin).
  Aucune date limite pour demander : à fixer avec « Terminés reste un an ».
- **Rythme** : arrondi à l'entier, au moins 1 ; l'avertissement juge le chiffre affiché (20 : pas
  d'avertissement, 21 : oui).
- **Refus avec « Annuler » six secondes** : c'est l'écran qui retarde l'envoi du refus ; pas d'annulation ici.
- **Blocage** : une personne bloquée ne peut ni inviter ni être invitée (`person-unavailable`) ;
  `viewFor` retire les gens à cacher (`hiddenIds`, calculés par l'appelant). La suppression d'une
  invitation en attente au moment d'un blocage reste au serveur.
- **Le memorial** exige un défunt et des noms ; des valeurs de remplissage (`MEMORIAL_PLACEHOLDER`)
  lui sont passées, jamais lues. Un jour, le memorial pourrait offrir une khatma sans défunt.

## Hors de ce module

Notifications (une par jour au plus), signalement, effacement des défis terminés après un an,
stockage et serveur, écrans. Les chiffres de `CHALLENGE_RULES` sont aussi ceux du serveur.
