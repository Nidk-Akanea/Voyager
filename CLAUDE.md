# Voyager — instructions pour Claude

## Le projet

Voyager sert à **préparer un voyage de groupe avec un budget juste**, en remplaçant le tableur
qu'on bricole d'habitude.

- **Un voyage est un projet** : des envies (thèmes, destinations, activités), puis des **devis**
  (simulations jour par jour, que chaque membre peut créer), puis une **facture** (le devis retenu,
  avec ce qui a réellement été payé).
- **Le budget est le cœur** : coûts directs, induits et indirects ; tarifs avec une base de calcul
  (par personne, par unité, forfait…) ; prévu vs payé ; part de chaque voyageur ; qui a payé quoi et
  remboursements.
- **Plusieurs vues** sur les mêmes données : timeline, planning, carte, programme, graphiques.
- **Plus tard** : le carnet de voyage (photos, kilomètres, lieux visités).

Détails : [docs/vision.md](docs/vision.md). Vocabulaire : [docs/glossaire.md](docs/glossaire.md).

## État actuel

- **L'architecture est client-serveur** ([ADR-0018](docs/adr/0018-client-serveur-et-copie-de-voyage.md),
  acceptée). L'application de bureau affiche et saisit les données du serveur du groupe, qui exécute le cœur, les
  calculs et les plugins ; la copie de voyage hors-ligne va sur le mobile. **La bascule est faite**
  ([spec](docs/specs/plateforme-bascule-client-serveur.md)) :
  - le serveur sert « À propos », charge les plugins livrés et accepte l'identité de développement sous Aspire ;
  - l'application lui parle par son processus principal (`voyager://app/api/<serveur>/…`, services permis
    seulement) et connaît ses serveurs par Aspire ou par `%LOCALAPPDATA%\Voyager\servers.json` ;
  - chaque serveur a sa vue, dans sa propre session Electron, avec l'état de la connexion, et un sélecteur quand
    il y en a plusieurs ;
  - les modules d'interface des plugins viennent du serveur, vérifiés par leur empreinte et rangés par serveur et
    par version ; l'écran de démarrage n'attend que la mise à jour ;
  - le service local, SQLite sur le poste, `Voyager.Sync` et la gestion des plugins sur le poste sont retirés.
- **Ce qui est construit** : le squelette (solution .NET, tests d'architecture, pnpm, ESLint, Prettier,
  Buf, CI, Aspire), une tranche « À propos » de bout en bout, le paquet installable (`tools/release.ps1`,
  Velopack, écran de démarrage), la preuve des plugins (SDK, `Voyager.PluginHost`, deux plugins de
  démonstration, versions par composant, `/new-plugin`). De la gestion des plugins sur le poste (PR 26 à 31), seuls
  l'examen et l'extraction d'un paquet restent (`Voyager.PluginHost/Packages`), pour la gestion sur le serveur.
  Le cœur du voyage et des voyageurs est construit (`Voyager.Core/Trips`), avec son stockage PostgreSQL
  (`Voyager.Persistence`, première migration appliquée au démarrage du serveur) et ses services gRPC
  (`voyager.trips.v1`, et `voyager.accounts.v1` qui donne le compte et les groupes de l'appelant, en attendant les
  comptes : celui de développement), et ses écrans (`src/ts/ui/src/features/trips` : profil, voyages, voyageurs) :
  la [spec](docs/specs/projet-voyage-et-voyageurs.md) est faite, en quatre étapes. La deuxième brique, les envies
  ([spec](docs/specs/projet-envies.md)), est faite de la même façon : le cœur (`Wish`, `IWishRepository`), le
  stockage (`WishRepository`), les services (`WishService`) et l'écran, dans la page du voyage (`TripWishes`).
  Le tableau des envies et l'avis du groupe ([spec](docs/specs/projet-tableau-et-avis-des-envies.md)) ont remplacé
  leur tri à la main : `WishBoard`, `WishStanding` et `IWishBoardRepository` dans le cœur, `WishBoardRepository`,
  `WishBoardService`, et les colonnes de `TripWishes`. Le parcours de l'ébauche
  ([spec](docs/specs/projet-parcours-de-l-ebauche.md)) est fait, en trois tranches : six types d'envie et
  le passage obligé par « À travailler » (`WishStanding.NextStatusesFrom`), les questions et les réserves
  (`WishQuestion`, `WishConcern`, `IWishQuestionRepository`, `WishQuestionService`, `WishQuestionsDialog`), puis l'accord
  du groupe (`WishAgreement`, `Trip.AgreementThreshold`, `Wish.DecideStatus`, `SelectWishDialog`). Des détails d'une envie
  ([spec](docs/specs/projet-details-d-une-envie.md)), la tranche des liens est faite (`WishLinks`, `IWishLinkRepository`,
  `WishLinkService`), ouverts dans le navigateur par le processus principal (`externalLinks.ts`), celle
  de la position et de la carte aussi (`WishPosition`, `Voyager.Core/Maps`, `Voyager.Maps.Here`, `MapService`,
  `features/maps`, `WishesMap`), celle de la période et de la durée d'une envie de temps
  (`WishTiming`), et la dernière, la note mise en forme (ADR-0022 : `FormattedText`, `WishNote`,
  `ChangeWishNote`, `components/formattedText`, seul endroit qui connaît Tiptap).
  Des images et pièces jointes ([spec](docs/specs/projet-images-et-pieces-jointes.md), ADR-0023), les deux tranches
  sont faites : les images (`WebPFile`, `WishImages`, `TripFileVolume`, `IWishImageRepository`, `WishImageService`,
  `prepareImage.ts`), puis les pièces jointes en PDF (`WishAttachments`, `IWishAttachmentRepository`,
  `WishAttachmentService`), enregistrées sur le poste par le processus principal
  (`saveAttachment.ts`). L'ébauche est complète.
  Du design ([spec](docs/specs/projet-design-et-ambiance.md)), quatre tranches sont faites : la fenêtre sans cadre, avec
  les boutons de Windows (`titleBar.ts`, `WindowFrame`, `InTitleBar`), le chemin des sept étapes (`TripStages`), et les
  panneaux des réglages et des voyageurs (`TripHeader`, `TripPanel`, `TripSettings`, `TripTravelers`) ; puis l'ambiance
  (`TripAmbience`, `ChangeTripAmbience`, `TripAmbienceForm`, et `src/ts/ui/src/app/ambience` : les six images, les couleurs
  calculées, le fond de la fenêtre) ; puis la page d'une envie (`WishPage`), à la place du tableau, avec un seul
  « Enregistrer » (`wishEdits.ts`, `saveWish.ts`) : chaque changement part avec ce que le membre avait lu (`ReadValue`),
  et le serveur refuse d'écraser celui d'un autre (`ABORTED`) ; la fenêtre ne se ferme pas sur des changements non
  enregistrés sans le demander (`closeGuard.ts`) ; puis les images du groupe au fond d'un voyage (`TripPicture`,
  `ITripPictureRepository`, `TripPictureService`, `TripPictureChoices`, `AddTripPicture`, `ambienceChoice.ts`).
  De l'accueil ([spec](docs/specs/projet-accueil.md)), la première tranche est faite : la mer derrière les pages sans
  ambiance (`homeAmbience.ts`), le chemin des trois moments (`TripPhases`), les affiches (`TripPoster`, `GroupTripsView`)
  dans l'ordre des voyages ouverts sur ce poste (`openedTrips.ts`, gardé par le processus principal), et « On part où ? »
  (`NewTripPage`, avec une image de la collection ou à soi, `useOwnPicture`) ; les icônes sont nommées par leur sens dans `components/icons.ts`.
  De la page du voyage ([spec](docs/specs/projet-page-du-voyage.md)), deux tranches sont faites : le chemin des étapes en
  icônes (`components/StepPath.tsx`, partagé avec les trois moments), noter une envie avec son type (`AddWishForm`,
  `ChooseWishKind`, `wishKindLooks.ts` : l'icône et les couleurs de chaque type), et trois colonnes, les refusées derrière
  un bouton (`RejectedWishes`) ; puis les cartes (`WishLine`, `WishPoster`), avec l'avis en un clic (`WishOpinionChoice`) et
  les membres d'accord (`MemberAgreement` dans le cœur, `WishMembers`).
  Aucune release publiée.
- **La suite** : redessiner avec l'utilisateur, à qui le rendu actuel ne convient pas, la page d'une envie
  (tranche 3 de la [page du voyage](docs/specs/projet-page-du-voyage.md) ; la vue carte est mise de côté) ; les tranches 2 (dates, billets, cartes postales)
  et 3 (chercher) de l'[accueil](docs/specs/projet-accueil.md) viennent après, puis le chiffrage ; et décider si
  l'on retire du serveur ce qui servait au tri à la main des envies (Q68 du [backlog](docs/backlog.md)).
- **Décisions prises** : ADR 0002 à 0013 et 0015 à 0023 ([index](docs/adr/README.md)) ; l'ADR-0014 est
  proposée, révisée au lot 2c de la bascule.

## Langues

- **Français** : documentation, specs, ADR, backlog, échanges avec l'utilisateur.
- **Anglais** : code, identifiants, commentaires dans le code, messages de commit, noms de branches.
- Le [glossaire](docs/glossaire.md) fait la correspondance entre les termes métier (FR) et les noms
  dans le code (EN). Utilise-le et complète-le quand un nouveau concept apparaît.

## Organisation du repo

```text
CLAUDE.md                 ce fichier
README.md                 présentation courte du projet
docs/
  vision.md               le produit, ses utilisateurs, ses principes
  backlog.md              épics, idées, questions à trancher
  glossaire.md            termes métier FR ↔ noms de code EN
  schemas/                schémas fonctionnel et technique (Mermaid)
  conventions/            règles de code : organisation, C#, TypeScript, gRPC, tests
  adr/                    décisions d'architecture (une par fichier, numérotées)
  specs/                  spécifications fonctionnelles (une par fonctionnalité)
  etudes/                 comparaisons qui préparent une décision (cartographie)
.claude/
  settings.json           permissions et hooks partagés
  rules/                  règles chargées selon les fichiers touchés
  agents/                 agents de relecture et d'écriture de tests
  skills/                 procédures du projet (/new-adr, /new-spec, /backlog, /feature,
                          /new-use-case, /new-plugin, /ship, /after-merge, /release, /hotfix,
                          /update-instructions)
  hooks/                  scripts des hooks (lint Markdown, formatage du code)
.github/workflows/        CI (build et tests, lint de la doc, calcul de version)
proto/                    contrats gRPC
src/dotnet/               projets .NET
src/ts/                   paquets TypeScript
tests/                    tests .NET
plugins/                  plugins livrés avec Voyager (`diagnostics-runtime`, `diagnostics-clock`)
tools/                    scripts de développement et de livraison (`release.ps1`, `build-plugins.ps1`,
                          `pack-plugin.ps1`, `get-version.ps1`, `test-versions.ps1`)
deploy/                   image Docker du serveur du groupe (ce qu'on livre à l'hébergeur)
Voyager.slnx              solution .NET ; réglages : global.json, Directory.*.props, nuget.config
package.json              espace de travail pnpm ; réglages : pnpm-workspace.yaml, eslint, prettier
GitVersion.yml            calcul des numéros de version (ADR-0007)
private/                  données réelles de l'utilisateur, ignorées par git
```

Détail et règles de rangement : [organisation du code](docs/conventions/organisation-du-code.md).

## Façon de travailler

1. **Une idée, un besoin** → `/backlog`.
2. **Une fonctionnalité à construire** → une spec dans `docs/specs/` (`/new-spec`).
   On n'implémente qu'une spec au statut « Validée ».
3. **Une décision structurante** (stack, stockage, architecture, hébergement, librairie majeure,
   format de données) → un ADR (`/new-adr`).
   - Tu rédiges l'ADR au statut « Proposée », avec les options comparées honnêtement.
   - **Seul l'utilisateur fait passer un ADR ou une spec à « Acceptée » / « Validée ».**
   - Un ADR accepté ne se modifie plus : on en crée un nouveau qui le remplace.
4. Quand un comportement change, mets à jour la spec et le glossaire dans le même commit.
5. Si une question n'a pas de réponse évidente, ajoute-la aux questions ouvertes du backlog plutôt
   que de trancher seul.
6. Avant de dire « fini », applique la [definition of done](.claude/rules/definition-of-done.md).
7. L'utilisateur découvre GitHub et les PR : explique ce que tu fais en termes simples.
8. Le cœur se construit **brique par brique, au strict minimum** (d'abord le voyage et ses voyageurs) ;
   pas de cadrage large d'un MVP : le reste viendra par d'autres specs et par des plugins.

## Outils de Claude

| Outil                         | Quand l'utiliser                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Agent `architecture-reviewer` | Après une modification de code ou de `.proto` : conformité aux ADR et conventions                                                                            |
| Agent `code-reviewer`         | Après une modification de code : bugs, cas limites, fuites mémoire, performance                                                                              |
| Agent `privacy-reviewer`      | Quand journaux, données de test, exemples ou configuration Electron changent                                                                                 |
| Agent `code-polish`           | Sur du code qui fonctionne : refactorings locaux (et propositions plus larges), journaux, messages d'erreur, libellés, commentaires et documentation du code |
| Agent `test-writer`           | Pour écrire les tests d'un cas d'usage ou d'un calcul du cœur                                                                                                |
| `/ship`                       | Livrer une feature : vérifications, commit, push, PR vers `develop`, lecture de la CI                                                                        |
| `/after-merge`                | Après la fusion d'une PR par l'utilisateur : remettre la branche cible à jour, nettoyer                                                                      |
| `/backlog`                    | Ajouter une idée, une tâche d'épic ou une question ouverte                                                                                                   |
| `/release`, `/hotfix`         | À la demande de l'utilisateur : préparer et publier une version, corriger en urgence une version publiée                                                     |
| `/feature`                    | Implémenter une spec validée de bout en bout, jusqu'à `/ship`                                                                                                |
| `/new-use-case`               | Ajouter un cas d'usage dans un domaine du cœur, avec ses tests                                                                                               |
| `/new-plugin`                 | Créer le squelette d'un plugin (`plugins/<id>/`), avec ou sans écran, et le vérifier                                                                         |
| `/new-adr`, `/new-spec`       | Rédiger une décision ou une spec                                                                                                                             |
| `/update-instructions`        | À la demande de l'utilisateur, après une étape importante : relire et mettre à jour ces instructions, créer des `CLAUDE.md` locaux si utile                  |

Les relecteurs travaillent sur le code, pas sur ton raisonnement : donne-leur la liste des fichiers
ou la branche, pas tes conclusions.

## Git

- Messages de commit en anglais, format [Conventional Commits](https://www.conventionalcommits.org/) :
  `feat:`, `fix:`, `docs:`, `chore:`, `ci:`, `refactor:`, `test:`.
- **Git Flow** ([ADR-0007](docs/adr/0007-git-flow-et-versions-gitversion.md)) : `main` = versions
  publiées et taguées ; `develop` = intégration, branche par défaut ; tout travail sur
  `feature/<sujet>` depuis `develop` (`/ship`) ; versions via `release/<x.y.z>` (`/release`) ;
  correctifs urgents via `hotfix/<x.y.z>` (`/hotfix`). Jamais de commit direct sur `main` ni `develop`.
- Fusions : feature → `develop` en **squash** ; release et hotfix → `main` puis `develop` en
  **commit de fusion**.
- **Versions calculées par GitVersion** (`GitVersion.yml`), pilotées par Conventional Commits ; un
  numéro pour l'application (`v*`), le SDK (`sdk/v*`) et chaque plugin (`plugins/<id>/v*`), chacun
  compté sur ses seuls commits (`pwsh tools/get-version.ps1 -All`). Ne jamais écrire un numéro de
  version à la main, ni déplacer ou supprimer un tag.
- Ne committe et ne pousse que sur demande ; ne fusionne une PR que si l'utilisateur le demande.
- Aucun secret dans le repo (`.env` est ignoré).

## Commandes

| Action                                                                                                                                                                               | Commande                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compiler                                                                                                                                                                             | `dotnet build Voyager.slnx`                                                                                                                                 |
| Tester (.NET)                                                                                                                                                                        | `dotnet test --solution Voyager.slnx`                                                                                                                       |
| Formater (.NET)                                                                                                                                                                      | `dotnet format Voyager.slnx` (vérifier : `--verify-no-changes`)                                                                                             |
| Installer les dépendances TypeScript (génère aussi le client gRPC)                                                                                                                   | `pnpm install`                                                                                                                                              |
| Lint, types, tests, formatage (TypeScript)                                                                                                                                           | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format:check`                                                                                             |
| Construire l'interface et l'application de bureau                                                                                                                                    | `pnpm build`                                                                                                                                                |
| Contrats `.proto` (et régénérer le client TypeScript)                                                                                                                                | `pnpm proto:lint`, `pnpm proto:breaking`, `pnpm proto:generate`                                                                                             |
| Créer une migration de la base après un changement du modèle (`dotnet tool restore` une fois ; jamais à la main)                                                                     | `dotnet ef migrations add <Nom> --project src/dotnet/Voyager.Persistence.PostgreSql --context VoyagerDbContext --output-dir Migrations`                     |
| Lancer tout en développement (Aspire : PostgreSQL + PostGIS, serveur du groupe avec l'identité de développement, interface Vite, fenêtre Electron, tableau de bord)                  | `pnpm install` une fois, puis F5 sur `Voyager.AppHost` ou `dotnet run --project src/dotnet/Voyager.AppHost` ; tableau de bord sur `https://localhost:17180` |
| Donner sa clé HERE au serveur en développement, pour avoir les cartes (secrets utilisateur, jamais dans le dépôt ni dans une conversation)                                           | `dotnet user-secrets set "Voyager:Here:ApiKey" "<clé>" --project src/dotnet/Voyager.GroupServer`                                                            |
| Construire l'image du serveur du groupe (avec les plugins livrés et leurs modules d'interface, dans `/app/plugins`)                                                                  | `docker build -f deploy/GroupServer.Dockerfile .`                                                                                                           |
| Construire les plugins modifiés (dans `artifacts/plugins/`, lancé par Aspire avant le serveur du groupe ; `-Force` pour tout refaire, `-SkipInterface` sans les modules d'interface) | `pwsh tools/build-plugins.ps1`                                                                                                                              |
| Fabriquer le paquet d'un plugin construit (`artifacts/packages/<id>-<version>.voyagerplugin`, avec son empreinte SHA-256)                                                            | `pwsh tools/pack-plugin.ps1 -Id <id>`                                                                                                                       |
| Construire le paquet installable (Windows : application, modules d'interface des plugins livrés, Velopack ; résultat dans `artifacts/`)                                              | `pwsh tools/release.ps1` (`-Docker` ajoute l'image du serveur du groupe)                                                                                    |
| Vérifier le Markdown                                                                                                                                                                 | `npx markdownlint-cli2`                                                                                                                                     |
| Calculer la version (PowerShell)                                                                                                                                                     | `pwsh tools/get-version.ps1 -Variable FullSemVer`                                                                                                           |
| Calculer la version de chaque composant (application, SDK, plugins), ou d'un seul                                                                                                    | `pwsh tools/get-version.ps1 -All` (`-Component sdk` ou `-Component <id>`)                                                                                   |
| Vérifier les versions par composant sur une copie jetable du dépôt (environ une minute, lancé par la CI)                                                                             | `pwsh tools/test-versions.ps1`                                                                                                                              |

## Principes d'architecture

- **Client-serveur** ([ADR-0018](docs/adr/0018-client-serveur-et-copie-de-voyage.md)) : le serveur du
  groupe est la seule vérité ; il exécute le cœur, les calculs et les plugins ; un plugin ne voit que les
  données de son groupe.
- **Tout est modulaire** ([ADR-0002](docs/adr/0002-architecture-modulaire-par-contrats-et-plugins.md)) :
  un cœur minimal, des contrats versionnés, des plugins — y compris pour les fonctionnalités de base.
  Pas de point d'extension sans au moins deux implémentations connues ou prévues.
- **Hexagonale, rangée par domaine**
  ([ADR-0005](docs/adr/0005-architecture-du-code-hexagonale-par-domaine.md)) : `Voyager.Core` ne
  dépend d'aucune technique ; EF Core, gRPC et plugins sont des adaptateurs autour.
- **Aucun calcul métier hors de `Voyager.Core`** : l'interface formate et saisit.
- **Multi-membres dès le départ** : le modèle prévoit la collaboration, même si elle vient après le MVP.
- **Du générique au précis** : aucun calcul ne bloque sur une information manquante.
- **Traçabilité** : chaque donnée externe garde sa source et sa date.

Les règles détaillées de chaque langage sont dans `.claude/rules/` (chargées automatiquement) et
[docs/conventions/](docs/conventions/README.md). Celles des plugins (manifeste, compatibilité par contrat,
évolution d'un contrat, tests) sont dans `.claude/rules/plugins.md`.

## Points d'attention métier

- **Données personnelles** : itinéraires, photos géolocalisées et documents de voyage sont sensibles.
  Ne mets jamais de vraies données personnelles dans les exemples, fixtures ou captures.
  **Le repo GitHub est public.** Les données réelles de l'utilisateur vont dans `private/`, ignoré par
  git. L'utilisateur confronte lui-même le modèle à ses voyages passés : ne lui demande pas ses
  tableurs.
- **Dates et fuseaux** : un voyage traverse des fuseaux horaires. Instants en UTC avec le fuseau du
  lieu ; dates « de calendrier » (jour d'une étape) sans heure.
- **Argent** : montants en décimal (jamais en flottant) accompagnés d'un code devise ISO 4217.
- **Lieux** : coordonnées en WGS 84 (latitude, longitude), comme les GPS et les EXIF des photos.
- **Hors-ligne** : seulement en voyage, sur le mobile : on consulte la copie du voyage et on n'y fait
  qu'ajouter (des dépenses), envoyé au retour du réseau. Dans un voyage commencé, on annule au lieu de
  supprimer.
