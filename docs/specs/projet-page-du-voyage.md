# Spec — La page du voyage, les cartes et la page d'une envie

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2027-01-01
- **Complète** : [le tableau et l'avis du groupe](projet-tableau-et-avis-des-envies.md), [le parcours de
  l'ébauche](projet-parcours-de-l-ebauche.md), [le design et l'ambiance](projet-design-et-ambiance.md)

## Objectif

Donner envie de préparer le voyage, avec moins de texte et des cartes plus légères :

- **la page du voyage** montre les envies en colonnes, et la place va à celles dont le groupe discute ;
- **une carte** ne montre que ce qui compte à ce moment-là : donner son avis, voir qui est d'accord, ou retenir ;
- **la page d'une envie** s'ouvre sur son image, et se modifie directement.

Ce que l'application **sait faire ne change pas** : mêmes types, mêmes avis, mêmes réserves, mêmes règles pour retenir ou
refuser. C'est la façon de le montrer qui change.

## User stories

- En tant que membre, je veux **voir d'un coup d'œil où l'on attend mon avis**, et le donner sans ouvrir l'envie.
- En tant que membre, je veux **noter une envie en choisissant son type**, afin de ne plus avoir à la classer ensuite.
- En tant que membre, je veux **voir les images des envies**, afin d'avoir envie d'y aller.
- En tant que membre, je veux **savoir ce qui bloque une envie**, afin de faire avancer le groupe.
- En tant que membre qui arrive sur un voyage tout neuf, je veux **savoir par où commencer**.

## Règles métier

### Le haut de la page

1. On y trouve le retour aux voyages, le nom du voyage, ses voyageurs et ses réglages. Les voyageurs et les réglages
   ouvrent les mêmes panneaux qu'aujourd'hui.
2. Le **chemin des sept étapes** reste, avec une icône et un nom par étape. Les étapes à venir sont plus discrètes, et le
   disent au survol, au clavier et au lecteur d'écran, au lieu de l'écrire sept fois.

### Noter une envie

1. Un champ **« De quoi avez-vous envie ? »** reste en haut de la page. Écrire puis appuyer sur Entrée note l'envie sans
   type, **« à classer »**, comme aujourd'hui.
2. Le bouton **« + »** ouvre la **liste des six types** : un lieu, une activité, un moment, un hébergement, un transport,
   un thème. Chacun a son icône et sa couleur.
3. Choisir un type le place **devant le champ**, qui pose alors la bonne question (« Quel lieu ? »). Ce qui était déjà écrit
   est gardé. Le « + » devient **« Noter »**. On peut changer de type, ou l'enlever.
4. Une fois l'envie notée, le champ se vide, **le type aussi**, et on peut en noter une autre aussitôt.
5. Si l'envoi échoue, le texte et le type **restent**, avec la raison.
6. Quand le voyage n'a **aucune envie**, la page ne montre que le champ, en grand, et les six types en raccourcis.

### Les colonnes

1. Trois colonnes : **Nouvelles**, **À travailler**, **Retenues**, chacune avec son icône et son nombre d'envies.
   « À travailler » est la plus large.
2. Les envies **refusées** ne prennent plus une colonne. Un bouton dit combien il y en a, et les montre quand on le
   demande. Rien quand il n'y en a pas.
3. Dans une colonne, l'ordre ne change pas : par score, puis de la plus ancienne à la plus récente.
4. On déplace une envie **à la souris**, en la glissant, ou **par son menu**, au clavier aussi. Pendant qu'on en glisse une
   qui peut être refusée, « Refusées » devient un endroit où la poser.
5. Quand il y a au moins un lieu, un filtre limite la page **à un lieu** et aux envies qui lui sont rattachées.
6. Dans une fenêtre étroite, « À travailler » passe au-dessus des deux autres. On ne fait jamais défiler la page de côté.

### Les cartes

1. Une envie **nouvelle** ou **retenue** est une **ligne** : une petite image, ou l'icône de son type sur sa couleur, puis
   son nom.
2. Une envie **à travailler** est une **affiche** : son image en grand, et **le logo de son type, grand et transparent**, en
   haut. Sans image, l'affiche montre l'image de fond du voyage, teintée de la couleur du type.
3. L'image d'une envie est **la première** de ses images.
4. Sous le nom, une seule précision : **le lieu** auquel elle est rattachée ou, pour une envie de temps, sa **période** et sa
   **durée**.
5. Une carte nouvelle ou à travailler montre ensuite, selon le cas :
   - les **cinq avis**, en icônes, tant que **je n'ai pas donné le mien** ;
   - sinon, **les membres du groupe** : une pastille pleine pour qui est d'accord, en pointillés pour les autres.
6. Une affiche montre aussi **le nombre de réserves**, s'il y en a, et **« Retenir »** quand l'envie est prête.
7. Une **étoile** signale une envie **indispensable** pour quelqu'un, dans toutes les colonnes.
8. Cliquer sur un avis **le donne aussitôt**, sans commentaire. « Oui, mais… » demande d'abord sa condition, puisqu'elle est
   obligatoire. Ensuite, on le change ou on le commente depuis la page de l'envie, ou depuis son menu.
9. Le reste se lit sur la page de l'envie : la note, l'auteur, le score, les commentaires, le nombre d'images, de documents
   et de liens.
10. Cliquer ailleurs sur la carte ouvre l'envie.

### La page d'une envie

1. Elle s'ouvre sur **son image en grand**, avec son nom dessus, son type et son statut. Les autres images sont en
   vignettes ; en choisir une la montre à la place. On en ajoute au même endroit.
2. À gauche, **l'envie** : sa note, où c'est, sa période et sa durée pour une envie de temps, ses documents et ses liens.
3. À droite, **le groupe** : combien de membres sont d'accord et combien il en faut, mon avis, celui des autres, les
   questions, et l'action suivante (« On y travaille », « Retenir cette envie »).
4. On **modifie directement sur la page** : il n'y a pas de mode « modification » à ouvrir.
5. La barre **« Annuler » et « Enregistrer »** n'apparaît que s'il y a **un changement à enregistrer**, et dit combien. Elle
   reste visible en bas de la fenêtre.
6. Les règles de l'enregistrement ne changent pas ([le design](projet-design-et-ambiance.md), « La page d'une envie ») : rien
   n'est visible des autres avant « Enregistrer », et rien n'est écrasé en silence. Un avis, une question ou un changement
   de statut part toujours tout de suite.
7. Ce qui est **vide** tient en une ligne qui invite à le remplir (« Où : placer sur la carte »).

### L'apparence

1. Une icône garde **toujours le même sens**, et donne son nom au survol, au clavier et au lecteur d'écran.
2. Une information n'est **jamais donnée par la seule couleur** : un type a aussi son icône, une pastille son contour.
3. Un texte écrit sur une image a un contraste d'au moins **4,5 pour 1**, et un logo d'au moins **3 pour 1**, quelle que soit
   l'image.
4. Les couleurs de la page viennent toujours de **l'ambiance** du voyage. Celles des six types sont fixes, avec une version
   pour les ambiances sombres.

### Ce que cette spec change dans les précédentes

- **Une carte montre une image.** La spec des [images](projet-images-et-pieces-jointes.md) disait non : elle en donnait
  seulement le nombre.
- **Le type « Temps » s'appelle « Moment »** partout, comme dans la liste des six types.
- **Une carte ne montre plus** sa note, son auteur, son score ni le détail des avis. La spec du
  [tableau](projet-tableau-et-avis-des-envies.md) les y mettait ; ils sont sur la page de l'envie.
- **Les refusées** n'ont plus leur colonne.
- **Une envie peut recevoir son type** au moment où on la note.
- **Une étape à venir** ne l'écrit plus sous son nom. La spec du [design](projet-design-et-ambiance.md) le demandait ; elle
  le dit au survol, au clavier et au lecteur d'écran.

## Critères d'acceptation

Noter une envie :

- **Quand** j'écris « Kayak » puis Entrée, **alors** « Kayak » est dans « Nouvelles », à classer, et le champ est vide.
- **Étant donné** « Donnant » écrit dans le champ, **quand** je choisis « Un lieu » dans la liste du « + » puis « Noter »,
  **alors** « Donnant » est dans « Nouvelles », avec le type « Lieu ».
- **Étant donné** le serveur injoignable, **quand** je note une envie, **alors** son texte et son type restent dans le
  champ, avec la raison ; **quand** je recommence, **alors** elle n'est notée qu'une fois.
- **Étant donné** un voyage sans envie, **quand** je l'ouvre, **alors** je ne vois que le champ et les six raccourcis ;
  **quand** je note la première, **alors** les colonnes apparaissent.

Les cartes :

- **Étant donné** une envie à travailler sans mon avis, **quand** je clique sur « J'adore », **alors** les cinq avis laissent
  la place aux pastilles des membres, et la mienne est pleine.
- **Quand** je clique sur « Oui, mais… », **alors** l'application me demande à quelle condition ; **quand** j'abandonne,
  **alors** aucun avis n'est donné.
- **Étant donné** trois « Indispensable » déjà donnés, **quand** je clique sur l'étoile d'une quatrième envie, **alors**
  l'application refuse et montre les trois autres.
- **Étant donné** une question ouverte et un « Oui, mais… », **alors** l'affiche indique 2 réserves et ne propose pas
  « Retenir ».
- **Étant donné** une envie prête, **quand** je clique sur « Retenir », **alors** elle passe dans « Retenues ».
- **Étant donné** une activité sans image, **alors** son affiche montre le logo d'activité sur l'image du voyage teintée.
- **Étant donné** une envie refusée, **quand** j'ouvre « 1 envie refusée », **alors** je la vois et je peux la remettre à
  travailler.

La page d'une envie :

- **Quand** j'ouvre une envie, **alors** aucune barre d'enregistrement n'est visible ; **quand** je change son nom et sa
  note, **alors** elle apparaît avec « 2 changements ».
- **Étant donné** un changement non enregistré, **quand** je donne mon avis, **alors** il part aussitôt, et mon changement
  attend toujours.
- **Étant donné** trois images, **quand** je choisis la deuxième vignette, **alors** elle prend la place de la grande ; la
  carte, elle, montre toujours la première.

Partout :

- **Quand** j'utilise seulement le clavier, **alors** je peux noter une envie avec son type, donner mon avis, changer une
  envie de colonne, voir les refusées et ouvrir une envie.

## Cas limites

- **Une envie « à classer »** a une icône neutre, et sa couleur est celle de l'ambiance.
- **Un nom long** est coupé après trois lignes sur une carte ; il se lit en entier sur sa page, au survol et au clavier.
- **Un groupe nombreux** : les cinq premières pastilles, ceux qui sont d'accord d'abord, puis « +4 ».
- **Une image qui ne se charge pas** : la carte se montre comme une envie sans image.
- **Beaucoup d'envies avec une image** : une image n'est chargée que lorsque sa carte approche de l'écran.
- **L'envie change de colonne pendant que je la regarde** (un autre membre la déplace) : elle se déplace, et le clavier reste
  sur elle.
- **Contraste élevé de Windows** : les images disparaissent, les noms, les icônes et les contours restent.
- **Animations réduites** : aucun mouvement.
- **Données personnelles** : les images des envies restent sur le serveur du groupe. Rien n'est écrit sur le poste ni dans
  les journaux.
- **Fuseaux, argent** : rien de nouveau.

## Découpage proposé

1. **La page du voyage** : le haut de la page, noter une envie, le voyage tout neuf, les trois colonnes et les refusées.
2. **Les cartes** : les lignes, les affiches, l'avis en un clic.
3. **La page d'une envie**.

## Hors périmètre

- **La vue carte**, mise de côté, et **toutes les envies en affiches**, dessinée mais non retenue.
- **Choisir l'image principale** d'une envie, ou changer l'ordre de ses images.
- Les **pages des autres étapes**, dont le chiffrage.
- **Trier ou chercher** dans les envies, et modifier **plusieurs envies** à la fois.
- L'apparence sur **mobile**.

## Décisions

Le 2027-01-01, par l'utilisateur, à partir des maquettes.

1. **Des colonnes ou des affiches ?** Les colonnes, avec les icônes proposées.
2. **Comment noter une envie quand il y en a déjà ?** Le « + » ouvre la liste des types, les mêmes que les raccourcis d'un
   voyage tout neuf.
3. **Les avis et les réserves ?** Comme sur les maquettes : cinq icônes, et un nombre de réserves.
4. **Le type sur une affiche ?** Un grand logo transparent, avec ou sans image.
5. **Dans quel ordre ?** La page du voyage, puis les cartes, puis la page d'une envie.
6. **Une image sur les cartes ?** Oui, alors que la spec des images disait non.
7. **Où vont les refusées ?** Derrière un bouton, plutôt que dans une colonne.
8. **Le type revient-il à « aucun »** après chaque envie notée ? Oui : on ne classe pas la suivante par erreur.
