# Police et texte du Complexe du roi Fahd : la situation des licences

Note pour le propriétaire, écrite le 27 novembre 2026 après l'audit indépendant du même jour
(points L1, L2 et L3). **Rien n'a été retiré de l'appli : la décision t'appartient.**

## Le résultat d'abord

- L'appli affiche le Coran avec **la police et le texte du Complexe du roi Fahd** (version 0.18).
  C'est ton choix (D19, D21), pris parce que les signes du texte uthmani ne sont justes que dans
  cette police.
- **Leur licence n'est pas une des licences permises par la règle du projet** (MIT, BSD,
  Apache-2.0 ou équivalent ; exigence 9.6). La police interdit la modification et la vente, et
  dit « tous droits réservés, ne peut être reproduite sans accord écrit ». Le fichier du texte
  n'a aucune licence écrite.
- Le risque concret : un refus ou un retrait sur l'App Store si le Complexe le demandait, ou une
  demande de retrait du dépôt GitHub, qui est public.
- **Ce que je conseille** : écrire au Complexe pour obtenir un accord écrit avant l'App Store, et
  garder la réponse dans le dépôt. Un modèle de message est en bas de cette note.

## Ce qui est dans l'appli

| Fichier                                              | Ce que c'est                                         | D'où il vient                                   |
| ---------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------- |
| `assets/fonts/KFGQPC-HAFS-Uthmanic-Script-v0.18.ttf` | La police du texte uthmani, sans modification        | Miroir GitHub `ibnhazm/kfgqpc`, pas le Complexe |
| `assets/data/verses/uthmani.json`                    | Le texte uthmani (deux espaces et le numéro retirés) | Même miroir, fichier `hafsData_v18.json`        |
| `assets/data/verses/imlaei.json`                     | L'écriture simple, copiée sans changement            | Même fichier, colonne `aya_text_emlaey`         |

Le détail, source par source, est dans `docs/DATA_SOURCES.md` et `assets/fonts/NOTICE.txt`.

## Ce que dit la licence de la police

Le texte est copié de la police elle-même dans `assets/fonts/NOTICE.txt`. En résumé :

- permis : l'usage, la copie et la diffusion, **gratuitement** ;
- interdit : **la modifier** et **la vendre** ;
- l'avis de copyright ajoute : « tous droits réservés », « ne peut être reproduite ni modifiée
  sans l'accord écrit du Complexe » ;
- rien n'est dit de l'intégration dans une application.

L'appli respecte ce qui est écrit noir sur blanc : elle est gratuite, la police n'est ni modifiée,
ni découpée, ni convertie (un test vérifie son empreinte), et le Complexe est nommé dans la page
« Mentions et licences » des Réglages. Mais la phrase « sans accord écrit » laisse un doute que
seul le Complexe peut lever.

## Trois faits à avoir en tête

1. **La copie vient d'un miroir GitHub**, pas du site du Complexe (inaccessible depuis notre
   environnement). Rien ne prouve qu'elle est identique à l'original. À faire avant l'App Store :
   télécharger la police et le fichier de données sur `qurancomplex.gov.sa`, et comparer les
   empreintes SHA-256 avec celles de `docs/DATA_SOURCES.md`.
2. **Le dépôt est public** : la police et le texte y sont redistribués à tout le monde, pas
   seulement dans l'appli.
3. **La maquette du projet dit le contraire de l'appli** : `docs/design/maquette-wow/README.md`
   écrit « sa licence n'en permet pas la diffusion », alors que l'appli la diffuse. Les deux ne
   peuvent pas être vrais ; un accord écrit trancherait.

## Le texte Tanzil (point voisin)

Les noms des sourates et l'index de recherche viennent d'un texte de Tanzil
(`assets/data/verses/uthmani-minimal.json`), sous Creative Commons Attribution 3.0, **sans droit de
le modifier**, avec obligation de nommer Tanzil et de faire un lien vers tanzil.net.

- **Fait le 27 novembre 2026** : la page « Mentions et licences » (Réglages, tout en bas) nomme
  « Tanzil Project » et donne un lien vers `https://tanzil.net`, comme ses conditions le demandent.
- **Reste à trancher par toi** : la FAQ de tanzil.net parle d'usage non commercial, et c'est pour
  cette raison que D41 a écarté le texte « Simple » de Tanzil. La même réserve vaut ici tant que
  l'appli reste gratuite. L'autre voie, proposée par l'audit : tirer les noms des sourates et
  l'index de recherche du texte du Complexe, et retirer ce fichier.

## Tes choix

| Choix                                    | Ce que cela implique                                                                                                                                                                                                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Demander un accord écrit** (conseillé) | Un message au Complexe ; garder la réponse dans `docs/`. Si la réponse est oui, le doute est levé.                                                                                                                                                                       |
| Garder D19 sans accord                   | Possible pour une appli gratuite, en connaissance de cause. Le risque de retrait reste.                                                                                                                                                                                  |
| Changer de police et de texte            | Une police sous OFL (par exemple Amiri Quran, utilisée avant D19, voir D6) et un texte à licence permise. Il faudrait refaire la comparaison des rendus qui a mené à D19 et D21 : certains signes du texte uthmani ne s'affichent justes que dans la police du Complexe. |

Même question, pas encore relue : l'audio des récitateurs du Complexe prévu pour l'écoute
(`work/reciter`, D51).

## Modèle de message au Complexe

À envoyer par le formulaire de contact du site du Complexe ou à l'adresse donnée sur sa page pour
les développeurs (`qurancomplex.gov.sa/en/techquran/dev/`). En anglais ; une version arabe serait
mieux reçue, à faire relire.

> Subject: Permission to use the KFGQPC HAFS Uthmanic Script font and Hafs data in a free app
>
> Peace be upon you,
>
> I am developing Jannatuk, a free Quran reading app for iPhone (no price, no in-app purchase,
> no advertising). It displays the Uthmani text from your Hafs data (hafsData, version 0.18) with
> your font "KFGQPC HAFS Uthmanic Script" version 0.18, unmodified, and credits the King Fahd
> Glorious Quran Printing Complex in the app.
>
> May I have your written permission to embed the font and the text in the app and to distribute
> them with it on the App Store? If you require a particular credit or conditions, I will follow
> them.
>
> Thank you, and may Allah reward you for your work.
