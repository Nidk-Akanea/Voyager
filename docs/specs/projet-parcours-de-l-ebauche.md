# Spec — Le parcours de l'ébauche

- **Statut** : Validée
- **Épic** : E1 — Projet de voyage et idéation
- **Date** : 2026-12-26
- **Complète** : [les envies du voyage](projet-envies.md) et
  [le tableau des envies et l'avis du groupe](projet-tableau-et-avis-des-envies.md)

## Objectif

Le tableau des envies dit où en est chaque envie, mais pas **comment elle avance** : « À travailler » n'est qu'une
colonne, et rien ne dit quand une envie est prête à être retenue.

Cette spec fait du tableau un **parcours**, celui de l'**ébauche** du voyage (l'idéation et l'affinage) :

- on **propose** une envie, d'un type plus précis qu'avant (un moment, un lieu, une activité, un transport, un
  hébergement) ;
- on la **travaille** : le groupe pose ses questions, y répond, et chacun ajuste son avis ;
- on **décide** : quand plus rien ne retient le groupe et qu'assez de membres sont d'accord, l'envie est prête à être
  retenue.

Comme pour le reste, l'application **éclaire** et un membre **décide** : elle ne retient ni ne refuse rien toute seule.

Ce que devient une envie retenue (son prix, sa place dans le programme) est l'étape suivante, le **chiffrage**, et
fera l'objet d'une autre spec. Les détails d'une envie (liens, position, mise en forme, images) aussi.

## User stories

- En tant que membre, je veux **dire de quoi parle mon envie** (un moment, un lieu, une activité, un transport, un
  hébergement), afin que le groupe sache quoi en faire ensuite.
- En tant que membre, je veux qu'une envie soit **discutée avant d'être retenue ou refusée**, afin qu'aucune décision
  ne se prenne sans le groupe.
- En tant que membre, je veux **poser une question** sur une envie et **lire les réponses**, afin de lever un doute
  (« est-ce ouvert en août ? ») sans quitter l'application.
- En tant que membre, je veux **garder la réponse retenue** à une question, afin que le groupe ne la repose pas.
- En tant que membre, je veux que ma **condition** (« oui, mais pas le matin ») compte comme un point à régler, afin
  qu'elle ne soit pas oubliée au moment de décider.
- En tant que membre, je veux **voir si une envie est prête à être retenue**, afin de savoir quand décider.
- En tant que membre, je veux pouvoir **décider quand même** avec le groupe, afin qu'un membre qui ne répond pas ne
  bloque pas tout le monde.

## Règles métier

### Les types d'envie

1. Une envie a un **type**, toujours facultatif :

   | Type        | Ce que dit l'envie                         | Exemples                                 |
   | ----------- | ------------------------------------------ | ---------------------------------------- |
   | Temps       | Quand partir, ou combien de temps          | « En juillet », « Un long week-end »     |
   | Lieu        | Un endroit à voir                          | « Lisbonne », « Le phare d'Eckmühl »     |
   | Activité    | Une chose à faire                          | « Faire du kayak », « Un parc à thème »  |
   | Transport   | Une façon de se déplacer                   | « En train de nuit », « En camping-car » |
   | Hébergement | Un endroit où dormir, voulu pour lui-même  | « Une nuit dans un phare »               |
   | Thème       | Une orientation du voyage                  | « Plutôt nature »                        |

2. Sans type, l'envie reste **« à classer »** : on la note d'abord, on la classe en la travaillant.
3. Le type **« Lieu » remplace « Destination »** : les destinations déjà notées deviennent des lieux, sans rien perdre
   (« Décisions », point 5).
4. Un **hébergement** est une envie quand on veut dormir **là**, parce que cela fait partie du voyage. Un toit choisi
   seulement pour être sur place viendra plus tard, en construisant le programme.
5. Une envie de type **temps** reste générale : une année, un mois, une saison, un nombre de jours, une semaine, un
   week-end, le milieu de semaine. Pour l'instant, c'est son **texte** qui le dit ; des valeurs que l'application
   comprend viendront avec les détails d'une envie.
6. Ces types sont **fixes** : ni un membre ni un plugin n'en ajoute pour l'instant.
7. Toute envie qui a un type, sauf un lieu, peut être **rattachée à un lieu** du même voyage (« Trois jours » à
   « Lisbonne »), avec les règles de rattachement déjà en place : un seul niveau, et chaque envie garde son statut et
   ses avis.

### Le parcours

1. Les quatre statuts ne changent pas, mais une envie ne passe plus de l'un à l'autre **dans n'importe quel sens** :

   | Depuis       | Vers                      |
   | ------------ | ------------------------- |
   | Nouvelle     | À travailler              |
   | À travailler | Retenue, Refusée          |
   | Retenue      | À travailler              |
   | Refusée      | À travailler              |

   Une envie n'est donc ni retenue ni refusée **sans avoir été travaillée**, et elle ne redevient pas « Nouvelle ».
   Une envie retenue ou refusée peut toujours revenir : elle repasse par « À travailler ».
2. **Tout membre du groupe** fait avancer une envie, comme avant. Le serveur refuse un passage qui n'est pas dans ce
   tableau, avec la raison.
3. Le tableau ne propose que les passages permis, à la souris comme au clavier.
4. Les envies déjà notées **gardent leur statut**, même si elles ont été retenues ou refusées sans être travaillées.

### Les questions

1. Sur une envie **« À travailler »**, tout membre peut **poser une question** : un texte de 1 à 200 caractères
   (« Est-ce ouvert en août ? »). Une envie peut avoir plusieurs questions.
2. Tout membre **répond** à une question ouverte : un texte de 1 à 1 000 caractères, qui accepte les retours à la ligne.
   Les réponses se lisent dans l'ordre où elles ont été écrites, chacune avec son auteur et sa date.
3. Tout membre **clôt** une question en écrivant la **réponse retenue** : ce que le groupe en garde, en 1 à
   500 caractères (« Oui, tous les jours de 10 h à 18 h »). Une question ne se clôt pas sans elle.
4. Une question close peut être **rouverte** par tout membre. Ses réponses restent, et sa réponse retenue sert de point
   de départ à la prochaine clôture.
5. Les questions closes restent sur l'envie, avec leur réponse retenue : c'est la **mémoire** de ce que le groupe a
   appris.
6. Tant que la question est ouverte, chacun peut **corriger** ce qu'il a écrit : sa question, ou sa réponse. Un texte
   corrigé le dit (« modifiée »), pour que personne ne réponde à côté sans le savoir. La réponse retenue se corrige en
   rouvrant la question.
7. L'auteur d'une réponse peut la **supprimer**. L'auteur d'une question peut la supprimer **tant qu'elle n'a pas de
   réponse** ; ensuite, on la clôt. Personne ne change ni ne supprime le texte d'un autre.
8. Hors de « À travailler », les questions se **lisent** mais ne changent plus : pour en poser une sur une envie retenue
   ou refusée, on la remet d'abord à travailler. Une envie « Nouvelle » n'a pas de questions.
9. Les textes sont nettoyés comme ceux d'une envie.

### Les réserves

1. Une **réserve** est ce qui retient encore le groupe de décider. Une envie en a une :
   - par **question ouverte** ;
   - par avis **« Oui, mais… »** : sa condition est un point à régler.
2. Une réserve se **lève** quand la question est close, ou quand le membre change son « Oui, mais… » pour un autre
   avis. Lui seul le fait : personne ne change l'avis d'un autre.
3. L'envie montre **combien de réserves** il lui reste, et lesquelles.

### L'accord du groupe

1. Un membre est **d'accord** avec une envie quand son avis est « Indispensable », « J'adore » ou « Ça me va ». Il ne
   l'est pas avec « Oui, mais… » (tant que sa condition tient), avec « Pas pour moi », ni **sans avis**.
2. Le **taux d'accord** d'une envie est la part des **membres du groupe** qui sont d'accord. Ce sont les membres qui
   comptent, pas les voyageurs : un voyageur sans compte ne donne pas d'avis.
3. Chaque voyage a un **seuil d'accord**, de **60 %** au départ. Tout membre du groupe le change, de 1 à 100 %, par
   pas de 1.
4. Le seuil est atteint quand le taux d'accord est **au moins égal** au seuil : à cinq membres et 60 %, il faut trois
   membres d'accord ; à quatre membres, il en faut trois aussi.
5. Une envie « À travailler » est **prête à être retenue** quand elle a un type, **aucune réserve**, et que le seuil est
   atteint. L'application le montre sur l'envie, avec le nombre de membres d'accord (« 3 membres sur 5 »).
6. **Retenir** une envie prête se fait d'un geste. Retenir une envie **qui ne l'est pas** reste possible, d'un commun
   accord : l'application demande une confirmation, qui dit ce qui manque (les réserves, le nombre de membres
   d'accord, le type).
7. **Refuser** une envie se fait d'un geste, sauf dans deux cas, où l'application demande une confirmation :
   - elle est **indispensable** pour quelqu'un, et la confirmation dit pour qui (règle déjà en place) ;
   - le **seuil d'accord est atteint**, et la confirmation dit combien de membres sont d'accord.
8. Le serveur vérifie ces confirmations au moment du changement, pour qu'elles restent vraies quand deux membres
   agissent en même temps.
9. Le **score** ne change pas : il range toujours les envies de chaque colonne.

### Ce que cette spec change dans les précédentes

- [Les envies](projet-envies.md), règle 2 de « L'envie » : trois types de plus, et « Lieu » à la place de
  « Destination ».
- [Le tableau](projet-tableau-et-avis-des-envies.md), « Le statut », règle 3 : le statut ne change plus « dans
  n'importe quel sens ».
- Le tableau, « Hors périmètre » et « Décisions », point 6 : la discussion sur une envie n'attend plus la
  collaboration (E6) ; elle arrive ici, sous la forme de questions.
- Le tableau, « Les destinations », règle 3 : le tableau se limite à un **lieu**.
- Tout le reste ne change pas : les avis, leurs points, la limite de trois « Indispensable », qui voit quoi.

## Critères d'acceptation

Dans ces exemples, le groupe a cinq membres et le seuil d'accord du voyage est de 60 %.

- **Étant donné** le voyage « Été en Bretagne », **quand** je note « En juillet » et choisis le type « Temps », **alors**
  l'envie montre ce type ; les types proposés sont Temps, Lieu, Activité, Transport, Hébergement et Thème.
- **Étant donné** la destination « Golfe du Morbihan », notée avant cette spec, **alors** c'est un lieu, avec ses
  envies rattachées, son statut et ses avis.
- **Étant donné** « Kayak » dans « Nouvelle », **alors** le tableau ne me propose que « À travailler » ; **quand** un
  autre programme demande au serveur de la retenir, **alors** il refuse, avec la raison.
- **Étant donné** « Kayak » dans « Retenue », **quand** je veux la refuser, **alors** je la remets d'abord
  « À travailler ».
- **Étant donné** « Kayak » dans « À travailler », **quand** je pose la question « Est-ce ouvert en août ? », **alors**
  tous les membres la voient, et l'envie montre une réserve.
- **Étant donné** cette question, **quand** « Member B » répond « Oui, d'après leur site », **alors** je lis sa réponse,
  avec son nom et la date.
- **Étant donné** ma réponse « Oui, tout les jours », **quand** je la corrige en « Oui, tous les jours », **alors** les
  membres lisent le nouveau texte, marqué « modifiée » ; je ne peux pas corriger la réponse de « Member B ».
- **Étant donné** cette question, **quand** je la clos sans réponse retenue, **alors** c'est refusé avec la raison ;
  **quand** j'écris « Oui, tous les jours », **alors** elle est close, la réponse retenue reste visible, et la réserve
  est levée.
- **Étant donné** l'avis « Oui, mais… » de « Member B », condition « pas le matin », **alors** l'envie montre une
  réserve qui nomme « Member B » et sa condition ; **quand** il passe à « Ça me va », **alors** la réserve est levée.
- **Étant donné** « Kayak » de type « Activité », sans réserve, avec trois membres d'accord, **alors** elle est marquée
  prête à être retenue, avec « 3 membres sur 5 » ; **quand** je la retiens, **alors** aucune confirmation n'est
  demandée.
- **Étant donné** « Kayak » avec deux membres d'accord et une question ouverte, **quand** je la retiens, **alors**
  l'application me dit qu'il reste une question et que deux membres sur cinq sont d'accord, et me demande de
  confirmer ; si j'annule, elle reste « À travailler ».
- **Étant donné** « Kayak » avec trois membres d'accord, **quand** je la refuse, **alors** l'application me dit que
  trois membres sur cinq sont d'accord et me demande de confirmer.
- **Étant donné** « Kayak » avec un seul avis, « Pas pour moi », **quand** je la refuse, **alors** aucune confirmation
  n'est demandée.
- **Étant donné** le seuil du voyage, **quand** je le passe à 80 %, **alors** « Kayak », avec trois membres d'accord,
  n'est plus prête à être retenue, pour tous les membres.
- **Étant donné** « Kayak » retenue avec une question close, **alors** je lis la question et sa réponse retenue, sans
  pouvoir y répondre.
- **Étant donné** « Member C », membre d'un autre groupe, **quand** il demande les questions d'une envie, en pose une,
  y répond ou change le seuil du voyage, **alors** le serveur refuse, sans révéler que l'envie existe ; un test le
  vérifie.
- **Étant donné** « Kayak » avec des questions, **quand** je la supprime, **alors** l'avertissement dit que ses
  questions et leurs réponses seront supprimées aussi.
- **Étant donné** le serveur injoignable, **quand** je pose une question ou y réponds, **alors** l'application dit que
  le serveur ne répond pas, garde ce que j'ai écrit, et rien n'est mis en attente.

## Cas limites

- **Données personnelles** : une question ou une réponse peut parler de santé, de budget ou de vie de famille.
  L'application rappelle, là où on écrit, que tout le groupe le lira. Ces textes ne sont vus que des membres du
  groupe et n'apparaissent ni dans les journaux ni dans la télémétrie.
- **Membre qui quitte le groupe** : il ne compte plus dans le taux d'accord. Ce que deviennent ses questions et ses
  réponses se décidera avec ses avis (Q67 du [backlog](../backlog.md)).
- **Membre qui ne donne jamais son avis** : il compte parmi les membres, donc il fait baisser le taux d'accord. Le
  groupe peut toujours décider, avec la confirmation.
- **Voyage préparé seul** : le parcours est le même. Mon avis fait 100 % ou 0 %.
- **Avis changé pendant qu'un autre membre retient l'envie** : c'est l'état au moment du changement qui compte. Si
  l'envie n'est plus prête, le serveur refuse et l'application pose la question de confirmation.
- **Seuil changé pendant une décision** : de même, c'est le seuil du moment qui compte.
- **Question close pendant qu'un membre y répond ou corrige sa réponse** : c'est refusé, et l'application garde le
  texte écrit.
- **Envie remise « À travailler » après avoir été retenue** : ses questions closes restent closes, et on peut en poser
  d'autres.
- **Type changé** (un lieu devient une activité) : les règles de rattachement déjà en place s'appliquent ; les
  questions et les avis restent.
- **Envie « à classer » retenue d'un commun accord** : c'est permis. Le chiffrage demandera son type.
- **Beaucoup de questions ou de réponses** : une envie reste lisible avec quelques dizaines de questions.
- **Dates, fuseaux** : la date d'une réponse est un instant, montré dans le fuseau du poste. **Argent** : rien de
  nouveau.

## Hors périmètre

- Les **détails d'une envie** : liens, position, texte mis en forme, images et pièces jointes, valeurs d'une envie de
  type temps que l'application comprend (un mois, un nombre de jours). Ce sera la spec suivante ; les fichiers joints
  demandent d'abord une décision sur leur stockage (ADR).
- Le **chiffrage** : ce qu'une envie retenue devient (dates possibles, étape, ligne à chiffrer).
- Les **mentions** d'un membre, les **réactions** et les **notifications** quand quelqu'un répond.
- L'**historique** des corrections d'un texte : on voit qu'il a été modifié, pas ce qu'il disait avant.
- Une **discussion générale** du voyage, hors d'une envie.
- Des **types d'envie** ou des **statuts** apportés par un groupe ou par un plugin.
- Un **lieu rattaché à un autre lieu** (« Tour de Belém » à « Lisbonne ») : un seul niveau, comme aujourd'hui.
- Des **droits** plus fins (qui peut retenir, qui peut changer le seuil) : E6.
- Les changements des autres membres **poussés sans rien faire** (ADR-0018, décision 3), comme pour le reste.
- L'**apparence** des écrans : elle vient avec le design.

## Décisions

Tranchées par l'utilisateur le 2026-12-26 ; aucune question ne reste ouverte.

1. **Garde-t-on « Thème » et « à classer » ?** **Oui** : « plutôt nature » n'entre dans aucun des cinq nouveaux types,
   et noter sans classer reste pratique.
2. **Le seuil d'accord bloque-t-il ?** **Non, il prévient** : sous le seuil, on retient quand même après une
   confirmation. Sinon, un membre qui ne répond pas bloquerait le groupe.
3. **Qui compte dans le taux d'accord ?** **Les membres du groupe**, puisque ce sont eux qui donnent un avis.
4. **« Oui, mais… » est-il un accord ?** **Non**, tant que sa condition tient : c'est une réserve.
5. **« Lieu » ou « Destination » ?** **« Lieu »**, un seul type : « Destination » fait trop agence de voyages. Le
   glossaire appelle déjà « Lieu » (`Place`) un endroit du catalogue (E2) : l'envie de lieu le désignera plus tard.
6. **« Moyen » ou « Transport » ?** **« Transport »**, plus clair seul dans une liste ; à revoir à l'usage.
7. **Une envie retenue ou refusée peut-elle revenir ?** **Oui, vers « À travailler » seulement**, jamais vers
   « Nouvelle ».
8. **Qui clôt une question ?** **Tout membre**, en écrivant la réponse retenue.
9. **Refuser une envie sur laquelle le groupe est d'accord ?** **Avec une confirmation**, comme pour retenir une envie
   qui n'est pas prête.
10. **Qui change le seuil d'accord ?** **Tout membre**, comme pour renommer le voyage, en attendant les droits (E6).
11. **Peut-on corriger ce qu'on a écrit ?** **Oui** : sa question ou sa réponse, tant que la question est ouverte. On
    écrit vite, et les fautes d'orthographe arrivent.
