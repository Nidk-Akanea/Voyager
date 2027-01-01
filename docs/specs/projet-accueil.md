# Spec — L'accueil : les voyages, un moment à la fois

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2027-01-01
- **Complète** : [le voyage et ses voyageurs](projet-voyage-et-voyageurs.md), [le design et
  l'ambiance](projet-design-et-ambiance.md)

## Objectif

Donner envie dès l'ouverture, et retrouver un voyage d'un coup d'œil, même quand il y en a beaucoup :

- les voyages sont rangés selon **leur moment** : en préparation, prêts à partir, réalisés ;
- **la forme d'un voyage change avec son moment** : une affiche, puis un grand billet avec un compte à rebours, puis une
  carte postale ;
- un voyage commence par une page simple : **« On part où ? »**, un nom et une ambiance.

## User stories

- En tant que membre, je veux **voir mes voyages en images**, afin d'avoir envie d'y revenir.
- En tant que membre, je veux **distinguer ce qu'on prépare, ce qui nous attend et ce qu'on a vécu**, afin de m'y retrouver.
- En tant que membre, je veux **savoir dans combien de jours on part**, afin de m'en réjouir et de m'organiser.
- En tant que membre, je veux **voir où l'on attend mon avis**, afin de ne pas bloquer le groupe.
- En tant que membre, je veux **déclarer un voyage prêt**, afin que tout le groupe le sache.
- En tant que membre, je veux **retrouver nos anciens voyages par année**, comme des souvenirs.

## Règles métier

### Le moment d'un voyage

1. Un voyage a **un seul moment** à la fois, le même pour tout le groupe :

   | Moment         | Quand                                                              |
   | -------------- | ------------------------------------------------------------------ |
   | En préparation | Dès sa création, tant que le groupe ne l'a pas déclaré prêt        |
   | Prêt à partir  | Le groupe l'a déclaré prêt, et le jour du départ n'est pas arrivé  |
   | En voyage      | Du jour du départ au jour du retour, tous deux compris             |
   | Réalisé        | À partir du lendemain du retour                                    |

2. **Tout membre du groupe** déclare un voyage prêt, en donnant **le jour du départ et celui du retour**. Le retour peut
   être le jour du départ, jamais avant.
3. Si une seule envie de temps retenue a une période précise, ses dates sont **proposées**. On peut les changer.
4. Déclarer un voyage prêt ne demande **rien d'autre** : aucune étape n'est obligatoire, et l'ébauche reste modifiable.
5. Un voyage prêt peut **changer de dates**, ou **revenir en préparation**. Ses dates sont alors gardées, et proposées la
   fois suivante.
6. Ensuite, le voyage **change de moment tout seul**, selon la date du jour.
7. On peut déclarer prêt un voyage dont les dates sont **passées** : il est aussitôt réalisé. C'est ainsi qu'on ajoute un
   ancien voyage.
8. Le moment ne remplace pas **le chemin des étapes** : il dit où en est le voyage dans le calendrier, pas ce qu'on y
   regarde.

### L'accueil

1. L'accueil montre **un moment à la fois**. Un chemin de trois points, en haut, passe de l'un à l'autre : « En
   préparation », « Prêts à partir », « Réalisés ». Chacun porte son icône, son nom et son nombre de voyages.
2. Il s'ouvre sur **« En préparation »**. Quand on revient d'un voyage, il retrouve le moment qu'on regardait.
3. Un voyage **en cours** est montré en grand, au-dessus du chemin, quel que soit le moment choisi.
4. Chaque voyage est montré par **son image de fond**, celle de la collection ou celle du groupe, toujours bien visible,
   quelle que soit la présence réglée dans ses pages. Cliquer n'importe où dessus l'ouvre.
5. Un moment **sans voyage** le dit en une phrase courte.
6. À partir de **dix voyages**, tous moments réunis, un champ **« Chercher »** apparaît. Il cherche dans les noms, sans
   tenir compte des majuscules ni des accents. Les trois nombres suivent, pour voir où sont les résultats.

### L'affiche : en préparation

1. L'affiche montre le nom du voyage, ses voyageurs, et **le chemin des sept étapes** en petit, avec le nom de l'étape en
   cours.
2. **L'étape en cours** est la plus avancée où le groupe a commencé quelque chose. Personne ne la choisit, et elle ne
   verrouille rien. Tant que seule l'ébauche est construite, c'est l'ébauche.
3. Un cœur et un nombre disent combien d'envies, nouvelles ou à travailler, **attendent encore mon avis**. Rien quand il
   n'y en a pas.
4. Les affiches sont rangées de la dernière ouverte à la plus ancienne. L'application retient cet ordre **sur ce poste**.
   Un voyage jamais ouvert passe devant.

### Le grand billet : prêt à partir

1. Le billet montre le nom, les dates, les voyageurs et **le nombre de jours avant le départ**. La veille, il dit
   « demain ».
2. Les billets sont rangés du **départ le plus proche** au plus lointain.

### La carte postale : réalisé

1. La carte postale montre l'image et le nom. Les voyageurs et les dates apparaissent au survol et au clavier.
2. Les cartes sont rangées **par année de départ**, la plus récente d'abord.

### Nouveau voyage

1. « Nouveau voyage » ouvre une page : **« On part où ? »**, un nom et une ambiance : une image de la collection, ou **une
   image à soi**, prise sur le PC. Le fond de la fenêtre suit l'image choisie.
2. Seul **le nom** est obligatoire. Sans autre choix, l'ambiance est la mer. Le reste se règle ensuite, comme aujourd'hui.
3. « Créer » ouvre aussitôt le voyage, sur son ébauche.
4. Quand le groupe **n'a aucun voyage**, l'accueil est directement cette page.
5. Une image à soi suit les règles du [design](projet-design-et-ambiance.md), « Une image à nous ». Elle **reste sur le PC
   jusqu'à « Créer »** : le groupe ne la voit qu'une fois le voyage créé.
6. Si le voyage est créé mais que l'image ne part pas, l'application le dit : on **réessaie**, ou on ouvre le voyage sans
   elle, sur l'image mer.

### L'apparence

1. L'accueil garde le style d'un voyage à la mer : **l'image mer derrière la page**, et les couleurs qui en sont tirées.
2. Un texte écrit sur une image repose sur une zone assombrie, avec **un contraste d'au moins 4,5 pour 1**, quelle que soit
   l'image.
3. Une icône garde **toujours le même sens** dans toute l'application. Une icône sans texte donne son nom au survol, au
   clavier et au lecteur d'écran.
4. Quand la fenêtre est étroite, les voyages passent à la ligne : on ne fait jamais défiler la page de côté.

### Ce que cette spec change dans les précédentes

- L'accueil a une image de fond. Jusqu'ici, il n'y en avait pas hors d'un voyage. « Voyageurs » et « À propos » prennent
  la même, pour que la fenêtre ne change pas d'aspect d'une page à l'autre.
- Un voyage peut recevoir son ambiance **dès sa création**.
- Un voyage a maintenant **des dates**, mais seulement une fois déclaré prêt.

## Critères d'acceptation

Le moment :

- **Étant donné** « Été en Bretagne », en préparation, **quand** un membre le déclare prêt du 10 au 17 juillet, **alors**
  tout le groupe le voit dans « Prêts à partir », avec le nombre de jours avant le 10 juillet.
- **Étant donné** une seule envie de temps retenue, du 10 au 17 juillet, **quand** je déclare le voyage prêt, **alors** ces
  dates me sont proposées.
- **Étant donné** un voyage prêt du 10 au 17 juillet, **quand** nous sommes le 10 ou le 17, **alors** il est en voyage, et
  montré au-dessus du chemin ; **quand** nous sommes le 18, **alors** il est dans « Réalisés ».
- **Quand** je donne un retour avant le départ, **alors** c'est refusé, avec la raison, et rien ne change.
- **Étant donné** un voyage prêt, **quand** un membre le remet en préparation, **alors** il redevient une affiche, et ses
  dates me sont proposées la fois suivante.
- **Quand** je déclare prêt un voyage dont le retour est passé, **alors** il est dans « Réalisés », à son année.

L'accueil :

- **Étant donné** trois envies nouvelles et une retenue, et mon avis sur une des trois, **quand** je regarde l'affiche,
  **alors** le cœur indique 2.
- **Étant donné** un voyage dont la présence de l'image est à 0 %, **quand** je regarde l'accueil, **alors** son affiche
  montre quand même son image.
- **Étant donné** douze voyages, **quand** je cherche « ecrins », **alors** « Tour des Écrins » est trouvé, et les trois
  nombres ne comptent que les résultats.
- **Étant donné** que je regardais « Réalisés », **quand** j'ouvre une carte postale puis reviens, **alors** je retrouve
  « Réalisés ».
- **Étant donné** un groupe sans voyage, **quand** j'ouvre l'application, **alors** je vois « On part où ? ».
- **Quand** je crée « Tour des Écrins » avec l'ambiance montagne, **alors** son ébauche s'ouvre avec la montagne derrière.
- **Quand** je choisis ma photo et crée « Tour des Écrins », **alors** son ébauche s'ouvre avec ma photo derrière, et elle
  est parmi les images du groupe de ce voyage.
- **Étant donné** ma photo choisie, **quand** je reviens à l'accueil sans créer, **alors** rien n'a été envoyé au serveur.
- **Quand** j'utilise seulement le clavier, **alors** je peux changer de moment, ouvrir un voyage et en créer un.

## Cas limites

- **Fuseaux horaires** : les dates d'un voyage sont des jours de calendrier, sans heure. Le jour d'aujourd'hui est celui du
  PC de chaque membre : deux membres très éloignés peuvent voir un jour d'écart.
- **L'application reste ouverte à minuit** : le nombre de jours et le moment suivent, sans la relancer.
- **Deux membres changent les dates** en même temps : la dernière modification l'emporte, comme pour le nom.
- **Un nom très long** est coupé après trois lignes ; il se lit en entier au survol et au clavier.
- **Beaucoup de voyageurs** : les premiers sont montrés, puis « +3 ».
- **Une image du groupe** qui ne se charge pas laisse la place à l'image mer.
- **Données personnelles** : les dates d'un voyage disent quand des personnes sont absentes de chez elles. Elles ne sont
  vues que par le groupe, et n'apparaissent pas dans les journaux.
- **Mouvements réduits** dans Windows : aucune animation.
- **Serveur injoignable** : l'accueil le dit, comme aujourd'hui.

## Découpage proposé

1. **Les affiches** : l'image de fond, le chemin des trois moments, les affiches, « On part où ? ». « Prêts à partir » et
   « Réalisés » sont visibles et marqués « à venir ».
2. **Prêt à partir et réalisé** : les dates, déclarer un voyage prêt, les billets, le voyage en cours, les cartes postales.
3. **Chercher** un voyage.

## Hors périmètre

- **La vue des envies** et ses cartes : elles auront leur propre spec, après l'accueil.
- Les **dates d'un voyage en préparation** : elles viendront avec la planification.
- L'**heure** du départ, et un rappel avant le départ.
- Le **carnet de voyage** derrière une carte postale, avec ses photos.
- **Plusieurs groupes** : l'accueil montre le groupe de l'utilisateur, comme aujourd'hui.
- **Archiver** un voyage abandonné.

## Décisions

Le 2027-01-01, par l'utilisateur, à partir des maquettes.

1. **Le style ?** Celui du voyage à la mer, du deuxième tour de maquettes.
2. **Comment ranger les voyages ?** En trois familles : ceux qu'on construit, ceux qui sont prêts et attendent leur date,
   ceux qu'on a faits.
3. **Tout sur une page, ou un moment à la fois ?** Un moment à la fois : les affiches restent grandes, même avec beaucoup
   de voyages.
4. **Comment passe-t-on d'un moment à l'autre ?** Le groupe déclare le voyage prêt ; il devient réalisé tout seul après le
   retour.
5. **Où va un voyage en cours ?** Tout en haut de l'accueil, en grand, pendant toute sa durée.
6. **Une image à soi dès la création ?** Oui, en plus de la collection (ajouté le même jour, après essai de la tranche 1).
7. **L'image mer derrière « Voyageurs » et « À propos » aussi ?** Oui.
