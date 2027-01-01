# Conventions gRPC et Protocol Buffers

Les fichiers `.proto` sont les **contrats** de l'[ADR-0002](../adr/0002-architecture-modulaire-par-contrats-et-plugins.md) :
le code C# et TypeScript en est généré. Ils se relisent avec autant de soin que du code public.

Base : le [guide de style Protocol Buffers](https://protobuf.dev/programming-guides/style/) et les
règles par défaut de **Buf**, qui vérifie le lint et la compatibilité en CI.

## Rangement et paquets

```text
proto/voyager/quotes/v1/quotes.proto            package voyager.quotes.v1;
proto/voyager/budget/v1/budget.proto            package voyager.budget.v1;
plugins/lodging/proto/voyager/plugins/lodging/v1/lodging.proto
                                                package voyager.plugins.lodging.v1;
```

- Un paquet par domaine et par version majeure : `voyager.trips.v1` (le voyage, ses voyageurs et ses envies),
  `voyager.accounts.v1` (le compte de l'appelant et ses groupes, servi par l'identité de développement en
  attendant les comptes, ADR-0019). Les services techniques, sans domaine métier, ont aussi le leur :
  `voyager.diagnostics.v1` (écran « À propos »).
- `option csharp_namespace = "Voyager.Contracts.Quotes.V1";`

## Nommage

| Élément           | Règle                                                            | Exemple                                            |
| ----------------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| Services          | PascalCase + `Service`                                           | `QuoteService`                                     |
| Méthodes          | PascalCase, verbe + nom                                          | `CreateQuote`, `ListQuotes`                        |
| Messages          | PascalCase                                                       | `QuoteLine`                                        |
| Requête / réponse | une paire dédiée par méthode                                     | `CreateQuoteRequest`, `CreateQuoteResponse`        |
| Champs            | snake_case                                                       | `quote_id`, `planned_amount`                       |
| Énumérations      | PascalCase ; valeurs en MAJUSCULES préfixées, `0` = non spécifié | `COST_TYPE_UNSPECIFIED = 0; COST_TYPE_DIRECT = 1;` |

## Types communs

| Donnée             | Type proto                                                                   |
| ------------------ | ---------------------------------------------------------------------------- |
| Montant            | `google.type.Money` (code devise, unités, nanos) — exact, jamais de `double` |
| Date de calendrier | `google.type.Date`                                                           |
| Instant            | `google.protobuf.Timestamp` + champ `string time_zone` (identifiant IANA)    |
| Identifiant        | `string` contenant un UUID                                                   |
| Coordonnées        | `google.type.LatLng`                                                         |

Une période **générale** (« été 2027 », « juillet ») n'est pas une date : `google.type.Date` ne sait dire ni une saison, ni un
mois seul. Elle a son propre message (`WishPeriod`).

Un instant purement technique, qui ne se rattache à aucun lieu (l'heure de démarrage d'un service),
se passe de `time_zone`.

Des coordonnées **saisies** (`GiveWishPosition`) font exception : elles partent en texte, comme le membre les a collées, et
le cœur les lit. L'interface n'a donc aucune règle de lecture, et un clic sur la carte suit le même chemin.
Celles que l'appelant avait lues (`read_coordinates`) ont la même forme, pour se comparer à ce qui est saisi.

Côté C#, les adaptateurs convertissent ces types vers le domaine : `google.type.Date` ↔ `LocalDate`,
`Timestamp` ↔ `Instant`, `time_zone` ↔ `DateTimeZone` (NodaTime), `google.type.Money` ↔ `Money`.

## Compatibilité et versions

- **On ne renumérote jamais un champ** et on ne réutilise jamais un numéro : un champ supprimé est
  déclaré `reserved` (numéro et nom).
- Ajouter un champ ou une méthode est compatible. Renommer, changer un type ou supprimer ne l'est
  pas : cela crée une **nouvelle version** du paquet (`v2`), l'ancienne reste servie le temps de la
  transition.
- `buf breaking` compare chaque PR à sa branche cible (`develop`, ADR-0007) et bloque toute rupture
  non assumée.

## Code généré

- Le code généré depuis `proto/` **n'est pas committé** : il est produit au build (C#) et par
  `buf generate` (TypeScript, dossiers `src/gen/` ignorés par git), en local comme en CI, avant la
  vérification des types.
- Les types communs de Google (`google.type.Date`, `google.type.Money`…) viennent de
  `buf.build/googleapis/googleapis` pour Buf (`buf.yaml`, version figée dans `buf.lock`), du paquet
  `Google.Api.CommonProtos` pour le C# (`IncludeGoogleApiCommonProtos` dans `Voyager.Contracts`), et sont générés
  pour TypeScript avec les contrats (`include_imports` de `buf.gen.yaml`).

## Erreurs

- Échec métier : code de statut gRPC adapté + détail structuré (`google.rpc.ErrorInfo`, avec une
  `reason` stable en MAJUSCULES, ex. `QUOTE_INCOMPATIBLE_WITH_COMMITMENT`).

| Situation                                                                | Code                       |
| ------------------------------------------------------------------------ | -------------------------- |
| Saisie invalide                                                          | `INVALID_ARGUMENT`         |
| Objet introuvable (ou que l'appelant n'a pas le droit de voir)           | `NOT_FOUND`                |
| L'appelant voit l'objet mais n'a pas ce droit (seul le créateur…)        | `PERMISSION_DENIED`        |
| Identifiant déjà pris, ou profil déjà créé                               | `ALREADY_EXISTS`           |
| Règle métier non respectée (devis incompatible, engagement)              | `FAILED_PRECONDITION`      |
| Conflit de modification concurrente                                      | `ABORTED`                  |
| Panne technique ; base de données qui ne répond pas                      | `INTERNAL` / `UNAVAILABLE` |

- Le **fournisseur de cartes** qui ne répond pas est un `FAILED_PRECONDITION` (`MAP_PROVIDER_UNAVAILABLE`), pas un
  `UNAVAILABLE` : pour l'application, `UNAVAILABLE` veut dire que le serveur du groupe ne répond pas.
- Un échec attendu du cœur (`Error`) devient son statut selon sa famille (`ErrorKind` : `Invalid`, `NotFound`,
  `NotAllowed`, `Conflict`, `RuleBroken`, `Outdated`, dans l'ordre des six premières lignes), et sa raison est son code en majuscules
  (`name-required` → `NAME_REQUIRED`) ; un champ refusé est nommé dans la métadonnée `field` de l'`ErrorInfo`
  (`Refusal` dans `Voyager.GroupServer/Api`).

- **Changements concurrents** : une demande qui change ce qu'un autre membre peut changer aussi porte la valeur que
  l'appelant avait lue (`read_…`). Si elle a changé entre-temps, la demande est refusée (`ABORTED`, raison `…_CHANGED`)
  au lieu d'écraser l'autre ; sans cette valeur, le dernier changement gagne (`ReadValue` dans `Voyager.Core`).
- Le message d'erreur est destiné aux développeurs (anglais) ; l'interface affiche un texte traduit à
  partir de la `reason`.
- Le domaine des raisons de Voyager est `voyager`. Raisons déjà en usage : `APP_VERSION_TOO_OLD` (le serveur
  ne sert plus cette version de l'application, ADR-0018, décision 6), et celles du voyage, de ses voyageurs et
  de ses envies, listées en tête de `trips.proto`, de `wishes.proto`, de `wish_board.proto`, de
  `wish_questions.proto`, de `wish_links.proto`, de `wish_images.proto`, de `wish_attachments.proto` et de
  `trip_pictures.proto` (`proto/voyager/trips/v1/`), et celles des cartes, en tête de `maps.proto` (`proto/voyager/maps/v1/`).

## En-têtes du client

Le client se présente au serveur du groupe à chaque appel (ADR-0018, décision 6). Sur le bureau, c'est le
processus principal qui ajoute ces en-têtes en transmettant l'appel : la page ne peut pas les choisir.

- `x-voyager-app` : l'application qui appelle (`desktop`, plus tard `mobile`) ;
- `x-voyager-app-version` : sa version, telle que GitVersion la calcule (`0.4.0-beta.2`).

Le serveur refuse une application plus ancienne que sa version minimale (`Voyager__MinimumAppVersion`),
avec `FAILED_PRECONDITION` et la raison `APP_VERSION_TOO_OLD`. Ce contrôle passe aujourd'hui après
l'authentification ; il passera avant, avec la connexion réelle (ADR-0019).

## Documentation

Chaque service, méthode et message a un commentaire `//` en anglais qui dit à quoi il sert : c'est
la documentation des auteurs de plugins.
