# ADR-0021 — Cartographie : HERE, derrière le serveur du groupe

- **Statut** : Acceptée
- **Date** : 2026-12-28
- **Remplace** : —
- **Précise** : [ADR-0006](0006-dependances-principales.md), qui a retenu MapLibre pour afficher la carte sans choisir
  de fournisseur

## Contexte

Voyager doit montrer les lieux d'un voyage sur une carte, chercher un lieu, calculer un trajet (durée, kilomètres,
péages) et, si possible, afficher une image satellite et des points d'intérêt. Cela demande un ou plusieurs
fournisseurs : c'est la question Q5 du [backlog](../backlog.md).

L'[étude sur la cartographie](../etudes/cartographie.md) a comparé les solutions, essais à l'appui. L'utilisateur a
ensuite choisi **HERE**, pour avoir un seul service au lieu de plusieurs, et a ouvert un compte. Cet ADR dit comment
s'en servir.

Ce qui pèse dans la décision :

- **Voyager garde peu de choses** : des coordonnées, des noms de villes et des kilomètres. La carte sert à les montrer.
- **Le dépôt est public** et l'application est installée chez chaque membre : une clé placée dans l'un ou l'autre est
  une clé donnée à tout le monde.
- **L'application ne parle qu'à son serveur** : sa page n'a le droit de contacter aucune autre adresse
  ([ADR-0018](0018-client-serveur-et-copie-de-voyage.md)).
- **HERE est gratuit jusqu'à un certain volume, puis facturé.** Sa formule gratuite sans carte bancaire (« Limited
  Plan ») a été [retirée le 31 août 2025][hretrait]. Il reste le « Base Plan », avec une carte bancaire. HERE propose
  des alertes de consommation ; aucun **blocage** automatique n'a été trouvé.

Les volumes gratuits, par mois, [relevés le jour de l'étude][hprix] :

| Usage                                | Gratuit         | Au-delà          |
| ------------------------------------ | --------------- | ---------------- |
| Carte (une carte = plusieurs tuiles) | 30 000 tuiles   | 0,07 € les 1 000 |
| Itinéraire en voiture                | 30 000 demandes | 0,70 € les 1 000 |
| Prix des péages                      | 2 500 demandes  | 4,66 € les 1 000 |
| Recherche d'un lieu                  | 5 000 demandes  | 2,33 € les 1 000 |

## Options

### Option A — HERE, appelé directement par l'application

Chaque poste charge la carte et interroge HERE avec la clé.

- Avantages : le plus simple à écrire ; rien ne passe par notre serveur.
- Inconvénients : la clé se trouve sur chaque poste, donc n'importe qui peut la reprendre et la facture va au titulaire
  du compte ; HERE sait limiter une clé à des [sites web de confiance][hdomaines], ce qui ne correspond pas à une
  application installée ; HERE voit l'adresse de chaque membre ; aucun moyen d'arrêter la consommation ; il faut ouvrir
  la page à des adresses extérieures.

### Option B — HERE, derrière le serveur du groupe

L'application demande la carte, les recherches et les trajets à son serveur, qui interroge HERE.

- Avantages : la clé ne quitte pas le serveur ; il compte les demandes et **s'arrête avant de payer** ; HERE ne voit
  que le serveur, pas les membres ; la page reste fermée à l'extérieur ; changer de fournisseur ne touche pas
  l'application.
- Inconvénients : les tuiles passent par le serveur, qui doit suivre ; un seul volume gratuit pour tous les groupes
  d'un même serveur ; un relais à écrire.

### Option C — Une base libre, HERE en option

OpenFreeMap pour la carte, Valhalla pour les trajets, Photon pour la recherche, l'IGN pour les vues aériennes ; HERE
seulement pour le prix des péages. C'est ce que l'étude recommandait.

- Avantages : aucun compte ni carte bancaire ; tous les résultats se gardent sans limite de durée ; la carte peut
  s'emporter hors-ligne.
- Inconvénients : quatre services à suivre, dont des serveurs publics sans garantie, à héberger un jour nous-mêmes ;
  vue satellite précise en France seulement ; prix des péages estimé tant que HERE n'est pas activé.

### Option D — Google Maps Platform

- Avantages : les meilleurs points d'intérêt (notes, avis, photos) ; un quota par jour bloque la dépense.
- Inconvénients : le plus cher ; ses lieux ne s'affichent que sur une carte Google ; hors-ligne interdit ; prix des
  péages non annoncé pour la France.

## Décision

**Option B**, avec HERE choisi par l'utilisateur.

1. **Un seul fournisseur : HERE**, pour la carte, l'image satellite, la recherche de lieux, les trajets et les péages.
2. **MapLibre affiche la carte**, comme prévu par l'ADR-0006, et non le composant de HERE. HERE [documente cet
   usage][hmaplibre] de ses cartes. L'écran ne dépend donc pas du fournisseur.
3. **Tout passe par le serveur du groupe**, tuiles comprises. L'application n'appelle jamais HERE et ne reçoit jamais la
   clé.
4. **Voyager reste indépendant de HERE.**
   - Le cœur définit des **ports** dans ses propres mots : chercher un lieu, calculer un trajet. HERE est un
     **adaptateur**, dans un projet à part ; aucun nom propre à HERE n'apparaît dans le cœur, les contrats ni la base.
   - Ce n'est pas encore un plugin : un plugin a besoin de réglages chiffrés, décidés par
     l'[ADR-0020](0020-plugins-sur-le-serveur.md) mais pas construits. Le port deviendra un contrat de plugin quand un
     deuxième fournisseur arrivera (les solutions libres de l'option C sont les candidates).
   - **Sans clé, Voyager fonctionne** : on colle des coordonnées et on saisit des kilomètres à la main. La carte dit
     qu'elle n'est pas configurée.
5. **La clé est un secret de l'hébergeur** : dans les secrets de développement en local, dans ceux de l'hébergeur en
   production. Jamais dans le dépôt, l'image, la base, les journaux ni une réponse du serveur.
6. **Le serveur s'arrête avant de payer.** Il compte les demandes du mois, par usage, et refuse les suivantes à un
   plafond réglé par l'hébergeur, placé **par défaut un peu sous le volume gratuit**. L'application dit alors que la
   carte est épuisée pour le mois ; le reste du voyage continue de fonctionner. Une alerte réglée chez HERE sert de
   deuxième sécurité.
7. **Ce que Voyager garde.** Les [conditions de HERE][hcond] limitent à 30 jours ce que **HERE fournit**, sauf consigne
   contraire dans sa réponse, et interdisent de garder les images satellite. Elles ne limitent pas ce que le groupe
   écrit.

   | Donnée                                | Qui la donne | Combien de temps                                        |
   | ------------------------------------- | ------------ | ------------------------------------------------------- |
   | Coordonnées, ville, kilomètres saisis | Le groupe    | Sans limite                                             |
   | Point placé à la main sur la carte    | Le groupe    | Sans limite, à confirmer par HERE                       |
   | Résultat d'une recherche              | HERE         | Le temps de l'écran ; le membre place ensuite son point |
   | Durée, kilomètres et péages calculés  | HERE         | 30 jours au plus, puis redemandés avec les coordonnées  |
   | Image satellite                       | HERE         | Jamais gardée                                           |

   Chaque valeur calculée garde sa **source et sa date**.
8. **Une demande, un utilisateur.** Les mêmes conditions interdisent qu'une demande serve à plusieurs utilisateurs. Le
   serveur ne partage donc **aucune réponse de HERE entre les membres** : chaque poste garde ses propres tuiles, le
   temps que HERE autorise. Pour un trajet du budget, que tout le groupe doit voir, **la réponse de HERE est attendue
   avant la spec du chiffrage** ; la carte n'en dépend pas.
9. **Ce que HERE demande d'afficher** : son nom et ses mentions sur la carte, jamais masqués.
10. **Pas de données de HERE ailleurs** : ni dans le dépôt (les tests utilisent des réponses inventées), ni dans une
    fonctionnalité d'intelligence artificielle, que ses conditions interdisent.
11. **Vie privée** : HERE reçoit les lieux regardés, cherchés et reliés, sans savoir de quel voyage, groupe ou membre il
    s'agit. Ni les recherches ni les positions n'apparaissent dans les journaux.

**Ordre de construction** : la carte et la position d'une envie d'abord, avec la
[spec des détails d'une envie](../specs/projet-details-d-une-envie.md) ; les trajets et les péages avec le chiffrage.

## Conséquences

- Positif :
  - un seul compte et une seule clé pour tous les besoins ;
  - satellite, recherche et péages disponibles sans héberger de service ; les [exemples de HERE][hmulti] montrent des
    péages français (Cofiroute, Atlandes) ;
  - aucune dépense surprise, et aucune clé à protéger sur les postes ;
  - on peut revenir à l'option C en écrivant un autre adaptateur, sans perdre de donnée du groupe.
- Négatif :
  - Voyager dépend d'une entreprise qui peut changer ses prix et ses conditions ;
  - les kilomètres calculés doivent être redemandés au lieu d'être gardés ; un membre peut toujours saisir les siens ;
  - **un seul volume gratuit par serveur** : avec plusieurs groupes, l'hébergeur devra payer, ou chaque groupe donner sa
    clé ;
  - 30 000 tuiles ne font pas 30 000 cartes : à raison d'une centaine de tuiles par visite, une estimation à mesurer,
    cela fait environ 300 visites par mois ;
  - pas de notes ni d'avis sur les restaurants : un lien « Ouvrir dans Google Maps » peut y suppléer ;
  - la carte **hors-ligne** du mobile n'est pas réglée : elle demandera l'accord de HERE, ou une carte libre dans le même
    MapLibre.
- À faire par l'utilisateur :
  - créer la clé et la garder pour lui ; elle ne se donne ni dans le dépôt, ni dans une conversation ;
  - régler une alerte de consommation chez HERE ;
  - poser à HERE les deux questions en suspens : un trajet calculé peut-il être vu par tout le groupe, et un point placé
    sur sa carte se garde-t-il sans limite (Q70 du backlog) ?
- Mis à jour avec l'acceptation : le [schéma technique](../schemas/technique.md) (la carte passe par le serveur), le
  glossaire, et la question Q5, tranchée.

[hcond]: https://www.here.com/en-gb/terms/here-platform-terms
[hdomaines]: https://docs.here.com/here-kb/docs/how-can-i-create-a-list-of-trusted-domains-for-my-app-credentials
[hmaplibre]: https://docs.here.com/map-rendering/docs/maplibre
[hmulti]: https://docs.here.com/routing/docs/routing-v8-tolls-multiple-systems
[hprix]: https://www.here.com/get-started/pricing/supplemental-pricing
[hretrait]: https://www.here.com/learn/blog/july-2025-platform-release-notes
