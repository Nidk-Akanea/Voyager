# Spec — Les envies du voyage

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2026-12-20
- **Complétée par** : [le tableau des envies et l'avis du groupe](projet-tableau-et-avis-des-envies.md), qui remplace
  le tri à la main et les listes sous chaque destination, puis
  [le parcours de l'ébauche](projet-parcours-de-l-ebauche.md), qui revoit les types d'envie, puis
  [les détails d'une envie](projet-details-d-une-envie.md), qui met la note en forme et la porte à 5 000 caractères

## Objectif

Poser la deuxième brique du cœur, après [le voyage et ses voyageurs](projet-voyage-et-voyageurs.md) : les
**envies**. Avant de construire des devis, un groupe commence par lister ce qu'il aimerait faire : des thèmes, des
destinations, des activités (l'**idéation**). Puis il trie, précise et regroupe ces idées (l'**affinage**). Les
devis partiront de là (E3).

Comme la brique précédente, celle-ci reste au **strict minimum** : une liste d'idées partagée par le groupe, qu'on
classe et qu'on ordonne. Les lieux, les prix et les votes viendront avec d'autres specs.

## User stories

- En tant que membre d'un groupe, je veux **noter une envie** dans un voyage en quelques mots, sans avoir à la
  classer tout de suite, afin de ne pas perdre une idée.
- En tant que membre, je veux **voir les envies de tout le groupe** pour ce voyage, afin de savoir ce qui intéresse
  chacun.
- En tant que membre, je veux **préciser une envie** (son texte, une note, son type : thème, destination ou
  activité), afin qu'elle soit utilisable pour construire un devis.
- En tant que membre, je veux **trier les envies** dans l'ordre qui nous convient, afin de mettre en avant ce qui
  compte le plus.
- En tant que membre, je veux **regrouper des envies** sous une destination (les activités qu'on ferait à Lisbonne,
  par exemple), afin de voir ce que chaque destination offre.
- En tant que membre, je veux **supprimer une envie** abandonnée, afin que la liste reste lisible.

## Règles métier

### L'envie

1. **Une envie** appartient à **un voyage**. Elle a un **identifiant** propre, stable et jamais réutilisé.
2. Une envie a :
   - un **texte** : obligatoire, de 1 à 200 caractères (« Lisbonne », « Faire du kayak », « Plutôt nature ») ;
   - une **note** : un texte libre, facultatif, de 1 000 caractères au plus, qui accepte les retours à la ligne
     (un lien, un prix vu quelque part, une remarque) ;
   - un **type**, facultatif : **thème**, **destination** ou **activité**. Sans type, l'envie est « à classer »
     (principe « du générique au précis ») : on la note d'abord, on la classe pendant l'affinage ;
   - son **auteur** : le membre qui l'a notée, et la **date** à laquelle il l'a fait.

   Les textes sont nettoyés comme ceux d'un voyageur : espaces de début et de fin retirés, caractères de contrôle et
   d'écriture bidirectionnelle retirés ; seule la note accepte les retours à la ligne. Deux envies peuvent porter le
   même texte.
3. Une **destination** est, pour l'instant, un **texte** : elle ne désigne pas encore un lieu du catalogue, avec ses
   coordonnées (E2). Elle pourra y être rattachée plus tard sans changer d'identifiant.

### Qui fait quoi

1. **Seuls les membres du groupe du voyage** voient ses envies ; le serveur le vérifie à chaque requête, comme pour
   le voyage (ADR-0018, décision 1).
2. **Tout membre du groupe** note une envie, la précise, change sa place dans la liste, la regroupe et la supprime
   (ADR-0019 : un membre fait tout le reste ; les droits plus fins viendront avec la collaboration, E6). L'auteur
   reste affiché, pour savoir à qui demander ce qu'il voulait dire (« Décisions », point 1).

### Trier et regrouper

1. Les envies d'un voyage forment **une liste ordonnée**. Une nouvelle envie arrive **à la fin**. Un membre change la
   place d'une envie ; les autres gardent leur ordre entre elles.
2. **Regrouper** : une envie de type thème ou activité peut être **rattachée à une envie de type destination** du
   même voyage (« Tram 28 » sous « Lisbonne »). Une seule destination à la fois, et un seul niveau : une destination
   n'est rattachée à rien (« Décisions », point 2).
3. Les envies rattachées à une destination la suivent dans la liste, dans leur propre ordre. Les autres envies
   (destinations, envies non rattachées, envies à classer) forment la liste principale.
4. Une envie rattachée peut être **détachée** : elle revient à la fin de la liste principale.
5. Changer le type d'une destination qui a des envies rattachées les **détache** toutes, après un avertissement qui
   le dit. Changer une envie rattachée en destination, ou la remettre « à classer », la détache aussi : seuls un
   thème et une activité sont rattachés.

### Supprimer

1. **Supprimer une envie** est **définitif**, après un **avertissement**. Les envies rattachées à une destination
   supprimée ne sont pas supprimées : elles sont détachées, et l'avertissement le dit.
2. Supprimer le voyage supprime ses envies (elles n'ont de sens que pour lui), ce que l'avertissement de la
   suppression du voyage dit désormais.
3. Dans un voyage commencé, on annulera au lieu de supprimer (ADR-0018, décision 7) : cela viendra avec les dates du
   voyage, comme pour le reste.

### Partout

Les règles « Partout » de la [spec du voyage](projet-voyage-et-voyageurs.md#partout) s'appliquent : le serveur du
groupe est la seule source de vérité, et rien n'est mis en attente quand il ne répond pas ; une création renvoyée deux
fois ne crée pas de doublon ; l'application montre ce que le serveur sait au moment où elle le lit ; les règles sont
dans le cœur (`Voyager.Core`). Si deux membres changent la même envie en même temps, **le dernier enregistrement
l'emporte** ; si deux membres déplacent des envies en même temps, chaque déplacement est appliqué dans l'ordre où le
serveur les reçoit, et aucune envie n'est perdue ni dupliquée.

## Critères d'acceptation

- **Étant donné** le voyage « Été en Bretagne » sans envie, **quand** je note « Golfe du Morbihan », **alors** elle
  apparaît dans la liste, « à classer », avec moi pour auteur.
- **Étant donné** cette envie, **quand** je lui donne le type destination et la note « Plutôt en juillet », **alors**
  la liste la montre comme destination, avec sa note.
- **Étant donné** un texte vide, fait d'espaces ou de plus de 200 caractères, ou une note de plus de 1 000
  caractères, **quand** j'enregistre une envie, **alors** l'enregistrement est refusé avec la raison, et rien ne
  change.
- **Étant donné** les envies « Kayak », « Plutôt nature » et « Golfe du Morbihan », dans cet ordre, **quand** je
  place « Golfe du Morbihan » en premier, **alors** l'ordre devient « Golfe du Morbihan », « Kayak », « Plutôt
  nature », pour tous les membres, à leur prochaine lecture.
- **Étant donné** l'activité « Kayak » et la destination « Golfe du Morbihan », **quand** je rattache « Kayak » à
  « Golfe du Morbihan », **alors** « Kayak » apparaît sous elle ; **quand** je le détache, **alors** il revient à la
  fin de la liste principale.
- **Étant donné** une destination, **quand** j'essaie d'y rattacher une autre destination, ou de rattacher une envie
  à une envie qui n'est pas une destination, **alors** c'est refusé avec la raison.
- **Étant donné** « Golfe du Morbihan » avec « Kayak » rattaché, **quand** je la supprime, **alors** l'avertissement
  dit que c'est définitif et que « Kayak » sera détaché ; si je confirme, elle disparaît et « Kayak » est dans la
  liste principale ; si j'annule, rien ne change.
- **Étant donné** « Member B », membre de mon groupe, **quand** il ouvre « Été en Bretagne », **alors** il voit mes
  envies avec moi pour auteur, et peut les préciser, les déplacer, les regrouper et les supprimer.
- **Étant donné** « Member C », membre d'un autre groupe, **quand** il demande les envies d'« Été en Bretagne », ou
  une envie par son identifiant, **alors** le serveur refuse l'accès, sans révéler qu'elles existent ; un test le
  vérifie.
- **Étant donné** une création d'envie envoyée deux fois avec le même identifiant et le même contenu, **quand** le
  serveur la reçoit, **alors** il n'y a qu'une envie ; avec un autre contenu, la seconde est refusée.
- **Étant donné** le voyage « Été en Bretagne » avec trois envies, **quand** son créateur le supprime, **alors**
  l'avertissement dit que ses envies seront supprimées aussi, et elles le sont.
- **Étant donné** le serveur injoignable, **quand** je note, précise, déplace ou supprime une envie, **alors**
  l'application dit que le serveur ne répond pas, rien n'est mis en attente, et tout refonctionne quand il revient.

## Cas limites

- **Données personnelles** : une envie et sa note sont du texte libre, qui peut contenir des informations
  personnelles (« anniversaire de Child C »). Elles sont vues de tous les membres du groupe, et n'apparaissent jamais
  dans les journaux ni dans la télémétrie. Les tests et les exemples n'utilisent que des textes fictifs.
- **Auteur parti** : si l'auteur d'une envie a quitté le groupe ou supprimé son compte, l'envie reste au voyage, son
  auteur devenu « ancien membre » ; rien n'oblige à retrouver l'auteur dans les comptes (comme le créateur d'un
  voyage).
- **Envie supprimée pendant qu'un autre membre la modifie** : son enregistrement dit que cette envie n'existe plus,
  sans erreur technique.
- **Destination supprimée pendant qu'un autre membre y rattache une envie** : le rattachement est refusé, l'envie
  reste où elle était.
- **Voyage supprimé pendant qu'un membre note une envie** : la création est refusée, « ce voyage n'existe plus ».
- **Beaucoup d'envies** : la liste n'a pas de limite fixée ; elle doit rester utilisable avec quelques centaines
  d'envies par voyage.
- **Pas de date, pas de fuseau, pas d'argent** dans cette brique : la date de création est un instant UTC, montré
  dans le fuseau de l'utilisateur.

## Hors périmètre

- Le rattachement d'une destination à un **lieu** du catalogue (coordonnées, carte) et d'une activité à une
  **prestation** : E2.
- Les **votes**, les « j'aime » et les priorités chiffrées sur les envies : le vote porte sur les devis (E3, Q13).
- La construction d'un **devis à partir des envies** : E3.
- Les **idées pour plus tard**, notées pendant un voyage pour un prochain (E8).
- Les **photos** et les pièces jointes d'une envie.
- Les **thèmes comme classement** des autres envies (« ces activités sont du thème nature ») : un thème est pour
  l'instant une envie comme les autres.
- Les changements des autres membres **poussés sans rien faire** (ADR-0018, décision 3), comme pour le voyage.
- Le **contrat** par lequel les plugins liraient les envies : aucun tant qu'aucun plugin n'en a besoin (ADR-0002).
- L'**apparence** des écrans : elle vient avec le design ; la spec décide des comportements.

## Décisions

Tranchées par l'utilisateur le 2026-12-20 ; aucune question ne reste ouverte.

1. **Qui modifie et supprime une envie ?** **Tout membre du groupe**, comme pour renommer un voyage : l'affinage est
   un travail commun. Réserver la modification et la suppression à l'auteur reste possible plus tard, avec les droits
   plus fins de la collaboration (E6).
2. **Que veut dire « regrouper » ?** **Rattacher une activité ou un thème à une destination**, sur un seul niveau.
   Des groupes libres nommés par le groupe (« Pour les enfants ») ou la fusion de deux envies qui disent la même chose
   pourront venir plus tard.
3. **Écarter plutôt que supprimer ?** **Une suppression simple**, définitive, après un avertissement. Une envie
   « écartée », gardée mais grisée, pourra venir plus tard.
