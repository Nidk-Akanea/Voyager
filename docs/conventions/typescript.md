# Conventions TypeScript et React

## Outils

| Outil                        | Réglage                                                                                                                                                                                               |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                      | version LTS, fixée dans `package.json` (`engines`) et `.nvmrc`                                                                                                                                        |
| Gestionnaire de paquets      | **pnpm 10**, version fixée dans `package.json` (`packageManager`) et fournie par Corepack ; pnpm refuse toute version publiée depuis moins de 14 jours (`minimumReleaseAge`)                          |
| TypeScript                   | `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`                                                                                                                          |
| Lint                         | ESLint + `typescript-eslint` (configurations `strict-type-checked` et `stylistic-type-checked`), `eslint-plugin-react-hooks` (ajouté avec React, à l'étape 2 du squelette) ; `--max-warnings 0` en CI |
| Formatage                    | Prettier, vérifié en CI (`prettier --check`)                                                                                                                                                          |
| Tests                        | Vitest + Testing Library                                                                                                                                                                              |
| Build                        | Vite                                                                                                                                                                                                  |
| Installation et mises à jour | Velopack (ADR-0009) ; Electron construit et lance l'application                                                                                                                                       |

## La règle d'or

**Aucun calcul métier dans l'interface.** L'interface affiche ce que renvoie le serveur du groupe et lui
envoie ce que saisit l'utilisateur. Un total, une part, une faisabilité : c'est calculé en C#.

- Les montants arrivent en `google.type.Money` (unités + nanos) : on les **formate** avec
  `Intl.NumberFormat`, on ne les convertit jamais en `number` pour calculer.
- Les dates arrivent en `google.type.Date` ou `Timestamp` + fuseau : on les formate, on ne fait pas
  d'arithmétique de dates.

## Nommage et fichiers

| Élément                              | Règle                                | Exemple                           |
| ------------------------------------ | ------------------------------------ | --------------------------------- |
| Composants React                     | PascalCase, un composant par fichier | `QuoteCard.tsx`                   |
| Hooks                                | `use` + PascalCase                   | `useQuotes.ts`                    |
| Autres fichiers                      | camelCase                            | `formatMoney.ts`                  |
| Types et interfaces                  | PascalCase, sans préfixe `I`         | `QuoteSummary`                    |
| Variables, fonctions                 | camelCase                            | `selectedQuote`                   |
| Constantes de module (valeurs fixes) | MAJUSCULES séparées par `_`          | `DEFAULT_LOCALE`, `MAX_TRAVELERS` |
| Tests                                | à côté du fichier, suffixe `.test`   | `QuoteCard.test.tsx`              |

Le nommage est vérifié par la règle ESLint `@typescript-eslint/naming-convention`.

## TypeScript

- Pas de `any`. Si un type est vraiment inconnu : `unknown`, puis on le restreint.
- Pas de `!` (assertion non nulle) sauf justification en commentaire.
- `type` pour les formes de données, `interface` pour les contrats qu'un plugin implémente.
- Exports nommés uniquement (pas de `export default`), pour que les renommages restent sûrs.
- Imports de types avec `import type`.

## React

- Composants fonctionnels et hooks uniquement.
- **Données venant du serveur** : TanStack Query au-dessus du client gRPC généré (cache,
  rechargement, états de chargement). Pas d'appel gRPC directement dans un composant.
- **État d'interface local** (onglet ouvert, filtre) : `useState` dans le composant. Un état global
  ne s'ajoute que s'il est vraiment partagé, et par décision explicite.
- Composants **Fluent UI React** en priorité ; un composant maison seulement si Fluent n'a pas
  d'équivalent.
- Accessibilité : chaque contrôle a un libellé ; navigation au clavier possible partout.

## Textes de l'interface

- L'interface est en **français d'abord**, mais **aucun texte en dur** dans les composants : tout
  passe par des messages Fluent ([ADR-0008](../adr/0008-globalisation-fluent-et-linguini.md)) :
  `@fluent/react`, fichiers `src/i18n/<langue>/<zone>.ftl`, en **français et en anglais**.
- Les identifiants de message sont en anglais, en kebab-case, préfixés par la zone, et décrivent le
  sens : `quotes-compare-title`.

## Electron

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` pour toutes les fenêtres.
- Le script `preload` expose une API minimale et typée (`contextBridge`) ; l'interface n'accède
  jamais directement à Node.js ni au système de fichiers. Pour enregistrer un fichier du groupe sur le poste, elle dit
  seulement lequel : le processus principal le lit sur le serveur, et l'utilisateur choisit où l'écrire
  (`src/main/saveAttachment.ts`), après un geste que l'application a vu (`src/main/userGestures.ts`).
- La fenêtre principale n'a **pas de cadre** : la page dessine la bande du haut (`src/ts/ui/src/app/WindowFrame.tsx`) et
  Windows y pose ses boutons (`src/main/titleBar.ts`). Un écran y met quelque chose avec `InTitleBar`, jamais
  directement. Ce qui couvre toute la hauteur de la page commence sous elle (`TITLE_BAR_HEIGHT`), sinon les boutons de
  Windows le recouvrent.
- Une **image** est derrière toutes les pages : celle du voyage, ou la mer. Un texte à lire ou un champ a donc son propre fond
  (`shared.card`) ; ce qui est écrit directement sur l'image, comme le nom du voyage, porte la classe de
  `useOnBackdropClass`, qui lui donne la seule couleur dont le contraste avec l'image est vérifié. Aucune couleur en dur :
  seulement les `tokens` de Fluent UI, que l'ambiance recolore. Deux exceptions, dont un test vérifie le contraste : la
  zone sombre des affiches (`posterShade.ts`), la même sur toutes les images, et les couleurs des six types d'envie
  (`wishKindLooks.ts`), les mêmes dans toutes les ambiances, qui teintent aussi l'affiche d'une envie sans image.
- Une **icône** vient de `src/ts/ui/src/components/icons.ts`, qui la nomme par son sens : un même sens garde la même icône
  partout. Une icône sans texte donne son nom au survol, au clavier et au lecteur d'écran.
- L'application installée a ses **fuses** Electron verrouillés (`src/ts/desktop/src/packaging/fuses.ts`) :
  `RunAsNode`, `NODE_OPTIONS` et `--inspect` désactivés, code chargé uniquement depuis l'archive asar
  contrôlée. Une nouvelle fuse d'Electron doit être décidée là avant que l'application se construise.
- Les journaux de l'application passent par `electron-log` (`src/main/logging.ts`), jamais par
  `console` ; le dossier personnel y est masqué (`~`), comme dans les journaux du serveur.
- Le processus principal valide tout ce qui arrive de l'interface : chaque canal IPC vérifie que
  l'expéditeur est la page de l'interface, et le processus principal ne pousse un message (l'état
  du démarrage, par exemple) qu'aux pages de l'interface.
- Une page web ne s'ouvre **jamais dans l'application** : un lien (`<Link target="_blank" rel="noreferrer">`) s'ouvre dans
  le navigateur de l'utilisateur. Le processus principal (`src/main/externalLinks.ts`) n'accepte qu'une adresse `https`
  ou `http`, sans nom d'utilisateur ni mot de passe. Un module de plugin tourne dans la même page et pourrait en demander
  une à lui, avec des données dedans : une question native (`src/main/confirmOpening.ts`) montre donc le site et
  l'adresse avant d'ouvrir un nouveau site, et chaque fois que le geste de l'utilisateur n'a pas été vu. L'adresse
  n'entre jamais dans les journaux.
- Un abonnement exposé par le `preload` renvoie la fonction qui le retire, et ne donne jamais à la
  page l'objet d'événement d'Electron.

## Plugins (côté interface)

- Un plugin importe **uniquement** : `@voyager/plugin-sdk`, `react`, `react/jsx-runtime`, `react-dom`,
  `react-dom/client`, `@fluentui/react-components` et `@fluent/react` (liste blanche de l'[ADR-0015](../adr/0015-mecanisme-de-plugins.md)).
  La page les partage avec lui par une *import map* : le plugin les déclare « externes » dans sa
  construction (voir `plugins/diagnostics-clock/ui/vite.config.ts`) et n'embarque donc aucune copie de React.
- Son module exporte une fonction `register(registry)`, où il déclare ce qu'il fournit. L'hôte refuse
  ce que le manifeste n'annonce pas ; le plugin ne modifie jamais l'interface de l'hôte autrement.
- La page de l'hôte retire la marge des titres `h1` à `h3`, y compris ceux des plugins : c'est à la mise en page de les
  espacer.
- Ses textes sont dans `i18n/fr/messages.ftl` et `i18n/en/messages.ftl`, à la racine du plugin ; chaque
  message est préfixé par son identifiant (`lodging-…`), sans quoi il est refusé.
- Les plugins livrent leurs fichiers de `ui/` en `.js` ou `.mjs` : c'est tout ce que l'application sert.
- Exception à « composants fonctionnels » : une frontière d'erreur React est une classe, car React n'offre
  pas d'autre moyen d'attraper une erreur de rendu (`PluginErrorBoundary`).
