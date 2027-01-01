# Spec — Le tableau des envies et l'avis du groupe

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2026-12-25
- **Complétée par** : [le parcours de l'ébauche](projet-parcours-de-l-ebauche.md), qui fixe les passages permis entre
  les colonnes, et [la page du voyage](projet-page-du-voyage.md), qui change l'apparence : trois colonnes, les refusées
  derrière un bouton, des cartes plus légères

## Objectif

La [première version des envies](projet-envies.md) donne une seule liste, que chacun trie à la main. À plusieurs, ce
tri convient mal : le dernier qui déplace une envie impose son ordre à tous, et rien ne dit ce que les autres en
pensent, ni où en est la discussion.

Cette spec le remplace par deux choses simples :

- un **statut** par envie, montré comme un **tableau en colonnes** : nouvelle, à travailler, retenue ou refusée ;
- un **avis** par membre sur chaque envie, dont le total **range les envies** de chaque colonne.

Comme pour le vote sur les devis ([vision](../vision.md#le-vote)), le score **éclaire** la décision et ne la prend
pas : c'est toujours un membre qui change une envie de colonne.

## User stories

- En tant que membre, je veux **voir où en est chaque envie**, afin de savoir ce qu'il reste à discuter.
- En tant que membre, je veux **déplacer une envie d'une colonne à l'autre**, afin de faire avancer la préparation du
  voyage.
- En tant que membre, je veux **donner mon avis** sur une envie en un geste, afin que mes préférences comptent autant
  que celles des autres.
- En tant que membre, je veux dire **« oui, mais »** et à quelle condition, afin que le groupe en tienne compte au lieu
  de découvrir le problème sur place.
- En tant que membre, je veux signaler ce qui est **indispensable** pour moi, afin que cela ne se perde pas dans la
  moyenne.
- En tant que membre, je veux **voir en haut de chaque colonne ce qui plaît le plus**, afin de décider ensemble plus
  vite.
- En tant que membre, je veux **refuser une envie sans la supprimer**, afin que le groupe s'en souvienne et ne la note
  pas à nouveau.

## Règles métier

### Le statut

1. Chaque envie a **un statut**, et un seul :

   | Statut       | Sens                                                    |
   | ------------ | ------------------------------------------------------- |
   | Nouvelle     | Elle vient d'être notée, personne ne l'a encore traitée |
   | À travailler | Elle intéresse : il faut la préciser ou en discuter     |
   | Retenue      | Le groupe la veut : elle servira à construire les devis |
   | Refusée      | Le groupe n'en veut pas : elle est gardée en mémoire    |

2. Ces quatre statuts sont **fixes** : ni un membre ni un plugin n'en ajoute. L'application s'appuie sur eux ; un
   devis, par exemple, partira des envies retenues (E3).
3. Une nouvelle envie est « Nouvelle ». **Tout membre du groupe** change le statut d'une envie, dans n'importe quel
   sens et à tout moment : une envie refusée peut revenir.
4. Le statut est **indépendant du type** (thème, destination, activité, à classer) : le type dit ce qu'est l'envie, le
   statut dit où en est le groupe.

### L'avis

1. Un membre donne **un avis** sur une envie, et un seul :

   | Avis          | Points | Sens                                                          |
   | ------------- | ------ | ------------------------------------------------------------- |
   | Indispensable | 4      | Sans cela, le voyage perd son intérêt pour moi                |
   | J'adore       | 3      | J'en ai très envie                                            |
   | Ça me va      | 2      | Je suis partant, sans plus                                    |
   | Oui, mais…    | 1      | Je suis partant à une condition, que je dis                   |
   | Pas pour moi  | 0      | Je n'en ai pas envie                                          |

2. Un avis peut porter un **commentaire** court, de 200 caractères au plus (« pas le matin », « si c'est moins de
   50 € »). L'application **pose une question qui dépend de l'avis** :

   | Avis          | Question posée                         | Commentaire |
   | ------------- | -------------------------------------- | ----------- |
   | Indispensable | Pourquoi est-ce si important ?         | facultatif  |
   | J'adore       | Qu'est-ce qui te plaît ?               | facultatif  |
   | Ça me va      | Quelque chose à ajouter ?              | facultatif  |
   | Oui, mais…    | À quelle condition ?                   | obligatoire |
   | Pas pour moi  | Qu'est-ce qui te gêne ?                | facultatif  |

   Changer d'avis garde le commentaire déjà écrit, que le membre peut corriger ou effacer ; retirer son avis le supprime.
3. Un membre a **trois « Indispensable » au plus par voyage** : si tout est indispensable, plus rien ne l'est. Pour en
   donner un quatrième, il change ou retire d'abord un des trois. Ceux des envies refusées ne comptent pas.
4. Il peut **changer** ou **retirer** son avis à tout moment, quel que soit le statut de l'envie. Personne ne donne ni ne
   change l'avis d'un autre. Noter une envie ne donne pas d'avis à la place de son auteur.
5. Le **score** d'une envie est la somme des points de ses avis. Sans avis, il vaut 0.
6. L'application montre, pour chaque envie, son score, **le nombre de chaque avis**, **qui a donné lequel** et les
   commentaires. Une envie sans avis se distingue ainsi d'une envie qui ne plaît à personne.
7. Un « Indispensable » et un « Oui, mais… » **se voient d'un coup d'œil** sur l'envie, quel que soit son score : le
   total ne doit cacher ni ce qui compte beaucoup pour une personne, ni une condition.
8. Un avis ou un score **ne change jamais le statut** d'une envie. Mais **refuser** une envie indispensable pour
   quelqu'un demande une confirmation, qui dit pour qui : on en parle avant.

### Le tableau

1. Le tableau a **une colonne par statut**, dans l'ordre : Nouvelle, À travailler, Retenue, Refusée. Chaque colonne dit
   combien d'envies elle contient.
2. Dans une colonne, les envies sont rangées **par score, du plus haut au plus bas** ; à égalité, la plus ancienne
   d'abord. L'ordre est le même pour tous les membres. **Le tri à la main disparaît.**
3. Chaque envie montre son texte, son type, sa note, son auteur, son score et ses avis.
4. On change une envie de colonne **à la souris**, en la glissant, ou **au clavier**, par un menu : tout ce que fait la
   souris se fait aussi au clavier.

### Les destinations

1. Rattacher un thème ou une activité à une destination reste possible, avec les mêmes règles. Une envie rattachée a
   **son propre statut et ses propres avis** : on peut retenir Lisbonne et refuser le Tram 28.
2. Une envie rattachée n'est plus montrée sous sa destination, puisqu'elles peuvent être dans deux colonnes : elle
   **porte le nom de sa destination**.
3. Le tableau peut se **limiter à une destination** : il ne montre alors qu'elle et les envies qui lui sont
   rattachées, pour voir ce qu'elle offre.
4. Changer le statut d'une destination ne change pas celui de ses envies (« Décisions » ci-dessous,
   point 3).

### Ce que cette spec change dans la première

- « Trier et regrouper », règles 1, 3 et 4 de la [spec des envies](projet-envies.md) : il n'y a plus d'ordre choisi à la
  main, ni de liste sous chaque destination. Une envie détachée perd seulement le nom de sa destination.
- « Décisions », point 3 : on peut désormais **écarter** une envie sans la supprimer. La suppression reste, définitive,
  pour une erreur ou un doublon ; elle supprime aussi les avis donnés, et l'avertissement le dit.
- Les envies déjà notées deviennent « Nouvelles », sans avis.
- Tout le reste ne change pas : noter, préciser, qui voit quoi, et les règles « Partout ». Si deux membres changent le
  statut d'une envie en même temps, le dernier enregistrement l'emporte ; deux membres qui donnent leur avis en même
  temps ne se gênent pas, chacun a le sien.

## Critères d'acceptation

- **Étant donné** le voyage « Été en Bretagne », **quand** je note « Kayak », **alors** elle apparaît dans la colonne
  « Nouvelle », avec un score de 0 et sans avis.
- **Étant donné** « Kayak » dans « Nouvelle », **quand** je la mets dans « À travailler », à la souris ou au clavier,
  **alors** elle y est pour tous les membres, à leur prochaine lecture, et garde ses avis.
- **Étant donné** « Kayak » sans avis, **quand** je choisis « J'adore » et « Member B » « Ça me va », **alors** son score
  est 5, et chacun voit qui a donné quel avis.
- **Étant donné** mon avis « J'adore » sur « Kayak », **quand** je choisis « Pas pour moi », **alors** il remplace le
  premier ; **quand** je le retire, **alors** il ne compte plus et n'est plus affiché.
- **Étant donné** « Kayak », **quand** je choisis « Oui, mais… » sans dire de condition, **alors** l'avis est refusé avec
  la raison ; **quand** j'écris « pas le matin », **alors** il est enregistré, et la condition se voit sur l'envie.
- **Étant donné** « Kayak », **quand** je choisis « Pas pour moi », **alors** l'application me demande ce qui me gêne ;
  je peux écrire « j'ai le mal de mer » ou ne rien écrire, et mon avis est enregistré dans les deux cas.
- **Étant donné** trois envies que j'ai marquées « Indispensable », **quand** j'en marque une quatrième, **alors** c'est
  refusé, et l'application nomme les trois premières.
- **Étant donné** « Kayak », indispensable pour « Member B », **quand** je la mets dans « Refusée », **alors**
  l'application me dit qu'elle est indispensable pour « Member B » et me demande de confirmer ; si j'annule, elle
  reste où elle était.
- **Étant donné** « Voile » (score 2), « Kayak » (score 5) et « Phare » (score 2, notée avant « Voile ») dans la même
  colonne, **alors** l'ordre est « Kayak », « Phare », « Voile », pour tous les membres.
- **Étant donné** une envie que tout le groupe adore, **alors** elle reste dans sa colonne tant qu'aucun membre ne la
  déplace.
- **Étant donné** « Kayak » rattachée à « Golfe du Morbihan », **quand** je retiens la destination, **alors** « Kayak »
  garde son statut, et montre toujours le nom de sa destination.
- **Étant donné** le tableau limité à « Golfe du Morbihan », **alors** je ne vois qu'elle et ses envies, dans leurs
  colonnes ; **quand** je retire cette limite, **alors** toutes les envies reviennent.
- **Étant donné** « Member C », membre d'un autre groupe, **quand** il demande les avis d'une envie, en donne un ou
  change son statut, **alors** le serveur refuse, sans révéler que l'envie existe ; un test le vérifie.
- **Étant donné** « Kayak » avec deux avis, **quand** je la supprime, **alors** l'avertissement dit que ses avis seront
  supprimés aussi, et ils le sont si je confirme.
- **Étant donné** le serveur injoignable, **quand** je donne un avis ou change une envie de colonne, **alors**
  l'application dit que le serveur ne répond pas, l'envie reste où elle était, et rien n'est mis en attente.

## Cas limites

- **Données personnelles** : un avis dit ce qu'une personne aime, et un commentaire peut dire plus (santé, budget, vie
  de famille). L'application rappelle, là où on l'écrit, que tout le groupe le lira. L'avis n'est vu que des membres du groupe, avec leur nom
  affiché, et n'apparaît ni dans les journaux ni dans la télémétrie.
- **Un voyageur sans compte** (un enfant, par exemple) ne donne pas d'avis : seuls les membres en donnent.
- **Envie indispensable qui revient de « Refusée »** alors que son membre en a déjà trois autres : l'avis reste, il en
  a quatre, et ne peut plus en donner avant d'être revenu sous trois.
- **Envie que quelqu'un d'autre marque indispensable pendant qu'on confirme son refus** : le refus confirmé passe, sans
  redemander. C'est un travail collectif, et l'envie peut revenir.
- **Voyage préparé seul** : le tableau et les avis fonctionnent de la même façon, avec un seul avis par envie.
- **Texte changé après des avis** (« Lisbonne » devient « Porto ») : les avis restent, chacun peut changer le sien.
- **Envie supprimée pendant qu'un autre membre donne son avis** : l'application dit que cette envie n'existe plus.
- **Beaucoup d'envies** : le tableau reste utilisable avec quelques centaines d'envies.
- **Fenêtre étroite** : si les quatre colonnes ne tiennent pas, toutes restent accessibles.
- **Dates, fuseaux, argent** : rien de nouveau.

## Hors périmètre

- Des **colonnes personnalisées** par groupe.
- Le **vote sur les devis** et ses points dégressifs (E3) : il ne change pas.
- La construction d'un **devis à partir des envies retenues** : E3.
- La **discussion** sur une envie, avec des réponses (E6) : un commentaire accompagne un avis, on n'y répond pas.
- Des **étiquettes libres** (« enfants », « pluie ») pour classer plus finement.
- Un **avis au nom d'un voyageur** sans compte.
- Les changements des autres membres **poussés sans rien faire** (ADR-0018, décision 3), comme pour le reste.
- L'**apparence** du tableau : elle vient avec le design.

## Décisions

Tranchées par l'utilisateur le 2026-12-25 ; aucune question ne reste ouverte.

1. **Quelles colonnes ?** **Nouvelle, À travailler, Retenue, Refusée**, fixes.
2. **Voit-on qui a donné quel avis ?** **Oui, avec les noms**, puisque le groupe prépare le voyage ensemble. Des avis
   anonymes seraient plus libres, mais se devinent vite dans un petit groupe.
3. **Refuser une destination refuse-t-il aussi ses envies ?** **Non** : une activité peut servir ailleurs, et on ne
   change rien sans que le membre l'ait demandé.
4. **Limiter les « Indispensable » ?** **Trois par membre et par voyage** : sans limite, le mot perdrait vite son sens.
5. **Que devient l'avis d'un membre qui quitte le groupe ?** **Il ne compte plus**, puisqu'il ne part plus. Cela ne
   servira qu'avec la gestion des groupes.
6. **Combien d'avis, et peut-on les commenter ?** **Cinq avis**, d'« Indispensable » à « Pas pour moi », chacun avec un
   commentaire dont la question dépend de l'avis. La discussion, avec des réponses, viendra avec la collaboration (E6).
