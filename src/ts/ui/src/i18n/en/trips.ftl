## The trips and their travelers (spec docs/specs/projet-voyage-et-voyageurs.md).

trips-loading = Loading…
trips-cancel = Cancel
trips-save = Save
trips-change = Edit
trips-delete = Delete
trips-back = Back to the trips
trips-close = Close
trips-unsent = What you entered was not sent. It will be lost if you close.
trips-unsent-continue = Continue
trips-unsent-leave = Close without sending
trips-group-notice = Group members will see the travelers of its trips in full: name, nickname, birth date, avatar and description. An image can itself hold information, such as where it was taken, which they could then find.
trips-no-group = You are not a member of any group on this server, so there are no trips to show.

trips-profile-title = Create my profile
trips-profile-intro = Your profile is the traveler you are. A name is enough to start; the rest can wait.
trips-profile-create = Create my profile

trips-traveler-name = Name
trips-traveler-nickname = Nickname
trips-traveler-nickname-hint = When given, Voyager shows it instead of the name.
trips-traveler-birth-date = Birth date
trips-traveler-description = Description
trips-traveler-avatar = Avatar
trips-traveler-avatar-hint = A PNG, JPEG or WebP image of 2 MB at most. Without an avatar, Voyager shows the initials.
trips-traveler-remove-avatar = Remove the avatar
trips-traveler-me = Me
trips-traveler-born-on = Born on { $date }

trips-travelers-title = My travelers
trips-travelers-declare = Declare a traveler
trips-travelers-change = Edit { $name }
trips-travelers-delete-title = Delete { $name }?
trips-travelers-delete-warning = This is final: this traveler will disappear from your travelers and from every trip they are in.
trips-travelers-delete-trips = They will be taken out of these trips:

trips-trips-title = Your trips
trips-trips-traveler-count =
    { $count ->
        [0] No traveler
        [one] 1 traveler
       *[other] { $count } travelers
    }
trips-more-travelers = +{ $count }

trips-phases = Moments of the trips
trips-phase-preparing = In preparation
trips-phase-ready = Ready to leave
trips-phase-done = Done
trips-phase-trip-count =
    { $count ->
        [one] 1 trip
       *[other] { $count } trips
    }

trips-poster-awaited-opinions =
    { $count ->
        [one] 1 wish awaits your opinion
       *[other] { $count } wishes await your opinion
    }

trips-new = New trip
trips-new-title = Where to?
trips-new-name-hint = Name your trip
trips-new-create = Create
trips-new-picture = Your image
trips-new-picture-choose = Your image…
trips-new-picture-change = Change
trips-new-picture-preparing = Preparing…
trips-new-picture-hint = The group will see your image once the trip is created, without the date or the place of the photo.
trips-new-picture-sending = The trip is created. Sending your image…
trips-new-picture-not-sent = The trip is created, but your image is not behind it yet.
trips-new-open-without-picture = Open without the image

trips-stages = Stages of the trip
trips-stage-draft = Draft
trips-stage-costing = Costing
trips-stage-planning = Planning
trips-stage-quotes = Quotes
trips-stage-final = Final trip
trips-stage-ongoing = On the trip
trips-stage-review = Review
trips-stage-to-come = to come
trips-stage-named-to-come = { $stage }, to come

trips-trip-settings = Settings
trips-trip-settings-title = Settings of the trip
trips-trip-name = Name of the trip
trips-trip-rename = Rename
trips-trip-agreement-threshold = Agreement threshold for the wishes
trips-trip-agreement-threshold-hint = Part of the members of the group who must agree with a wish before it is ready to be selected.
trips-trip-change-agreement-threshold = Change the threshold
trips-ambience = Ambience
trips-ambience-hint = The image and the colors change for the whole group, once saved.
trips-backdrop = Background image
trips-backdrop-sea = Sea
trips-backdrop-sea-in-the-evening = Sea in the evening
trips-backdrop-mountain = Mountain
trips-backdrop-countryside = Countryside
trips-backdrop-desert = Desert
trips-backdrop-city = City
trips-pictures = Images of the group
trips-picture-name = Image { $index } of the group
trips-picture-add = Add an image of your own
trips-picture-add-hint = A JPEG, PNG or WebP file, 50 MB at most; five images at most per trip. As soon as you choose it, the whole group can see it. It is reduced before it is sent, without the date or the place of the photo. Voyager does not keep the original.
trips-picture-adding = Adding the image… The rest of the ambience waits until it is done.
trips-picture-remove = Remove
trips-picture-remove-named = Remove: { $name }
trips-picture-remove-title = Remove “{ $name }”?
trips-picture-remove-warning = The image is deleted for the whole group, for good. If it is the background of the trip, the sea replaces it.
trips-backdrop-presence = Presence of the image: { $presence }%
trips-backdrop-presence-value = { $presence }%
trips-backdrop-presence-least = No image
trips-backdrop-presence-most = As visible as possible, text readable
trips-trip-delete = Delete this trip
trips-trip-delete-title = Delete “{ $name }”?
trips-trip-delete-warning = This is final: the trip and its wishes will disappear for the whole group. Its travelers stay.
trips-trip-travelers = Travelers of the trip
trips-trip-no-traveler = Nobody is going yet.
trips-trip-remove-traveler = Remove from the trip
trips-trip-add-traveler = Add one of my travelers
trips-trip-add = Add
trips-trip-new-traveler = New traveler
trips-trip-declare-and-add = Declare and add to the trip

trips-server-unreachable = The server is not answering: the request may not have gone through. Nothing is queued: try again once it is back.
trips-failed = The server refused the request or ran into an error.
trips-refused-name-required = The name is required.
trips-refused-name-too-long = The name is longer than 100 characters.
trips-refused-nickname-too-long = The nickname is longer than 50 characters.
trips-refused-description-too-long = The description is longer than 500 characters.
trips-refused-birth-date-in-the-future = The birth date is in the future.
trips-refused-birth-date-malformed = The birth date is incomplete or does not exist.
trips-refused-avatar-not-an-image = The avatar must be a PNG, JPEG or WebP image.
trips-refused-avatar-too-large = The avatar is larger than 2 MB.
trips-refused-agreement-threshold-out-of-range = The agreement threshold is a whole number, from 1 to 100.
trips-refused-backdrop-malformed = The server does not know this image. It may need an update.
trips-refused-too-many-pictures = This trip already has five images of the group. Remove one to add another.
trips-refused-picture-not-found = This image no longer exists: another member may have removed it.
trips-refused-backdrop-presence-out-of-range = The presence of the image goes from 0 to 100%.
trips-refused-trip-not-found = This trip no longer exists.
trips-refused-traveler-not-found = This traveler no longer exists, or is not yours.
trips-refused-not-a-member = You are not a member of this group.
trips-refused-not-the-creator = Only the creator of the trip may delete it.
trips-refused-profile-cannot-be-deleted = Your profile cannot be deleted.
trips-refused-id-already-used = An earlier attempt, whose answer was lost, was saved after all: it now appears. Send again to create another one.
trips-refused-profile-already-exists = You already have a profile on this server.
