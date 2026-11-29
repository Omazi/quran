# Phonétique (translittération) — spécification

Décision du propriétaire : D58. Module : `src/domain/transliteration`. Sources et licences :
`gen/sources-phonetique.md` (hors dépôt) ; résumé dans D58.

## But

Écrire en lettres latines les sons de chaque mot du Coran, pour qui ne lit pas encore l'arabe.
**Une aide pour prononcer : le Coran reste l'arabe.** Le texte du Complexe n'est jamais modifié :
la phonétique est _calculée_ à partir de lui, par nos propres règles.

## Exigences

1. **Un mot latin pour chaque mot arabe**, dans le même ordre : 77 430 des deux côtés, vérifié
   sur tout le Coran par un test (`whole-quran.test.ts`). C'est ce qui permet le mot touché et le
   suivi de l'écoute dans les deux lignes.
2. **Deux écritures d'un même squelette** : française (« ou », « ch », j, â î oû) pour l'appli en
   français ; anglaise (u, sh, j, ā ī ū) pour l'anglais et l'arabe. Dans les deux : point sous les
   lettres lourdes (ḥ ṣ ḍ ṭ ẓ), ‘ pour le ‘ayn, ’ pour la hamza (jamais écrite en début de mot).
   Pas de majuscules.
3. **Rien n'est stocké** : calcul à l'affichage de la page (voir « Calcul »).
4. Une entrée invalide (texte vide, double espace, mot sans lettre, écriture inconnue, verset non
   entier) lève une `RangeError`.

## Le texte écrit déjà la prononciation

Le texte uthmani (version 0.18 du Complexe) porte les signes du mushaf de Médine :

| Signe                                  | Sens lu par les règles                              |
| -------------------------------------- | --------------------------------------------------- |
| U+06E1 soukoun                         | lettre dite sans voyelle                            |
| U+0652 petit zéro rond                 | lettre jamais dite                                  |
| lettre sans aucun signe                | fondue dans la lettre doublée suivante, ou cachée   |
| U+064B–U+064D / U+0657, U+065E, U+0656 | tanwin clair / tanwin qui se fond ou se cache       |
| U+06E2, U+06ED petit mîm               | iqlâb (n dit m devant b)                            |
| U+0670, U+06E5, U+06E6, U+06E7         | â, oû, î longs non écrits                           |
| U+06E0 zéro rectangulaire              | lettre dite seulement à l'arrêt (« ana » / « anâ ») |
| U+06E8 petit noun (21:88)              | un n non écrit                                      |
| U+0640 tatweel                         | porte les signes d'une lettre (voir `letters.ts`)   |

## Règles (une règle, au moins un test du même nom)

1. Voyelles longues : alif, waw, yâ de prolongation ; alif suscrit ; petits waw et yâ (ṣilat al-hâ’).
2. Chadda : consonne doublée ; dite une fois quand elle ouvre un verset (fusion avec le précédent).
3. Article : « al- » devant une lettre lunaire, assimilé devant une solaire (« ar-raḥmân »), aussi
   après « li » sans alif (« lil-mouttaqîn ») et « bi » (« bil-ghayb »).
4. Hamzat al-wasl : muette dans le verset, dite en début de verset avec sa voyelle (a devant
   l'article, ou devant la 3ᵉ lettre à damma — sauf « imchoû », 38:6 —, i sinon) ; une voyelle
   longue se raccourcit devant elle (« fi l-arḍ ») ; un tanwin devant elle devient « -ni ».
5. Idghâm entre deux mots : le son fondu s'écrit à la fin du mot qui le donne (« mir rabbihim »,
   « houdal lil-mouttaqîn ») ; une lettre cachée (ikhfâ’) reste « n ». La ghunna et les fusions
   sans chadda (و ي) ne sont pas écrites.
6. Iqlâb : n et tanwin dits m devant b (« mim ba‘di », « khâliqoum bacharan », « kasarâbim »).
7. Arrêt en fin de verset : voyelle brève tombée, tanwin « an » → « â », tâ’ marbouṭa → h,
   « -hoû » → « h », alif « d'arrêt » dit.
8. Lettres séparées (« alif lâm mîm », « kâf hâ yâ ‘ayn ṣâd », « ṭâ hâ ») : un seul mot latin.
9. Tatweel : donne sa voyelle à la lettre d'avant (« kallâ »), est une hamza (« chay’an »,
   « l-âna »), un yâ (« youḥyiya »), un n (« nounjî »), ou un î long (« ibrâhîm »).
10. Nom d'Allah : son â long non écrit (« llâhi », « lillâhi », « allâhoumma »).
11. Hamza après wa, fa, ka (fatha), bi, li (kasra) : un tiret (« wa-iyyâka », « bi-âyâti ») ;
    pas ailleurs (« ba’îsim », 7:165).
12. **Table des exceptions de Hafs** (`exceptions.ts`), chaque entrée « à relire » : imâla
    (11:41), ichmâm (12:11), tas-hîl (41:44), sakt (18:1, 36:52, 69:28, 75:27, 83:14), ص lu س
    (2:245, 7:69), ص plus courant que س (52:37), petit noun (21:88), yâ ouvert (27:36), deux
    lectures de ḍa‘f (30:54). Chaque entrée nomme son mot par sa place **et** par son arabe exact,
    vérifiés par les tests contre le texte.
13. Syllabes : une consonne suivie d'une voyelle ouvre une syllabe quand la courante a la sienne.
14. Sons à soigner : lettres lourdes, ‘ayn, hamza écrite, kh, gh, q, th, dh, dans l'ordre, une fois
    chacun ; une lecture spéciale de la table vient d'abord.

## Calcul

À l'affichage d'une page, jamais stocké. Mesuré sous Jest (Node, ce serveur) : tout le Coran
(6 236 versets, mots, syllabes et sons) en 2,5 à 3,8 s, soit environ 0,4 à 0,6 ms par verset et
quelques millisecondes par page. Précalculer coûterait 0,94 Mo (FR) + 0,90 Mo (EN) de JSON
(0,49 Mo compressés) et 155 000 chaînes en mémoire ; le code des règles pèse 42 ko de source.

## Ce qui n'est pas écrit (voulu)

Les arrêts à l'intérieur d'un verset (lecture continue), la ghunna, la durée des madd, les
préfixes collés (« wahouwa ») sauf devant une hamza. Ce n'est pas un cours de tajwîd.
