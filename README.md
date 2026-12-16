# Les écrans de l'appli, dans le simulateur d'iPhone

Images prises automatiquement par la vérification iOS, sur un Mac de GitHub, dans une version
faite pour ce contrôle (jardin de démonstration, proches de démonstration).

- Version du code : [`cdbf2b2`](https://github.com/Omazi/quran/commit/cdbf2b28393aa35ecd78cbbbeb1d8f2123be8a92)
- Exécution : [49722591003](https://github.com/Omazi/quran/actions/runs/49722591003)
- Images : 128 sur 128

Cette branche ne contient que ces images (et le rapport de la chasse au plantage et les lignes du sol, s'il y en a).
Elle est remplacée à chaque vérification : ne rien y écrire à la main.

Chasse au plantage (l'appli joue seule le premier jour, feuillette la présentation, puis agit sur le jardin d'un proche) : **OK**, détail dans [`crash-report.txt`](crash-report.txt).

## Le sol du jardin à chaque photo (D153, D155, D164)

Au moment de chaque photo d'un écran à jardin, l'appli écrit ce qu'elle sait de son sol : le sol
attendu, ce que la scène en tient, combien d'images ont été dessinées avec lui, les erreurs du GL,
des shaders et de three.js. Elle ne relit pas l'écran : c'est la photo qui dit si le sol y est.
Détail dans
[`screen-notes.txt`](screen-notes.txt).

**47 en scène, 0 hors scène, 2 sans ligne, 6 autres (sans GL, sans sol attendu)**

- `intro-01-terre-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-02-eau-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-04-soif-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-05-objectif-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-01-terre-fr-sombre` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-02-eau-fr-sombre` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-03-pousse-fr-sombre` : **in-scene**, 1 image, erreurs GL : 1282 ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `intro-04-soif-fr-sombre` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-05-objectif-fr-sombre` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-01-terre-en-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-02-eau-en-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-04-soif-en-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-05-objectif-en-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-01-terre-ar-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-02-eau-ar-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-03-pousse-ar-clair` : **in-scene**, 1 image, erreurs GL : 1282 ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `intro-04-soif-ar-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `intro-05-objectif-ar-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jardin-fr-clair` : **in-scene**, 1 image, erreurs GL : 1282 ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `ecran-lancement-nom-fr-clair` : **no-gl**, 0 images
- `ecran-lancement-nuages-fr-clair` : **no-gl**, 0 images
- `ecran-lancement-arrivee-fr-clair` : **no-gl**, 0 images
- `ecran-jardin-fr-sombre` : **in-scene**, 1 image, erreurs GL : 1282 ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `ecran-lancement-nom-nuit-fr-sombre` : **no-gl**, 0 images
- `ecran-lancement-nuages-nuit-fr-sombre` : **no-gl**, 0 images
- `ecran-lancement-arrivee-nuit-fr-sombre` : **no-gl**, 0 images
- `ecran-jardin-en-clair` : **in-scene**, 1 image, erreurs GL : 1282 ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `ecran-jardin-ar-clair` : **in-scene**, 6 images ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `ecran-jeune-a-sec-nuit-ar-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jardin-nuit-fr-clair` : **in-scene**, 1 image, erreurs GL : 1282 ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `ecran-jeune-jour-1-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-jour-1-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-1-page-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-1-page-nuit-fr-clair` : **in-scene**, 5 images, erreurs GL : 1282
- `ecran-jeune-6-pages-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-6-pages-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-hizb-1-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-hizb-1-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-a-sec-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-a-sec-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-14-jours-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-14-jours-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-arbre-pousse-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-arbre-pousse-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-arbre-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-arbre-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-a-sec-aube-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jeune-premiere-eau-fr-clair` : **in-scene**, 8 images, erreurs GL : 1282
- `ecran-jeune-premiere-eau-nuit-fr-clair` : **in-scene**, 8 images, erreurs GL : 1282
- `ecran-jardin-objectif-fr-clair` : **in-scene**, 1 image, erreurs GL : 1282 ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)
- `ecran-jardin-sec-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jardin-sec-nuit-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282
- `ecran-jardin-sec-coucher-fr-clair` : **in-scene**, 6 images, erreurs GL : 1282

## Le jardin d'un proche (D162)

Au moment de la photo de la page d'un proche, l'appli dit ce que son jardin attendait : son
dessin (`model` : le modèle 3D seul ; `pictures` : le paquet entier ; `loading` ; `unavailable`),
quand il est arrivé, depuis quand la page était ouverte, et combien de paquets entiers elle a
fait télécharger (`packs-started`, D163 : aucun attendu).

- `ecran-proche-jardin-fr-clair` : level=3 art=model art-ready=383ms page-open=83422ms packs-started=0
- `ecran-proche-jardin-tourne-fr-clair` : level=3 art=model art-ready=343ms page-open=163997ms packs-started=0
- `ecran-proche-jardin-fr-sombre` : level=3 art=model art-ready=297ms page-open=80106ms packs-started=0
- `ecran-proche-jardin-tourne-fr-sombre` : level=3 art=model art-ready=220ms page-open=167350ms packs-started=0

## L'introduction du premier jour, racontée par l'accueil (français, mode clair)

<table>
<tr>
<td valign="top"><img src="intro-01-terre-fr-clair.png" alt="La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (français, mode clair)" width="200"><br><sub>La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (français, mode clair)<br><code>intro-01-terre-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-02-eau-fr-clair.png" alt="L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (français, mode clair)" width="200"><br><sub>L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (français, mode clair)<br><code>intro-02-eau-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-03-pousse-fr-clair.png" alt="Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (français, mode clair)" width="200"><br><sub>Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (français, mode clair)<br><code>intro-03-pousse-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-04-soif-fr-clair.png" alt="Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (français, mode clair)" width="200"><br><sub>Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (français, mode clair)<br><code>intro-04-soif-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-05-objectif-fr-clair.png" alt="L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (français, mode clair)" width="200"><br><sub>L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (français, mode clair)<br><code>intro-05-objectif-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## L'introduction du premier jour, racontée par l'accueil (français, mode sombre)

<table>
<tr>
<td valign="top"><img src="intro-01-terre-fr-sombre.png" alt="La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (français, mode sombre)" width="200"><br><sub>La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (français, mode sombre)<br><code>intro-01-terre-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-02-eau-fr-sombre.png" alt="L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (français, mode sombre)" width="200"><br><sub>L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (français, mode sombre)<br><code>intro-02-eau-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-03-pousse-fr-sombre.png" alt="Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (français, mode sombre)" width="200"><br><sub>Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (français, mode sombre)<br><code>intro-03-pousse-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-04-soif-fr-sombre.png" alt="Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (français, mode sombre)" width="200"><br><sub>Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (français, mode sombre)<br><code>intro-04-soif-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-05-objectif-fr-sombre.png" alt="L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (français, mode sombre)" width="200"><br><sub>L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (français, mode sombre)<br><code>intro-05-objectif-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
</table>

## L'introduction du premier jour, racontée par l'accueil (anglais, mode clair)

<table>
<tr>
<td valign="top"><img src="intro-01-terre-en-clair.png" alt="La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (anglais, mode clair)" width="200"><br><sub>La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (anglais, mode clair)<br><code>intro-01-terre-en-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-02-eau-en-clair.png" alt="L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (anglais, mode clair)" width="200"><br><sub>L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (anglais, mode clair)<br><code>intro-02-eau-en-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-03-pousse-en-clair.png" alt="Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (anglais, mode clair)" width="200"><br><sub>Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (anglais, mode clair)<br><code>intro-03-pousse-en-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-04-soif-en-clair.png" alt="Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (anglais, mode clair)" width="200"><br><sub>Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (anglais, mode clair)<br><code>intro-04-soif-en-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-05-objectif-en-clair.png" alt="L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (anglais, mode clair)" width="200"><br><sub>L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (anglais, mode clair)<br><code>intro-05-objectif-en-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## L'introduction du premier jour, racontée par l'accueil (arabe, mode clair)

<table>
<tr>
<td valign="top"><img src="intro-01-terre-ar-clair.png" alt="La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (arabe, mode clair)" width="200"><br><sub>La terre : terre nue à l’aube, l’anneau d’or, « Touche la terre. » (arabe, mode clair)<br><code>intro-01-terre-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-02-eau-ar-clair.png" alt="L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (arabe, mode clair)" width="200"><br><sub>L’eau : le lac est là, le jour levé, « Garde le doigt sur le fil. » (arabe, mode clair)<br><code>intro-02-eau-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-03-pousse-ar-clair.png" alt="Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (arabe, mode clair)" width="200"><br><sub>Le temps : le doigt sur le fil au hizb 40, le jardin a poussé (arabe, mode clair)<br><code>intro-03-pousse-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-04-soif-ar-clair.png" alt="Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (arabe, mode clair)" width="200"><br><sub>Le temps : doigt levé, 9 jours sans lecture, le jardin desséché (arabe, mode clair)<br><code>intro-04-soif-ar-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-05-objectif-ar-clair.png" alt="L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (arabe, mode clair)" width="200"><br><sub>L’objectif : le jardin revenu au jour 1, la feuille de l’objectif (arabe, mode clair)<br><code>intro-05-objectif-ar-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Écrans de l'appli (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jardin-fr-clair.png" alt="Jardin (accueil) (français, mode clair)" width="200"><br><sub>Jardin (accueil) (français, mode clair)<br><code>ecran-jardin-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-coran-fr-clair.png" alt="Onglet Coran (français, mode clair)" width="200"><br><sub>Onglet Coran (français, mode clair)<br><code>ecran-coran-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-uthmani-fr-clair.png" alt="Lecteur, écriture uthmani, page 3 (français, mode clair)" width="200"><br><sub>Lecteur, écriture uthmani, page 3 (français, mode clair)<br><code>ecran-lecteur-uthmani-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-simple-fr-clair.png" alt="Lecteur, écriture simple, page 3 (français, mode clair)" width="200"><br><sub>Lecteur, écriture simple, page 3 (français, mode clair)<br><code>ecran-lecteur-simple-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-lecteur-jonction-fr-clair.png" alt="Lecteur : la fin de la feuille de la page 3, son folio, la feuille de la page 4 (français, mode clair)" width="200"><br><sub>Lecteur : la fin de la feuille de la page 3, son folio, la feuille de la page 4 (français, mode clair)<br><code>ecran-lecteur-jonction-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-reliure-ecoute-fr-clair.png" alt="Lecteur page 3 : la reliure de cuir porte la barre d&#x27;« Écouter » (français, mode clair)" width="200"><br><sub>Lecteur page 3 : la reliure de cuir porte la barre d&#x27;« Écouter » (français, mode clair)<br><code>ecran-lecteur-reliure-ecoute-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-ecoute-fr-clair.png" alt="Écoute et reconnaissance (prête, micro éteint) (français, mode clair)" width="200"><br><sub>Écoute et reconnaissance (prête, micro éteint) (français, mode clair)<br><code>ecran-ecoute-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-proches-fr-clair.png" alt="Onglet Proches (français, mode clair)" width="200"><br><sub>Onglet Proches (français, mode clair)<br><code>ecran-proches-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-proche-jardin-fr-clair.png" alt="Jardin d&#x27;un proche (démonstration) (français, mode clair)" width="200"><br><sub>Jardin d&#x27;un proche (démonstration) (français, mode clair)<br><code>ecran-proche-jardin-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-proche-jardin-tourne-fr-clair.png" alt="Jardin d&#x27;un proche, tourné d&#x27;un huitième de tour (démonstration) (français, mode clair)" width="200"><br><sub>Jardin d&#x27;un proche, tourné d&#x27;un huitième de tour (démonstration) (français, mode clair)<br><code>ecran-proche-jardin-tourne-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-reglages-fr-clair.png" alt="Réglages (français, mode clair)" width="200"><br><sub>Réglages (français, mode clair)<br><code>ecran-reglages-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-badges-fr-clair.png" alt="Profil : niveau, jardin en cours, badges (français, mode clair)" width="200"><br><sub>Profil : niveau, jardin en cours, badges (français, mode clair)<br><code>ecran-profil-badges-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-mes-jardins-fr-clair.png" alt="Mes jardins (chemin des niveaux) (français, mode clair)" width="200"><br><sub>Mes jardins (chemin des niveaux) (français, mode clair)<br><code>ecran-mes-jardins-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-khatma-terminee-fr-clair.png" alt="Khatma terminée (célébration) (français, mode clair)" width="200"><br><sub>Khatma terminée (célébration) (français, mode clair)<br><code>ecran-khatma-terminee-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-fr-clair.png" alt="Profil : la semaine au jardin (semaine finie dimanche dernier) (français, mode clair)" width="200"><br><sub>Profil : la semaine au jardin (semaine finie dimanche dernier) (français, mode clair)<br><code>ecran-profil-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-doigt-mardi-fr-clair.png" alt="Profil : le doigt sur mardi, la fontaine et le jardin de mardi soir (français, mode clair)" width="200"><br><sub>Profil : le doigt sur mardi, la fontaine et le jardin de mardi soir (français, mode clair)<br><code>ecran-profil-doigt-mardi-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-profil-premier-jour-fr-clair.png" alt="Profil : le premier jour, rien de lu, la terre nue (français, mode clair)" width="200"><br><sub>Profil : le premier jour, rien de lu, la terre nue (français, mode clair)<br><code>ecran-profil-premier-jour-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Le garde-fou du cheveu de la caméra (D161, D164)

Pas un écran de l'appli : l'accueil du jardin mûr dans le cas qui lui faisait perdre son lac (la
première image de la 3D attend que l'accueil ait mesuré sa pièce), sans le sol à plat de dessous
(`-screenCheckHairGuard`, version du contrôle seulement), filmé toutes les 15 s pendant 120 s puis
photographié au repos. **Ce qu'on y regarde : le lac 3D doit être là à la fin** (la dernière
photo et la dernière image du film) ; sinon la correction de D161 ne tient plus ([`docs/DECISIONS.md`](https://github.com/Omazi/quran/blob/main/docs/DECISIONS.md), D164).

- À la photo : **in-scene**, 1 image, erreurs GL : 1282, première image retenue 5,0 s ; pas au repos : home=calm garden=moving(picture:no,ready:no,loaded:yes,revealed:no,still:no)

<table>
<tr>
<td valign="top"><img src="garde-cheveu-jardin-fr-clair.png" alt="Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul (français, mode clair)" width="200"><br><sub>Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul (français, mode clair)<br><code>garde-cheveu-jardin-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-015.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 15 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 15 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-015.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-030.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 30 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 30 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-030.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-045.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 45 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 45 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-045.png</code> 603×1311</sub></td>
</tr>
<tr>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-060.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 60 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 60 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-060.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-075.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 75 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 75 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-075.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-090.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 90 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 90 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-090.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-105.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 105 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 105 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-105.png</code> 603×1311</sub></td>
</tr>
<tr>
<td valign="top"><img src="essai-film-garde-cheveu-jardin-fr-clair-120.png" alt="Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 120 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil) au repos, la première image retenue et sans sol à plat : le lac 3D seul, à 120 s (français, mode clair)<br><code>essai-film-garde-cheveu-jardin-fr-clair-120.png</code> 603×1311</sub></td>
</tr>
</table>

## L'entrée « On descend dans le jardin » (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-lancement-nom-fr-clair.png" alt="Entrée : la brume et le nom en or (0,36 s, tenu), de jour (français, mode clair)" width="200"><br><sub>Entrée : la brume et le nom en or (0,36 s, tenu), de jour (français, mode clair)<br><code>ecran-lancement-nom-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lancement-nuages-fr-clair.png" alt="Entrée : les nuages s&#x27;ouvrent sur le jardin (0,72 s, tenu), de jour (français, mode clair)" width="200"><br><sub>Entrée : les nuages s&#x27;ouvrent sur le jardin (0,72 s, tenu), de jour (français, mode clair)<br><code>ecran-lancement-nuages-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lancement-arrivee-fr-clair.png" alt="Entrée : la goutte touche la fontaine, les mots de l&#x27;accueil arrivent (1,3 s, tenu), de jour (français, mode clair)" width="200"><br><sub>Entrée : la goutte touche la fontaine, les mots de l&#x27;accueil arrivent (1,3 s, tenu), de jour (français, mode clair)<br><code>ecran-lancement-arrivee-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Les noms en Amiri Bold, lettres hautes (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-coran-reprendre-fr-clair.png" alt="Onglet Coran, « Reprendre » sur Al-An&#x27;am : « الأنعام » en or, la hamza sur l&#x27;alif (français, mode clair)" width="200"><br><sub>Onglet Coran, « Reprendre » sur Al-An&#x27;am : « الأنعام » en or, la hamza sur l&#x27;alif (français, mode clair)<br><code>ecran-coran-reprendre-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Présentation revue depuis Réglages (français, mode clair)

<table>
<tr>
<td valign="top"><img src="intro-revue-01-fr-clair.png" alt="Page 1 sur 11 (français, mode clair)" width="200"><br><sub>Page 1 sur 11 (français, mode clair)<br><code>intro-revue-01-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-02-fr-clair.png" alt="Page 2 sur 11 (français, mode clair)" width="200"><br><sub>Page 2 sur 11 (français, mode clair)<br><code>intro-revue-02-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-03-fr-clair.png" alt="Page 3 sur 11 (français, mode clair)" width="200"><br><sub>Page 3 sur 11 (français, mode clair)<br><code>intro-revue-03-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-04-fr-clair.png" alt="Page 4 sur 11 (français, mode clair)" width="200"><br><sub>Page 4 sur 11 (français, mode clair)<br><code>intro-revue-04-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-revue-05-fr-clair.png" alt="Page 5 sur 11 (français, mode clair)" width="200"><br><sub>Page 5 sur 11 (français, mode clair)<br><code>intro-revue-05-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-06-fr-clair.png" alt="Page 6 sur 11 (français, mode clair)" width="200"><br><sub>Page 6 sur 11 (français, mode clair)<br><code>intro-revue-06-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-07-fr-clair.png" alt="Page 7 sur 11 (français, mode clair)" width="200"><br><sub>Page 7 sur 11 (français, mode clair)<br><code>intro-revue-07-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-08-fr-clair.png" alt="Page 8 sur 11 (français, mode clair)" width="200"><br><sub>Page 8 sur 11 (français, mode clair)<br><code>intro-revue-08-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-revue-09-fr-clair.png" alt="Page 9 sur 11 (français, mode clair)" width="200"><br><sub>Page 9 sur 11 (français, mode clair)<br><code>intro-revue-09-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-10-fr-clair.png" alt="Page 10 sur 11 (français, mode clair)" width="200"><br><sub>Page 10 sur 11 (français, mode clair)<br><code>intro-revue-10-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-11-fr-clair.png" alt="Page 11 sur 11 (français, mode clair)" width="200"><br><sub>Page 11 sur 11 (français, mode clair)<br><code>intro-revue-11-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Écrans de l'appli (français, mode sombre)

<table>
<tr>
<td valign="top"><img src="ecran-jardin-fr-sombre.png" alt="Jardin (accueil) (français, mode sombre)" width="200"><br><sub>Jardin (accueil) (français, mode sombre)<br><code>ecran-jardin-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-coran-fr-sombre.png" alt="Onglet Coran (français, mode sombre)" width="200"><br><sub>Onglet Coran (français, mode sombre)<br><code>ecran-coran-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-uthmani-fr-sombre.png" alt="Lecteur, écriture uthmani, page 3 (français, mode sombre)" width="200"><br><sub>Lecteur, écriture uthmani, page 3 (français, mode sombre)<br><code>ecran-lecteur-uthmani-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-simple-fr-sombre.png" alt="Lecteur, écriture simple, page 3 (français, mode sombre)" width="200"><br><sub>Lecteur, écriture simple, page 3 (français, mode sombre)<br><code>ecran-lecteur-simple-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-lecteur-jonction-fr-sombre.png" alt="Lecteur : la fin de la feuille de la page 3, son folio, la feuille de la page 4 (français, mode sombre)" width="200"><br><sub>Lecteur : la fin de la feuille de la page 3, son folio, la feuille de la page 4 (français, mode sombre)<br><code>ecran-lecteur-jonction-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-reliure-ecoute-fr-sombre.png" alt="Lecteur page 3 : la reliure de cuir porte la barre d&#x27;« Écouter » (français, mode sombre)" width="200"><br><sub>Lecteur page 3 : la reliure de cuir porte la barre d&#x27;« Écouter » (français, mode sombre)<br><code>ecran-lecteur-reliure-ecoute-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-ecoute-fr-sombre.png" alt="Écoute et reconnaissance (prête, micro éteint) (français, mode sombre)" width="200"><br><sub>Écoute et reconnaissance (prête, micro éteint) (français, mode sombre)<br><code>ecran-ecoute-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-proches-fr-sombre.png" alt="Onglet Proches (français, mode sombre)" width="200"><br><sub>Onglet Proches (français, mode sombre)<br><code>ecran-proches-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-proche-jardin-fr-sombre.png" alt="Jardin d&#x27;un proche (démonstration) (français, mode sombre)" width="200"><br><sub>Jardin d&#x27;un proche (démonstration) (français, mode sombre)<br><code>ecran-proche-jardin-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-proche-jardin-tourne-fr-sombre.png" alt="Jardin d&#x27;un proche, tourné d&#x27;un huitième de tour (démonstration) (français, mode sombre)" width="200"><br><sub>Jardin d&#x27;un proche, tourné d&#x27;un huitième de tour (démonstration) (français, mode sombre)<br><code>ecran-proche-jardin-tourne-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-reglages-fr-sombre.png" alt="Réglages (français, mode sombre)" width="200"><br><sub>Réglages (français, mode sombre)<br><code>ecran-reglages-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-badges-fr-sombre.png" alt="Profil : niveau, jardin en cours, badges (français, mode sombre)" width="200"><br><sub>Profil : niveau, jardin en cours, badges (français, mode sombre)<br><code>ecran-profil-badges-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-mes-jardins-fr-sombre.png" alt="Mes jardins (chemin des niveaux) (français, mode sombre)" width="200"><br><sub>Mes jardins (chemin des niveaux) (français, mode sombre)<br><code>ecran-mes-jardins-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-khatma-terminee-fr-sombre.png" alt="Khatma terminée (célébration) (français, mode sombre)" width="200"><br><sub>Khatma terminée (célébration) (français, mode sombre)<br><code>ecran-khatma-terminee-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-fr-sombre.png" alt="Profil : la semaine au jardin (semaine finie dimanche dernier) (français, mode sombre)" width="200"><br><sub>Profil : la semaine au jardin (semaine finie dimanche dernier) (français, mode sombre)<br><code>ecran-profil-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
</table>

## L'entrée « On descend dans le jardin » (français, mode sombre)

<table>
<tr>
<td valign="top"><img src="ecran-lancement-nom-nuit-fr-sombre.png" alt="Entrée : la brume et le nom en or (0,36 s, tenu), de nuit, 22 h (français, mode sombre)" width="200"><br><sub>Entrée : la brume et le nom en or (0,36 s, tenu), de nuit, 22 h (français, mode sombre)<br><code>ecran-lancement-nom-nuit-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lancement-nuages-nuit-fr-sombre.png" alt="Entrée : les nuages s&#x27;ouvrent sur le jardin (0,72 s, tenu), de nuit, 22 h (français, mode sombre)" width="200"><br><sub>Entrée : les nuages s&#x27;ouvrent sur le jardin (0,72 s, tenu), de nuit, 22 h (français, mode sombre)<br><code>ecran-lancement-nuages-nuit-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lancement-arrivee-nuit-fr-sombre.png" alt="Entrée : la goutte touche la fontaine, les mots de l&#x27;accueil arrivent (1,3 s, tenu), de nuit, 22 h (français, mode sombre)" width="200"><br><sub>Entrée : la goutte touche la fontaine, les mots de l&#x27;accueil arrivent (1,3 s, tenu), de nuit, 22 h (français, mode sombre)<br><code>ecran-lancement-arrivee-nuit-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
</table>

## Présentation revue depuis Réglages (français, mode sombre)

<table>
<tr>
<td valign="top"><img src="intro-revue-01-fr-sombre.png" alt="Page 1 sur 11 (français, mode sombre)" width="200"><br><sub>Page 1 sur 11 (français, mode sombre)<br><code>intro-revue-01-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-02-fr-sombre.png" alt="Page 2 sur 11 (français, mode sombre)" width="200"><br><sub>Page 2 sur 11 (français, mode sombre)<br><code>intro-revue-02-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-03-fr-sombre.png" alt="Page 3 sur 11 (français, mode sombre)" width="200"><br><sub>Page 3 sur 11 (français, mode sombre)<br><code>intro-revue-03-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-04-fr-sombre.png" alt="Page 4 sur 11 (français, mode sombre)" width="200"><br><sub>Page 4 sur 11 (français, mode sombre)<br><code>intro-revue-04-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-revue-05-fr-sombre.png" alt="Page 5 sur 11 (français, mode sombre)" width="200"><br><sub>Page 5 sur 11 (français, mode sombre)<br><code>intro-revue-05-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-06-fr-sombre.png" alt="Page 6 sur 11 (français, mode sombre)" width="200"><br><sub>Page 6 sur 11 (français, mode sombre)<br><code>intro-revue-06-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-07-fr-sombre.png" alt="Page 7 sur 11 (français, mode sombre)" width="200"><br><sub>Page 7 sur 11 (français, mode sombre)<br><code>intro-revue-07-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-08-fr-sombre.png" alt="Page 8 sur 11 (français, mode sombre)" width="200"><br><sub>Page 8 sur 11 (français, mode sombre)<br><code>intro-revue-08-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-revue-09-fr-sombre.png" alt="Page 9 sur 11 (français, mode sombre)" width="200"><br><sub>Page 9 sur 11 (français, mode sombre)<br><code>intro-revue-09-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-10-fr-sombre.png" alt="Page 10 sur 11 (français, mode sombre)" width="200"><br><sub>Page 10 sur 11 (français, mode sombre)<br><code>intro-revue-10-fr-sombre.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-11-fr-sombre.png" alt="Page 11 sur 11 (français, mode sombre)" width="200"><br><sub>Page 11 sur 11 (français, mode sombre)<br><code>intro-revue-11-fr-sombre.png</code> 1206×2622</sub></td>
</tr>
</table>

## Écrans de l'appli (anglais, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jardin-en-clair.png" alt="Jardin (accueil) (anglais, mode clair)" width="200"><br><sub>Jardin (accueil) (anglais, mode clair)<br><code>ecran-jardin-en-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Écrans de l'appli (arabe, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jardin-ar-clair.png" alt="Jardin (accueil) (arabe, mode clair)" width="200"><br><sub>Jardin (accueil) (arabe, mode clair)<br><code>ecran-jardin-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-uthmani-ar-clair.png" alt="Lecteur, écriture uthmani, page 3 (arabe, mode clair)" width="200"><br><sub>Lecteur, écriture uthmani, page 3 (arabe, mode clair)<br><code>ecran-lecteur-uthmani-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-badges-ar-clair.png" alt="Profil : niveau, jardin en cours, badges (arabe, mode clair)" width="200"><br><sub>Profil : niveau, jardin en cours, badges (arabe, mode clair)<br><code>ecran-profil-badges-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-ar-clair.png" alt="Profil : la semaine au jardin (semaine finie dimanche dernier) (arabe, mode clair)" width="200"><br><sub>Profil : la semaine au jardin (semaine finie dimanche dernier) (arabe, mode clair)<br><code>ecran-profil-ar-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Les noms en Amiri Bold, lettres hautes (arabe, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-recitants-ar-clair.png" alt="Écouter : le mur des récitants, leurs noms en arabe (arabe, mode clair)" width="200"><br><sub>Écouter : le mur des récitants, leurs noms en arabe (arabe, mode clair)<br><code>ecran-recitants-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-audio-ar-clair.png" alt="Écouter : le lecteur, le grand nom du récitant (arabe, mode clair)" width="200"><br><sub>Écouter : le lecteur, le grand nom du récitant (arabe, mode clair)<br><code>ecran-lecteur-audio-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-ecoute-ar-clair.png" alt="Lecteur page 128 : « سورة الأنعام » et la barre d&#x27;écoute avec le nom du récitant (arabe, mode clair)" width="200"><br><sub>Lecteur page 128 : « سورة الأنعام » et la barre d&#x27;écoute avec le nom du récitant (arabe, mode clair)<br><code>ecran-lecteur-ecoute-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-ecoute-echec-ar-clair.png" alt="Écoute : le modèle vocal ne se charge pas, titre « لم يُحمَّل النموذج الصوتي » (arabe, mode clair)" width="200"><br><sub>Écoute : le modèle vocal ne se charge pas, titre « لم يُحمَّل النموذج الصوتي » (arabe, mode clair)<br><code>ecran-ecoute-echec-ar-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Présentation revue depuis Réglages (arabe, mode clair)

<table>
<tr>
<td valign="top"><img src="intro-revue-01-ar-clair.png" alt="Page 1 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 1 sur 11 (arabe, mode clair)<br><code>intro-revue-01-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-02-ar-clair.png" alt="Page 2 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 2 sur 11 (arabe, mode clair)<br><code>intro-revue-02-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-03-ar-clair.png" alt="Page 3 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 3 sur 11 (arabe, mode clair)<br><code>intro-revue-03-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-04-ar-clair.png" alt="Page 4 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 4 sur 11 (arabe, mode clair)<br><code>intro-revue-04-ar-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-revue-05-ar-clair.png" alt="Page 5 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 5 sur 11 (arabe, mode clair)<br><code>intro-revue-05-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-06-ar-clair.png" alt="Page 6 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 6 sur 11 (arabe, mode clair)<br><code>intro-revue-06-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-07-ar-clair.png" alt="Page 7 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 7 sur 11 (arabe, mode clair)<br><code>intro-revue-07-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-08-ar-clair.png" alt="Page 8 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 8 sur 11 (arabe, mode clair)<br><code>intro-revue-08-ar-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="intro-revue-09-ar-clair.png" alt="Page 9 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 9 sur 11 (arabe, mode clair)<br><code>intro-revue-09-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-10-ar-clair.png" alt="Page 10 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 10 sur 11 (arabe, mode clair)<br><code>intro-revue-10-ar-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="intro-revue-11-ar-clair.png" alt="Page 11 sur 11 (arabe, mode clair)" width="200"><br><sub>Page 11 sur 11 (arabe, mode clair)<br><code>intro-revue-11-ar-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Le lit du lac, le sol sans eau (D165) (arabe, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jeune-a-sec-nuit-ar-clair.png" alt="Jardin : jeune jardin à sec, de nuit, 22 h (le signalement du 14 décembre) (arabe, mode clair)" width="200"><br><sub>Jardin : jeune jardin à sec, de nuit, 22 h (le signalement du 14 décembre) (arabe, mode clair)<br><code>ecran-jeune-a-sec-nuit-ar-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Écrans de l'appli de nuit (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jardin-nuit-fr-clair.png" alt="Jardin (accueil) de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin (accueil) de nuit, 22 h (français, mode clair)<br><code>ecran-jardin-nuit-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-lecteur-uthmani-nuit-fr-clair.png" alt="Lecteur, écriture uthmani, page 3, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Lecteur, écriture uthmani, page 3, de nuit, 22 h (français, mode clair)<br><code>ecran-lecteur-uthmani-nuit-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Le jeune jardin, « L'eau d'abord » (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jeune-jour-1-fr-clair.png" alt="Jardin : jour 1, avant de lire, de jour (français, mode clair)" width="200"><br><sub>Jardin : jour 1, avant de lire, de jour (français, mode clair)<br><code>ecran-jeune-jour-1-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-jour-1-nuit-fr-clair.png" alt="Jardin : jour 1, avant de lire, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : jour 1, avant de lire, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-jour-1-nuit-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-1-page-fr-clair.png" alt="Jardin : une page lue aujourd&#x27;hui, le bassin plein, de jour (français, mode clair)" width="200"><br><sub>Jardin : une page lue aujourd&#x27;hui, le bassin plein, de jour (français, mode clair)<br><code>ecran-jeune-1-page-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-1-page-nuit-fr-clair.png" alt="Jardin : une page lue aujourd&#x27;hui, le bassin plein, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : une page lue aujourd&#x27;hui, le bassin plein, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-1-page-nuit-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-jeune-6-pages-fr-clair.png" alt="Jardin : six pages lues (cinq hier, une aujourd&#x27;hui), l&#x27;eau avance, de jour (français, mode clair)" width="200"><br><sub>Jardin : six pages lues (cinq hier, une aujourd&#x27;hui), l&#x27;eau avance, de jour (français, mode clair)<br><code>ecran-jeune-6-pages-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-6-pages-nuit-fr-clair.png" alt="Jardin : six pages lues (cinq hier, une aujourd&#x27;hui), l&#x27;eau avance, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : six pages lues (cinq hier, une aujourd&#x27;hui), l&#x27;eau avance, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-6-pages-nuit-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-hizb-1-fr-clair.png" alt="Jardin : hizb 1 terminé aujourd&#x27;hui (onze pages en trois jours), l&#x27;eau aux quatre bouts, de jour (français, mode clair)" width="200"><br><sub>Jardin : hizb 1 terminé aujourd&#x27;hui (onze pages en trois jours), l&#x27;eau aux quatre bouts, de jour (français, mode clair)<br><code>ecran-jeune-hizb-1-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-hizb-1-nuit-fr-clair.png" alt="Jardin : hizb 1 terminé aujourd&#x27;hui (onze pages en trois jours), l&#x27;eau aux quatre bouts, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : hizb 1 terminé aujourd&#x27;hui (onze pages en trois jours), l&#x27;eau aux quatre bouts, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-hizb-1-nuit-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-jeune-a-sec-fr-clair.png" alt="Jardin : jeune jardin laissé quatre jours, de jour (français, mode clair)" width="200"><br><sub>Jardin : jeune jardin laissé quatre jours, de jour (français, mode clair)<br><code>ecran-jeune-a-sec-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-a-sec-nuit-fr-clair.png" alt="Jardin : jeune jardin laissé quatre jours, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : jeune jardin laissé quatre jours, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-a-sec-nuit-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-14-jours-fr-clair.png" alt="Jardin : jeune jardin laissé quatorze jours, l&#x27;eau t&#x27;attend, de jour (français, mode clair)" width="200"><br><sub>Jardin : jeune jardin laissé quatorze jours, l&#x27;eau t&#x27;attend, de jour (français, mode clair)<br><code>ecran-jeune-14-jours-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-14-jours-nuit-fr-clair.png" alt="Jardin : jeune jardin laissé quatorze jours, l&#x27;eau t&#x27;attend, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : jeune jardin laissé quatorze jours, l&#x27;eau t&#x27;attend, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-14-jours-nuit-fr-clair.png</code> 1206×2622</sub></td>
</tr>
<tr>
<td valign="top"><img src="ecran-jeune-arbre-pousse-fr-clair.png" alt="Jardin : le premier arbre pousse, hizb 2, dix pages sur onze, de jour (français, mode clair)" width="200"><br><sub>Jardin : le premier arbre pousse, hizb 2, dix pages sur onze, de jour (français, mode clair)<br><code>ecran-jeune-arbre-pousse-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-arbre-pousse-nuit-fr-clair.png" alt="Jardin : le premier arbre pousse, hizb 2, dix pages sur onze, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : le premier arbre pousse, hizb 2, dix pages sur onze, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-arbre-pousse-nuit-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-arbre-fr-clair.png" alt="Jardin : le premier arbre, hizb 2 terminé, de jour (français, mode clair)" width="200"><br><sub>Jardin : le premier arbre, hizb 2 terminé, de jour (français, mode clair)<br><code>ecran-jeune-arbre-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-arbre-nuit-fr-clair.png" alt="Jardin : le premier arbre, hizb 2 terminé, de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : le premier arbre, hizb 2 terminé, de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-arbre-nuit-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Le lit du lac, le sol sans eau (D165) (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jeune-a-sec-aube-fr-clair.png" alt="Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20) (français, mode clair)" width="200"><br><sub>Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20) (français, mode clair)<br><code>ecran-jeune-a-sec-aube-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jardin-sec-nuit-fr-clair.png" alt="Jardin (accueil) en sécheresse, de nuit, 22 h : le lit craquelé (français, mode clair)" width="200"><br><sub>Jardin (accueil) en sécheresse, de nuit, 22 h : le lit craquelé (français, mode clair)<br><code>ecran-jardin-sec-nuit-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jardin-sec-coucher-fr-clair.png" alt="Jardin (accueil) en sécheresse, au coucher (ciel de 18 h 12) (français, mode clair)" width="200"><br><sub>Jardin (accueil) en sécheresse, au coucher (ciel de 18 h 12) (français, mode clair)<br><code>ecran-jardin-sec-coucher-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="essai-film-ecran-jeune-a-sec-aube-fr-clair-015.png" alt="Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 15 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 15 s (français, mode clair)<br><code>essai-film-ecran-jeune-a-sec-aube-fr-clair-015.png</code> 603×1311</sub></td>
</tr>
<tr>
<td valign="top"><img src="essai-film-ecran-jeune-a-sec-aube-fr-clair-030.png" alt="Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 30 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 30 s (français, mode clair)<br><code>essai-film-ecran-jeune-a-sec-aube-fr-clair-030.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jeune-a-sec-aube-fr-clair-045.png" alt="Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 45 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 45 s (français, mode clair)<br><code>essai-film-ecran-jeune-a-sec-aube-fr-clair-045.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jeune-a-sec-aube-fr-clair-060.png" alt="Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 60 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin : jeune jardin à sec, à l&#x27;aube (ciel de 6 h 20), à 60 s (français, mode clair)<br><code>essai-film-ecran-jeune-a-sec-aube-fr-clair-060.png</code> 603×1311</sub></td>
</tr>
</table>

## Les moments du jeune jardin (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jeune-premiere-eau-fr-clair.png" alt="Jardin : « La première eau », le bassin se remplit, la vague de lumière sur le plan (moment tenu), de jour (français, mode clair)" width="200"><br><sub>Jardin : « La première eau », le bassin se remplit, la vague de lumière sur le plan (moment tenu), de jour (français, mode clair)<br><code>ecran-jeune-premiere-eau-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-jeune-premiere-eau-nuit-fr-clair.png" alt="Jardin : « La première eau », le bassin se remplit, la vague de lumière sur le plan (moment tenu), de nuit, 22 h (français, mode clair)" width="200"><br><sub>Jardin : « La première eau », le bassin se remplit, la vague de lumière sur le plan (moment tenu), de nuit, 22 h (français, mode clair)<br><code>ecran-jeune-premiere-eau-nuit-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## L'objectif du jour atteint (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jardin-objectif-fr-clair.png" alt="Jardin (accueil) : objectif du jour atteint, le fil d&#x27;or (français, mode clair)" width="200"><br><sub>Jardin (accueil) : objectif du jour atteint, le fil d&#x27;or (français, mode clair)<br><code>ecran-jardin-objectif-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Écrans de l'appli en sécheresse (français, mode clair)

<table>
<tr>
<td valign="top"><img src="ecran-jardin-sec-fr-clair.png" alt="Jardin (accueil) en sécheresse, dix jours sans lecture (français, mode clair)" width="200"><br><sub>Jardin (accueil) en sécheresse, dix jours sans lecture (français, mode clair)<br><code>ecran-jardin-sec-fr-clair.png</code> 1206×2622</sub></td>
<td valign="top"><img src="ecran-profil-sec-fr-clair.png" alt="Profil : le jardin a soif, le portrait d&#x27;aujourd&#x27;hui jaunit (français, mode clair)" width="200"><br><sub>Profil : le jardin a soif, le portrait d&#x27;aujourd&#x27;hui jaunit (français, mode clair)<br><code>ecran-profil-sec-fr-clair.png</code> 1206×2622</sub></td>
</tr>
</table>

## Le film de l'ouverture du jardin (D156)

<table>
<tr>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-015.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 15 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 15 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-015.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-030.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 30 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 30 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-030.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-045.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 45 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 45 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-045.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-060.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 60 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 60 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-060.png</code> 603×1311</sub></td>
</tr>
<tr>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-075.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 75 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 75 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-075.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-090.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 90 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 90 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-090.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-105.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 105 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 105 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-105.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-120.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 120 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 120 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-120.png</code> 603×1311</sub></td>
</tr>
<tr>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-135.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 135 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 135 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-135.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-150.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 150 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 150 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-150.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-165.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 165 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 165 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-165.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-180.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 180 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 180 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-180.png</code> 603×1311</sub></td>
</tr>
<tr>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-195.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 195 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 195 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-195.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-210.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 210 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 210 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-210.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-225.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 225 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 225 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-225.png</code> 603×1311</sub></td>
<td valign="top"><img src="essai-film-ecran-jardin-fr-clair-240.png" alt="Film de l&#x27;ouverture : Jardin (accueil), à 240 s (français, mode clair)" width="200"><br><sub>Film de l&#x27;ouverture : Jardin (accueil), à 240 s (français, mode clair)<br><code>essai-film-ecran-jardin-fr-clair-240.png</code> 603×1311</sub></td>
</tr>
</table>
