# ADR-0023 — Images et pièces jointes : dans la base du serveur

- **Statut** : Acceptée
- **Date** : 2026-12-29
- **Remplace** : —
- **Complète** : [ADR-0018](0018-client-serveur-et-copie-de-voyage.md), qui range les avatars dans la base du serveur et
  laisse les photos du carnet pour plus tard

## Contexte

Pour finir l'ébauche, on veut joindre à une envie des **images** (la plage, l'hôtel) et des **pièces jointes** (un
programme en PDF). Il faut décider **où le serveur range ces fichiers** et **qui prépare les images** avant de les
garder (Q50 du [backlog](../backlog.md)).

Ce qui pèse dans la décision :

- **Le serveur est la seule copie** : un fichier perdu l'est pour tout le groupe. La sauvegarde compte plus que la
  vitesse.
- **L'hébergeur n'est pas choisi** (Q22). Le serveur doit aussi pouvoir tourner chez un particulier, avec Docker.
- **Un fichier appartient à un groupe** : personne d'autre ne doit pouvoir le lire, même en devinant son adresse.
- **Une photo de téléphone en dit trop** : la position GPS, la date et l'appareil sont cachés dans le fichier.
- **Le carnet de voyage** apportera plus tard des photos par milliers. C'est un autre ordre de grandeur.

Volumes attendus, **estimés et non mesurés**, en comptant 0,5 Mo par image réduite, vignette comprise :

| Usage                                         | Par voyage | Pour 100 voyages | Dans une base managée | Dans un stockage objet |
| --------------------------------------------- | ---------- | ---------------- | --------------------- | ---------------------- |
| Ébauche : 40 envies, 3 images chacune         | 60 Mo      | 6 Go             | environ 0,60 €/mois   | environ 0,10 €/mois    |
| Ébauche : 10 PDF de 3 Mo                      | 30 Mo      | 3 Go             | environ 0,30 €/mois   | environ 0,05 €/mois    |
| Carnet : 2 000 photos, à 1 Mo pour les garder | 2 Go       | 200 Go           | environ 20 €/mois     | environ 3 €/mois       |

Prix de Scaleway relevés le 2026-12-29, hors taxes, sauvegardes non comprises : [0,0993 €/Go par mois][sdb] dans une
base PostgreSQL managée, [environ 0,016 €/Go][sobj] dans son stockage objet. Ils donnent un ordre de grandeur, pas un
choix d'hébergeur.

## Options

### Où ranger les fichiers

#### Option A — Dans la base PostgreSQL

- Avantages : une seule chose à installer et à sauvegarder ; l'envie et ses images s'enregistrent et s'effacent
  ensemble, sans fichier orphelin ; déjà en service pour les avatars ; marche chez n'importe quel hébergeur.
- Inconvénients : la base grossit, et [ses sauvegardes sont plus longues][pgwiki] ; chaque fichier passe en entier par
  la mémoire de la base et du serveur ; le gigaoctet coûte environ six fois plus cher que dans un stockage objet.

#### Option B — Dans un dossier du serveur

- Avantages : simple et rapide ; la base reste petite ; rien à installer.
- Inconvénients : deux sauvegardes à garder d'accord, sinon une envie montre une image disparue ; des fichiers orphelins
  à nettoyer ; certains hébergeurs de conteneurs n'offrent pas de disque durable, ce qui restreindrait Q22.

#### Option C — Dans un stockage objet compatible S3

Un service fait pour les fichiers, loué chez l'hébergeur ou installé à côté du serveur.

- Avantages : le moins cher au gigaoctet ; fait pour des millions de fichiers ; proposé par de nombreux hébergeurs.
- Inconvénients : un service, des clés et une sauvegarde de plus ; les mêmes fichiers orphelins que l'option B ; un
  logiciel de plus pour développer et pour qui s'héberge soi-même. Le plus connu, MinIO, est [abandonné depuis avril
  2026][minio] ; il faudrait en choisir un autre.

### Qui prépare les images

Préparer, c'est réduire l'image, en faire une vignette et retirer ses informations cachées.

#### Option 1 — Le serveur, avec une bibliothèque

- Avantages : un seul endroit pour toutes les applications ; aucune confiance à accorder à l'application.
- Inconvénients : une dépendance de plus. ImageSharp serait gratuite pour Voyager, qui est open source, mais [demande
  une clé de licence pour compiler][imagesharp] dans ses versions actuelles ; SkiaSharp (MIT) et Magick.NET (Apache-2.0)
  apportent du code natif. Surtout, le serveur ouvrirait des images venues de l'extérieur : une image piégée viserait le
  serveur de tous les groupes.

#### Option 2 — L'application, et le serveur vérifie

L'application redessine l'image avec le moteur de Chromium, déjà là et isolé du reste du poste. Le serveur contrôle le
résultat sans jamais décoder l'image.

- Avantages : aucune dépendance ; on envoie 0,5 Mo au lieu de 8 ; redessiner ne garde que les pixels ; une image piégée
  ne vise pas le serveur, partagé par tous les groupes.
- Inconvénients : le mobile devra refaire ce travail ; l'application ne lit que ce que Chromium sait lire, donc pas les
  photos **HEIC** des iPhone (la lecture du HEIC par les bibliothèques de l'option 1 n'a pas été vérifiée) ; le serveur
  ne peut pas vérifier que la vignette correspond à l'image. Un membre malveillant, avec un programme à lui, pourrait
  envoyer une image piégée que Chromium ouvrirait chez les autres membres : son isolement et ses mises à jour sont alors
  la protection.

## Décision

**Option A, dans la base, et option 2, l'application prépare et le serveur vérifie.**

1. **Les fichiers des envies vont dans PostgreSQL**, dans une table à part qui ne contient que leur contenu. Lister les
   envies ne lit jamais un fichier.
2. **Un seul endroit du code sait où ils sont** : un port du cœur (écrire, lire, supprimer), réalisé dans
   `Voyager.Persistence`. C'est une frontière interne, pas un point d'extension pour les plugins.
3. **Un fichier ne change jamais.** Remplacer une image, c'est en ajouter une nouvelle et supprimer l'ancienne :
   l'application peut garder ce qu'elle a déjà lu, **en mémoire seulement**, sans montrer une image périmée. Une
   empreinte SHA-256 gardée avec le fichier permet de renvoyer le même envoi sans risque, et de refuser un autre contenu
   sous le même identifiant (ADR-0018, décision 2).
4. **Tout passe par le serveur du groupe**, en gRPC comme les avatars, avec le même contrôle d'accès que l'envie. Aucune
   adresse publique, même temporaire, et même si les fichiers déménagent un jour.
5. **Les images sont gardées en WebP**, en deux tailles : une pour l'affichage, une vignette. Le serveur n'accepte que
   les parties d'un fichier WebP qu'il connaît et qui servent à dessiner l'image : toute autre, dont les informations
   cachées (EXIF, XMP), fait refuser le fichier, comme un poids ou des dimensions trop grands. L'original n'est pas
   gardé.
6. **Les pièces jointes sont gardées telles quelles**, d'un petit nombre de types reconnus à leur contenu, **sans les
   images** : une photo jointe garderait sa position GPS, elle passe donc par le point 5. L'application avertit qu'un
   document peut contenir des informations sur son auteur. Elle ne l'ouvre pas elle-même, et il n'arrive sur le PC que
   si le membre choisit de l'enregistrer.
7. **Tout est borné** : 10 Mo au plus par fichier, et une limite par envie et par voyage. La spec des images fixera les
   autres nombres.
8. **Les avatars ne changent pas** : ils restent avec leur voyageur, gardés tels quels (Q61).
9. **Les photos du carnet ne sont pas décidées ici.** Leur volume justifiera sans doute l'option C ; ce sera un autre
   ADR, quand on construira le carnet. Les points 2 à 4 permettent de déplacer alors les fichiers sans toucher aux
   écrans.

L'option A l'emporte parce qu'à la taille de l'ébauche, son surcoût se compte en centimes par mois, alors que les
options B et C demandent dès maintenant une deuxième sauvegarde et un nettoyage des orphelins.

## Conséquences

- Positif :
  - rien de nouveau à installer, en développement comme chez l'hébergeur ;
  - une sauvegarde de la base contient tout, et la restaurer rend un ensemble cohérent ;
  - supprimer une envie ou un voyage supprime ses fichiers dans la même opération, ce qui facilite l'effacement des
    données personnelles. Les sauvegardes les gardent jusqu'à leur propre expiration.
- Négatif :
  - la base grossit surtout à cause des fichiers : sa taille sera à surveiller, et les limites du point 7 comptent ;
  - déménager plus tard vers un stockage objet demandera de copier les fichiers une fois et d'écrire le nettoyage des
    orphelins ;
  - gRPC refuse par défaut les messages de plus de 4 Mo : la limite est à relever pour ce seul service. Un fichier
    voyage en un seul morceau, sans progression, et l'application abandonne aujourd'hui tout appel après 30 secondes,
    trop peu pour 10 Mo sur une connexion lente : ces envois auront leur propre délai ;
  - l'export d'un voyage et la copie emportée sur le mobile grossiront avec les fichiers ;
  - une image réduite ne se retrouve pas en pleine qualité : Voyager n'est pas un album de sauvegarde.
- **À vérifier au début de la construction**, avant le reste : que Chromium, dans la page verrouillée de l'application,
  sait réduire une photo de téléphone en WebP, dans le bon sens et sans information cachée ; l'afficher ensuite comme
  les avatars, sans assouplir les règles de sécurité de la page ; et le poids réel obtenu.
- **À trancher dans la spec** : les photos HEIC des iPhone (les refuser avec une explication, ou les convertir) ; les
  types de pièces jointes ; les limites ; qui peut retirer une image, et ce que devient ce retrait dans un voyage
  commencé, où l'on annule au lieu de supprimer ; l'image montrée sur la carte de l'envie.
- Ensuite : la spec des images et des pièces jointes, puis le glossaire et le [schéma
  technique](../schemas/technique.md) avec la construction.

[sdb]: https://www.scaleway.com/en/pricing/managed-databases/
[sobj]: https://www.scaleway.com/en/pricing/storage/
[pgwiki]: https://wiki.postgresql.org/wiki/BinaryFilesInDB
[minio]: https://github.com/minio/minio
[imagesharp]: https://docs.sixlabors.com/articles/imagesharp/
