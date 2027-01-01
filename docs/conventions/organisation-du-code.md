# Organisation du code

> En place depuis l'étape 1 du squelette ; l'écran « À propos » a rempli le serveur du groupe, l'interface
> et l'application de bureau, et la bascule client-serveur a retiré le service local. Découle des ADR
> [0003](../adr/0003-choix-de-la-stack.md), [0004](../adr/0004-stockage-des-donnees.md) et
> [0005](../adr/0005-architecture-du-code-hexagonale-par-domaine.md) et
> [0018](../adr/0018-client-serveur-et-copie-de-voyage.md).

## Le dépôt

Un seul dépôt (*monorepo*) pour tout : .NET, TypeScript, contrats et plugins.

```text
Voyager/
├─ Voyager.slnx                 solution .NET (format .slnx)
├─ global.json                  version du SDK .NET, lanceur de tests, version de MSTest.Sdk
├─ nuget.config                 seule source de paquets : nuget.org
├─ Directory.Build.props        réglages communs à tous les projets .NET (rigueur, analyseurs)
├─ Directory.Packages.props     versions centralisées des paquets NuGet
├─ package.json                 racine de l'espace de travail pnpm (scripts communs)
├─ pnpm-workspace.yaml          liste des paquets TypeScript, délai minimal avant d'installer une version
├─ tsconfig.base.json           réglages TypeScript communs (strict)
├─ eslint.config.js             règles ESLint communes
├─ .prettierrc.json             réglages Prettier
├─ .nvmrc                       version de Node.js
├─ buf.yaml                     lint et contrôle de compatibilité des contrats .proto
├─ GitVersion.yml               calcul des numéros de version (ADR-0007)
├─ proto/                       contrats gRPC : la source de vérité
│  └─ voyager/<domaine>/v1/*.proto
├─ src/
│  ├─ dotnet/                   projets .NET
│  └─ ts/                       paquets TypeScript
├─ plugins/                     plugins livrés avec Voyager (un dossier par plugin)
├─ tests/                       tests .NET (un projet de test par projet testé)
├─ deploy/                      image Docker du serveur du groupe (GroupServer.Dockerfile)
├─ tools/                       scripts de développement
└─ docs/                        documentation (vision, ADR, specs, conventions)
```

## Les projets .NET (`src/dotnet/`)

| Projet                           | Rôle                                                                                                                                                                               | Peut dépendre de                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `Voyager.Core`                   | Le métier : domaines, cas d'usage, ports. Aucune dépendance technique                                                                                                              | BCL .NET et NodaTime (ADR-0006)                           |
| `Voyager.Sdk`                    | Les points d'extension .NET que les plugins implémentent ; publié comme paquet versionné                                                                                           | `Voyager.Core`                                            |
| `Voyager.Contracts`              | Code C# généré depuis `proto/`                                                                                                                                                     | bibliothèques gRPC                                        |
| `Voyager.Persistence`            | Adaptateur EF Core commun : modèle de persistance, implémentation des ports de stockage                                                                                            | `Voyager.Core`, EF Core                                   |
| `Voyager.Persistence.PostgreSql` | Fournisseur et migrations PostgreSQL + PostGIS (serveur)                                                                                                                           | `Voyager.Persistence`                                     |
| `Voyager.Maps.Here`              | Adaptateur du fournisseur de cartes : images, mentions et recherche de lieux demandées à HERE ; seul projet qui le nomme (ADR-0021)                                                | `Voyager.Core`                                            |
| `Voyager.PluginHost`             | Découverte, chargement et cycle de vie des plugins (catalogue, contrats, collecteur de faits) ; examen et extraction d'un paquet (`Packages/`)                                     | `Voyager.Sdk`                                             |
| `Voyager.GroupServer`            | Hôte ASP.NET Core du serveur du groupe (gRPC et gRPC-Web, plugins, authentification, PostgreSQL) ; il exécute le cœur et les plugins (ADR-0018)                                    | tous les adaptateurs                                      |
| `Voyager.ServiceDefaults`        | Réglages techniques communs aux hôtes : télémétrie OpenTelemetry, journaux dans Seq en développement, points de santé, résilience HTTP, adresses d'écoute (ADR-0011, ADR-0012)     | paquets techniques uniquement                             |
| `Voyager.AppHost`                | Orchestration Aspire, **en développement uniquement** : PostgreSQL + PostGIS, construction des plugins, serveur du groupe, interface, fenêtre Electron, tableau de bord (ADR-0011) | `Voyager.GroupServer` seul ; aucun projet ne le référence |

Règle d'or : **les flèches vont vers `Voyager.Core`**, jamais dans l'autre sens. Le seul hôte,
`Voyager.GroupServer`, est le seul à tout assembler.

### L'intérieur de `Voyager.Core`

Rangé par domaine (ADR-0005). Les noms suivent le [glossaire](../glossaire.md).

```text
Voyager.Core/
├─ Shared/        types transverses : Money, Currency, GeoPoint, FormattedText, identifiants, Result
├─ Maps/          cartes : images, recherche de lieux, volume du mois
├─ Trips/         voyage, membres, voyageurs, envies
├─ Catalog/       prestations, tarifs, bases de calcul, lieux, transports
├─ Quotes/        devis, jours, créneaux, lignes, vote, faisabilité
├─ Bookings/      réservations, engagements, compatibilité
└─ Budget/        montants, parts, paiements, remboursements
```

Dans chaque domaine :

```text
Quotes/
├─ Quote.cs                  entité (racine d'agrégat)
├─ QuoteLine.cs              entité ou objet-valeur du domaine
├─ QuoteId.cs                identifiant fortement typé
├─ IQuoteRepository.cs       port : ce dont le domaine a besoin pour stocker
└─ UseCases/
   ├─ CreateQuote.cs         un cas d'usage = une classe (commande + traitement)
   └─ CompareQuotes.cs
```

Dépendances entre domaines, dans un seul sens (« A → B » : A utilise B). Les domaines sont rangés
dans l'ordre `Shared`, `Catalog` / `Trips` / `Maps`, `Quotes`, `Bookings`, `Budget` : un domaine peut utiliser
ceux qui le précèdent, jamais ceux qui le suivent. Les besoins prévus aujourd'hui :

- `Catalog` → `Shared` (le catalogue est une donnée de référence : il ne connaît aucun voyage) ;
- `Trips` → `Shared` ;
- `Maps` → `Shared` (la carte ne connaît aucun voyage : l'écran y pose les positions des envies) ;
- `Quotes` → `Trips`, `Catalog` ;
- `Bookings` → `Quotes` ;
- `Budget` → `Bookings`, `Quotes`.

Un besoin qui casserait ce sens se règle par un port, pas par une référence directe.

## Les paquets TypeScript (`src/ts/`)

| Paquet        | Rôle                                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `desktop`     | Application Electron : processus principal, script `preload`, mises à jour, vues par serveur, modules d'interface des plugins |
| `ui`          | Interface React : coquille, navigation, écrans des fonctionnalités de base                                                    |
| `plugin-sdk`  | `@voyager/plugin-sdk` : registre des points d'extension d'interface, composants et client fournis aux plugins                 |
| `grpc-client` | Client TypeScript généré depuis `proto/`, et les types du pont entre Electron et l'interface                                  |

Dans `ui`, rangement par fonctionnalité, en miroir des domaines :

```text
ui/src/
├─ app/           coquille (bande du haut, WindowFrame), routes (pour l'instant des onglets, AppShell), fournisseurs (thème, données, i18n)
│  └─ ambience/   image de fond de la fenêtre, couleurs qu'on en tire, images de la collection
├─ features/
│  ├─ about/      page « À propos »
│  ├─ trips/
│  ├─ quotes/     QuoteList.tsx, QuoteCard.tsx, useQuotes.ts…
│  └─ budget/
├─ components/    composants réutilisables sans métier
├─ plugins/       chargement des plugins : modules, traductions, registre, cartes de la page « À propos »
├─ sharedModules/ React, Fluent UI et le SDK que la page partage avec les plugins (entrées de la construction)
├─ testing/       aides partagées par les tests (données d'essai, faux pont, rendu avec les fournisseurs)
└─ i18n/          messages Fluent : fr/*.ftl, en/*.ftl (ADR-0008)
```

À la racine de `ui`, `vite.plugins.ts` règle ce que la construction et le serveur de développement font pour
les plugins : modules partagés et *import map*. Les fichiers des plugins viennent toujours du protocole de
l'application (`voyager://app/plugins/…`), en développement aussi : seul le processus principal d'Electron décide
quels fichiers d'un plugin sont lisibles (`desktop/src/main/pluginFiles.ts`), et `ui` ne référence pas `desktop`.
L'interface ne tourne donc que dans l'application de bureau, comme pour ses appels aux serveurs.

Pour la preuve des plugins, `@voyager/plugin-sdk` fournit le registre, les types et `formatFactValue` ; les
services de l'hôte et le client du serveur viendront avec les premiers plugins qui en ont besoin.

Dans `desktop`, un dossier par processus d'Electron, plus la fabrication du paquet :

```text
desktop/src/
├─ main/          processus principal : fenêtre, mises à jour, protocole voyager:// (appels transmis aux
│                 serveurs, fichiers des plugins), vues par serveur, modules d'interface téléchargés,
│                 verrouillage (navigation, permissions)
├─ packaging/     fabrication du paquet installable (packageApp.ts)
├─ preload/       script preload : la seule porte entre l'interface et Electron (contextBridge)
└─ shared/        ce que les deux partagent : noms des canaux IPC
```

Les adaptateurs gRPC d'un hôte .NET (services générés depuis `proto/`, intercepteurs) sont rangés
dans son dossier `Api/` (`Voyager.GroupServer/Api/`).

## Les plugins (`plugins/`)

Chaque plugin a la structure décrite dans l'ADR-0003 :

```text
plugins/lodging/
├─ plugin.json
├─ proto/voyager/plugins/lodging/v1/*.proto
├─ dotnet/Voyager.Plugins.Lodging/      référence Voyager.Sdk uniquement
├─ ui/                                  référence @voyager/plugin-sdk uniquement
└─ tests/Voyager.Plugins.Lodging.Tests/
```

Un plugin ne référence **jamais** `Voyager.Core` directement ni les projets d'infrastructure : il
passe par le SDK. C'est ce qui garantit que les plugins de base et ceux écrits plus tard sont égaux.

Le skill `/new-plugin` crée un plugin en copiant les deux plugins de démonstration
(`diagnostics-runtime`, partie .NET seule ; `diagnostics-clock`, avec un panneau React).

### Versions

L'application, le SDK et chaque plugin ont **chacun leur numéro**, calculé par GitVersion sur leurs
seuls commits ([ADR-0007](../adr/0007-git-flow-et-versions-gitversion.md)) et jamais écrit à la main :

| Composant     | Étiquettes            | Commits comptés                        | Configuration                                                        |
| ------------- | --------------------- | -------------------------------------- | -------------------------------------------------------------------- |
| Application   | `v1.2.3`              | tout sauf `plugins/` et `docs/`        | `GitVersion.yml`                                                     |
| SDK           | `sdk/v1.2.3`          | `Voyager.Sdk` et `@voyager/plugin-sdk` | `src/dotnet/Voyager.Sdk/GitVersion.yml`                              |
| Chaque plugin | `plugins/<id>/v1.2.3` | `plugins/<id>/`                        | celle de l'application, avec son préfixe et ses chemins (à la volée) |

`pwsh tools/get-version.ps1 -All` donne la version de chacun et dit lesquels ont changé depuis leur dernier
tag. Le fichier du SDK est lu aussi par la construction de `Voyager.Sdk` : l'assembly porte la version du SDK,
que le service rapporte (`SdkInfo`). Elle dit ce qui a changé dans le SDK, pas quels plugins il accepte : un
plugin est jugé contrat par contrat (`ContractVersions`, ADR-0017). Les règles qui transforment les commits en
version sont les mêmes partout (un test d'architecture le vérifie). Le SDK et les plugins ajoutent que leur
numéro ne vient que de leurs étiquettes et de leurs commits, **jamais de la branche** : sur `develop`, `release/*`
et `main`, GitFlow leur donnerait sinon le numéro de l'application ou de la release. Un composant inchangé garde donc sa version, et
`pwsh tools/test-versions.ps1` (lancé par la CI) le vérifie sur une copie du dépôt. La version d'un plugin est écrite dans son
`plugin.json` par `tools/build-plugins.ps1`, pas dans le dépôt. L'assembly `Voyager.Sdk` garde une identité
fixe (`AssemblyVersion` 1.0.0.0) et porte la version du SDK dans sa version de fichier : un plugin construit à
une autre version du SDK se charge quand même.

Un plugin déclare dans son `plugin.json` les contrats qu'il fournit (`provides`) et ceux qu'il requiert
(`requires`, dont toujours le contrat de base `plugin`), chacun avec sa version entière. Une nouvelle version
du SDK ne fait refuser aucun plugin tant qu'aucune version de contrat n'est déclarée obsolète.

## Les tests (`tests/`)

Un projet de test par projet testé, avec le suffixe `.Tests` :
`tests/Voyager.Core.Tests`, `tests/Voyager.Persistence.Tests`… plus `tests/Voyager.Architecture.Tests`
pour les règles de dépendance. Les tests TypeScript sont à côté du code (`QuoteCard.test.tsx`).
Détails : [tests](tests.md).

`tests/plugin-fixtures/` contient de petits plugins qui n'existent que pour tester l'hôte de plugins et
l'hôte qui le charge (`tests/Voyager.PluginHost.Tests`, `Voyager.GroupServer.Tests`) : un plugin conforme, un par défaut (exception au chargement, source
lente, conteneur invalide, inscription non déclarée…). Ils ne sont jamais livrés ; chacun s'appelle
`Voyager.PluginFixtures.<Nom>` et ne référence que `Voyager.Sdk`.
