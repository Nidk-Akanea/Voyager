## Les envies d'un voyage (specs docs/specs/projet-envies.md, docs/specs/projet-tableau-et-avis-des-envies.md,
## docs/specs/projet-parcours-de-l-ebauche.md et docs/specs/projet-details-d-une-envie.md).

wishes-title = Envies
wishes-new-text = Nouvelle envie
wishes-new-question = De quoi avez-vous envie ?
wishes-new-examples = Une plage, un resto, un week-end…
wishes-new-choose-kind = Choisir le type de l’envie
wishes-new-place = Un lieu
wishes-new-place-question = Quel lieu ?
wishes-new-activity = Une activité
wishes-new-activity-question = Quelle activité ?
wishes-new-time = Un moment
wishes-new-time-question = Quand ?
wishes-new-lodging = Un hébergement
wishes-new-lodging-question = Où dormir ?
wishes-new-transport = Un transport
wishes-new-transport-question = Comment y aller ?
wishes-new-theme = Un thème
wishes-new-theme-question = Quel thème ?
wishes-new-without-kind = Sans type
wishes-add = Noter
wishes-limit = Montrer
wishes-limit-none = Tous les lieux

wishes-text = Envie
wishes-kind = Type
wishes-kind-unclassified = À classer
wishes-kind-time = Moment
wishes-kind-place = Lieu
wishes-kind-activity = Activité
wishes-kind-transport = Transport
wishes-kind-lodging = Hébergement
wishes-kind-theme = Thème

wishes-noted-by-me = Notée par vous le { $date }
wishes-noted-by = Notée par { $author } le { $date }
wishes-noted-by-former-member = Notée par un ancien membre le { $date }

wishes-status-new = Nouvelle
wishes-status-to-work-on = À travailler
wishes-status-selected = Retenue
wishes-status-rejected = Refusée
wishes-status-other = Autre
wishes-column-new = Nouvelles
wishes-column-to-work-on = À travailler
wishes-column-selected = Retenues
wishes-column-rejected = Refusées
wishes-rejected-count =
    { $count ->
        [one] 1 envie refusée
       *[other] { $count } envies refusées
    }
wishes-rejected-drop = Déposer ici pour refuser l’envie

wishes-score = Score : { $score }
wishes-score-without-opinion = Score : { $score }, aucun avis
wishes-agreement = D’accord : { $agreeing ->
    [one] { $agreeing } membre
   *[other] { $agreeing } membres
} sur { $members }
wishes-members-agreeing = D’accord : { $members }
wishes-members-not-agreeing = Pas encore d’accord : { $members }
wishes-must-have-for = Indispensable pour : { $members }
wishes-ready-to-select = Prête à être retenue
wishes-opinions = Avis du groupe
wishes-opinion-count = { $opinion } : { $count }
wishes-opinion-commented = { $member } : { $comment }
wishes-opinion-me = Vous
wishes-opinion-unknown-member = Un membre du groupe
wishes-opinion-must-have = Indispensable
wishes-opinion-must-have-question = Pourquoi est-ce si important ?
wishes-opinion-love-it = J’adore
wishes-opinion-love-it-question = Qu’est-ce qui vous plaît ?
wishes-opinion-fine-by-me = Ça me va
wishes-opinion-fine-by-me-question = Quelque chose à ajouter ?
wishes-opinion-yes-but = Oui, mais…
wishes-opinion-yes-but-question = À quelle condition ?
wishes-opinion-not-for-me = Pas pour moi
wishes-opinion-not-for-me-question = Qu’est-ce qui vous gêne ?
wishes-opinion-other = Autre avis

wishes-opinion-give = Donner mon avis
wishes-opinion-change = Changer mon avis
wishes-opinion-title = Mon avis sur « { $text } »
wishes-opinion = Avis
wishes-opinion-comment-hint = Tout le groupe lira ce commentaire. 200 caractères au plus.
wishes-opinion-withdraw = Retirer mon avis
wishes-opinion-my-must-haves = Vos envies indispensables :

wishes-concerns = { $count ->
    [one] { $count } réserve
   *[other] { $count } réserves
}
wishes-concern-question = Question ({ $member }) : { $text }
wishes-concern-condition = Condition ({ $member }) : { $text }
wishes-concern-other = { $member } : { $text }

wishes-questions = Questions
wishes-questions-none-yet = Poser une question
wishes-questions-count = Questions ({ $count })
wishes-questions-title = Questions sur « { $text } »
wishes-questions-intro = Tout le groupe lira ce que vous écrivez ici. Une question ouverte est une réserve : elle se lève quand un membre la clôt, en écrivant ce que le groupe en garde.
wishes-questions-read-only = Cette envie n’est pas « À travailler » : ses questions se lisent seulement. Remettez-la à travailler pour en poser une ou pour y répondre.
wishes-items-leave = Fermer
wishes-unsent = Un texte n’a pas été envoyé. Il sera perdu si vous fermez.
wishes-unsent-continue = Continuer à écrire
wishes-unsent-leave = Fermer sans envoyer

wishes-question-new = Nouvelle question
wishes-question-hint = 200 caractères au plus.
wishes-question-ask = Poser la question
wishes-question-answer = Répondre
wishes-question-close = Clore la question
wishes-question-closed = Close
wishes-question-reopen = Rouvrir la question
wishes-question-correct = Corriger ma question
wishes-question-corrected = Ma question, corrigée
wishes-question-delete = Supprimer ma question
wishes-question-delete-warning = Supprimer définitivement votre question ?
wishes-question-conclusion = Réponse retenue
wishes-question-conclusion-hint = Ce que le groupe garde de cette question. 500 caractères au plus.
wishes-question-conclusion-kept = Réponse retenue : { $conclusion }

wishes-answers = Réponses
wishes-answers-count = { $count ->
    [one] { $count } réponse
   *[other] { $count } réponses
}
wishes-answer-new = Votre réponse
wishes-answer-hint = 1 000 caractères au plus.
wishes-answer-send = Envoyer la réponse
wishes-answer-correct = Corriger ma réponse
wishes-answer-corrected = Ma réponse, corrigée
wishes-answer-delete = Supprimer ma réponse
wishes-answer-delete-warning = Supprimer définitivement votre réponse ?

wishes-position-open-map = Choisir sur la carte
wishes-position = Position
wishes-position-coordinates = Coordonnées
wishes-position-coordinates-hint = Latitude puis longitude, comme 47.5622, -2.8371.
wishes-position-google-maps = Ouvrir dans Google Maps
wishes-position-google-knows = Google recevra cette position.
wishes-position-remove = Retirer la position

wishes-map = Carte des envies
wishes-map-open = Voir la carte
wishes-map-close = Fermer la carte
wishes-map-none = Aucune envie n’a encore de position à montrer. Pour en donner une, ouvrez une envie de type lieu, activité ou hébergement.
wishes-map-marker = { $text }, { $kind }
wishes-map-legend = Repères de la carte
wishes-map-open-wish = Aller à l’envie

wishes-period = Période : { $period }
wishes-duration = Durée : { $duration }
wishes-period-with-year = { $part } { $year }
wishes-season-spring = printemps
wishes-season-summer = été
wishes-season-autumn = automne
wishes-season-winter = hiver
wishes-duration-weekend = un week-end
wishes-duration-midweek = un milieu de semaine
wishes-duration-week = une semaine
wishes-duration-in-days = un nombre de jours
wishes-duration-days = { $count ->
    [one] { $count } jour
   *[other] { $count } jours
}
wishes-timing-intro = Quand partir et combien de temps, sans dates précises. L’un ou l’autre suffit, et tout le groupe les verra. Pour proposer deux périodes, notez deux envies : chacun donnera son avis sur chacune.
wishes-timing-part = Saison ou mois
wishes-timing-no-part = Aucun
wishes-timing-seasons = Saisons
wishes-timing-months = Mois
wishes-timing-year = Année
wishes-timing-year-hint = Facultative, de 2000 à 2100.
wishes-timing-duration = Durée
wishes-timing-no-duration = Aucune
wishes-timing-days = Nombre de jours
wishes-timing-days-hint = De 1 à 365.

wishes-note = Note
wishes-note-hint = Un prix vu quelque part, une remarque, une liste. 5 000 caractères au plus.

wishes-links = Liens
wishes-links-intro = Dix liens au plus. Tout le groupe les verra : n’ajoutez pas l’adresse d’une page privée. Un clic ouvre la page dans votre navigateur.
wishes-link-new = Nouveau lien
wishes-link-address = Adresse
wishes-link-address-hint = L’adresse complète de la page, comme https://example.org.
wishes-link-name = Nom
wishes-link-name-hint = Facultatif, comme « Horaires et prix ». 100 caractères au plus.
wishes-link-add = Ajouter un lien
wishes-link-site = Site : { $site }
wishes-link-correct = Corriger le lien
wishes-link-remove = Retirer le lien

wishes-files-nearly-full = Il reste peu de place : les images et les pièces jointes de ce voyage occupent { $used } Mo sur { $maximum } Mo. Une fois la place épuisée, on ne pourra plus en ajouter.
wishes-size-kilobytes = { NUMBER($size, maximumFractionDigits: 0) } Ko
wishes-size-megabytes = { NUMBER($size, maximumFractionDigits: 1) } Mo

wishes-images = Images
wishes-images-title = Images de « { $text } »
wishes-images-intro = Dix images au plus. Tout le groupe les verra : n’ajoutez ni pièce d’identité, ni document bancaire.
wishes-images-add = Ajouter des images
wishes-images-add-hint = Des fichiers JPEG, PNG ou WebP, de 50 Mo au plus. Vous pouvez aussi coller une image copiée (Ctrl + V). Chaque image est réduite avant l’envoi, sans la date ni le lieu de la photo. L’original n’est pas gardé par Voyager : conservez-le.
wishes-images-uploads = Images en cours d’ajout
wishes-image-pasted = Image collée
wishes-image-place = Image { $index } sur { $count }
wishes-image-open = Voir en grand : { $name }
wishes-image-not-loaded = Image non chargée
wishes-image-loading = Chargement de l’image
wishes-image-previous = Précédente
wishes-image-next = Suivante
wishes-image-caption = Légende
wishes-image-caption-hint = Ce que l’on voit, aussi pour les lecteurs d’écran. Laissez vide pour ne pas en mettre. 100 caractères au plus.
wishes-image-remove = Retirer l’image
wishes-image-refused-too-heavy = Ce fichier dépasse 50 Mo.
wishes-image-refused-heic = Cette photo est au format HEIC, celui des iPhone, que Voyager ne sait pas lire. Pour l’obtenir en JPEG : sur l’iPhone, choisissez Réglages, Appareil photo, Formats, « Le plus compatible » avant de la prendre ; ou ouvrez-la sur votre ordinateur et enregistrez-la en JPEG.
wishes-image-refused-not-accepted = Ce fichier n’est pas une image JPEG, PNG ou WebP.
wishes-image-refused-unreadable = Cette image ne peut pas être lue : elle est abîmée, ou ses dimensions sont démesurées.

wishes-attachments = Pièces jointes
wishes-attachments-intro = Cinq fichiers PDF au plus. Tout le groupe les verra : n’ajoutez ni pièce d’identité, ni document bancaire. Un PDF est gardé tel quel : il peut contenir le nom de son auteur.
wishes-attachments-add = Joindre des fichiers PDF
wishes-attachments-add-hint = Des fichiers PDF, de 10 Mo au plus.
wishes-attachments-uploads = Fichiers en cours d’ajout
wishes-attachment-size = PDF, { $size }
wishes-attachment-save = Enregistrer sur mon ordinateur
wishes-attachment-saving = Enregistrement de « { $name } » en cours
wishes-attachment-saved = « { $name } » est enregistré sur votre ordinateur. Ouvrez-le avec votre lecteur de PDF.
wishes-attachment-not-saved = « { $name } » n’a pas été enregistré.
wishes-attachment-not-saved-busy = L’enregistrement d’un autre fichier est déjà en cours.
wishes-attachment-not-saved-not-written = Windows n’a pas pu l’écrire à cet endroit : vérifiez qu’il reste de la place, et qu’un fichier du même nom n’y est pas ouvert, ou choisissez un autre dossier.
wishes-attachment-name = Nom
wishes-attachment-remove = Retirer le fichier

wishes-written-by = { $author }, le { $date }
wishes-written-by-edited = { $author }, le { $date } (modifiée)
wishes-written-by-former-member = Ancien membre

wishes-select-now = Retenir
wishes-select = Retenir l’envie
wishes-select-title = Retenir « { $text } » ?
wishes-select-not-ready = Cette envie n’est pas encore prête à être retenue :
wishes-select-not-agreed = D’accord : { $agreeing ->
    [one] { $agreeing } membre
   *[other] { $agreeing } membres
} sur { $members }, alors qu’il en faut { $threshold } %.
wishes-select-without-kind = Elle est encore « À classer » : son type manque.
wishes-select-ready = Il ne lui manque plus rien : elle est prête à être retenue.
wishes-select-keeps = Le groupe peut la retenir dès maintenant. Elle pourra revenir « À travailler ».

wishes-reject = Refuser l’envie
wishes-reject-title = Refuser « { $text } » ?
wishes-reject-must-have = Cette envie est indispensable pour :
wishes-reject-agreed = D’accord : { $agreeing ->
    [one] { $agreeing } membre
   *[other] { $agreeing } membres
} sur { $members }. C’est assez pour retenir cette envie.
wishes-reject-keeps = Mieux vaut en parler avant. L’envie refusée reste sur le tableau, et peut revenir.

wishes-attached-to = Rattachée à « { $destination } »
wishes-move-to = Mettre dans « { $status } »
wishes-more = Plus
wishes-attach-to = Rattacher à « { $destination } »
wishes-detach = Détacher de son lieu

wishes-page = Envie « { $text } »
wishes-page-back = Retour au tableau
wishes-page-identity = L’envie
wishes-page-save = Enregistrement de la page
wishes-page-saving = Enregistrement en cours
wishes-page-saved = Enregistré : tout le groupe le voit.
wishes-page-saved-but-files = Le reste est enregistré. Au moins un fichier est refusé : la raison est indiquée à côté.
wishes-page-stop = Arrêter l’enregistrement
wishes-page-interrupted = Enregistrement arrêté : ce qui reste n’est pas enregistré, et vous seul le voyez.
wishes-page-unsaved = Des modifications ne sont pas enregistrées : vous seul les voyez.
wishes-page-partly-saved = Une partie n’est pas enregistrée : la raison est indiquée à côté. Corrigez-la, puis enregistrez à nouveau.
wishes-page-partly-dropped = Une partie n’a pas été enregistrée : un autre membre a changé cette envie entre-temps, et elle n’y a plus sa place.
wishes-page-gone-unsaved = Un autre membre a supprimé cette envie : plus rien ne peut être enregistré ici. Copiez ce que vous voulez garder avant de revenir au tableau.
wishes-page-leave-title = Enregistrer vos modifications de « { $text } » ?
wishes-page-leave-title-lost = Abandonner vos modifications de « { $text } » ?
wishes-page-leave-warning = Ce que vous avez changé n’est pas enregistré. Le groupe ne le verra pas, et tout sera perdu si vous l’abandonnez.
wishes-page-leave-give-up = Abandonner
wishes-page-leave-stay = Rester ici
wishes-conflict = Changé par un autre membre
wishes-conflict-changed = Un autre membre a changé la même chose entre-temps. Voici ce que le groupe voit maintenant :
wishes-conflict-removed = Un autre membre l’a retiré entre-temps.
wishes-conflict-keep-mine = Garder le mien
wishes-conflict-remove-anyway = Retirer quand même
wishes-conflict-take-theirs = Prendre le sien
wishes-conflict-accept-removal = Accepter le retrait
wishes-item-to-remove = Sera retiré à l’enregistrement.
wishes-item-keep = Garder
wishes-item-gone = Un autre membre a retiré ce que vous étiez en train de changer. Vous aviez écrit : { $text }
wishes-part-gone = Un autre membre a changé le type de l’envie : ce que vous étiez en train de changer n’y a plus sa place. Vous aviez écrit :
wishes-item-forget = Oublier
wishes-file-preparing = Préparation en cours
wishes-file-to-add = Sera ajouté à l’enregistrement.
wishes-file-give-up = Ne pas ajouter
wishes-group = Ce qu’en dit le groupe
wishes-group-at-once = Un avis, une question ou une décision partent tout de suite, sans attendre l’enregistrement.
wishes-timing = Période et durée
wishes-link-give-up = Ne pas ajouter ce lien
wishes-link-correct-not = Ne pas corriger

wishes-change-detaches-attached = En n’étant plus un lieu, cette envie perdra celles qui lui sont rattachées. Elles restent sur le tableau :
wishes-change-detaches-itself = Ni un lieu ni une envie à classer ne peuvent être rattachés à un lieu : cette envie sera détachée.
wishes-change-removes-position = Une envie de ce type n’a pas de position : la sienne sera retirée.
wishes-change-removes-timing = Seul un moment a une période et une durée : celles de cette envie seront retirées.

wishes-delete-title = Supprimer « { $text } » ?
wishes-delete-warning = C’est définitif : cette envie disparaîtra pour tout le groupe.
wishes-delete-note = Sa note sera supprimée aussi.
wishes-delete-position = Sa position sera supprimée aussi.
wishes-delete-timing = Sa période et sa durée seront supprimées aussi.
wishes-delete-links = Ses liens seront supprimés aussi.
wishes-delete-images = Ses images seront supprimées aussi.
wishes-delete-attachments = Ses pièces jointes seront supprimées aussi.
wishes-delete-opinions = Les avis donnés sur cette envie seront supprimés aussi.
wishes-delete-questions = Ses questions et leurs réponses seront supprimées aussi.
wishes-delete-detaches-attached = Les envies qui lui sont rattachées restent sur le tableau : elles seront seulement détachées.

wishes-refused-text-required = Le texte de l’envie est obligatoire.
wishes-refused-text-too-long = Le texte de l’envie dépasse 200 caractères.
wishes-refused-note-too-long = La note dépasse 5 000 caractères.
wishes-refused-not-a-destination = Une envie ne peut être rattachée qu’à un lieu, et l’envie choisie n’en est plus un.
wishes-refused-cannot-be-attached = Ni un lieu ni une envie à classer ne peuvent être rattachés à un lieu.
wishes-refused-wish-not-found = Cette envie n’existe plus.
wishes-refused-destination-not-found = Ce lieu n’existe plus : l’envie est restée où elle était.
wishes-refused-status-change-not-allowed = Cette envie ne peut plus aller dans cette colonne : un autre membre l’a peut-être déplacée.
wishes-refused-opinion-malformed = Choisissez un avis.
wishes-refused-comment-required = Dites à quelle condition.
wishes-refused-comment-too-long = Le commentaire dépasse 200 caractères.
wishes-refused-too-many-must-haves = Vous avez déjà trois envies indispensables dans ce voyage. Changez ou retirez d’abord un de ces avis.
wishes-refused-question-required = La question est vide.
wishes-refused-question-too-long = La question dépasse 200 caractères.
wishes-refused-answer-required = La réponse est vide.
wishes-refused-answer-too-long = La réponse dépasse 1 000 caractères.
wishes-refused-conclusion-required = Écrivez la réponse retenue : une question ne se clôt pas sans elle.
wishes-refused-conclusion-too-long = La réponse retenue dépasse 500 caractères.
wishes-refused-not-being-worked-on = Cette envie n’est plus « À travailler » : un autre membre l’a peut-être déplacée. Ses questions ne changent plus.
wishes-refused-question-closed = Cette question est close : un autre membre vient peut-être de la clore. Rouvrez-la pour y revenir.
wishes-refused-question-answered = Cette question a déjà une réponse : on ne peut plus la supprimer, seulement la clore.
wishes-refused-not-the-author = Seul son auteur peut corriger ou supprimer ce texte.
wishes-refused-question-not-found = Cette question n’existe plus : son auteur l’a peut-être supprimée.
wishes-refused-answer-not-found = Cette réponse n’existe plus.
wishes-refused-coordinates-required = Cliquez sur la carte ou collez des coordonnées, comme 47.5622, -2.8371.
wishes-refused-coordinates-malformed = Ce ne sont pas des coordonnées : écrivez la latitude, une virgule, puis la longitude, en degrés décimaux, comme 47.5622, -2.8371.
wishes-refused-coordinates-out-of-range = Ces coordonnées n’existent pas : la latitude va de -90 à 90 et la longitude de -180 à 180, comme 47.5622, -2.8371.
wishes-refused-cannot-have-position = Seuls un lieu, une activité ou un hébergement ont une position : un autre membre a peut-être changé le type de cette envie.
wishes-refused-year-out-of-range = L’année est un nombre entier, de 2000 à 2100.
wishes-refused-days-out-of-range = Le nombre de jours est un nombre entier, de 1 à 365.
wishes-refused-cannot-have-timing = Seul un moment a une période et une durée : un autre membre a peut-être changé le type de cette envie.
wishes-refused-address-required = L’adresse du lien est obligatoire.
wishes-refused-address-too-long = L’adresse du lien dépasse 2 000 caractères.
wishes-refused-address-malformed = Ce n’est pas l’adresse complète d’une page web : elle commence par https:// ou http://, et ne contient pas d’espace.
wishes-refused-address-has-credentials = Cette adresse contient un nom d’utilisateur ou un mot de passe, que tout le groupe verrait. Retirez-le.
wishes-refused-link-name-too-long = Le nom du lien dépasse 100 caractères.
wishes-refused-too-many-links = Cette envie a déjà dix liens. Retirez-en un pour en ajouter un autre.
wishes-refused-link-not-found = Ce lien n’existe plus : un autre membre l’a peut-être retiré.
wishes-refused-caption-too-long = La légende dépasse 100 caractères.
wishes-refused-too-many-images = Cette envie a déjà dix images. Retirez-en une pour en ajouter une autre.
wishes-refused-no-room-left = Il n’y a plus de place pour les fichiers de ce voyage. Retirez des images ou des pièces jointes pour en ajouter d’autres.
wishes-refused-image-not-found = Cette image n’existe plus : un autre membre l’a peut-être retirée.
wishes-refused-attachment-not-a-pdf = Ce fichier n’est pas un PDF, quel que soit son nom.
wishes-refused-attachment-too-large = Ce fichier dépasse 10 Mo.
wishes-refused-attachment-name-required = Le nom de la pièce jointe est obligatoire.
wishes-refused-attachment-name-too-long = Le nom de la pièce jointe dépasse 100 caractères.
wishes-refused-too-many-attachments = Cette envie a déjà cinq pièces jointes. Retirez-en une pour en ajouter une autre.
wishes-refused-attachment-not-found = Ce fichier n’existe plus : un autre membre l’a peut-être retiré.
wishes-refused-changed-meanwhile = Un autre membre a changé la même chose entre-temps. Rien n’est écrasé, et ce que vous avez écrit est toujours là.
wishes-refused-file-not-readable = Ce fichier ne peut plus être lu : il a peut-être été déplacé ou changé. Choisissez-le à nouveau.
