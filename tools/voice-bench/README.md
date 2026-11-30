# Banc de mesure de la voix

De vraies récitations, passées par **le même whisper.cpp que l'appli** (1.9.3, les sources que
whisper.rn 0.7.4 embarque, `node_modules/whisper.rn/cpp`), **le même modèle** (le fichier GGML de
`modules/voice-capture/voice-model.json`, vérifié par son SHA-256), **les mêmes réglages** que
`whisper-transcriber.ts` (repris de `RNWhisperJSI.cpp`, `createTranscribeConfig`), **le vrai moteur**
de l'appli (`whisper-speech-engine.ts` : découpage en phrases, relectures, accord de deux lectures)
et **la vraie recherche** du passage (`searchHeardWords`). Seul le processeur change : un ordinateur
ici, Metal sur l'iPhone. Résultats et décisions : `docs/DECISIONS.md`, D45.

Rien de ce banc n'entre dans l'appli. **Aucun son n'entre dans le dépôt** : les enregistrements
restent dans un dossier hors du dépôt (le script refuse d'écrire dedans) ; seuls du texte et des
chiffres en sortent.

## Les enregistrements

| Source                                                                                                            | Licence                                                                                             | Usage ici                                                                                 |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Faraj Elahjal, « Quran Recitation Dataset » (83:1–3, Qalun, ~320 lecteurs ordinaires, téléphone 8 kHz)            | permissive (LICENSE du dépôt : utiliser, copier, modifier, publier, distribuer)                     | 30 lecteurs, **jamais vus** par les tests de l'appli ; aussi la preuve dans le simulateur |
| EveryAyah, par le miroir octet pour octet `MohamedAbulgasem/Taqwa-data` (6 récitants professionnels, 24 passages) | **non permissive** : usage personnel et éducatif (conditions d'alquran.cloud), droits aux récitants | mesure locale seulement, jamais dans le dépôt ni dans la CI                               |

**Biais connu** : le modèle de Tarteel a été affiné sur EveryAyah ; ces six récitants ont très
probablement été entendus pendant l'entraînement. Leurs chiffres sont donc **optimistes** ; ceux
des lecteurs ordinaires (voix inconnues, téléphone, autre lecture, fautes) sont les plus proches
d'un vrai utilisateur.

Chaque enregistrement existe en cinq conditions : propre, bruit de pièce synthétique (bruit rose,
grondement, ronflement du secteur) à **20, 15 et 10 dB** de rapport signal/bruit, et **bande
téléphonique** (300–3 400 Hz, passée par 8 kHz). Les extraits durent **3, 6 et 10 s** ; un
enregistrement sur deux commence **au milieu de son premier verset**.

## Lancer

```bash
# 1. Le moteur (2 à 5 minutes) et le modèle
OBJ_DIR=<travail>/obj bash tools/voice-bench/build-driver.sh <travail>/whisper-driver
curl -L -o <travail>/ggml-quran-tiny-q8_0.bin <adresse de voice-model.json>   # vérifier le SHA-256

# 2. Les enregistrements (hors du dépôt)
python3 -I tools/voice-bench/prepare-clips.py <données> <liste des fichiers Faraj>

# 3. La mesure : chaque extrait lu en entier (rapide), ou écouté comme sur le téléphone
VOICE_BENCH_MANIFEST=<données>/manifest.json VOICE_BENCH_WORK=<travail> \
VOICE_BENCH_CONFIG=app VOICE_BENCH_PHASE=offline,offline-score npx jest tools/voice-bench --runInBand
VOICE_BENCH_PHASE=listen,score ...   # le moteur de l'appli, au temps simulé de l'iPhone
```

Variables : `VOICE_BENCH_CONFIG` (réglages nommés dans `voice-bench.test.ts`),
`VOICE_BENCH_DECODING` / `VOICE_BENCH_ENGINE` (réglages en JSON), `VOICE_BENCH_MODEL`,
`VOICE_BENCH_MATCHERS` (variantes de la recherche, chacune avec son index),
`VOICE_BENCH_STREAMS` (filtre), `VOICE_BENCH_PLAN` (conditions et durées), `VOICE_BENCH_TAG`,
`VOICE_BENCH_SCORE_TAG`, `VOICE_BENCH_FIXED_MS` / `VOICE_BENCH_PER_WORD_MS` (durée d'une lecture
sur l'iPhone simulé). Les lectures sont gardées en cache (`cache-<modèle>.jsonl`).

**La relecture tenue au texte (D49)** : le pilote est compilé avec `native/quran-decoding` ; la
phase `held` relit chaque extrait, tenu à chaque passage que propose la recherche
(`audio-check.ts`, la logique de l'appli), à partir des lectures entières (`offline-<config>`), et
`held-score` compte, à côté de la recherche seule, ce que l'appli annonce avec la vérification
par le son, et ce qu'elle annoncerait si le bon passage n'était pas parmi les candidats
(`wrong with the right passage left out`) :

```bash
VOICE_BENCH_PHASE=held,held-score VOICE_BENCH_CONFIG=app VOICE_BENCH_HELD_DRIVER=<travail>/whisper-driver ...
```

Variables : `VOICE_BENCH_HELD_TAG`, `VOICE_BENCH_HELD_FREE_COST`, `VOICE_BENCH_HELD_FIRSTS`,
`VOICE_BENCH_HELD_MARGIN`, `VOICE_BENCH_HELD_THREADS` (1 par défaut : sur une machine chargée,
deux fils qui s'attendent ralentissent chaque pas du décodeur de 10 à 50 fois).

**Les règles de D50** : par défaut, `held-score` juge avec les règles de l'appli
(`audio-check.ts` : lettres du Coran, coût permis par lettre du passage) ; `VOICE_BENCH_D49=1`
reprend celles de D49. `held-score` écrit aussi `held-clips-<...>.jsonl` (chaque extrait : ce que
dit la recherche, le contrôle, les candidats et leurs coûts) et compte les extraits **sans
réponse dont les mots finissent à égalité entre plusieurs endroits, le bon parmi eux** (ce que
l'écran liste alors : versets dits à l'identique). `VOICE_BENCH_CLIPS=<fichier>` (un extrait par
ligne) limite la phase `held` à ces extraits ; la phase `held-explore` essaie d'autres règles sur
les mêmes relectures (`VOICE_BENCH_EXPLORE`, liste JSON de variantes). Sur une machine chargée,
`VOICE_BENCH_DECODING='{"threads":1}'` donne les mêmes lectures (vérifié sur 8 extraits), bien
plus vite que deux fils qui s'attendent.

**Les mêmes mots à plusieurs endroits (D54)** : `held-score` compte aussi, à part, les extraits
sans réponse pour lesquels le contrôle liste des endroits (« + listed by the audio » : le bon
parmi eux ; « listed wrong » : le bon absent ; « listed wrong if left out » : le bon passage ôté
des candidats), et « right or listed » (juste, ou le bon parmi les endroits que l'écran liste,
par les mots ou par le son). Quand `held` n'a relu que les extraits laissés sans réponse par les
mots (`VOICE_BENCH_CLIPS`, liste faite par `clips-offline-...`), `held-score` compte quand même
tous les extraits lus librement ; seule la colonne « held check » ne vaut alors que pour ceux-là.

**Une écoute qui continue (D54)** : avec des extraits plus longs du même enregistrement
(`VOICE_BENCH_PLAN='clean:6,10,15,20;noise10:10,15,20;phone8k:10,15,20'`), la phase
`session-score` suit chaque extrait de 6 et 10 s (`VOICE_BENCH_SESSION_FROM`) comme si la
personne récitait encore : la première réponse donnée (les mots, puis le contrôle ; la deuxième
chance seulement à la dernière longueur), jusqu'à 10, 15 ou 20 s. Il lui faut `offline-score`,
`held` et `held2` des extraits longs.

Les temps du repli de température (D45) : `python3 -I tools/voice-bench/retime.py <données>
<travail> <travail>/offline-before.jsonl`.

**Ne lancer qu'une mesure à la fois** : ggml attend ses fils en tournant ; deux mesures sur deux
cœurs se ralentissent l'une l'autre d'un facteur 10 et faussent les temps.

## Le suivi des mots (D70)

`follow-bench.test.ts` passe des **enregistrements entiers** dans le vrai moteur en mode « suivi »
(relectures toutes les 0,8 s, horloge simulée de l'iPhone), puis rejoue **tout ce
que le moteur dit** (mots confirmés, voix, mots pas encore sûrs), dans l'ordre, dans les règles des
écrans telles que leurs crochets les appellent : le lecteur (`followRecitation`,
`previewRecitation`) et Le prof (`hearRecital`, `previewRecital`, `noteSilence` avec
`recitalSilence`). Chaque mot récité a un moment de référence (alignement DTW de whisper.cpp, verset
par verset ; `refs.json`, fait hors du dépôt) : on compte les mots suivis, les **faux rouges** (un mot
bien lu montré rouge), le **retard** (mot allumé − fin du mot), les indices montrés pendant que le
récitant récite, et les fautes simulées marquées (un mot retiré ou remplacé dans les mots donnés).

```bash
FOLLOW_BENCH_JOBS=<jobs.jsonl> FOLLOW_BENCH_WORK=<travail> FOLLOW_BENCH_TAG=-x \
FOLLOW_BENCH_PHASE=listen npx jest tools/voice-bench/follow-bench --runInBand   # FOLLOW_BENCH_SHARD=0/2
FOLLOW_BENCH_PHASE=score ...                                                      # tableaux, score-follow-x.json
```

Une tâche par ligne : `{"id","stream","wav","cond","category","tempo","edit"}` (`category` :
`decent` ou `phone` ; `edit` : `orig`, `skipverse`, `reprise`, `skipword`, `swapword`, `pause`).
Variables : `FOLLOW_BENCH_DRIVER`, `FOLLOW_BENCH_MODEL`, `FOLLOW_BENCH_CACHE`, `FOLLOW_BENCH_REFS`,
`FOLLOW_BENCH_MANIFEST`, `FOLLOW_BENCH_FILTER`, `FOLLOW_BENCH_THREADS`, `FOLLOW_BENCH_FIXED_MS` /
`FOLLOW_BENCH_PER_WORD_MS`, `FOLLOW_BENCH_SIM=0` (sans fautes simulées), `FOLLOW_BENCH_TRACE=<id>`
(Le prof pas à pas), `FOLLOW_BENCH_SCORE_TAG`. Sur un arbre sans `previewRecital` ni
`recitalSilence` (main avant D70), Le prof est rejoué comme l'écran d'alors.

**Lectures lentes (D72)** : `FOLLOW_BENCH_SPEED=slow` fait durer chaque lecture 3 s, comme dans le
simulateur de la CI (3,1 à 3,4 s par lecture). À la fin de chaque enregistrement (6 s après), le
banc appuie sur « arrêter » comme le lecteur depuis D72 : `finish()`, le micro se ferme et ce qui a
été entendu est encore lu ; `FOLLOW_BENCH_END=stop` reprend l'arrêt d'avant D72 (une lecture en
cours est perdue).

**Tartil (D79)** : `make-tartil.py` fabrique, hors du dépôt, des récitations lentes à partir des
enregistrements du banc : chaque verset ralenti ×0,7 (`atempo` de ffmpeg, la hauteur gardée),
2 à 4 s de silence de pièce entre les versets, les moments de référence recalculés, et les tâches
(`cond` : `tartil` pour les pros, `tartil-phone` pour les lecteurs ordinaires, au choix de qui le
lance). `FOLLOW_BENCH_MANIFEST` et `FOLLOW_BENCH_REFS` pointent alors sur les fichiers qu'il écrit.
Le moteur est construit comme celui du lecteur (`lastWordWaitsForMore`, D79 ;
`FOLLOW_BENCH_HOLD_LAST=0` : comme avant) ; Le prof est rejoué sur les mêmes mots, alors que son
écran garde la règle des deux lectures. Deux comptes de plus : les mots **allumés trop tôt** (plus
de 0,5 s avant que le récitant les commence) et les mots **éteints** (la lumière qui recule quand
une lecture pas encore sûre change d'avis).

```bash
python3 -I tools/voice-bench/make-tartil.py <données>/streams <travail>/refs.json <tartil> tartil \
  husary-036-001 alafasy-073-001 ...
```

## La preuve vocale au temps de la CI (D73)

`proof-slow.test.ts` rejoue la preuve vocale du simulateur (`voice-proof-run.ts`) sur une
**horloge simulée** : le vrai moteur, la vraie recherche, le vrai contrôle par le son, les textes
et les relectures tenues du pilote, chaque appel natif durant le temps donné (une lecture
`VOICE_PROOF_READ_MS`, 3 000 ms par défaut ; un contrôle `VOICE_PROOF_CHECK_MS`, 7 000 ms), un à
la fois comme dans whisper.rn. Le même temps donne la même écoute, quelle que soit la vitesse de
cet ordinateur. `VOICE_PROOF_SEEDS=N` ajoute N écoutes aux temps tirés au hasard autour
(`VOICE_PROOF_JITTER_MS`). `VOICE_PROOF_SWEEP=<ms où la phrase commence>` essaie **tous** les
contrôles qu'une écoute peut faire sur un extrait : le son de la phrase coupé à chaque 0,1 s, sa
lecture libre, et chacun de ses k premiers mots comme mots entendus (`VOICE_PROOF_SWEEP_SECOND=1` :
aussi avec la deuxième chance ; `VOICE_PROOF_SWEEP_DETAIL=1` : chaque contrôle, ses passages, leurs
coûts).

```bash
VOICE_PROOF_CLIPS=<dossier des extraits de la CI> VOICE_PROOF_DRIVER=<whisper-driver> \
VOICE_PROOF_MODEL=<modèle> WHISPER_DRIVER_FLASH_ATTN=0 VOICE_PROOF_FILTER=faraj-15 \
npx jest tools/voice-bench/proof-slow --runInBand -t replays    # ou -t "every check"
```

Les textes du simulateur ne se rejouent pas ici : sa tranche « générique » de whisper.cpp calcule
autrement (même compilée « générique » ici, la lecture de 7,1 s de faraj-15 diffère).

## Le Prof, « Dire la suite » (D78)

`prof-speed.test.ts` mesure le temps entre la fin de la suite dite et le verdict, et la justesse du
verdict : pour chaque verset des enregistrements du banc du suivi (`refs.json`), le vrai exercice
(`buildContinuationExercise`), le son des mots demandés coupé aux temps DTW après 0,6 s de calme,
le vrai moteur en mode suivi sur l'horloge simulée, et la logique de l'écran
(`listenForSpokenAnswer`) d'avant D78 et d'après. Variantes : `answer` (les mots demandés),
`verse` (on lit jusqu'au bout du verset), `wrong` (les mots d'un autre verset : jamais « juste »).

```bash
WHISPER_DRIVER_FLASH_ATTN=1 PROF_BENCH_JOBS=<jobs.jsonl> PROF_BENCH_WORK=<travail> \
PROF_BENCH_SPEED=iphone PROF_BENCH_CONDS=clean,phone8k,phone-native PROF_BENCH_VERSES=1 \
npx jest tools/voice-bench/prof-speed --runInBand      # PROF_BENCH_SPEED=slow : 3 s par lecture
```

`<travail>` contient `whisper-driver`, `model.bin`, `refs.json`. Variables : `PROF_BENCH_FILTER`,
`PROF_BENCH_VARIANTS`, `PROF_BENCH_TAG`, `PROF_BENCH_THREADS` (1 sur une machine chargée),
`PROF_BENCH_TRACE=<cas>` (tout ce que le moteur dit), `PROF_BENCH_RESCORE=1` (verdicts recalculés
depuis les mots gardés, avec les règles du code actuel).

## Ce qu'on compte

- **top-1** : le premier passage annoncé (comme l'écran, au premier `found`) touche les versets
  entendus ; **wrong** : un autre passage annoncé (la règle « jamais sûr à tort ») ;
- **top-3** : le bon passage est annoncé, ou est parmi les trois premiers que la recherche classe
  à la fin (seuil abaissé à 0,4) ;
- **temps** : médiane, depuis le premier son de l'extrait, de l'annonce juste. En lecture entière,
  les mots sont étalés régulièrement sur l'extrait (estimation) ; en écoute, c'est l'horloge
  simulée : chaque lecture de Whisper dure `350 ms + 20 ms par mot` sur l'iPhone (estimation, pas
  une mesure) ;
- **trouvé au hasard** : sur 1 000 suites de 3 à 14 mots tirés au hasard du Coran, données mot à
  mot, combien la recherche en annonce une (le prix d'une recherche plus tolérante) ;
- **RTF** : temps de calcul sur la durée de son, sur cet ordinateur (2 cœurs x86 virtuels).

## Ce qui n'est pas vérifié

La durée réelle d'une lecture sur un iPhone (Metal) ; la qualité du micro d'un iPhone dans une
vraie pièce ; des récitants professionnels jamais entendus par le modèle ; d'autres passages que
83:1–3 chez les lecteurs ordinaires.
