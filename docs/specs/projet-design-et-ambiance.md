# Spec — Le design : la fenêtre, le chemin des étapes et l'ambiance du voyage

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2026-12-30
- **Complète** : [le tableau des envies](projet-tableau-et-avis-des-envies.md), [les détails d'une
  envie](projet-details-d-une-envie.md), [les images et les pièces jointes](projet-images-et-pieces-jointes.md)
- **Complétée par** : [la page du voyage](projet-page-du-voyage.md), pour le chemin des étapes et la page d'une envie

## Objectif

Donner envie de préparer le voyage, et savoir où on en est :

- une **fenêtre sans cadre**, où l'image du voyage va jusqu'en haut ;
- un **chemin des étapes**, de l'ébauche au bilan, qui prépare la place du chiffrage et de la suite ;
- une **ambiance** par voyage : une image de fond discrète, dont l'application tire ses couleurs ;
- une **page par envie**, où l'on modifie tout avant d'enregistrer une seule fois.

Rien ne change dans ce qu'on peut faire de l'ébauche : ses règles restent celles des specs précédentes.

## User stories

- En tant que membre, je veux **voir la mer derrière un voyage à la mer**, afin de m'y projeter, sans être gêné pour lire.
- En tant que membre, je veux **régler la présence de l'image**, afin de l'adoucir si elle fatigue.
- En tant que membre, je veux **mettre une image à nous**, afin que le voyage nous ressemble.
- En tant que membre, je veux **voir les étapes du voyage**, afin de savoir où nous en sommes et ce qui vient ensuite.
- En tant que membre, je veux **ouvrir une envie et tout y modifier**, afin de ne plus passer d'une petite fenêtre à
  l'autre.
- En tant que membre, je veux **passer du tableau à la carte**, afin de voir les mêmes envies autrement.

## Règles métier

### La fenêtre

1. La fenêtre n'a **plus de cadre** ni de barre de titre de Windows : la page occupe toute la fenêtre.
2. Les boutons **réduire, agrandir et fermer restent ceux de Windows**, posés sur la page. Leur couleur suit le fond, pour
   rester visible. Ils fonctionnent même si la page est bloquée.
3. La **bande du haut** déplace la fenêtre, et un double-clic l'agrandit. Elle contient les pages « Voyages »,
   « Voyageurs » et « À propos », et le sélecteur de serveur quand il y en a plusieurs. Rien n'y passe sous les boutons de
   Windows.
4. La fenêtre a une **taille minimale**. Quand elle est étroite, les colonnes se placent l'une sous l'autre : on ne fait
   jamais défiler la page de côté.

### Le chemin des étapes

1. La page d'un voyage montre ses **sept étapes**, dans cet ordre : ébauche, chiffrage, planification, devis, voyage
   final, en voyage, bilan. L'étape affichée est mise en avant.
2. Chaque étape a **sa propre vue**. Tant qu'elle n'est pas construite, elle est marquée « à venir » et ne s'ouvre pas. Au
   départ, seule l'**ébauche** s'ouvre.
3. Le chemin sert à **se déplacer**, pas à avancer : aucune étape n'est verrouillée ni « validée », et on pourra toujours
   revenir à l'ébauche.
4. Le nom du voyage, ses voyageurs et le bouton **« Réglages »** restent au-dessus du chemin, quelle que soit l'étape. Les
   réglages réunissent le nom, le seuil d'accord, l'ambiance et la suppression du voyage.

### L'ambiance du voyage

1. Un voyage a **une image de fond**, derrière toutes ses étapes. Elle vient de la collection livrée avec Voyager, ou du
   groupe.
2. La **collection** contient au départ six images : mer, mer le soir, montagne, campagne, désert, ville. Une nouvelle
   version de Voyager peut en ajouter.
3. Un voyage commence avec l'image **mer** ; les voyages déjà créés aussi.
4. **Tout membre du groupe** change l'ambiance, et elle vaut pour **tout le groupe**. On voit le résultat tout de suite ;
   les autres membres le voient après « Enregistrer ». « Annuler » remet l'ambiance d'avant.
5. La **présence de l'image** se règle de 0 % (sans image) à 100 %, et vaut 60 % au départ. À 100 %, l'image est aussi
   visible que possible **sans gêner la lecture** : cette limite est calculée pour chaque image.
6. Les cartes, les menus et les fenêtres ont toujours **un fond à eux** : aucun long texte n'est écrit sur l'image.

### Les couleurs calculées

1. L'application tire de l'image **une couleur dominante**, et en déduit celles des boutons, des menus, du fond et des
   textes. Personne n'a de couleur à choisir.
2. Le calcul donne **deux jeux de couleurs** : clair et sombre. Chaque membre voit celui que demande son PC, comme
   aujourd'hui.
3. **Le contraste est garanti**, quelle que soit l'image : au moins 4,5 pour 1 pour un texte, et 3 pour 1 pour un bouton,
   une icône utile ou le contour d'un champ. Si l'image ne le permet pas, c'est la couleur ou la présence qui cède.
4. Une image **sans couleur** (noir et blanc) donne les couleurs habituelles de Voyager.
5. Les couleurs qui ont un sens **ne changent pas** : erreur, avertissement, réussite, et celles des voyageurs.
6. Une même image donne **les mêmes couleurs** à tous les membres.

### Une image à nous

1. Le groupe ajoute une image comme celles d'une envie : **JPEG, PNG ou WebP**, réduite avant l'envoi, sans information
   cachée, l'original n'étant pas gardé. L'application rappelle que tout le groupe la verra.
2. Un voyage garde jusqu'à **cinq images à lui**, comptées dans ses 500 Mo. On en choisit une seule à la fois ; on peut
   revenir à la collection sans la perdre.
3. Retirer une image est définitif, avec une confirmation. Si c'était l'image de fond, le voyage revient à l'image **mer**.

### La page d'une envie

1. Cliquer sur une envie, dans le tableau ou sur la carte, ouvre **sa page**, à la place du tableau. On y voit et on y
   modifie tout : intitulé, type, note, position, période ou durée, images, pièces jointes et liens.
2. Un seul bouton **« Enregistrer »** vaut pour toute la page. Avant lui, **rien n'est visible des autres membres**, images
   et documents compris. « Annuler » abandonne tout.
3. Quitter la page avec des modifications non enregistrées demande quoi faire : enregistrer, abandonner, ou rester.
4. Seul **ce que j'ai changé** est envoyé. Si un autre membre a modifié autre chose de la même envie entre-temps, les deux
   sont gardés.
5. Si un autre membre a modifié **la même chose** entre-temps, l'application montre sa version et demande laquelle garder.
   Elle n'écrase rien en silence.
6. Si une partie est refusée (une image illisible, plus de place), **le reste est enregistré**. La partie refusée reste à
   l'écran avec la raison, et se corrige sans tout ressaisir.
7. Ce qui engage un membre **ne passe pas par « Enregistrer »** et part tout de suite, comme aujourd'hui : donner son avis,
   poser une question, répondre, retenir ou refuser l'envie. On le fait aussi depuis cette page.
8. Changer de type garde ses règles et ses confirmations actuelles, à l'enregistrement.

### Le tableau et la carte

1. L'ébauche a **deux vues des mêmes envies**, avec un bouton pour passer de l'une à l'autre : le tableau et la carte.
   L'application retient la dernière choisie, sur ce poste.
2. La vue carte montre les repères et, à côté, **la liste des envies par statut**. Celles qui n'ont pas de position sont
   dans « Pas sur la carte », pour qu'aucune ne disparaisse.
3. Choisir un repère montre l'accord du groupe, et de quoi retenir l'envie ou ouvrir sa page. Un repère se distingue selon
   que l'envie est retenue ou non, **pas seulement par la couleur**.
4. Une carte du tableau ne montre toujours **aucune image**.

### Ce que cette spec change dans les précédentes

- Les fenêtres de la note, de la position, de la période, des liens, des images et des pièces jointes disparaissent : leur
  contenu passe dans la page de l'envie.
- Un lien, une image ou une pièce jointe s'enregistre avec le reste de la page. Deux membres qui en ajoutent au même
  moment gardent toujours les deux.
- La carte des envies n'est plus sous le tableau : elle devient l'autre vue.

## Critères d'acceptation

La fenêtre et les étapes :

- **Étant donné** l'application ouverte, **quand** je tire la bande du haut, **alors** la fenêtre se déplace ; **quand** je
  survole « Agrandir », **alors** Windows 11 propose ses rangements.
- **Étant donné** une page bloquée, **quand** je clique sur « Fermer », **alors** la fenêtre se ferme.
- **Étant donné** « Été en Bretagne », **quand** je l'ouvre, **alors** je vois ses sept étapes, l'ébauche est mise en avant,
  et un lecteur d'écran annonce que le chiffrage est à venir.
- **Étant donné** une fenêtre à sa taille minimale, **alors** tout reste accessible sans défilement de côté.

L'ambiance :

- **Étant donné** ce voyage, **quand** je choisis « Montagne » et enregistre, **alors** « Member B » voit la montagne et les
  mêmes couleurs de boutons que moi à sa prochaine ouverture du voyage.
- **Étant donné** ce choix non enregistré, **quand** j'annule, **alors** la mer revient, et personne d'autre n'a rien vu.
- **Étant donné** chacune des six images, en clair et en sombre, présence à 100 %, **alors** chaque texte a un contraste
  d'au moins 4,5 pour 1 ; un test le vérifie.
- **Étant donné** une image toute blanche, toute noire, en noir et blanc ou très bariolée, **quand** le groupe la choisit,
  **alors** le même test passe.
- **Étant donné** la présence à 0 %, **alors** aucune image ne se voit, et les couleurs restent celles de l'image choisie.
- **Étant donné** une photo de téléphone avec sa position GPS, **quand** je l'ajoute, **alors** le fichier gardé par le
  serveur n'a ni position, ni date, ni appareil.
- **Étant donné** « Member C », membre d'un autre groupe, **quand** il demande ou change l'ambiance du voyage, **alors** le
  serveur refuse, sans révéler que le voyage existe ; un test le vérifie.

La page d'une envie :

- **Étant donné** « Kayak » ouvert, **quand** je change son intitulé et sa note et ajoute une image, puis enregistre,
  **alors** « Member B » voit les trois ; avant, il n'en voyait aucun.
- **Étant donné** des modifications non enregistrées, **quand** je reviens au tableau, **alors** l'application me demande
  quoi en faire.
- **Étant donné** « Member B » qui change la durée pendant que je change la note, **quand** nous enregistrons, **alors** les
  deux changements sont gardés.
- **Étant donné** « Member B » qui a changé la note pendant que je la changeais aussi, **quand** j'enregistre, **alors** je
  vois sa version et je choisis.
- **Étant donné** un nouvel intitulé et une image illisible, **quand** j'enregistre, **alors** l'intitulé est enregistré, et
  l'image reste à l'écran avec la raison.
- **Étant donné** le serveur injoignable, **quand** j'enregistre, **alors** rien de ce que j'ai saisi n'est perdu, et je
  peux recommencer.

La carte :

- **Étant donné** « Soirée crêpes » sans position, **quand** je passe à la carte, **alors** je la trouve dans « Pas sur la
  carte », et l'ouvrir mène à sa page.

## Cas limites

- **Contraste élevé de Windows** : l'image disparaît et les couleurs sont celles choisies dans Windows. **Animations
  réduites** : aucun mouvement.
- **Image du groupe pas encore reçue, ou introuvable** : la page s'affiche avec le fond uni et reste utilisable.
- **Deux membres changent l'ambiance en même temps** : la dernière enregistrée reste.
- **Image choisie comme fond, puis retirée par un autre membre avant l'enregistrement** : l'application dit qu'elle
  n'existe plus.
- **Très grand écran** : l'image est agrandie sans être déformée ; elle peut paraître plus douce.
- **Envie supprimée pendant que je la modifie** : l'application le dit, et me laisse copier ce que j'ai écrit.
- **Fermer l'application** avec des modifications non enregistrées pose la même question que quitter la page.
- **Autre onglet** : passer à « Voyageurs » puis revenir garde la page de l'envie et ses modifications.
- **Hors d'un voyage** (liste, voyageurs, « À propos », accueil sans serveur) : pas d'image, les couleurs habituelles de
  Voyager.
- **Données personnelles** : une photo du groupe suit les règles des images d'une envie : ni son contenu ni son nom
  n'apparaissent dans les journaux, et rien n'est écrit sur le poste.
- **Fuseaux, argent** : rien de nouveau.

## Découpage proposé

1. **La fenêtre et le chemin** : fenêtre sans cadre, bande du haut, étapes, réglages.
2. **L'ambiance** : la collection, la présence, les couleurs calculées.
3. **La page d'une envie**, avec un seul « Enregistrer ».
4. **La vue carte**.
5. **Une image à nous**.

## Hors périmètre

- Les **vues des autres étapes**, dont le chiffrage : chacune aura sa spec.
- L'image du voyage dans la **liste des voyages**, et une image **par étape** ou par destination.
- **Choisir une couleur** à la main, **recadrer** l'image de fond, ou une présence **différente pour chaque membre**.
- Des images de fond apportées par un **plugin**, et une collection en ligne.
- L'apparence sur **mobile**, et sur Mac ou Linux.

## Décisions

Le 2026-12-30, par l'utilisateur, à partir des maquettes.

1. **La navigation ?** Le chemin des étapes en haut de la page, et non un menu à gauche.
2. **La carte ?** Une autre vue de l'ébauche, à côté du tableau.
3. **Les boutons de la fenêtre ?** Ceux de Windows, posés sur l'image. L'essai le confirme : Windows les reconnaît, et ils
   répondent même quand la page est plantée.
4. **D'où vient l'image de fond ?** Une petite collection livrée avec Voyager, que le groupe complète avec les siennes.
5. **L'image gêne-t-elle la lecture ?** Sa présence se règle, et l'application calcule les couleurs à partir d'elle.
6. **Modifier une envie ?** On l'ouvre, on change ce qu'on veut, et un seul « Enregistrer ».
7. **La présence de l'image, pour tout le groupe ou pour chacun ?** Pour tout le groupe, comme l'image. Un membre gêné peut
   la baisser, mais il la baisse pour tous.
8. **Les étapes pas encore construites ?** Visibles, marquées « à venir », pour montrer le chemin.
9. **Une partie refusée à l'enregistrement ?** Le reste est enregistré.
