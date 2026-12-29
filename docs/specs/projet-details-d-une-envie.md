# Spec — Les détails d'une envie

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2026-12-28
- **Complète** : [les envies du voyage](projet-envies.md) et [le parcours de l'ébauche](projet-parcours-de-l-ebauche.md)
- **Complétée par** : [les images et les pièces jointes d'une envie](projet-images-et-pieces-jointes.md), pour ce que dit la
  carte de l'envie

## Objectif

Une envie se note en quelques mots, puis le groupe la **travaille**. Pour l'instant, tout ce qu'on apprend sur elle va
dans une note en texte simple : l'adresse d'un site, l'endroit où c'est, la période qui conviendrait.

Cette spec donne à chacune de ces informations **sa place**, pour que le groupe la retrouve et que l'application la
comprenne :

- des **liens** vers des pages web ;
- une **position**, pour savoir où c'est, montrée sur une **carte** ;
- pour une envie de type **temps**, une **période** et une **durée** que l'application comprend ;
- une **note mise en forme**, plus longue et plus lisible.

Tout reste **facultatif** : une envie sans aucun détail se travaille, se retient et se refuse comme avant.

## User stories

- En tant que membre, je veux **ajouter des liens** à une envie, afin que le groupe voie la page dont je parle sans la
  chercher.
- En tant que membre, je veux **dire où se trouve** une envie, afin que le groupe se rende compte des distances.
- En tant que membre, je veux **voir les envies du voyage sur une carte**, afin de repérer celles qui vont ensemble.
- En tant que membre, je veux **proposer un moment ou une durée** sans donner de dates précises (« en juillet », « un
  week-end »), afin d'en discuter avant de s'engager.
- En tant que membre, je veux **mettre ma note en forme** (des listes, du gras), afin qu'une envie bien préparée se
  lise facilement.

## Règles métier

### Pour tous les détails

1. **Tout membre du groupe** ajoute, change et retire les détails d'une envie, quel que soit son statut, comme il change
   déjà son texte et sa note.
2. Aucun détail n'est **obligatoire**, et aucun ne compte pour qu'une envie soit prête à être retenue.
3. La **carte** d'une envie sur le tableau reste courte : elle montre sa période et sa durée, dit combien elle a de
   liens et si elle a une position. Le reste se lit en ouvrant l'envie.
4. L'application **garde ce que les membres écrivent**, sans le compléter ni le vérifier. Seules la carte et la recherche
   d'un lieu interrogent un service extérieur.

### Les liens

1. Toute envie, même « à classer », peut avoir jusqu'à **dix liens**. Ils se lisent dans l'ordre où ils ont été
   ajoutés.
2. Un lien a :
   - une **adresse** : obligatoire, de 2 000 caractères au plus. C'est une adresse web complète, qui commence par
     `https://` ou `http://` ; toute autre est refusée, comme une adresse qui contient un mot de passe ;
   - un **nom** : facultatif, de 100 caractères au plus (« Horaires et prix »). Sans nom, on montre l'adresse ;
   - le **membre** qui l'a ajouté et la **date**, parce qu'une page et ses prix changent.
3. Le **site** de l'adresse (« example.org ») est toujours visible, même quand le lien a un nom : on sait où l'on va
   avant de cliquer.
4. Un lien s'ouvre dans le **navigateur de l'utilisateur**, jamais dans l'application, et seulement quand on clique.
   La première fois qu'on ouvre un site, l'application demande si l'on veut l'ouvrir, en montrant son nom et l'adresse :
   un module de plugin ne peut pas ouvrir une page à l'insu de l'utilisateur.
5. Un lien se **corrige** (son adresse, son nom) et se **retire** ; il garde son auteur et sa date d'ajout.
6. Chaque lien s'enregistre **à part** : deux membres qui ajoutent chacun un lien en même temps gardent les deux.

### La position

1. Une envie de type **lieu**, **activité** ou **hébergement** peut avoir **une position** : un point, donné par sa
   latitude et sa longitude (WGS 84, comme les GPS). Les autres types n'en ont pas.
2. On la donne de trois façons :
   - en **cliquant sur la carte** : un repère se pose, qu'on peut déplacer avant d'enregistrer ;
   - en **cherchant un lieu** par son nom : la carte y va, et le membre pose lui-même le repère ;
   - en **collant les coordonnées** qu'affiche un site de cartes (« 47.5622, -2.8371 ») : latitude d'abord, en degrés
     décimaux.
3. Elle est gardée à six décimales, soit environ dix centimètres. Une latitude hors de -90 à 90, une longitude hors de
   -180 à 180, ou un texte qui n'est pas une paire de nombres est refusé, avec la raison et un exemple.
4. **« Ouvrir dans Google Maps »** montre la position dans le navigateur, pour les avis, les horaires et les photos.
   L'application dit que Google recevra cette position.
5. La position d'une envie est **la sienne** : une activité rattachée à un lieu ne prend pas celle du lieu.

### La carte des envies

1. La page du voyage a une **carte** avec un repère par envie qui a une position. Cliquer sur un repère montre l'envie ;
   de là, on l'ouvre.
2. Les envies **refusées** n'y sont pas. Les autres s'y distinguent par leur type.
3. La carte s'ouvre sur **toutes les envies** du voyage. Sans aucune position, elle le dit et montre comment en donner
   une.
4. On zoome, on se déplace, et on passe de la carte à l'**image satellite**.
5. On cherche un lieu en écrivant son nom puis en validant : rien n'est envoyé pendant la frappe.
6. La carte vient du serveur du groupe, qui la demande à un fournisseur
   ([ADR-0021](../adr/0021-cartographie-avec-here.md)). Si elle manque (fournisseur en panne, pas configuré, ou volume du
   mois épuisé), l'application dit pourquoi, et tout le reste fonctionne : on colle toujours des coordonnées.
7. Rien n'est **calculé** : ni distance, ni durée, ni péage. Cela vient avec le chiffrage.

### La période et la durée

1. Une envie de type **temps** peut avoir une **période**, une **durée**, ou les deux (« en juillet, une semaine »).
2. La **période** dit **quand** : une **année**, une **saison** ou un **mois**. La saison et le mois se donnent avec ou
   sans année (« juillet », « été 2027 »). Une année va de 2000 à 2100.
3. La **durée** dit **combien de temps** : un **week-end**, un **milieu de semaine**, une **semaine**, ou un **nombre de
   jours**, de 1 à 365.
4. Ces valeurs restent **générales** : l'application les affiche, mais n'en déduit ni dates ni nombre de nuits. Le
   chiffrage s'en chargera.
5. Une envie ne propose **qu'une** période et **qu'une** durée. « Juillet ou août » se note en deux envies : chacun
   donne son avis sur chacune, et le tableau montre laquelle convient le mieux.
6. Le **texte** de l'envie reste obligatoire et ne change pas tout seul quand on choisit une période ou une durée.

### La note mise en forme

1. La note accepte le **gras**, l'*italique*, les **listes** à puces et les **listes** numérotées, avec des boutons et
   les raccourcis clavier habituels. On voit le résultat en écrivant.
2. Elle passe de 1 000 à **5 000 caractères**, sans compter la mise en forme.
3. Un texte **collé** depuis une page web ou un document garde ces mises en forme et perd toutes les autres : couleurs,
   polices, images, tableaux.
4. Les notes déjà écrites se lisent **comme avant**, à l'identique.
5. Le texte d'une envie, les questions, les réponses et les avis restent en **texte simple**.
6. Si un autre membre a changé la note **pendant que je l'écrivais**, l'application me le dit au lieu d'effacer son
   texte : je vois le sien, le mien est gardé, et je choisis.

### Changer de type

1. Changer le type d'une envie **retire** les détails que le nouveau type n'accepte pas : sa position (vers temps,
   transport, thème ou « à classer »), sa période et sa durée (vers tout autre type que temps).
2. L'application **avertit avant**, en disant ce qui sera retiré, comme elle le fait déjà quand un lieu perd ses envies
   rattachées.
3. Les liens et la note restent, quel que soit le type.

### Ce que cette spec change dans les précédentes

- [Les envies](projet-envies.md), règle 2 de « L'envie » : la note est mise en forme et va jusqu'à 5 000 caractères.
  Un lien n'a plus à y être écrit : il s'ajoute à part.
- Les envies, « Partout » : pour la note, le dernier enregistrement ne l'emporte plus sans prévenir.
- [Le parcours](projet-parcours-de-l-ebauche.md), règle 5 des « types d'envie » : la période et la durée ont
  maintenant des valeurs.
- Tout le reste ne change pas : le parcours, les avis, les questions, l'accord du groupe, qui voit quoi.

## Critères d'acceptation

- **Étant donné** « Kayak », **quand** j'ajoute le lien `https://example.org/kayak`, nommé « Horaires et prix »,
  **alors** tous les membres voient ce nom, le site « example.org », mon nom et la date, et la carte de « Kayak » dit
  qu'elle a un lien.
- **Étant donné** ce lien, **quand** je clique dessus, **alors** l'application me demande, la première fois, si je veux
  ouvrir « example.org » ; si j'accepte, la page s'ouvre dans mon navigateur, et l'application reste où elle était.
- **Étant donné** l'adresse `file:///C:/notes.txt`, `javascript:alert(1)` ou « exemple », **quand** je l'ajoute, même
  depuis un autre programme, **alors** le serveur la refuse avec la raison.
- **Étant donné** « Kayak » avec dix liens, **quand** j'en ajoute un onzième, **alors** c'est refusé avec la raison.
- **Étant donné** « Kayak » sans lien, **quand** « Member B » et moi en ajoutons chacun un au même moment, **alors**
  l'envie a les deux.
- **Étant donné** le lieu « Golfe du Morbihan », **quand** je colle « 47.5622, -2.8371 », **alors** l'envie a une
  position, et la carte du voyage montre son repère à cet endroit.
- **Étant donné** ce lieu sans position, **quand** je cherche « Vannes », clique sur la carte et enregistre, **alors**
  l'envie a la position de mon clic, et tous les membres la voient.
- **Étant donné** trois envies avec une position, dont une refusée, et une sans position, **quand** j'ouvre la carte,
  **alors** je vois deux repères.
- **Étant donné** un serveur sans fournisseur de cartes, **quand** j'ouvre la carte, **alors** l'application dit qu'elle
  n'est pas configurée, et je peux toujours coller des coordonnées.
- **Étant donné** le volume du mois épuisé, **quand** j'ouvre la carte, **alors** l'application le dit, et aucune demande
  ne part chez le fournisseur.
- **Étant donné** « 95, 10 » ou « près de Vannes », **quand** je le donne comme position, **alors** c'est refusé avec
  la raison et un exemple, et ce que j'ai écrit reste.
- **Étant donné** « En train de nuit », de type « Transport », **alors** l'application ne propose pas de position ;
  **quand** un autre programme en envoie une, **alors** le serveur la refuse.
- **Étant donné** « Cet été », de type « Temps », **quand** je choisis « été 2027 » et « 10 jours », **alors** sa carte
  montre les deux, et son texte reste « Cet été ».
- **Étant donné** cette envie, **quand** je choisis « juillet » sans année et aucune durée, **alors** c'est accepté.
- **Étant donné** une durée de 0 ou de 400 jours, **quand** je l'enregistre, **alors** c'est refusé avec la raison.
- **Étant donné** le lieu « Golfe du Morbihan » avec une position et un lien, **quand** je lui donne le type « Thème »,
  **alors** l'application me dit que sa position sera retirée ; si je confirme, le lien reste ; si j'annule, rien ne
  change.
- **Étant donné** une note, **quand** j'y mets une liste et un mot en gras, **alors** tous les membres les voient
  ainsi.
- **Étant donné** un texte copié d'une page web, avec un titre en couleur, une image et une liste, **quand** je le colle
  dans la note, **alors** je garde le texte et la liste, sans couleur ni image.
- **Étant donné** la note « Prix : 2 * 15, voir *ici* », écrite avant cette spec, **alors** elle se lit exactement
  ainsi.
- **Étant donné** que j'écris une note, **quand** « Member B » enregistre la sienne avant moi, **alors** mon
  enregistrement n'efface pas la sienne : je vois son texte, et je garde le mien.
- **Étant donné** « Kayak » de type « Activité », sans réserve, avec assez de membres d'accord et aucun détail,
  **alors** elle est prête à être retenue.
- **Étant donné** « Member C », membre d'un autre groupe, **quand** il demande ou change les détails d'une envie,
  **alors** le serveur refuse, sans révéler que l'envie existe ; un test le vérifie.
- **Étant donné** le serveur injoignable, **quand** j'enregistre un détail, **alors** l'application dit que le serveur
  ne répond pas, garde ce que j'ai écrit, et rien n'est mis en attente.

## Cas limites

- **Données personnelles** : une position peut être celle d'un proche (l'adresse d'un ami chez qui dormir), et une adresse web peut
  contenir un accès privé (un album partagé, une réservation). L'application rappelle, là où on les donne, que tout le
  groupe les verra. Liens, positions, périodes, notes et recherches n'apparaissent ni dans les journaux ni dans la
  télémétrie. Le fournisseur de cartes voit les zones regardées et les lieux cherchés, sans savoir par qui ni pour quel
  voyage.
- **Page qui a changé ou disparu** : l'application ne le sait pas. La date d'ajout aide à juger, et un membre corrige ou
  retire le lien.
- **Lien trompeur** : le nom d'un lien peut mentir, le site affiché non. L'application n'ouvre que des adresses web.
- **Membre qui quitte le groupe** : ses liens restent à l'envie, ajoutés par un « ancien membre ».
- **Lien retiré pendant qu'un autre membre le corrige** : la correction dit que ce lien n'existe plus, et garde ce qui
  a été écrit.
- **Type changé pendant qu'un autre membre donne une position ou une période** : si le nouveau type ne l'accepte pas,
  c'est refusé avec la raison.
- **Saisons** : « été » n'a pas les mêmes mois au nord et au sud. L'application garde le mot, sans en déduire de mois.
- **Période passée** (« été 2025 ») : c'est accepté, l'application ne juge pas.
- **Lieu étendu** (une région, un pays) : la position est un point choisi par le groupe, pas un contour.
- **Position au bord de l'eau ou de l'antiméridien, latitude 0 ou longitude 0** : ce sont des positions comme les
  autres.
- **Fuseaux** : la date d'ajout d'un lien est un instant, montré dans le fuseau du poste ; une période n'a ni heure ni
  fuseau. **Argent** : rien de nouveau, un prix se note toujours dans la note.

## Hors périmètre

- Les **images et les pièces jointes** : leur stockage demande d'abord une décision (ADR). En attendant, un lien peut
  mener à une image.
- Les **trajets**, les distances, les durées et les péages : avec le chiffrage.
- Les **points d'intérêt** à choisir directement sur la carte, et la carte **hors-ligne** du mobile.
- Le **lien avec le catalogue** : une envie de lieu qui désigne un lieu connu, avec sa région et son pays (E2).
- L'**extraction** d'une page (nom, prix, photos à partir d'une adresse) et l'**aperçu** d'un lien (E2).
- Des **coordonnées dans d'autres écritures** (degrés, minutes et secondes) ou lues dans l'adresse d'un site de cartes.
- Des **dates précises** (« du 12 au 19 juillet ») : elles viennent avec le chiffrage.
- Des **titres, des tableaux, des couleurs et des liens dans la note**.
- L'**historique** des changements d'une envie.
- L'**apparence** des écrans : elle vient avec le design.

## Décisions

Le 2026-12-28, par l'utilisateur.

1. **Quels types ont une position ?** Lieu, activité et hébergement : une activité se fait souvent à un endroit précis.
2. **« Ouvrir dans Google Maps » ?** Oui : un simple lien, gratuit et sans compte, pour les avis que HERE n'a pas. Google
   reçoit la position, seulement quand on clique.
3. **Une seule période par envie ?** Oui : « juillet ou août » fait deux envies, que les avis départagent.
4. **Quelle mise en forme pour la note ?** Gras, italique et listes, rien de plus pour commencer. La façon de la garder et
   l'éditeur à utiliser demandent un ADR (Q69 du [backlog](../backlog.md)).
5. **Deux membres changent la même note en même temps ?** Le second est prévenu, et le texte du premier n'est pas effacé.
6. **Changer les détails d'une envie retenue ou refusée ?** Oui, comme son texte. Seules les questions demandent de la
   remettre « À travailler ».
7. **Une carte dans la page du voyage dès cette spec ?** Oui, avec les repères et la vue satellite, sans trajets.
