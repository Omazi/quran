# Spécification — Écouter un récitant (cœur, sans écran)

Périmètre : `src/domain/audio` (pur), `src/data/audio` (lecteur `expo-audio`, fichiers
`expo-file-system`, minutages embarqués, drapeau), `src/data/network` (`expo-network`).
Décisions : D102, D103. Maquette validée :
« Comprendre et Écouter » du 2 décembre 2026 (partie Écouter : `reciters`, `listen-play`,
`listen-verse`, `player`, `repeat`, `listen-repeat`, `downloads`, `listen-offline`).

Source du son : **EveryAyah** (`https://everyayah.com`), choix du propriétaire du 3 décembre 2026,
sans licence publiée (exception assumée, voir D102). Minutages mot à mot : **quran-align** de
Collin Fair, CC BY 4.0, calés sur les fichiers d'EveryAyah.

## Règles

1. **Seulement le Coran récité en arabe, lecture de Hafs.** Aucune traduction lue, aucun audio
   en français ou en anglais, même si la source en propose. Le catalogue le vérifie.
2. **Neuf récitants retenus**, dans cet ordre : Maher Al-Muaiqly, Abdul Rahman Al-Sudais, Saud
   Al-Shuraim, Mishary Rashid Alafasy, Mahmoud Khalil Al-Husary, Mohamed Siddiq Al-Minshawi, Abdul
   Basit Abdul Samad, Saad Al-Ghamdi, Yasser Al-Dosari. Un récitant est **prêt** seulement si son
   dossier EveryAyah est connu ; sinon il est **à confirmer** et n'est jamais proposé.
3. **L'adresse d'un enregistrement** est `https://everyayah.com/data/<dossier>/<SSSAAA>.mp3`
   (sourate et verset sur trois chiffres). Aucune autre adresse : aucun fichier n'est copié dans
   le dépôt, sur GitHub ou dans Supabase.
4. **La file d'écoute** va verset par verset, de `from` à `to` inclus, d'une sourate à la suivante.
   Avant le verset 1 de chaque sourate, sauf la 1 et la 9, vient la **basmala** (l'enregistrement
   1:1) : les fichiers du verset 1 d'EveryAyah ne la contiennent pas (les minutages le montrent :
   le premier mot commence avant 1,3 s). `from` après `to`, ou un verset qui n'existe pas : erreur.
5. **Départ, suivant, précédent.** Partir du verset 1 d'une sourate (sauf 1 et 9) commence par sa
   basmala. « Suivant » passe à l'élément suivant ; « Précédent » revient au verset d'avant (la
   basmala est sautée). Aux deux bouts, rien ne change.
6. **Répéter pour mémoriser** (maquette `repeat`) : un passage dans **une** sourate (`from` ≤ `to`) ;
   chaque verset de 1 à 10 fois (choix 1, 3, 5, 10) ; le passage entier de 1 à 3 fois ou sans fin.
   Ordre : à chaque tour du passage, chaque verset est écouté N fois de suite. Si « Me laisser le
   temps de redire » est allumé (par défaut), un **silence de la durée de l'écoute** suit chaque
   écoute. Le résumé donne le nombre de versets, le total d'écoutes (ou « sans fin ») et une durée
   estimée quand la durée de chaque verset est connue.
7. **Minutages** : un fichier par récitant et par sourate, chargé à la demande ; un fichier mal
   formé est refusé (erreur), jamais corrigé en silence. Les temps sont ceux de l'enregistrement
   du verset.
8. **Le mot en cours** est celui du dernier segment commencé ; il reste allumé jusqu'au segment
   suivant, et après la fin. Avant le premier mot d'un verset, c'est son **premier mot** : la
   lumière va mot par mot dès le début du verset, jamais sur le verset entier (D144).
   Les minutages comptent les mots du texte **Tanzil uthmani** (c'est sur lui que quran-align et
   QuranLab ont été calés) ; le lecteur affiche un autre texte, et les mots ne se coupent pas
   toujours au même endroit. La correspondance est engendrée des trois textes de l'appli
   (`src/data/audio/timed-words.generated.ts`, D145) :
   - là où l'**écriture simple** écrit un mot des minutages en deux mots (58 versets, « أَو لَم »
     pour « أَولَم »), la flaque de lumière couvre les deux ;
   - là où l'**uthmani affiché** écrit deux de leurs mots en un seul (15:7, 27:20 et 36:22,
     « لَّوۡمَا » pour « لَو ما »), les deux allument ce mot ;
   - là où les minutages **découpent eux-mêmes les lettres détachées** du premier mot (10:1 à 15:1,
     selon la voix), ces mots allument le premier mot du verset.

   Quand le verset n'a aucun minutage, ou devant une forme que la correspondance ne connaît pas,
   **rien n'est allumé** : le texte garde son encre et seul le repère de lecture suit la voix.
   Pendant la basmala, aucun verset n'est allumé. Pendant le silence « À toi » (redire le verset),
   le verset entier est allumé : le texte y attend la voix de la personne.

9. **Téléchargements** : seulement dans le stockage privé de l'appli, sous
   `recitations/<récitant>/` ; tout autre chemin est refusé. L'état d'une sourate se déduit des
   fichiers présents et de la tâche en cours. Tout est **effaçable** : une sourate, un récitant,
   tout. La basmala (1:1) reste tant qu'une sourate téléchargée de ce récitant en a besoin.
10. **Wi-Fi seulement**, allumé par défaut : sur le réseau mobile, on attend le Wi-Fi ; hors
    connexion, rien ne part. Le réseau est lu par **expo-network** (D103, finitions du 3 décembre) :
    Wi-Fi ou câble = Wi-Fi ; données mobiles ; aucun (ou connecté sans internet) = hors connexion ;
    le reste (VPN, Bluetooth, web) = inconnu, compté comme mobile. Un téléchargement en cours
    s'arrête quand le téléphone quitte le Wi-Fi, garde sa place et reprend au retour du Wi-Fi.
11. **Source de lecture** : le fichier téléchargé s'il est là ; sinon le flux, si l'on est en ligne ;
    sinon « indisponible » (la bulle `listen-offline`). Hors connexion est connu à l'avance (règle 10) ; un flux qui ne fait entendre aucune voix en 20 secondes compte comme hors de portée.
12. **Place** : un téléchargement ne commence pas s'il laisserait moins de la réserve libre
    (`DOWNLOAD_FREE_SPACE_RESERVE_BYTES`) ; on dit combien il manque.
13. **Mention obligatoire** : « EveryAyah » et le nom du récitant, partout où l'on écoute ; pour un
    récitant suivi au mot, l'attribution CC BY de quran-align (auteur, licence, lien, changement).
14. **Écouter n'arrose pas** (D82) : le module ne touche ni au journal de lecture ni au jardin.
15. **Drapeau** `expo.extra.features.recitations` : fermé tant qu'il n'est pas un vrai `true`.
    **Ouvert** (`true` dans `app.json`) le 3 décembre 2026, sur décision du propriétaire (D103,
    finitions du 3 décembre).
16. **Où l'écoute s'arrête** (réglage « Arrêter » du lecteur audio, D103) : à la fin de la page, à
    la fin de la sourate (par défaut) ou jamais (jusqu'au dernier verset du Coran). Un nouveau
    choix vaut aussitôt pour l'écoute en cours, sans reprendre le verset.
17. **Vitesse** : lente (0,75), normale (1, par défaut) ou rapide (1,25) ; aussitôt, et pour chaque
    verset qui suit. Les minutages restent ceux de l'enregistrement : le mot suivi ne change pas.
18. **Écran verrouillé** (D103, finitions du 3 décembre) : le titre (« Yusuf, verset 80 »), le
    récitant, son sceau en image (`assets/recitations/seals/`, PNG fait à la construction depuis le
    dessin de l'appli), lecture et pause, et les flèches **précédent** et **suivant**, qui suivent
    la règle 5 (la basmala sautée en arrière ; au premier verset, « précédent » le reprend au
    début). Pendant « Répéter », les flèches sont cachées (elles ne feraient rien). Le lecteur
    tient le verset d'avant, le verset entendu et le suivant : le suivant part sans blanc, même
    téléphone verrouillé.
19. **Le silence pour redire est un vrai son** : pendant le silence de « Répéter », l'appli joue un
    silence enregistré (`assets/recitations/silence.m4a`, 10 secondes, mis bout à bout autant qu'il
    faut). Ainsi iOS ne suspend pas l'appli, téléphone verrouillé, entre deux écoutes. Le silence
    se met en pause (dans l'appli, à l'écran verrouillé, aux écouteurs) et reprend en entier.

## Les écrans (D103)

- **« Écouter »** dans la barre du lecteur : la première fois, la feuille des récitants (avec le
  verset d'où partir) ; ensuite, l'écoute part du premier verset de la page affichée.
- **Récitants** : les six récitants prêts seulement ; le nom en arabe et en lettres latines, le
  sceau de la voix, « mot suivi » ; « Extrait » fait entendre la Fatiha.
- **Barre d'écoute** (verre, à la place de la barre du lecteur) : sceau, récitant, verset ; verset
  précédent, lecture ou pause, verset suivant ; pendant « Répéter », le bouton « Répéter » et la
  ligne d'eau des écoutes, et « À toi : redis le verset » pendant le silence. Un toucher sur le nom
  ouvre le lecteur audio.
- **Le mot suivi** : le mot dit dans la flaque de lumière (`followNow`), le reste du texte dans son
  encre, dès le premier mot du verset (D144) ; dans les deux écritures et pour les neuf voix, tous
  les versets sont suivis mot par mot, sauf le seul verset sans aucun segment (12:76 chez Saud
  Al-Shuraim, D145) ; le verset entier pendant le silence « À toi ». Le lecteur garde le verset
  entendu à sa ligne de lecture.
- **Lecteur audio** (feuille) : sceau sur l'eau profonde, noms, verset, ligne d'eau et temps,
  précédent, lecture, suivant ; Répéter, Vitesse, Arrêter, Récitant, Téléchargements ; « Écouter
  ne compte pas dans tes pages du jour. », « EveryAyah · [récitant] » et l'attribution de quran-align.
- **Répéter pour mémoriser** : du verset, au verset, chaque verset (1, 3, 5, 10 fois), le passage
  entier (1, 2, 3 fois, sans fin), le silence pour redire ; la phrase de la maquette (« Tu entendras
  2 versets, 3 fois chacun, puis le passage 2 fois. ») et la durée quand les minutages la donnent.
- **Téléchargements** : par récitant, les 114 sourates et leur état en mots, « Tout le Coran »,
  « Wi-Fi seulement » ; aucun poids. Hors connexion : un bandeau, et ce qui n'est pas sur le
  téléphone se retire. En données mobiles avec « Wi-Fi seulement » et des sourates en attente : un
  bandeau « En attente du Wi-Fi », la raison, quoi faire, et « Voir le réglage ».
- **Hors connexion dans le lecteur** : la bulle « Hors connexion. Yusuf n'est pas téléchargée pour
  ce récitant. » et « Voir ».
- **Écran verrouillé** : le lecteur du système, titre « Yusuf, verset 80 », le récitant, le sceau,
  lecture et pause, précédent et suivant (règle 18). **Arrière-plan** : session audio « lecture » (silencieux ignoré, ne se mélange pas), rendue
  aux sons de l'interface à la fin ; plugin d'expo-audio dans `app.json`.
- **Le micro** (D64) : « Réciter » arrête le récitant ; le récitant ne part pas pendant que le micro
  écoute. Les sons de l'interface se taisent pendant la récitation.
