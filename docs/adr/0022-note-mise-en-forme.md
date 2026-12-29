# ADR-0022 — Note mise en forme : un format à nous, écrit avec Tiptap

- **Statut** : Acceptée
- **Date** : 2026-12-28
- **Remplace** : —
- **Complète** : [ADR-0006](0006-dependances-principales.md), qui n'a prévu aucun éditeur de texte

## Contexte

La [spec des détails d'une envie](../specs/projet-details-d-une-envie.md) veut une note plus longue et plus lisible :
gras, italique, listes à puces et numérotées. Il faut décider **sous quelle forme la garder** et **avec quel outil
l'écrire** (Q69 du [backlog](../backlog.md)).

Ce qui pèse dans la décision :

- **Les données durent plus longtemps que les outils.** Une note doit se relire dans dix ans, même si l'éditeur a
  disparu, et sur le mobile, dont la technique n'est pas choisie.
- **Les notes déjà écrites se lisent à l'identique** : « Prix : 2 * 15, voir \*ici\* » garde ses étoiles.
- **Le serveur vérifie tout.** Il compte 5 000 caractères sans la mise en forme et refuse ce qui n'est pas prévu, même
  envoyé par un autre programme.
- **Une note est écrite par un membre et lue par tous** : elle ne doit jamais pouvoir faire exécuter du code chez les
  autres.
- **On voit le résultat en écrivant**, et un texte collé perd ses couleurs, ses images et ses tableaux.

## Options

### Le format

#### Option A — Markdown limité

La note est un texte où `**gras**` et `- liste` disent la mise en forme.

- Avantages : lisible tel quel ; très répandu ; facile à exporter ; la colonne actuelle suffit.
- Inconvénients : les anciennes notes changeraient de sens, sauf à les convertir ; chaque étoile tapée doit être
  protégée ; plusieurs écritures donnent le même résultat, et chaque outil a ses variantes ; le serveur doit analyser le
  texte pour compter et vérifier.

#### Option B — HTML nettoyé

- Avantages : s'affiche directement ; c'est ce que donnent les pages web quand on copie.
- Inconvénients : le plus risqué ; la sécurité dépend d'un nettoyage sans faille, à chaque écriture ; le format permet
  mille choses dont on ne veut pas ; peu pratique sur un mobile hors d'une page web.

#### Option C — Le JSON de l'éditeur

On garde ce que produit l'éditeur, sans le transformer.

- Avantages : le plus rapide à construire.
- Inconvénients : nos données et notre contrat dépendent d'une bibliothèque et de ses versions ; le serveur doit
  connaître son format pour le vérifier ; changer d'éditeur oblige à convertir toutes les notes.

#### Option D — Un petit format à nous

Une note est une suite de **blocs** : un paragraphe, une ligne de liste à puces ou une ligne de liste numérotée. Chaque
bloc est une suite de **morceaux de texte**, en gras, en italique, les deux ou aucun.

- Avantages : le format ne sait dire que ce que la spec permet, il n'y a donc aucune mise en forme à nettoyer ; compter
  et vérifier est simple ; une ancienne note devient des paragraphes, sans rien interpréter ; indépendant de tout outil.
- Inconvénients : une nouvelle colonne, un nouveau message dans le contrat, et les anciennes notes à convertir ; une
  conversion à écrire et à tester entre l'éditeur et ce format, comme avec l'option A ; chaque nouvelle mise en forme
  demande de le faire évoluer.

### L'éditeur

Versions et licences relevées sur le registre npm le 2026-12-28.

| Éditeur                      | Version | Licence      | Pour                                                                          | Contre                                                                              |
| ---------------------------- | ------- | ------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **Tiptap** (sur ProseMirror) | 3.35.3  | MIT          | On déclare ce qui est permis, [le reste est retiré][tschema], collage compris | Une société vend des extensions payantes ; barre de boutons à faire                 |
| **Lexical** (Meta)           | 0.54.0  | MIT          | Conçu pour React ; très actif                                                 | Pas encore de version 1 ; [des changements incompatibles][lversions] entre versions |
| **Slate**                    | 0.148   | MIT          | Très souple                                                                   | Pas de version 1 ; presque tout est à écrire, collage compris                       |
| **Quill**                    | 2.0.3   | BSD-3-Clause | Barre de boutons fournie                                                      | Dernière version en novembre 2024 ; son apparence n'est pas celle de Fluent UI      |
| **Zone de texte simple**     | —       | —            | Aucune dépendance                                                             | On écrit des étoiles sans voir le résultat : contraire à la spec                    |

## Décision

**Option D pour le format, Tiptap pour l'éditeur.**

1. **Le format appartient au cœur.** Il est décrit dans `Voyager.Core`, qui le vérifie, et dans le contrat gRPC par ses
   propres messages. Aucun nom de Tiptap n'y apparaît, ni dans la base. Le cœur nettoie toujours le texte lui-même
   (caractères de contrôle, espaces autour), et limite aussi le nombre de blocs et de morceaux : 5 000 caractères ne
   suffisent pas à borner une note faite de milliers de blocs vides.
2. **Il est gardé dans une colonne JSONB** de PostgreSQL, avec l'envie : une note se lit et s'écrit toujours en entier.
3. **Une seule profondeur de liste**, au clavier comme au collage : une sous-liste collée devient des lignes de la liste
   principale. On pourra ajouter un niveau plus tard sans convertir les notes. Un retour à la ligne commence toujours un
   nouveau bloc.
4. **Les anciennes notes** sont converties une fois, par une migration : chaque ligne devient un paragraphe, même
   vide, sans que ses étoiles ni ses tirets soient interprétés.
5. **Tiptap n'est qu'un outil de saisie**, dans un seul composant de l'interface, avec les seules extensions utiles :
   paragraphe, gras, italique, listes, annuler et rétablir. Seulement des extensions **sous licence MIT**, sans compte ni
   service de Tiptap.
6. **La note s'affiche sans Tiptap ni HTML brut** : l'interface dessine les blocs avec ses propres composants React, qui
   traitent le texte comme du texte.
7. **La barre de boutons est en Fluent UI**, utilisable au clavier et avec un lecteur d'écran : Tiptap
   [n'en fournit pas][tacces].
8. **Dans le contrat, la note mise en forme a son propre champ et son propre appel.** L'ancien champ `note` reste, en
   texte simple, pour la lecture seulement ; changer le texte ou le type d'une envie ne touche plus à sa note. Aucune
   version de Voyager n'est publiée : il n'y a pas d'ancienne application à ménager.

Tiptap l'emporte sur Lexical surtout par sa **stabilité** : Lexical n'a pas encore de version 1. L'écart n'est pas
immense, et le point 1 permet de changer d'avis sans toucher aux notes.

## Conséquences

- Positif :
  - les notes survivent à l'éditeur, et le mobile pourra les afficher avec ses propres moyens ;
  - une note ne peut contenir ni image, ni lien caché, ni code, puisque le format ne sait pas les dire ;
  - le même format pourra servir ailleurs, au carnet de voyage par exemple. Le texte d'une envie, les questions, les
    réponses et les avis restent en texte simple, comme le veut la spec.
- Négatif :
  - une conversion dans les deux sens, à couvrir de tests ;
  - une dépendance de plus (Tiptap et ProseMirror) ; l'éditeur ne se chargera qu'à l'ouverture d'une note ;
  - les tests d'interface actuels simulent mal une zone de texte mise en forme : la frappe et le collage devront être
    essayés dans un vrai Electron ;
  - ajouter une mise en forme (un titre, un lien) touchera le format, le contrat et l'écran.
- **Pas encore vérifié**, à faire au début de la tranche, avant le reste : Tiptap dans la page verrouillée de
  l'application, son poids réel, et le collage depuis Word et depuis une page web. Si l'un de ces essais échoue, on
  reprend le choix de l'éditeur ; le format, lui, ne change pas.
- Ne dépend pas de cette décision : prévenir quand un autre membre a changé la note entre-temps. L'appel à part
  du point 8 le permet, en envoyant la version lue.
- Mis à jour avec l'acceptation : la question Q69 du backlog. Avec la tranche : le glossaire et le
  [schéma technique](../schemas/technique.md).

[tschema]: https://tiptap.dev/docs/editor/core-concepts/schema
[tacces]: https://tiptap.dev/docs/guides/accessibility
[lversions]: https://github.com/facebook/lexical/releases
