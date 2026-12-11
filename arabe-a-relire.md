# Phrases arabes à faire relire par un arabophone (D146)

Écrites par l'agent, **non validées**. Elles sont déjà dans l'appli : si une tournure est fausse ou
maladroite, il suffit de changer la valeur dans `src/i18n/locales/ar/reader.json`, clé
`discover.verseNumber`.

| Clé                                | Arabe écrit                    | Ce que ça doit dire                                                | Le français de référence                         |
| ---------------------------------- | ------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------ |
| `discover.verseNumber.text`        | المس رقم الآية لتفهم معناها.   | À un homme : touche le numéro du verset pour en comprendre le sens | Touche le numéro d'un verset pour le comprendre. |
| `discover.verseNumber.text_female` | المسي رقم الآية لتفهمي معناها. | À une femme : la même chose                                        | Touche le numéro d'un verset pour le comprendre. |
| `discover.verseNumber.hint`        | يغلق التلميح                   | Ce que VoiceOver dit du geste : « ferme l'astuce »                 | Ferme l'astuce                                   |

Points à vérifier en particulier :

1. **« المس / المسي »** : est-ce le bon verbe pour « toucher » un élément d'écran, ou faut-il
   « اضغط / اضغطي » (appuyer) ? L'appli dit ailleurs « touche un mot » (`reads-arabic-row`) :
   la relecture doit garder le même verbe partout.
2. **« رقم الآية »** : « le numéro du verset » — faut-il l'indéfini (« رقم آية ») puisque le
   français dit « le numéro **d'un** verset » ?
3. **« لتفهم معناها »** : « pour en comprendre le sens ». Le nom de la fonction dans l'appli est
   « Comprendre » (`understand`) ; faut-il reprendre le mot exact de l'onglet ?
4. **« يغلق التلميح »** : repris tel quel de l'astuce « Réciter » déjà dans l'appli
   (`discover.voice.hint`), donc déjà en place ; à confirmer quand même.
