# Étude — La cartographie dans Voyager

- **Date** : 2026-12-28
- **Pour décider** : la question Q5 du [backlog](../backlog.md), puis un ADR
- **Statut** : étude ; elle recommande, elle ne décide rien
- **Suite** : l'utilisateur a choisi HERE ; l'[ADR-0021](../adr/0021-cartographie-avec-here.md) (acceptée) dit comment

Les prix et les conditions ont été relevés le jour de l'étude et peuvent changer. Ce qui n'a pas pu être confirmé sur une
page officielle est marqué **à confirmer**.

## Ce qu'on veut faire

1. Une carte **gratuite**, ou avec un coût de base payé **à la demande**.
2. Afficher des **repères** et des **trajets**.
3. Calculer un **itinéraire** : la durée, les kilomètres et le coût des **péages**.
4. **Zoomer**, et si possible voir une **image satellite**.
5. Trouver des **points d'intérêt** : musées, monuments, restaurants, magasins.

S'y ajoutent les contraintes de Voyager : garder les positions aussi longtemps que le voyage, consulter la carte
**hors-ligne** sur le mobile, et ne pas envoyer le contenu du voyage à un tiers.

## En bref

| Besoin              | Gratuit ?    | Avec quoi                                                            |
| ------------------- | ------------ | -------------------------------------------------------------------- |
| Carte, zoom         | Oui          | MapLibre et OpenFreeMap                                              |
| Repères et trajets  | Oui          | MapLibre                                                             |
| Durée et kilomètres | Oui          | Valhalla, OSRM, openrouteservice ; IGN en France                     |
| Présence d'un péage | Oui          | Valhalla, avec les kilomètres à péage                                |
| **Prix** des péages | **Estimé**   | Kilomètres à péage × prix moyen, ou saisi à la main ; exact : payant |
| Image satellite     | En partie    | Très précise en France (IGN) ; peu précise ailleurs (Sentinel-2)     |
| Points d'intérêt    | Oui, de base | OpenStreetMap ; ni notes ni avis, horaires souvent absents           |

**Recommandation** : une base libre et gratuite, et les services payants (prix exact des péages, avis et horaires) en
**plugins facultatifs**, avec la clé du groupe qui en veut.

## Les essais

Faits le jour de l'étude avec des lieux publics, sans compte ni clé.

### Itinéraire de Paris à Vannes, en voiture

| Service                  | Distance | Durée  | Péages                                |
| ------------------------ | -------- | ------ | ------------------------------------- |
| Valhalla                 | 463 km   | 4 h 47 | Oui, sur des portions qui font 331 km |
| Valhalla, en les évitant | 468 km   | 6 h 40 | Aucun                                 |
| OSRM                     | 462 km   | 5 h 10 | Non lu                                |
| IGN                      | 466 km   | 4 h 56 | Non lu                                |

Les distances concordent à 1 % près. Les durées varient d'une demi-heure, et aucune ne tient compte du trafic : assez
pour préparer, pas pour partir à la minute.

### Carte

Une page d'essai a affiché ensemble la carte d'OpenFreeMap, deux repères, les deux trajets, la vue aérienne de l'IGN et
les points d'intérêt. Un premier chargement a échoué, le réseau ayant été coupé un moment : l'application devra le dire
et permettre de réessayer.

### Points d'intérêt à moins de 1,5 km du centre de Vannes

OpenStreetMap en donne 535 : surtout des magasins (429) et des restaurants (101), et quelques musées et attractions. Sur
les 101 restaurants, **35 ont leurs horaires** et 26 un site web.

La carte d'OpenFreeMap contient déjà ces lieux, avec leur nom et leur catégorie (musée, restaurant, boulangerie, aire de
jeux, parking…) : on peut les montrer et cliquer dessus sans interroger un autre service.

## Les solutions, besoin par besoin

### 1. Afficher la carte

| Solution                       | Gratuit jusqu'à             | Au-delà                  | Hors-ligne         |
| ------------------------------ | --------------------------- | ------------------------ | ------------------ |
| [OpenFreeMap][ofm]             | Sans limite                 | —                        | Oui, petites zones |
| [Protomaps][proto], hébergé    | Sans limite                 | Le disque (monde 120 Go) | Oui                |
| [Serveur d'OpenStreetMap][osm] | Usage modéré                | Accès coupé              | Interdit           |
| [TomTom][tomtom]               | 200 000 tuiles par mois     | À confirmer              | À confirmer        |
| [Mapbox][mapbox]               | 50 000 chargements par mois | 5 $ les 1 000            | À confirmer        |
| [Cartes de HERE][hprix]        | 30 000 tuiles par mois      | 0,07 € les 1 000         | À confirmer        |
| [Google][gprix]                | 10 000 chargements par mois | 7 $ les 1 000            | [Interdit][gcond]  |

OpenFreeMap vit de dons et ne garantit rien. Mais ses données et ses styles sont libres : on peut passer à Protomaps
sans refaire les écrans.

### 2. Repères et trajets

MapLibre, un composant libre, dessine des repères, des lignes de couleur et des bulles, sans service extérieur. Il
regroupe les repères trop proches et gère le zoom, la rotation et l'échelle.

### 3. Itinéraires

| Solution                      | Durée et km | Péages                            | Conditions                                                     |
| ----------------------------- | ----------- | --------------------------------- | -------------------------------------------------------------- |
| Valhalla (serveur public)     | Oui, monde  | Présence et portions, pas le prix | À confirmer ; peut s'héberger                                  |
| [OSRM][osrm] (serveur public) | Oui, monde  | Non lu                            | 1 demande par seconde                                          |
| openrouteservice              | Oui, monde  | À confirmer                       | Clé gratuite, 2 000 par jour à confirmer                       |
| [IGN][ign]                    | Oui, France | Non lu                            | Sans clé, 5 à 10 demandes par seconde                          |
| [Mapbox][mapbox]              | Oui, monde  | Présence, pas le prix             | 100 000 par mois, puis 2 $ les 1 000                           |
| [Itinéraires de HERE][here]   | Oui, monde  | **Prix**, avec la devise          | 30 000 par mois, puis 0,70 € les 1 000 ; 2 500 pour les péages |
| [Google][gprix]               | Oui, monde  | Prix « dans certaines villes »    | 10 000 par mois ; 1 000 avec les péages                        |

#### Le prix des péages

C'est le point le plus difficile. **Aucune source gratuite trouvée ne donne le prix pour toute la France.**

- **Google** facture une demande avec péage [15 $ les 1 000][gprix], après 1 000 gratuites. Mais sa documentation ne cite
  pas la France, et prévoit le cas « [péage au prix inconnu][gpeage] ».
- **HERE** renvoie un prix par péage, avec sa devise, pour une voiture : [2 500 demandes gratuites par mois][hprix], puis
  4,66 € les 1 000. Ses [exemples][hmulti] montrent des
  péages français (Cofiroute, Atlandes) ; aucune page lue ne donne la liste des réseaux couverts.
- **[TollGuru][toll]** est spécialisé : à partir de 80 $ par mois. Hors de proportion pour un groupe.
- **Michelin** propose une API, sans prix public.
- **Données ouvertes** : les [tarifs d'APRR et d'AREA][aprr], par entrée et sortie, sont publiés par un particulier. Rien
  de tel n'a été trouvé pour les autres réseaux.

**L'estimation** suit le principe « du générique au précis » de Voyager. Le prix tourne autour de 0,10 € par kilomètre
pour une voiture (sources non officielles, à confirmer). Paris–Vannes : 331 km × 0,10 € ≈ **33 €**. L'ordre de grandeur
suffit pour un budget prévu ; un membre le remplace par le vrai prix, lu sur le site de l'autoroute.

Les **frais de carburant** se calculent sans aucun service : kilomètres × consommation × prix du litre.

### 4. Image satellite

| Solution                | Précision                  | Où     | Conditions                                                     |
| ----------------------- | -------------------------- | ------ | -------------------------------------------------------------- |
| IGN                     | On distingue les voitures  | France | Sans clé, [sans limite de débit][ign] ; licence à confirmer    |
| [Sentinel-2 (EOX)][eox] | On distingue les quartiers | Monde  | Gratuit si non commercial                                      |
| [Esri][esri]            | Fine                       | Monde  | 2 millions de tuiles gratuites, puis 0,15 $ les 1 000 ; compte |
| [Mapbox][mapbox]        | Fine                       | Monde  | 750 000 tuiles par mois, puis 0,25 $ les 1 000 ; compte        |
| Google                  | Fine                       | Monde  | Sur une carte Google seulement                                 |

### 5. Points d'intérêt

| Solution                   | Ce qu'on a                                      | Ce qui manque             | Conditions                                  |
| -------------------------- | ----------------------------------------------- | ------------------------- | ------------------------------------------- |
| Carte d'OpenFreeMap        | Nom et catégorie                                | Adresse, horaires, avis   | Comprise avec la carte                      |
| [Overpass][overpass]       | Tout OpenStreetMap, dont certains horaires      | Avis                      | Serveur public déconseillé aux applications |
| [Overture][overture]       | 88 millions de lieux : adresse, site, téléphone | Horaires, avis ; doublons | Libre ; à héberger soi-même                 |
| [Recherche de HERE][hprix] | Recherche de lieux et adresses                  | Détail à confirmer        | 5 000 par mois, puis 2,33 € les 1 000       |
| [Google Places][gprix]     | Horaires, notes, avis, photos                   | —                         | 1 000 par mois, puis 35 à 40 $ les 1 000    |

Les résultats de Google ne se gardent pas [plus de 30 jours][gcond], sauf l'identifiant du lieu ; ses noms et adresses ne
s'affichent que sur une carte Google.

Pour **chercher un lieu par son nom**, [Photon][photon] est gratuit : très occasionnel sur son serveur public, sinon à
héberger. [Nominatim][nominatim] n'accepte qu'une recherche par seconde **pour toute l'application**, tous groupes
confondus, interdit les suggestions pendant la frappe et demande de citer la source.

## HERE comme fournisseur unique ?

HERE couvre la carte, la recherche, les itinéraires et le prix des péages, avec un seul compte et une seule clé. Ses
quantités gratuites suffisent à un groupe, et ses prix sont plus bas que ceux de Google. Une [carte bancaire][hcarte] est
demandée à l'inscription ; elle n'est débitée qu'au-delà du gratuit.

Ses [conditions][hcond] (version du 14 novembre 2026) posent deux limites à un voyage préparé à plusieurs pendant des
mois :

- **30 jours de conservation** : sauf consigne contraire de HERE dans sa réponse, ce que HERE **fournit** (position
  trouvée, distance, durée, prix d'un péage) ne se garde pas plus de 30 jours, hors preuves d'audit. Cela ne touche
  **pas** ce que le groupe écrit lui-même : ses villes, ses coordonnées, ses kilomètres. Et comme les coordonnées
  restent, on peut redemander un trajet quand il a vieilli.
- **Une demande, un utilisateur** : il est interdit de se servir d'une demande pour plusieurs utilisateurs finaux. Qu'un
  membre calcule un trajet et que les autres le voient semble tomber sous cette règle. À faire préciser par HERE.

HERE permet en revanche de montrer ses résultats avec ceux d'autres sources, en citant chacune : il peut donc
**compléter** une base libre. Un accord écrit peut aussi lever ces limites.

## Trois scénarios

| Scénario                                           | Coût pour un groupe                     | Prix des péages    | Satellite                | Avis et horaires             | Hors-ligne                   |
| -------------------------------------------------- | --------------------------------------- | ------------------ | ------------------------ | ---------------------------- | ---------------------------- |
| **A. Tout libre**                                  | 0 €                                     | Estimé ou saisi    | Précis en France         | Non                          | Oui                          |
| **B. Un seul fournisseur payant** (HERE ou Google) | 0 € en usage normal, facturation active | Google à confirmer | Précis partout           | Google oui, HERE à confirmer | Google non, HERE à confirmer |
| **C. Base libre, plugins à la demande**            | 0 €, puis ce que le groupe active       | Exact si activé    | Précis partout si activé | Si activé                    | Oui                          |

Un groupe qui prépare un voyage reste loin des limites gratuites : par exemple 300 cartes ouvertes, 200 itinéraires et
300 recherches dans le mois. Avec un service payant, c'est surtout la **facturation active** qui compte. Chez Google, on
peut fixer un [quota par jour][gquota] au-delà duquel les demandes sont refusées ; une simple alerte de budget, elle, ne
bloque rien.

## Recommandation : le scénario C

1. **Carte** : MapLibre et OpenFreeMap, avec la vue aérienne de l'IGN en France et Sentinel-2 ailleurs.
2. **Itinéraires** : Valhalla, qui dit où sont les péages et sait les éviter. Le serveur public pour commencer, si ses
   conditions le permettent ; hébergé avec le serveur du groupe sinon.
3. **Péages** : estimés par le cœur, toujours corrigeables à la main, et marqués « estimé ».
4. **Points d'intérêt** : ceux de la carte, sur lesquels on clique pour créer une envie avec sa position.
5. **« Ouvrir dans Google Maps »** : un simple lien, sans clé, pour les avis, les horaires et les photos.
6. **Plus tard, à la demande** : un plugin HERE d'abord (péages exacts, recherche), le moins cher des fournisseurs
   complets ; Google seulement pour les avis. Avec la clé du groupe.

Les appels de recherche et d'itinéraire passent par le **serveur du groupe** : il garde les réponses, respecte les limites
et n'expose pas l'adresse des membres. Le fournisseur voit les lieux demandés, jamais le voyage. La carte, elle, se charge
depuis chaque poste : OpenFreeMap voit donc la zone regardée et l'adresse du poste.

## Quand construire quoi

| Étape                    | Ce qui arrive                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------- |
| Ébauche                  | Carte des envies, repères, clic ou recherche pour donner une position, vue aérienne |
| Chiffrage                | Kilomètres, durée, carburant et péages estimés entre deux lieux                     |
| Planification            | Trajets jour par jour, faisabilité d'une journée                                    |
| Mobile                   | Carte du voyage hors-ligne                                                          |
| À la demande d'un groupe | Plugins payants : péages exacts, avis et horaires                                   |

## À confirmer avant l'ADR

- Les conditions du serveur public de Valhalla (la page a refusé la lecture automatique).
- Les quotas actuels d'openrouteservice, qui change d'adresse et de gestion des comptes.
- HERE : les péages français (à essayer avec un compte), et ce que veut dire « une demande, un utilisateur » pour un
  groupe.
- La licence des vues aériennes de l'IGN.
- Le prix moyen au kilomètre des péages, sur une source officielle.

[aprr]: https://www.data.gouv.fr/datasets/tarifs-autoroutes-aprr
[eox]: https://cloudless.eox.at/documentation/license
[esri]: https://location.arcgis.com/pricing/
[gcond]: https://cloud.google.com/terms/maps-platform/eea/maps-service-terms
[gpeage]: https://developers.google.com/maps/documentation/routes/calculate_toll_fees
[gprix]: https://developers.google.com/maps/billing-and-pricing/pricing
[gquota]: https://developers.google.com/maps/billing-and-pricing/manage-costs
[hcarte]: https://www.here.com/learn/blog/how-to-get-started-with-here-platform
[hcond]: https://www.here.com/en-gb/terms/here-platform-terms
[here]: https://docs.here.com/routing/docs/routing-v8-tolls-for-route
[hmulti]: https://docs.here.com/routing/docs/routing-v8-tolls-multiple-systems
[hprix]: https://www.here.com/get-started/pricing/supplemental-pricing
[ign]: https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/limites-d-usage/
[mapbox]: https://www.mapbox.com/pricing
[nominatim]: https://operations.osmfoundation.org/policies/nominatim/
[ofm]: https://openfreemap.org/
[osm]: https://operations.osmfoundation.org/policies/tiles/
[osrm]: https://routing.openstreetmap.de/about.html
[overpass]: https://dev.overpass-api.de/overpass-doc/en/preface/commons.html
[overture]: https://docs.overturemaps.org/guides/places/
[photon]: https://github.com/komoot/photon
[proto]: https://docs.protomaps.com/basemaps/downloads
[toll]: https://tollguru.com/toll-api-pricing-plans
[tomtom]: https://docs.tomtom.com/pricing
