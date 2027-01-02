# Schéma technique

> Issu des ADR [0002](../adr/0002-architecture-modulaire-par-contrats-et-plugins.md),
> [0003](../adr/0003-choix-de-la-stack.md), [0018](../adr/0018-client-serveur-et-copie-de-voyage.md),
> [0019](../adr/0019-authentification-et-invitations.md), [0020](../adr/0020-plugins-sur-le-serveur.md),
> [0021](../adr/0021-cartographie-avec-here.md), [0022](../adr/0022-note-mise-en-forme.md) et
> [0023](../adr/0023-stockage-des-fichiers.md), et de la [bascule vers le client-serveur](../specs/plateforme-bascule-client-serveur.md).

## Vue d'ensemble

```mermaid
flowchart LR
    subgraph Poste["Poste d'un membre (Windows)"]
        direction TB
        subgraph App["Application Electron"]
            direction TB
            Main["Processus principal (Node.js)<br/>mises à jour · vues par serveur<br/>transmission des appels · modules d'interface"]
            subgraph UI["Interface (React + TypeScript), une vue par serveur"]
                direction TB
                Shell["Coquille<br/>navigation · Fluent UI React"]
                SDK["SDK plugins<br/>registre des points d'extension"]
                PUI["Modules d'interface des plugins<br/>vues · fiches de prestation"]
                WebView["Vue web intégrée<br/>extraction ciblée"]
                Shell --> SDK --> PUI
            end
            UI -- "voyager://app/api/&lt;serveur&gt;/…" --> Main
        end
    end

    Mobile["Mobile ou tablette (plus tard)<br/>copie de voyage"]

    subgraph Server["Serveur du groupe (ASP.NET Core)<br/>hébergé ou auto-hébergé"]
        direction TB
        SApi["API gRPC-Web"]
        SCore["Voyager.Core<br/>modèle · contrats · calculs"]
        SPlug["Plugins .NET<br/>dont connecteurs d'API"]
        SSync["Diffusion des changements"]
        Cache["Cache des réponses d'API"]
        PG[("PostgreSQL + PostGIS")]
        SApi --> SCore --> PG
        SPlug --> SCore
        SSync --> PG
        SPlug --> Cache
    end

    subgraph Ext["Services et sources externes"]
        direction TB
        Apis["API payantes<br/>vols · hôtels · activités"]
        Maps["HERE<br/>carte · satellite · recherche · itinéraires"]
        Pages["Pages web<br/>Booking…"]
        Packs["Paquets de données<br/>format Voyager · GTFS · GeoJSON"]
    end

    Main -- "gRPC-Web · fichiers d'interface" --> Server
    Mobile -. "copie · ajouts au retour du réseau" .-> Server
    Server -- "via le cache" --> Apis
    Server -- "cartographie, sans cache partagé" --> Maps
    App -- "extraction ciblée" --> Pages
    Packs -. import .-> Server
```

## Les composants

| Composant | Rôle | Technologie |
| --- | --- | --- |
| Processus principal Electron | Fenêtre, mises à jour, une vue par serveur enregistré, transmission des appels de la page au serveur, téléchargement et vérification des modules d'interface des plugins | Electron, Node.js |
| Interface | Afficher et saisir ; **aucun calcul métier** | React, TypeScript, Fluent UI React |
| SDK plugins | Registre où les modules d'interface des plugins déclarent ce qu'ils fournissent | TypeScript (`@voyager/plugin-sdk`) |
| Vue web intégrée | Afficher une page (fiche d'hôtel…) et en extraire les informations utiles | Electron `WebContentsView` |
| Serveur du groupe | Seul hôte .NET et seule vérité : données des groupes, cœur, calculs, plugins, connecteurs d'API payantes (ADR-0018) | ASP.NET Core (.NET 10), gRPC-Web |
| Voyager.Core | Modèle commun, contrats, calculs (coûts, répartition, faisabilité) ; exécuté par le serveur | Bibliothèque .NET |
| Base du serveur | Données de référence et voyages des groupes | PostgreSQL + PostGIS (EF Core, Npgsql) |
| Copie de voyage (plus tard) | Un voyage emporté sur le mobile, consulté sans réseau, où l'on ne fait qu'ajouter (ADR-0018) | À définir |
| Cache d'API | Limiter les appels aux API payantes | À définir |

## Les flux

1. **Interface → serveur du groupe** : la page appelle `voyager://app/api/<serveur>/…` ; le processus
   principal transmet l'appel au serveur en gRPC-Web. La page n'appelle jamais le serveur elle-même et ne
   tient aucun jeton.
2. **Diffusion des changements** : le serveur poussera aux membres connectés les changements des autres (à
   venir).
3. **Copie de voyage** (plus tard) : le mobile télécharge la copie d'un voyage avant de partir, et envoie ses
   ajouts hors-ligne au retour du réseau (ADR-0018).
4. **API payantes** : appelées **par le serveur du groupe**, qui détient les clés configurées par le
   propriétaire de l'instance et met les réponses en cache. Les clés ne sont jamais copiées sur les
   postes.
5. **Extraction ciblée** : faite **sur le poste**, dans la vue web intégrée, pendant que le membre
   consulte la page.
6. **Paquets de données** : importés par le serveur du groupe, pour le groupe.
7. **Cartographie** : l'interface demande la carte, les recherches et les trajets au serveur du groupe, qui interroge
   HERE avec sa clé, compte les demandes et s'arrête avant de dépasser le volume gratuit. Il ne partage aucune réponse
   entre les membres (ADR-0021).

## La connexion au serveur du groupe

Mise en place par la [bascule vers le client-serveur](../specs/plateforme-bascule-client-serveur.md) (lot 2).

```mermaid
sequenceDiagram
    participant W as Vue d'un serveur (interface React)
    participant P as Processus principal Electron
    participant S as Serveur du groupe
    P->>P: Lit les serveurs enregistrés (Aspire, ou servers.json)
    P->>W: Ouvre voyager://app/index.html dans la session de ce serveur
    W->>P: voyager://app/api/#lt;serveur#gt;/#lt;service#gt;/#lt;méthode#gt; (gRPC-Web)
    P->>P: Vérifie l'origine, le serveur enregistré, la méthode permise
    P->>S: Transmet l'appel, avec l'application et sa version<br/>(sans cookie, sans suivre de redirection)
    S->>S: Vérifie l'identité (de développement sous Aspire)<br/>et la version de l'application
    S-->>P: Réponse
    P-->>W: Réponse
```

- **Les serveurs enregistrés** : en développement, celui qu'Aspire a lancé ; dans l'application installée,
  ceux de `%LOCALAPPDATA%\Voyager\servers.json` (aucun par défaut : la fenêtre dit « aucun serveur
  configuré »). La page ne désigne qu'un serveur enregistré, jamais une adresse.
- **Une fenêtre sans cadre** : la page dessine la bande du haut (`WindowFrame`), qui déplace la fenêtre ; Windows y pose
  ses vrais boutons (`titleBar.ts`), qui répondent même si la page est bloquée. Les écrans y placent les onglets et le
  sélecteur de serveur (`InTitleBar`).
- **L'ambiance d'un voyage** (`src/ts/ui/src/app/ambience`) : le serveur garde l'image choisie et sa présence ; les images
  de la collection sont livrées avec l'application, celles du groupe viennent du serveur (`ambienceChoice.ts`) et restent
  en mémoire. La page lit tous les pixels de l'image, en tire une teinte et
  l'opacité au-delà de laquelle un texte serait difficile à lire (`backdropPalette.ts`), puis recolore les thèmes clair et
  sombre de Fluent UI sans changer la luminance de leurs couleurs : les contrastes restent les leurs (`ambienceTheme.ts`).
  L'écran d'un voyage demande son ambiance à la fenêtre (`useWindowAmbience`) ; les autres pages ont la mer
  (`homeAmbience.ts`), et l'écran de démarrage n'en a pas.
- **Une vue par serveur** (`serverViews.ts`), chacune dans sa propre session Electron, en mémoire : le
  protocole de cette session ne transmet qu'à son serveur, donc les modules d'interface d'un serveur ne peuvent
  appeler que lui. Avec plusieurs serveurs, un sélecteur passe de l'un à l'autre.
- **Les méthodes permises** (`serverApi.ts`) : celles d'« À propos », du compte, des voyages et des voyageurs ;
  tout autre appel est refusé et journalisé. Un module d'interface de plugin s'exécute dans la page et peut donc les
  appeler lui aussi : à limiter avant d'accepter des plugins tiers (backlog).
- **L'état de la connexion** (`ServerConnection`) : connecté, en cours de connexion, injoignable (avec la
  raison et « Réessayer ») ou application trop ancienne. Quand le serveur revient, la vue se reconnecte seule.

La fenêtre est verrouillée : `contextIsolation`, `sandbox`, pas de `nodeIntegration`, aucune nouvelle
fenêtre, aucune navigation hors de l'interface, aucune permission (caméra, position…). Une page web
s'ouvre dans le navigateur de l'utilisateur, après son accord pour chaque nouveau site. Dans
l'application installée, une Content Security Policy ne laisse en plus la page parler qu'à sa propre origine
(`voyager://app`).

**En développement**, Aspire (`Voyager.AppHost`) lance PostgreSQL + PostGIS, construit les plugins, lance le
serveur du groupe avec l'identité de développement, l'interface avec Vite, puis Electron, à qui il passe leurs
adresses et le dossier des plugins construits (`VOYAGER_UI_URL`, `VOYAGER_SERVER_URL`,
`VOYAGER_PLUGINS_DIRECTORY`). L'application installée ignore ces variables.

## Le démarrage de l'application installée

Mis en place par [ADR-0014](../adr/0014-ecran-de-demarrage-et-mise-a-jour-au-demarrage.md), révisé par la
bascule : l'écran de démarrage n'attend plus que la mise à jour. La fenêtre de démarrage est la même
interface, page `?screen=startup` : elle est traduite comme le reste.

```mermaid
sequenceDiagram
    participant P as Processus principal Electron
    participant S as Fenêtre de démarrage
    participant U as Serveur de mises à jour
    participant W as Fenêtre principale
    P->>S: Ouvre la petite fenêtre
    P-->>S: « Recherche de mises à jour »
    P->>U: Cherche une version plus récente (8 s au plus)
    alt Une version plus récente existe
        U-->>P: Fichier de versions
        P-->>S: « Téléchargement… » avec le pourcentage
        P->>U: Télécharge le paquet
        P-->>S: « Installation, Voyager va redémarrer »
        P->>P: Passe la main à Velopack et quitte
        Note over P: Velopack installe la nouvelle version<br/>et relance l'application
    else À jour, hors-ligne ou erreur
        P-->>S: « Démarrage de Voyager »
        P->>W: Ouvre la fenêtre principale (une vue par serveur)
        P->>S: Ferme la petite fenêtre, une fois la principale affichée
    end
```

La connexion à chaque serveur se montre ensuite dans la fenêtre principale. La source des mises à jour est
celle écrite dans le paquet à sa fabrication (`tools/release.ps1 -UpdateSource`), sinon les *releases*
GitHub ; elle doit être en `https` (ou en `http` vers la machine) car une mise à jour est du code que
l'application exécute et qu'aucune signature ne garantit encore. En développement, la fenêtre de démarrage
n'apparaît pas, sauf avec la variable `VOYAGER_SHOW_STARTUP_SCREEN` (ignorée par l'application installée) ;
elle n'appelle aucun serveur.

## Le paquet installable et les journaux

Mis en place par `tools/release.ps1` ([ADR-0009](../adr/0009-installation-et-mises-a-jour-velopack.md)).

```mermaid
flowchart LR
    G[GitVersion] --> B[pnpm build<br/>interface + Electron]
    G --> PL[build-plugins.ps1<br/>plugins livrés]
    B --> A[packageApp<br/>asar + ressources + fuses]
    PL -->|"modules d'interface seulement"| A
    A --> V[vpk pack<br/>Velopack]
    V --> R[artifacts/release<br/>Setup.exe + paquets]
    PL -.->|"-Docker"| D[Image du serveur du groupe<br/>deploy/GroupServer.Dockerfile]
```

L'application installée contient, dans son dossier de ressources, l'interface construite (`resources/ui`) et
les **modules d'interface** des plugins livrés (`resources/plugins` : `plugin.json`, `ui/`, `i18n/`, sans la
partie .NET, que seul le serveur exécute) ; le code d'Electron est dans l'archive `app.asar`, hors les modules
natifs (Velopack) qui restent à côté. Les *fuses* d'Electron sont posées sur l'exécutable et relues avant
d'emballer ; le canal (`stable`, `beta`, `alpha`) vient du suffixe de la version. Avec `-Docker`, le script
construit aussi l'image du serveur du groupe, avec les plugins livrés complets dans `/app/plugins`.

Au démarrage, l'application installée cherche une version plus récente, la télécharge et la fait
installer (voir plus haut). Hors-ligne, ou sans release publiée, elle continue et s'ouvre (une ligne dans
le journal). Une application lancée depuis un simple dossier (non installée) ne cherche rien.

**Données du poste**, dans `%LOCALAPPDATA%\Voyager`, que la désinstallation laisse : la liste des serveurs
(`servers.json`), les modules d'interface téléchargés (`servers\<serveur>\plugins`), l'ordre des voyages ouverts sur
ce poste (`servers\<serveur>\opened-trips.json` : des identifiants seulement, jamais un nom ni une date) et les journaux.

**Journaux** : un fichier pour l'application (`desktop.log`), dans `%LOCALAPPDATA%\Voyager\logs`. Les chemins
y sont masqués (`~` pour le dossier personnel) et la règle « aucune donnée personnelle » s'applique. Rien
n'est envoyé hors de la machine. Le serveur du groupe a ses propres journaux (Seq en développement, et un
fichier par jour, `Voyager.GroupServer-AAAAMMJJ.log`, quand le réglage `Voyager:LogDirectory` donne un dossier).

## Les plugins dans le serveur du groupe

Décidés par l'[ADR-0015](../adr/0015-mecanisme-de-plugins.md), éprouvés par la
[preuve des plugins](../specs/plateforme-preuve-des-plugins.md), placés sur le serveur par
l'[ADR-0020](../adr/0020-plugins-sur-le-serveur.md).

```mermaid
flowchart TB
    subgraph Hote["Serveur du groupe (processus unique)"]
        Cat["PluginCatalog<br/>lit plugins/&lt;id&gt;/plugin.json"]
        Reg["ExtensionRegistry"]
        Col["DiagnosticFactCollector<br/>délai 5 s · 50 faits · try/catch"]
        Svc["ServerDiagnosticFactSource<br/>le serveur lui-même"]
        Files["InterfaceFileCatalog<br/>fichiers d'interface et empreintes"]
        Grpc["PluginHostService (gRPC-Web)<br/>ListPlugins · GetDiagnosticFacts · GetInterfaceFile"]
        subgraph P1["Contexte de chargement du plugin A"]
            C1["Conteneur privé<br/>ILogger + ses services"]
            S1["Source de faits du plugin A"]
        end
        subgraph P2["Contexte de chargement du plugin B (écarté)"]
            X["Manifeste invalide, contrat non pris en charge,<br/>conteneur invalide ou exception"]
        end
    end
    Shared["Assemblies partagées : Voyager.Sdk, Voyager.Core, NodaTime,<br/>abstractions d'injection et de journalisation"]
    Cat -->|"charge, valide contre provides"| P1
    Cat -.->|"raison journalisée, état affiché"| P2
    Cat --> Files
    S1 --> Reg
    Svc --> Reg
    Reg --> Col
    Col --> Grpc
    Files --> Grpc
    P1 -. "types partagés" .-> Shared
    Hote -. "types partagés" .-> Shared
```

- Au démarrage, `PluginCatalog` lit les **plugins livrés** : `/app/plugins` dans l'image, `artifacts/plugins/`
  en développement (réglage `Voyager:ShippedPluginsDirectory`, refusé hors de l'environnement `Development`).
  Le dossier n'est jamais choisi par un utilisateur. Le serveur n'a pas encore de plugins installés : aucun
  n'est désactivé ni suspendu, et l'examen d'un paquet n'est pas servi. Tout cela viendra avec la gestion des
  plugins sur le serveur (ADR-0020), qui a sa spec à réécrire.
- Pour chaque sous-dossier : un manifeste valide, un identifiant égal au nom du dossier, utilisé une seule
  fois, des contrats pris en charge (chaque contrat fourni ou requis du manifeste, avec sa version, comparé à
  `ContractVersions` du SDK, ADR-0017 : une version obsolète ou inconnue écarte le plugin), puis le
  chargement de la partie .NET dans **son** contexte avec **son** conteneur d'injection. Tout échec écarte ce
  plugin seul, avec une raison ; le serveur démarre toujours.
- Un plugin **enregistre** (`builder.AddDiagnosticFactSource<T>()`), il ne remplace rien ; l'hôte vérifie
  l'inscription contre `provides` et la range dans le registre.
- À la demande de l'interface, le collecteur interroge toutes les sources en parallèle, chacune sous un
  délai et un `try/catch` : une source qui échoue, tarde ou renvoie des faits refusés est signalée, les
  autres s'affichent.
- `Voyager.PluginHost/Packages` garde l'**examen** et l'**extraction** d'un paquet `.voyagerplugin` (noms,
  contenu autorisé, manifeste, assemblies .NET, contrats, empreinte SHA-256), pour la future installation sur
  le serveur ; rien ne les appelle encore.

## Les plugins dans l'interface

Côté interface, la page charge ensuite la partie interface de chaque plugin chargé :

```mermaid
flowchart LR
    Page["Page de l'interface<br/>voyager://app/index.html<br/>(CSP : script-src 'self' + empreinte de l'import map)"]
    Map["Import map en ligne<br/>react, react-dom, Fluent UI, @fluent/react,<br/>@voyager/plugin-sdk → shared/*.js"]
    Shared["shared/*.js<br/>entrées de la même construction que la page :<br/>une seule copie de React"]
    Module["plugins/&lt;origine&gt;/&lt;id&gt;/&lt;version&gt;/ui/index.js<br/>import() d'un module du plugin"]
    Texts["plugins/&lt;origine&gt;/&lt;id&gt;/&lt;version&gt;/i18n/&lt;langue&gt;/messages.ftl"]
    Page --> Map --> Shared
    Page -->|"import()"| Module
    Module -->|"imports nus, résolus par la carte"| Shared
    Page -->|"fetch"| Texts
```

- Le processus principal sert `plugins/<origine>/<id>/<version>/ui/*.js` et
  `plugins/<origine>/<id>/<version>/i18n/<langue>/messages.ftl` (l'origine est `shipped` ou `installed` ; jamais le
  manifeste ni les assemblies), dans la version que le serveur a chargée (ADR-0020, décision 8) :
  - le serveur publie, pour chaque plugin **en service**, la liste de ses fichiers d'interface avec leur empreinte
    SHA-256 (`interface_files` de `ListPlugins`) et envoie un fichier à la demande (`GetInterfaceFile`, que la
    page ne peut pas appeler) ;
  - le processus principal sert la copie livrée avec l'application si sa version et ses empreintes sont les
    mêmes, sinon il télécharge chaque fichier, vérifie sa taille et son empreinte, et le range dans
    `%LOCALAPPDATA%\Voyager\servers\<serveur>\plugins\<id>\<version>` ; les versions qui ne servent plus sont
    nettoyées ;
  - un plugin écarté ou désactivé n'est pas servi, et un fichier doit rester dans le dossier de son plugin une
    fois les liens suivis.

  Il calcule aussi l'empreinte de l'import map de `index.html` pour la CSP. En développement aussi, la page lit
  les fichiers des plugins par `voyager://app` : le protocole les sert alors à l'origine de Vite, sous CORS.
- Le module d'un plugin exporte `register(registry)` ; l'interface refuse ce que le manifeste n'annonce pas.
  Un module qui ne charge pas, ou un panneau qui plante, met ce plugin « en erreur » sans toucher au reste.
- Les messages d'un plugin commencent par son identifiant ; ils rejoignent ceux de la page sans jamais en
  remplacer un.

## Le voyage et les voyageurs dans le cœur

Première brique du cœur ([spec](../specs/projet-voyage-et-voyageurs.md)). Pour l'instant existent le domaine `Trips` de
`Voyager.Core` (les entités, leurs règles, les cas d'usage et les ports), son stockage PostgreSQL
(`Voyager.Persistence`), ses services gRPC sur le serveur du groupe (`voyager.trips.v1`, avec
`voyager.accounts.v1` qui dit à l'application qui elle est et quels sont ses groupes) et ses écrans
(`src/ts/ui/src/features/trips`).

```mermaid
flowchart LR
    App["Application"] -->|"gRPC-Web : voyager.trips.v1"| Host["Serveur du groupe<br/>TravelerGrpcService · TripGrpcService"]
    Host -->|"commande + appelant"| UC["Cas d'usage<br/>Trips/UseCases"]
    UC --> Rules["Traveler · Trip · Avatar<br/>règles et validation"]
    UC -. "port" .-> TR["ITravelerRepository"]
    UC -. "port" .-> TP["ITripRepository"]
    UC -. "port" .-> GM["IGroupMembership"]
    TR --> Store["Stockage PostgreSQL<br/>Voyager.Persistence"]
    TP --> Store
    GM --> Groups["Groupes et comptes<br/>(plus tard ; DevelopmentAccounts en attendant)"]
```

- **Le cœur ne connaît ni la base ni le réseau** : il reçoit l'appelant (`UserId`) dans chaque commande et parle
  à trois ports. Le serveur les implémente.
- **Un échec attendu est une valeur** (`Result` et `Error`, avec un code stable que l'interface traduit), jamais
  une exception.
- **Les droits sont dans le cœur** : un voyage n'est vu que des membres de son groupe (sinon « introuvable », pour
  ne rien révéler), tout membre le renomme, seul son créateur le supprime ; un voyageur n'est modifié et supprimé
  que par son propriétaire.
- **Une création renvoyée deux fois** (même identifiant, même appelant, même contenu) réussit sans doublon.
- **Les services traduisent sans décider** : l'appelant vient de l'authentification, jamais de la requête ; le groupe
  d'un voyage à créer ou à lister est nommé par la requête (ADR-0020, décision 2) ; un refus du cœur devient un
  statut gRPC avec sa raison (`google.rpc.ErrorInfo`), et une base qui ne répond pas devient `UNAVAILABLE`
  (`DatabaseUnavailableInterceptor`). Les listes n'envoient jamais les avatars (2 Mo chacun) : l'écran les demande un
  par un (`GetTravelerAvatar`), avec leur format.
- **En attendant les comptes et les groupes** (ADR-0019), `DevelopmentAccounts` répond : le compte de développement
  (« Traveler A »), membre du seul groupe de développement. Sans l'identité de développement, aucun appel n'est
  connecté, et donc aucun n'est servi.
- **Les écrans saisissent et affichent** : onglets « Voyages » et « Voyageurs » à côté de « À propos », dans la bande du haut,
  gardés montés quand on passe de l'un à l'autre. La page d'un voyage montre le chemin de ses étapes (`TripStages`), dont
  seule l'ébauche s'ouvre pour l'instant ; ses réglages et ses voyageurs sont dans des panneaux. Les onglets attendent
  le profil de l'utilisateur (`ProfileGate`, qui le fait créer à la première connexion), mais « À propos » n'attend
  rien, pour dire ce qu'est le serveur même quand ils ne peuvent pas s'afficher. Ils travaillent dans le premier
  groupe que donne `GetMyAccount`. Chaque création porte un identifiant UUID v7 fait par l'application, gardé tant
  que l'utilisateur renvoie le même formulaire, et renouvelé quand un premier envoi, dont la réponse s'était perdue,
  l'a pris. Après un changement, réussi ou non, les listes sont relues sur le serveur : rien n'est gardé sur le
  poste ; un avatar lu est gardé tant que son format ne change pas. La raison d'un refus (`refusalReason` de `@voyager/grpc-client`) devient un message
  traduit. Le processus principal ne laisse passer que les méthodes de ces services que la page appelle
  (`ALLOWED_METHODS`).

### Le stockage

```mermaid
erDiagram
    travelers {
        uuid id PK
        uuid owner_id "pas de clé vers un compte"
        bool is_profile "un seul par propriétaire (index unique)"
        text name
        text nickname
        date birth_date
        text description
        bytea avatar_content "jusqu'à 2 Mo, tel quel"
        int avatar_format
        timestamptz created_at "ordre de déclaration"
    }
    trips {
        uuid id PK
        uuid group_id "pas de clé vers un groupe"
        uuid creator_id "pas de clé vers un compte"
        text name
        int agreement_threshold "seuil d'accord en %, 60 au départ"
        int backdrop "image de fond, la mer au départ"
        int backdrop_presence "en %, 60 au départ"
        uuid backdrop_picture_id FK "image du groupe ; vide si elle est retirée"
        timestamptz created_at "ordre de création"
    }
    trip_pictures {
        uuid id PK
        uuid trip_id FK
        uuid author_id "pas de clé vers un compte"
        timestamptz created_at "donné par le cœur"
        int byte_count "poids de ses deux fichiers"
        text fingerprint "SHA-256 de ses deux fichiers"
    }
    trip_picture_files {
        uuid picture_id PK, FK
        int size PK "ImageSize : grande ou vignette"
        bytea content "WebP, jamais lu avec le voyage"
    }
    trip_travelers {
        uuid trip_id PK, FK
        uuid traveler_id PK, FK
        timestamptz added_at "ordre d'ajout"
    }
    wishes {
        uuid id PK
        uuid trip_id FK
        uuid author_id "pas de clé vers un compte"
        timestamptz created_at "donné par le cœur"
        text text
        jsonb formatted_note "facultative, le texte mis en forme"
        int note_version
        int kind "WishKind, 0 : à classer"
        int status "WishStatus, 0 : nouvelle"
        uuid destination_id FK "vide : liste principale"
        int position "place dans sa liste"
        numeric latitude "WGS 84, six décimales ; vide sans position"
        numeric longitude "vide ou donnée avec la latitude"
        int period_year "vide : toute année"
        int period_season "WishSeason ; jamais avec un mois"
        int period_month "1 à 12"
        int duration_kind "WishDurationKind"
        int duration_days "seulement pour un nombre de jours"
    }
    wish_opinions {
        uuid wish_id PK, FK
        uuid member_id PK "pas de clé vers un compte"
        int level "WishOpinionLevel, pas les points"
        text comment "facultatif, sauf « Oui, mais… »"
    }
    wish_questions {
        uuid id PK
        uuid wish_id FK
        uuid author_id "pas de clé vers un compte"
        timestamptz created_at "donné par le cœur"
        text text
        bool is_edited "corrigée par son auteur"
        bool is_open
        text conclusion "réponse retenue, gardée si on rouvre"
    }
    wish_answers {
        uuid id PK
        uuid question_id FK
        uuid author_id "pas de clé vers un compte"
        timestamptz created_at "donné par le cœur"
        text text
        bool is_edited "corrigée par son auteur"
    }
    wish_links {
        uuid id PK
        uuid wish_id FK
        uuid author_id "pas de clé vers un compte"
        timestamptz created_at "donné par le cœur"
        text address "https ou http, vérifiée par le cœur"
        text name "facultatif"
    }
    wish_images {
        uuid id PK
        uuid wish_id FK
        uuid author_id "pas de clé vers un compte"
        timestamptz created_at "donné par le cœur"
        text caption "facultative"
        int width "en pixels"
        int height "en pixels"
        int byte_count "poids de ses deux fichiers"
        text fingerprint "SHA-256 de ses deux fichiers"
    }
    wish_image_files {
        uuid image_id PK, FK
        int size PK "ImageSize : grande ou vignette"
        bytea content "WebP, jamais lu avec les envies"
    }
    wish_attachments {
        uuid id PK
        uuid wish_id FK
        uuid author_id "pas de clé vers un compte"
        timestamptz created_at "donné par le cœur"
        text name "au plus 100 caractères"
        int byte_count "poids du fichier"
        text fingerprint "SHA-256 du fichier"
    }
    wish_attachment_files {
        uuid attachment_id PK, FK
        bytea content "PDF, jamais lu avec les envies"
    }
    map_usage {
        text month PK "en UTC, comme 2026-12"
        int use PK "MapUse : images ou recherches"
        int count "demandes faites au fournisseur"
    }
    trips ||--o{ trip_travelers : "supprimer le voyage les supprime"
    trips ||--o{ wishes : "supprimer le voyage les supprime"
    trips ||--o{ trip_pictures : "supprimer le voyage les supprime"
    trip_pictures |o--o| trips : "au fond de ; la retirer rend la mer"
    trip_pictures ||--|{ trip_picture_files : "retirer l'image les supprime"
    wishes |o--o{ wishes : "destination de"
    wishes ||--o{ wish_opinions : "supprimer l'envie les supprime"
    wishes ||--o{ wish_questions : "supprimer l'envie les supprime"
    wish_questions ||--o{ wish_answers : "supprimer la question les supprime"
    wishes ||--o{ wish_links : "supprimer l'envie les supprime"
    wishes ||--o{ wish_images : "supprimer l'envie les supprime"
    wish_images ||--o{ wish_image_files : "supprimer l'image les supprime"
    wishes ||--o{ wish_attachments : "supprimer l'envie les supprime"
    wish_attachments ||--|| wish_attachment_files : "supprimer la pièce jointe le supprime"
    travelers ||--o{ trip_travelers : "supprimer le voyageur les supprime"
```

- **Les dépôts** (`TravelerRepository`, `TripRepository`) tiennent le contrat des ports : un changement est **une
  instruction que la base exécute en entier**, et c'est la base qui arbitre une création (clé primaire, index
  unique du profil), pas une lecture faite avant l'écriture. Deux membres en même temps ne s'écrasent donc pas.
- **Le créateur, le propriétaire et le groupe ne sont que des identifiants**, sans clé étrangère : un compte
  supprimé laisse ses voyageurs, anonymisés, que des voyages citent encore (ADR-0019, décision 8).
- **La migration** est appliquée au démarrage du serveur ; si la base est injoignable, le serveur démarre quand même et
  la page « À propos » le dit. Elle est générée par `dotnet ef`, jamais écrite à la main ; seule la
  conversion de données déjà écrites s'y ajoute, comme celle des notes (ADR-0022).

## Les envies dans le cœur

Deuxième brique du cœur ([spec](../specs/projet-envies.md)), dans le domaine `Trips` : le cœur, son stockage, ses
services et son écran.

- **Une envie** (`Wish`) appartient à un voyage ; tout membre du groupe du voyage la voit et la change. Sans type,
  elle est « à classer ».
- **Des listes ordonnées** : la liste principale du voyage et celle de chaque destination. Le port
  (`IWishRepository`) garde l'ordre de chaque liste, et `WishList.Arrange` les met bout à bout : chaque destination
  suivie de ses envies. L'écran ne s'en sert plus depuis le tableau, décrit plus bas ; leur retrait est à décider (Q68).
- **Des changements ciblés** : noter, préciser, déplacer, rattacher, détacher, supprimer sont chacun un changement
  du port, qui garde vrai, même quand deux membres travaillent en même temps, qu'une envie rattachée a un type autre
  que « lieu », sous un lieu du même voyage (sa **destination**, dans le code et dans les contrats).
- **Supprimer le voyage supprime ses envies** dans le même changement (`ITripRepository.DeleteAsync`), par la clé
  étrangère.
- **Le stockage** (`WishRepository`, par `WishTable`) fait de chaque changement une transaction qui **verrouille
  d'abord la ligne du voyage** (`FOR NO KEY UPDATE`) : les changements des envies d'un voyage passent l'un après
  l'autre, sans gêner les autres voyages ni l'ajout d'un voyageur. Les places d'une liste (`position`) sont toutes
  différentes mais peuvent avoir des trous. Aucun index unique ne le garantit : PostgreSQL le vérifie ligne par ligne,
  et décaler une liste échouerait en route.
- **Un même jeu de tests** (`WishRepositoryContract`) passe sur le faux du cœur et sur PostgreSQL ; des tests de
  concurrence vérifient en plus le verrou, que le faux ne peut pas montrer.
- **Les services** (`WishGrpcService`, contrat `wishes.proto`) traduisent sans décider, comme ceux du voyage. Déplacer,
  rattacher, détacher et supprimer ne renvoient rien : un changement peut en déplacer d'autres, l'application relit le
  tableau. L'auteur est montré par le nom affiché de son compte, vide pour un ancien membre.
- **Les erreurs détaillées de PostgreSQL sont coupées** (`AddVoyagerPostgreSql`), même si la chaîne de connexion les
  demande : elles citent une ligne entière, donc peut-être la note d'une envie ou le commentaire d'un avis, qui
  finirait dans un journal.
- **L'écran** (`TripWishes`, dans la page du voyage) affiche les colonnes, les envies et les scores tels que le serveur
  les donne, et relit le tableau après chaque changement. Une envie change de colonne par glisser-déposer
  (`wishDrag.ts`, qui ne transporte que son identifiant) ou par un menu, au clavier. Quand le tableau montre qu'une
  envie est indispensable pour quelqu'un, l'écran demande confirmation avant d'appeler le serveur ; si elle l'est
  devenue entre-temps, c'est le refus du serveur qui ouvre la même question.
- **Le tableau et les avis** ([spec](../specs/projet-tableau-et-avis-des-envies.md)) : construits, du cœur
  à l'écran. Une envie porte sa **situation** (`WishStanding`) : son statut et l'avis de chaque membre
  (`WishOpinion`), dont les points font le score. `WishBoard.Arrange` donne les quatre colonnes, chacune par score
  puis par ancienneté. Un second port (`IWishBoardRepository`) garde le statut et les avis, avec les mêmes promesses que le
  premier : c'est **dans le changement lui-même** que sont vérifiées la limite de trois « Indispensable »
  (`WishBoard.Allows`) et la confirmation d'un refus (`Wish.DecideStatus`), pour rester vraies quand deux
  membres agissent en même temps. Les dépôts des envies partagent la lecture et le verrou du voyage (`WishTable`) :
  leurs changements s'attendent les uns les autres. Les envies, leurs avis et leurs questions se lisent en plusieurs
  requêtes qui voient le même instant (une transaction `REPEATABLE READ`). Les services (`WishBoardGrpcService`, contrat `wish_board.proto`) donnent le tableau déjà rangé,
  chaque avis avec le nom de son membre ; les changements ne renvoient rien, l'application relit le tableau. Leurs
  journaux ne citent que l'envie et son nouveau statut, jamais l'avis ni son commentaire.
  L'application n'appelle plus `ListWishes` ni `MoveWish`, qui restent sur le serveur en attendant leur retrait (Q68).
- **Le parcours d'une envie** ([spec](../specs/projet-parcours-de-l-ebauche.md), première tranche) : on la travaille
  avant de la retenir ou de la refuser. La règle n'est écrite qu'une fois, dans `WishStanding.NextStatusesFrom`. Le
  dépôt la vérifie dans le changement lui-même, et le tableau donne pour chaque colonne où ses envies peuvent aller
  (`next_statuses`) : l'écran ne propose que ces colonnes, sans connaître la règle.
- **Les questions et les réserves** (même spec, deuxième tranche) : la situation d'une envie porte aussi ses questions
  (`WishQuestion`, avec leurs `WishAnswer`), et en déduit ses réserves (`WishStanding.Concerns`). Les règles (qui
  corrige, qui supprime, quand une question se clôt) sont des méthodes de ces types, qui ne changent jamais : chacune en
  donne un autre, ou dit pourquoi elle refuse. Le troisième port (`IWishQuestionRepository`) reçoit la règle et
  l'exécute **sous le verrou du voyage**, sur ce que le changement précédent a laissé : on ne peut pas répondre à une
  question qu'un autre membre vient de clore. Le tableau donne les questions et les réserves de chaque envie ; le
  service `WishQuestionGrpcService` (contrat `wish_questions.proto`) les change et ne renvoie rien. Ses journaux ne
  citent que des identifiants. À l'écran (`WishQuestionsDialog`), un texte refusé ou resté sans réponse du serveur
  n'est jamais effacé.
- **L'accord du groupe** (même spec, troisième tranche) : le cœur compte les membres présents du groupe qui sont d'accord
  (`WishAgreement`, avec `IGroupMembership.ListMembersAsync`), le compare au seuil du voyage et dit si l'envie est prête
  à être retenue. `Wish.DecideStatus` est le seul endroit qui décide d'un changement de statut : permis, refusé, ou à
  confirmer. Le dépôt l'exécute **sous le verrou du voyage**, avec l'envie et le seuil de ce moment ; un changement de
  seuil attend ce verrou. Les membres, eux, sont lus juste avant. Le tableau donne le compte, la réponse et, pour chaque
  membre, s'il est d'accord (`MemberAgreement`) : l'écran les affiche et demande la confirmation, sans rien calculer.
- **Les liens d'une envie** ([spec](../specs/projet-details-d-une-envie.md), première tranche) : une envie porte ses liens
  (`WishLinks`, dix `WishLink` au plus), à part de sa situation : tout membre les change, quel que soit le statut. Le
  cœur vérifie l'adresse et en tire le site, que l'écran montre toujours. Le quatrième port (`IWishLinkRepository`)
  exécute la règle **sous le verrou du voyage** et n'écrit que ce qui change ; le service `WishLinkGrpcService` (contrat
  `wish_links.proto`) ne renvoie rien et ne journalise que des identifiants. Un clic ouvre la page dans le navigateur de
  l'utilisateur : le processus principal d'Electron revérifie l'adresse et demande son accord pour chaque nouveau site
  (`externalLinks.ts`, `confirmOpening.ts`).
- **La position d'une envie** (même spec, deuxième tranche) : `Wish.Position` est un `GeoPoint`, que seuls un lieu, une
  activité et un hébergement acceptent (`Wish.CanHavePosition`). Le cœur lit les coordonnées écrites (`WishPosition.Read`)
  et l'écran lui envoie toujours un texte, même après un clic sur la carte. Le dépôt vérifie le type **sous le verrou du
  voyage**, et changer le type retire la position dans le même changement. Les journaux ne citent que l'envie.
- **La période et la durée d'une envie de temps** (même spec, troisième tranche) : `Wish.Timing` réunit un `WishPeriod` (une
  année, une saison ou un mois) et un `WishDuration`, enregistrés ensemble par `ChangeWishTiming`. Le cœur vérifie les
  bornes et le type (`Wish.CanHaveTiming`), et n'en déduit ni date ni nombre de nuits. Changer le type les retire, comme la
  position. Ce que le groupe ajoute à une envie est rassemblé dans `WishExtras`.
- **La note** (même spec, dernière tranche ; `WishNote`, [ADR-0022](../adr/0022-note-mise-en-forme.md)) est un texte mis
  en forme (`FormattedText`) que le cœur nettoie et borne, gardé en entier dans une colonne `jsonb`. `ChangeWishNote` dit quelle version l'appelant a
  lue : si un autre membre l'a changée depuis, rien n'est écrit et l'écran montre les deux textes. L'écran l'affiche avec
  ses propres composants ; Tiptap ne sert qu'à la saisie, et seulement une fois l'éditeur ouvert.
- **Les images d'une envie** ([spec](../specs/projet-images-et-pieces-jointes.md), première tranche ;
  [ADR-0023](../adr/0023-stockage-des-fichiers.md)) : une envie porte ce qu'on sait de ses images (`WishImages`, dix
  `WishImage` au plus) ; leurs fichiers (`ImageFiles` : la grande et la vignette) sont dans une table à part, que seul
  `GetWishImage` lit. L'écran réduit l'image et la redessine en WebP (`prepareImage.ts`), ce qui en retire la date et le
  lieu. Le serveur ne la dessine jamais : `WebPFile` lit sa structure et refuse toute partie qui ne sert pas à la dessiner.
  Le cinquième port (`IWishImageRepository`) compte les images et pèse les fichiers du voyage (`TripFileVolume`, 500 Mo)
  **sous le verrou du voyage**. Une même image envoyée deux fois se reconnaît à son empreinte. L'écran garde les images lues
  en mémoire, jamais sur le poste, et les envoie l'une après l'autre (`useFileUploads.ts`) ; le processus principal laisse
  deux minutes à ces appels, au lieu de trente secondes. Essayé dans Electron, sous la même politique de sécurité : une photo
  de téléphone de 12 mégapixels part redressée, sans information cachée, et pèse environ 100 Ko.
- **Les images du groupe** ([spec](../specs/projet-design-et-ambiance.md), « Une image à nous ») : cinq `TripPicture` au plus
  par voyage, préparées, vérifiées et gardées comme celles des envies. Leur port (`ITripPictureRepository`) les compte et les
  pèse sous le même verrou que les autres fichiers (`TripTable`). L'ambiance du voyage désigne l'une d'elles par une clé que la
  base vide quand l'image est retirée : le voyage revient à la mer, sans qu'on ait à y penser. `RemoveTripPicture` rend le
  voyage tel qu'il est ensuite, pour que l'écran le montre aussitôt.
- **Les pièces jointes d'une envie** (même spec, seconde tranche) : cinq PDF au plus (`WishAttachments`), de 10 Mo chacun,
  gardés tels quels. `WishAttachmentFile` les reconnaît à leur contenu (`%PDF-`), sans les ouvrir. Le sixième port
  (`IWishAttachmentRepository`) les compte et pèse, sous le même verrou, les mêmes fichiers que celui des images. Seul
  `WishAttachmentService` accepte des messages de 11 Mo ; les autres services gardent la limite de gRPC, 4 Mo. L'écran
  n'a jamais le contenu : il dit seulement **quelle** pièce jointe enregistrer (`voyager:save-attachment`), et le
  processus principal (`saveAttachment.ts`) la lit lui-même sur le serveur de la vue, vérifie que c'est un PDF, ouvre la
  fenêtre « Enregistrer sous » de Windows, puis écrit le fichier entier ou pas du tout, marqué comme venant du réseau.
  Un module de plugin, qui tourne dans la page, n'obtient donc ni le contenu ni l'emplacement ; il peut seulement faire
  proposer un PDF qu'il aurait lui-même joint. C'est pourquoi la fenêtre ne s'ouvre qu'après un geste de l'utilisateur
  (`userGestures.ts`), ou une question du système (`confirmSaving.ts`) quand aucun n'a été vu, ne revient pas pendant
  trente secondes après un refus, et jamais au-dessus d'un autre serveur. Ces envois ont cinq minutes.
- **Rien n'est mis en attente**, même quand le poste est hors réseau : `AppProviders` règle TanStack Query pour que tout
  appel parte et échoue aussitôt (`networkMode: 'always'`), au lieu d'être retenu puis envoyé au retour du réseau.

## Les cartes

Décidé par l'[ADR-0021](../adr/0021-cartographie-avec-here.md) : l'application ne parle qu'au serveur du groupe, qui
seul connaît le fournisseur et sa clé.

```mermaid
flowchart LR
    M["Carte (MapLibre)<br/>features/maps"] -->|"voyager.maps.v1<br/>par le processus principal"| G["MapGrpcService"]
    G --> C["Voyager.Core/Maps<br/>GetMap, GetMapTile, SearchPlaces"]
    C -->|IMapUsage| U[("map_usage")]
    C -->|IMapProvider| H["Voyager.Maps.Here"]
    H -->|"HTTPS, clé du serveur"| X["HERE"]
```

- **Le volume du mois** : chaque demande (image, mentions, recherche) est comptée avant d'être demandée (`IMapUsage`), dans une seule
  instruction de la base, donc sans dépasser à plusieurs. Au-delà de la limite (`Voyager:Maps:MonthlyTiles` et
  `Voyager:Maps:MonthlySearches`), le cœur refuse sans rien demander.
- **Sans clé** (`Voyager:Here:ApiKey`), le serveur démarre et répond `MAPS_NOT_CONFIGURED` : l'écran le dit, et on colle
  toujours des coordonnées.
- **L'adaptateur** (`Voyager.Maps.Here`) ne journalise que le service appelé et le statut reçu : l'adresse d'un appel
  contient la clé, et dit où le groupe regarde. Ses appels ne sont ni relancés ni tracés.
- **L'écran** (`MapView`, `MapCanvas`) charge MapLibre quand une carte s'ouvre. Il garde en mémoire les images de la carte
  aussi longtemps que le fournisseur le permet (`keep_for`), jamais celles du satellite. Le nom du fournisseur et ses
  mentions restent sous la carte ; chaque poste demande les siennes, une fois par jour : aucune réponse de HERE ne sert à
  deux membres.

## Un ajout hors-ligne, pas à pas (plus tard)

Décidé par l'[ADR-0018](../adr/0018-client-serveur-et-copie-de-voyage.md) ; rien n'est encore construit. Le
stockage de la copie sur le mobile reste à choisir.

```mermaid
sequenceDiagram
    actor M as Membre
    participant Mob as Mobile (copie de voyage)
    participant S as Serveur du groupe
    participant DB as PostgreSQL
    M->>Mob: Saisit une dépense (sans réseau)
    Mob->>Mob: Garde l'ajout hors-ligne (identifiant UUID v7), modifiable tant qu'il n'est pas envoyé
    Note over Mob,S: Le réseau revient
    Mob->>S: Envoie les ajouts en attente
    S->>S: Voyager.Core valide et calcule les parts
    S->>DB: Enregistre
    S-->>Mob: Ajouts acceptés (ou refusés, avec la raison) et voyage à jour
    S-->>S: Diffuse les changements aux autres membres
```

## Ce qui reste à décider

- Plugins de tiers : signature des modules, isolation ; la gestion sur le serveur est décidée par
  l'[ADR-0020](../adr/0020-plugins-sur-le-serveur.md) et reste à construire.
- Copie de voyage : stockage sur le mobile, détails de l'envoi des ajouts (ADR-0018, à préciser avec le mobile).
- Hébergement du serveur du groupe (Q4), format d'échange (Q16).
