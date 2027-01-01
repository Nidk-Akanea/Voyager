## Les voyages et les voyageurs (spec docs/specs/projet-voyage-et-voyageurs.md).

trips-loading = Chargement…
trips-cancel = Annuler
trips-save = Enregistrer
trips-change = Modifier
trips-delete = Supprimer
trips-back = Retour aux voyages
trips-close = Fermer
trips-unsent = Ce que vous avez saisi n’a pas été envoyé. Tout sera perdu si vous fermez.
trips-unsent-continue = Continuer
trips-unsent-leave = Fermer sans envoyer
trips-group-notice = Les membres du groupe verront en entier les voyageurs de ses voyages : nom, pseudo, date de naissance, avatar et description. Une image peut contenir elle-même des informations, comme l’endroit où elle a été prise, qu’ils pourront alors retrouver.
trips-no-group = Vous n’êtes membre d’aucun groupe sur ce serveur : il n’y a pas de voyage à montrer.

trips-profile-title = Créer mon profil
trips-profile-intro = Votre profil est le voyageur que vous êtes. Il suffit d’un nom pour commencer ; le reste peut attendre.
trips-profile-create = Créer mon profil

trips-traveler-name = Nom
trips-traveler-nickname = Pseudo
trips-traveler-nickname-hint = S’il est donné, c’est lui que Voyager montre.
trips-traveler-birth-date = Date de naissance
trips-traveler-description = Description
trips-traveler-avatar = Avatar
trips-traveler-avatar-hint = Une image PNG, JPEG ou WebP de 2 Mo au plus. Sans avatar, Voyager montre les initiales.
trips-traveler-remove-avatar = Retirer l’avatar
trips-traveler-me = Moi
trips-traveler-born-on = Né(e) le { $date }

trips-travelers-title = Mes voyageurs
trips-travelers-declare = Déclarer un voyageur
trips-travelers-change = Modifier { $name }
trips-travelers-delete-title = Supprimer { $name } ?
trips-travelers-delete-warning = C’est définitif : ce voyageur disparaîtra de vos voyageurs et de tous les voyages où il figure.
trips-travelers-delete-trips = Il sera retiré de ces voyages :

trips-trips-title = Vos voyages
trips-trips-traveler-count =
    { $count ->
        [0] Aucun voyageur
        [one] 1 voyageur
       *[other] { $count } voyageurs
    }
trips-more-travelers = +{ $count }

trips-phases = Moments des voyages
trips-phase-preparing = En préparation
trips-phase-ready = Prêts à partir
trips-phase-done = Réalisés
trips-phase-trip-count =
    { $count ->
        [one] 1 voyage
       *[other] { $count } voyages
    }

trips-poster-awaited-opinions =
    { $count ->
        [one] 1 envie attend votre avis
       *[other] { $count } envies attendent votre avis
    }

trips-new = Nouveau voyage
trips-new-title = On part où ?
trips-new-name-hint = Donnez un nom à votre voyage
trips-new-create = Créer
trips-new-picture = Votre image
trips-new-picture-choose = Votre image…
trips-new-picture-change = Changer
trips-new-picture-preparing = Préparation…
trips-new-picture-hint = Le groupe verra votre image une fois le voyage créé, sans la date ni le lieu de la photo.
trips-new-picture-sending = Le voyage est créé. Envoi de votre image…
trips-new-picture-not-sent = Le voyage est créé, mais votre image n’est pas encore derrière lui.
trips-new-open-without-picture = Ouvrir sans l’image

trips-stages = Étapes du voyage
trips-stage-draft = Ébauche
trips-stage-costing = Chiffrage
trips-stage-planning = Planification
trips-stage-quotes = Devis
trips-stage-final = Voyage final
trips-stage-ongoing = En voyage
trips-stage-review = Bilan
trips-stage-to-come = à venir
trips-stage-named-to-come = { $stage }, à venir

trips-trip-settings = Réglages
trips-trip-settings-title = Réglages du voyage
trips-trip-name = Nom du voyage
trips-trip-rename = Renommer
trips-trip-agreement-threshold = Seuil d’accord sur les envies
trips-trip-agreement-threshold-hint = Part des membres du groupe qui doivent être d’accord avec une envie pour qu’elle soit prête à être retenue.
trips-trip-change-agreement-threshold = Changer le seuil
trips-ambience = Ambiance
trips-ambience-hint = L’image et les couleurs changent pour tout le groupe, une fois enregistrées.
trips-backdrop = Image de fond
trips-backdrop-sea = Mer
trips-backdrop-sea-in-the-evening = Mer le soir
trips-backdrop-mountain = Montagne
trips-backdrop-countryside = Campagne
trips-backdrop-desert = Désert
trips-backdrop-city = Ville
trips-pictures = Images du groupe
trips-picture-name = Image { $index } du groupe
trips-picture-add = Ajouter une image à vous
trips-picture-add-hint = Un fichier JPEG, PNG ou WebP, de 50 Mo au plus ; cinq images au plus par voyage. Dès que vous la choisissez, tout le groupe peut la voir. Elle est réduite avant l’envoi, sans la date ni le lieu de la photo. L’original n’est pas gardé.
trips-picture-adding = Ajout de l’image… Le reste de l’ambiance attend qu’il soit fini.
trips-picture-remove = Retirer
trips-picture-remove-named = Retirer : { $name }
trips-picture-remove-title = Retirer « { $name } » ?
trips-picture-remove-warning = L’image est supprimée pour tout le groupe, définitivement. Si elle est le fond du voyage, la mer la remplace.
trips-backdrop-presence = Présence de l’image : { $presence } %
trips-backdrop-presence-value = { $presence } %
trips-backdrop-presence-least = Sans image
trips-backdrop-presence-most = Visible au maximum, texte lisible
trips-trip-delete = Supprimer ce voyage
trips-trip-delete-title = Supprimer « { $name } » ?
trips-trip-delete-warning = C’est définitif : le voyage et ses envies disparaîtront pour tout le groupe. Ses voyageurs, eux, restent.
trips-trip-travelers = Voyageurs du voyage
trips-trip-no-traveler = Personne ne part encore.
trips-trip-remove-traveler = Retirer du voyage
trips-trip-add-traveler = Ajouter un de mes voyageurs
trips-trip-add = Ajouter
trips-trip-new-traveler = Nouveau voyageur
trips-trip-declare-and-add = Déclarer et ajouter au voyage

trips-server-unreachable = Le serveur ne répond pas : la demande n’a peut-être pas abouti. Rien n’est mis en attente : réessayez quand il sera revenu.
trips-failed = Le serveur a refusé la demande ou a rencontré une erreur.
trips-refused-name-required = Le nom est obligatoire.
trips-refused-name-too-long = Le nom dépasse 100 caractères.
trips-refused-nickname-too-long = Le pseudo dépasse 50 caractères.
trips-refused-description-too-long = La description dépasse 500 caractères.
trips-refused-birth-date-in-the-future = La date de naissance est dans le futur.
trips-refused-birth-date-malformed = La date de naissance est incomplète ou n’existe pas.
trips-refused-avatar-not-an-image = L’avatar doit être une image PNG, JPEG ou WebP.
trips-refused-avatar-too-large = L’avatar dépasse 2 Mo.
trips-refused-agreement-threshold-out-of-range = Le seuil d’accord est un nombre entier, de 1 à 100.
trips-refused-backdrop-malformed = Le serveur ne connaît pas cette image. Il doit peut-être être mis à jour.
trips-refused-too-many-pictures = Ce voyage a déjà cinq images du groupe. Retirez-en une pour en ajouter une autre.
trips-refused-picture-not-found = Cette image n’existe plus : un autre membre l’a peut-être retirée.
trips-refused-backdrop-presence-out-of-range = La présence de l’image va de 0 à 100 %.
trips-refused-trip-not-found = Ce voyage n’existe plus.
trips-refused-traveler-not-found = Ce voyageur n’existe plus, ou n’est pas à vous.
trips-refused-not-a-member = Vous n’êtes pas membre de ce groupe.
trips-refused-not-the-creator = Seul le créateur du voyage peut le supprimer.
trips-refused-profile-cannot-be-deleted = Votre profil ne peut pas être supprimé.
trips-refused-id-already-used = Un envoi précédent, dont la réponse s’était perdue, a bien été enregistré : il apparaît maintenant. Renvoyez pour en créer un autre.
trips-refused-profile-already-exists = Vous avez déjà un profil sur ce serveur.
