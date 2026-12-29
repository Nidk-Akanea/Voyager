# Spec — Les images et les pièces jointes d'une envie

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2026-12-29
- **Complète** : [les détails d'une envie](projet-details-d-une-envie.md)

## Objectif

Une envie se comprend mieux quand on la voit : la plage, la chambre, le plan du quartier. Cette spec permet de joindre à
une envie :

- des **images**, montrées dans l'application ;
- des **pièces jointes** en PDF (un programme, une grille de prix), que chacun enregistre sur son poste pour les lire.

C'est la dernière brique de l'ébauche. Comme les autres détails, tout reste **facultatif**.

## User stories

- En tant que membre, je veux **ajouter des images** à une envie, afin de donner envie au groupe et de montrer de quoi je
  parle.
- En tant que membre, je veux **coller une capture d'écran**, afin de ne pas avoir à l'enregistrer d'abord.
- En tant que membre, je veux **joindre un document PDF**, afin que le groupe le retrouve au même endroit que l'envie.
- En tant que membre, je veux que mes photos **ne révèlent pas où et quand** elles ont été prises, afin de les partager
  sans y penser.

## Règles métier

### Pour les deux

1. **Tout membre du groupe** ajoute et retire des images et des pièces jointes, quels que soient le type et le statut de
   l'envie, même si un autre les a ajoutées. Aucune ne compte pour qu'une envie soit prête à être retenue.
2. Chacune garde le **membre** qui l'a ajoutée et la **date**.
3. Chacune s'enregistre **à part** : deux membres qui en ajoutent au même moment gardent les deux.
4. **Retirer est définitif** : l'application demande confirmation. Supprimer une envie ou un voyage supprime aussi ses
   images et ses pièces jointes.
5. Un voyage a **500 Mo** de place pour toutes ses images et ses pièces jointes. L'application prévient à partir de
   400 Mo ; une fois la place épuisée, un ajout est refusé avec la raison, et tout le reste fonctionne.
6. Là où on les ajoute, l'application rappelle que **tout le groupe les verra**, et déconseille d'y mettre une pièce
   d'identité ou un document bancaire.
7. L'application **montre que l'envoi est en cours** et permet de l'abandonner. S'il échoue, elle dit pourquoi et permet
   de recommencer sans choisir le fichier à nouveau.

### Les images

1. Une envie a jusqu'à **dix images**, montrées dans l'ordre où elles ont été ajoutées.
2. On en ajoute en **choisissant un ou plusieurs fichiers**, ou en **collant** une image copiée. Si l'une est refusée,
   les autres sont ajoutées, et l'application dit laquelle et pourquoi.
3. Sont acceptés les fichiers **JPEG, PNG et WebP**, de 50 Mo au plus. Une photo **HEIC** (le format des iPhone) est
   refusée, et l'application explique comment l'obtenir en JPEG.
4. Avant l'envoi, l'application **réduit** l'image : 2 048 pixels au plus pour son plus grand côté. Une image plus petite
   n'est pas agrandie, et une photo est montrée dans le bon sens. **L'original n'est pas gardé**, et l'application le dit.
5. L'image gardée ne contient **aucune information cachée** : ni position, ni date, ni appareil, ni nom de fichier.
6. Une image peut avoir une **légende**, de 100 caractères au plus. C'est aussi ce que dit un lecteur d'écran ; sans
   légende, il annonce « Image 2 sur 5 ».
7. En ouvrant l'envie, on voit des **vignettes** ; cliquer sur l'une montre l'image en grand, et on passe à la suivante
   ou à la précédente, au clavier aussi.
8. La **carte** de l'envie, sur le tableau, ne montre **aucune image** : elle dit seulement combien l'envie en a. On les
   voit en ouvrant l'envie.

### Les pièces jointes

1. Une envie a jusqu'à **cinq pièces jointes**, de **10 Mo** au plus chacune.
2. Seuls les fichiers **PDF** sont acceptés, reconnus à leur contenu et non à leur nom.
3. Une pièce jointe a un **nom** obligatoire, de 100 caractères au plus : celui du fichier au départ, qu'un membre peut
   changer. On voit aussi sa taille.
4. Elle est gardée **telle quelle**. L'application avertit qu'un PDF peut contenir le nom de son auteur.
5. L'application **ne l'ouvre pas** : le membre choisit où l'enregistrer sur son poste, puis l'ouvre avec le logiciel de
   son choix.

### Ce que cette spec change dans les précédentes

- [Les détails d'une envie](projet-details-d-une-envie.md), règle 3 de « Pour tous les détails » : la carte de l'envie
  dit aussi combien elle a d'images et de pièces jointes, sans les montrer.
- Même spec, « Changer de type » : les images et les pièces jointes restent, quel que soit le type.
- Les avatars des voyageurs ne changent pas.

## Critères d'acceptation

- **Étant donné** « Kayak » sans image, **quand** j'ajoute une photo de téléphone de 8 Mo, **alors** tous les membres la
  voient dans le bon sens, avec mon nom et la date, et la carte de « Kayak » dit qu'elle a une image, sans la montrer.
- **Étant donné** cette photo, prise avec la position GPS activée, **quand** « Member B » récupère le fichier gardé par le
  serveur, **alors** il n'y trouve ni position, ni date, ni appareil.
- **Étant donné** un autre programme qui envoie une image avec sa position GPS, trop grande ou d'un autre format,
  **alors** le serveur la refuse avec la raison.
- **Étant donné** une capture d'écran copiée, **quand** je la colle dans les images de l'envie, **alors** elle est
  ajoutée.
- **Étant donné** trois fichiers choisis, dont un au format HEIC, **quand** je les ajoute, **alors** les deux autres sont
  ajoutés, et l'application nomme le troisième et explique comment l'obtenir en JPEG.
- **Étant donné** un fichier texte renommé `plage.jpg`, **quand** je l'ajoute, **alors** il est refusé avec la raison.
- **Étant donné** « Kayak » avec dix images, **quand** j'en ajoute une, **alors** c'est refusé avec la raison.
- **Étant donné** « Kayak » avec neuf images, **quand** « Member B » et moi en ajoutons chacun une au même moment,
  **alors** une seule est ajoutée, et l'autre membre en voit la raison.
- **Étant donné** « Kayak » avec trois images, **quand** « Member B » en retire une et confirme, **alors** il en reste
  deux pour tout le groupe.
- **Étant donné** une image, **quand** je lui donne la légende « La plage à marée basse », **alors** tous les membres la
  lisent, et un lecteur d'écran l'annonce.
- **Étant donné** un PDF de 3 Mo, **quand** je le joins à « Kayak », **alors** sa carte dit qu'elle a une pièce jointe, et
  « Member B » peut l'enregistrer sur son poste, à l'identique.
- **Étant donné** un PDF de 12 Mo, ou un programme renommé `programme.pdf`, **quand** je le joins, **alors** il est refusé
  avec la raison.
- **Étant donné** un voyage qui a déjà 499 Mo de fichiers, **quand** je joins un PDF de 3 Mo, **alors** c'est refusé avec
  la raison, et je peux toujours noter une envie.
- **Étant donné** une envie avec des images et une pièce jointe, **quand** elle est supprimée, **alors** le serveur n'a
  plus aucun de ses fichiers.
- **Étant donné** « Member C », membre d'un autre groupe, **quand** il demande, ajoute ou retire une image ou une pièce
  jointe, **alors** le serveur refuse, sans révéler qu'elle existe ; un test le vérifie.
- **Étant donné** le serveur injoignable, **quand** j'ajoute une image, **alors** l'application dit que le serveur ne
  répond pas, et je peux recommencer sans la choisir à nouveau.

## Cas limites

- **Données personnelles** : une photo peut montrer des visages, des enfants ou une adresse, et l'application ne peut pas
  le savoir. Ni les fichiers, ni leur nom, ni leur légende n'apparaissent dans les journaux ou la télémétrie. Un fichier
  retiré reste dans les sauvegardes du serveur jusqu'à leur expiration.
- **Rien n'est écrit sur le poste**, sauf une pièce jointe que le membre enregistre lui-même.
- **Image animée** : seule la première image est gardée. **Image transparente** : elle le reste.
- **Image illisible ou aux dimensions démesurées** : elle est refusée avec la raison, sans bloquer l'application.
- **Même image ajoutée deux fois** : c'est accepté, l'application ne compare pas.
- **Envoi dont la réponse s'est perdue** : recommencer n'ajoute pas l'image une deuxième fois.
- **Image retirée pendant qu'un autre membre la regarde** ou en change la légende : l'application dit qu'elle n'existe
  plus.
- **Envie supprimée pendant un envoi** : l'application dit que l'envie n'existe plus, et rien n'est gardé.
- **PDF protégé par un mot de passe** : il est accepté, l'application ne l'ouvre pas.
- **Membre qui quitte le groupe** : ses images et ses pièces jointes restent, ajoutées par un « ancien membre » ; tout
  membre peut les retirer.
- **Droits d'auteur** : une image trouvée sur le web n'est vue que par le groupe. Les membres en restent responsables.
- **Fuseaux** : la date d'ajout est un instant, montré dans le fuseau du poste. **Argent** : rien de nouveau.

## Hors périmètre

- Les **photos du carnet de voyage** : bien plus nombreuses, elles auront leur propre décision (ADR-0023).
- La **conversion des photos HEIC**, et la **retouche** des images (recadrer, tourner).
- Les **autres documents** (Word, Excel, traces GPX) et la lecture d'un PDF **dans l'application**.
- Des images **dans la note**, dans une question, une réponse ou un avis.
- **Récupérer une image** depuis l'adresse d'une page (E2) ; **glisser** un fichier sur l'envie ; changer l'**ordre** des
  images.
- Les **billets et réservations** : ils viendront avec les réservations (E4).
- Une image sur la **carte d'une envie** dans le tableau, ou sur la **carte géographique**.
- **Annuler au lieu de supprimer** dans un voyage commencé (ADR-0018) : un voyage n'a pas encore de dates.
- L'**apparence** des écrans : elle vient avec le design, juste après.

## Décisions

Le 2026-12-29, par l'utilisateur.

1. **Une image sur la carte d'une envie ?** Non : la carte dit seulement combien l'envie a d'images.
2. **Les photos HEIC des iPhone ?** Refusées pour commencer, avec une explication. Les convertir demanderait un outil de
   plus, à choisir et à vérifier.
3. **Quels documents joindre ?** Seulement le PDF, le format des programmes et des billets : un fichier Word ou Excel peut
   contenir un programme caché.
4. **Quelles limites ?** Dix images et cinq pièces jointes par envie, 10 Mo par pièce jointe, 500 Mo par voyage.
5. **Qui peut retirer une image ou une pièce jointe ?** Tout membre, comme pour les liens, avec une confirmation puisque
   c'est définitif.
6. **Garder l'original d'une photo ?** Non : une image de 2 048 pixels remplit un écran, et Voyager n'est pas un album de
   sauvegarde.
