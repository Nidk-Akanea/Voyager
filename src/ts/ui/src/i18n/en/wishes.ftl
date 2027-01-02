## The wishes of a trip (specs docs/specs/projet-envies.md, docs/specs/projet-tableau-et-avis-des-envies.md,
## docs/specs/projet-parcours-de-l-ebauche.md and docs/specs/projet-details-d-une-envie.md).

wishes-title = Wishes
wishes-new-text = New wish
wishes-new-question = What would you like?
wishes-new-examples = A beach, a restaurant, a weekend…
wishes-new-choose-kind = Choose the type of the wish
wishes-new-place = A place
wishes-new-place-question = Which place?
wishes-new-activity = An activity
wishes-new-activity-question = Which activity?
wishes-new-time = A moment
wishes-new-time-question = When?
wishes-new-lodging = A lodging
wishes-new-lodging-question = Where to sleep?
wishes-new-transport = A transport
wishes-new-transport-question = How to get there?
wishes-new-theme = A theme
wishes-new-theme-question = Which theme?
wishes-new-without-kind = Without a type
wishes-add = Add
wishes-limit = Show
wishes-limit-none = All the places

wishes-text = Wish
wishes-kind = Type
wishes-kind-unclassified = To classify
wishes-kind-time = Moment
wishes-kind-place = Place
wishes-kind-activity = Activity
wishes-kind-transport = Transport
wishes-kind-lodging = Lodging
wishes-kind-theme = Theme

wishes-noted-by-me = Noted by you on { $date }
wishes-noted-by = Noted by { $author } on { $date }
wishes-noted-by-former-member = Noted by a former member on { $date }

wishes-status-new = New
wishes-status-to-work-on = To work on
wishes-status-selected = Selected
wishes-status-rejected = Rejected
wishes-status-other = Other
wishes-column-new = New
wishes-column-to-work-on = To work on
wishes-column-selected = Selected
wishes-column-rejected = Rejected
wishes-rejected-count =
    { $count ->
        [one] 1 rejected wish
       *[other] { $count } rejected wishes
    }
wishes-rejected-drop = Drop here to reject the wish

wishes-score = Score: { $score }
wishes-score-without-opinion = Score: { $score }, no opinion
wishes-agreement = In agreement: { $agreeing } of { $members ->
    [one] { $members } member
   *[other] { $members } members
}
wishes-members-agreeing = Agree: { $members }
wishes-members-not-agreeing = Do not agree yet: { $members }
wishes-must-have-for = Must-have for: { $members }
wishes-ready-to-select = Ready to be selected
wishes-opinions = Opinions of the group
wishes-opinion-count = { $opinion }: { $count }
wishes-opinion-commented = { $member }: { $comment }
wishes-opinion-me = You
wishes-opinion-unknown-member = A member of the group
wishes-opinion-must-have = Must-have
wishes-opinion-must-have-question = Why does it matter so much?
wishes-opinion-love-it = Love it
wishes-opinion-love-it-question = What do you like about it?
wishes-opinion-fine-by-me = Fine by me
wishes-opinion-fine-by-me-question = Anything to add?
wishes-opinion-yes-but = Yes, but…
wishes-opinion-yes-but-question = On what condition?
wishes-opinion-not-for-me = Not for me
wishes-opinion-not-for-me-question = What bothers you?
wishes-opinion-other = Other opinion

wishes-opinion-give = Give my opinion
wishes-opinion-change = Change my opinion
wishes-opinion-title = My opinion on “{ $text }”
wishes-opinion = Opinion
wishes-opinion-comment-hint = The whole group will read this comment. 200 characters at most.
wishes-opinion-withdraw = Withdraw my opinion
wishes-opinion-my-must-haves = Your must-haves:

wishes-concerns = { $count ->
    [one] { $count } concern
   *[other] { $count } concerns
}
wishes-concern-question = Question ({ $member }): { $text }
wishes-concern-condition = Condition ({ $member }): { $text }
wishes-concern-other = { $member }: { $text }

wishes-questions = Questions
wishes-questions-none-yet = Ask a question
wishes-questions-count = Questions ({ $count })
wishes-questions-title = Questions about “{ $text }”
wishes-questions-intro = The whole group will read what you write here. An open question is a concern: it is settled when a member closes it, by writing what the group keeps of it.
wishes-questions-read-only = This wish is not “To work on”: its questions can only be read. Move it back there to ask one or to answer.
wishes-items-leave = Close
wishes-unsent = Something you typed has not been sent. It will be lost if you close.
wishes-unsent-continue = Keep writing
wishes-unsent-leave = Close without sending

wishes-question-new = New question
wishes-question-hint = 200 characters at most.
wishes-question-ask = Ask the question
wishes-question-answer = Answer
wishes-question-close = Close the question
wishes-question-closed = Closed
wishes-question-reopen = Open the question again
wishes-question-correct = Correct my question
wishes-question-corrected = My question, corrected
wishes-question-delete = Delete my question
wishes-question-delete-warning = Delete your question for good?
wishes-question-conclusion = Agreed answer
wishes-question-conclusion-hint = What the group keeps of this question. 500 characters at most.
wishes-question-conclusion-kept = Agreed answer: { $conclusion }

wishes-answers = Answers
wishes-answers-count = { $count ->
    [one] { $count } answer
   *[other] { $count } answers
}
wishes-answer-new = Your answer
wishes-answer-hint = 1,000 characters at most.
wishes-answer-send = Send the answer
wishes-answer-correct = Correct my answer
wishes-answer-corrected = My answer, corrected
wishes-answer-delete = Delete my answer
wishes-answer-delete-warning = Delete your answer for good?

wishes-position-open-map = Choose on the map
wishes-position = Position
wishes-position-coordinates = Coordinates
wishes-position-coordinates-hint = Latitude then longitude, such as 47.5622, -2.8371.
wishes-position-google-maps = Open in Google Maps
wishes-position-google-knows = Google will receive this position.
wishes-position-remove = Remove the position

wishes-map = Map of the wishes
wishes-map-open = See the map
wishes-map-close = Close the map
wishes-map-none = No wish has a position to show yet. To give one, open a wish that is a place, an activity or a lodging.
wishes-map-marker = { $text }, { $kind }
wishes-map-legend = Markers of the map
wishes-map-open-wish = Go to the wish

wishes-period = Period: { $period }
wishes-duration = Duration: { $duration }
wishes-period-with-year = { $part } { $year }
wishes-season-spring = spring
wishes-season-summer = summer
wishes-season-autumn = autumn
wishes-season-winter = winter
wishes-duration-weekend = a weekend
wishes-duration-midweek = the middle of a week
wishes-duration-week = a week
wishes-duration-in-days = a number of days
wishes-duration-days = { $count ->
    [one] { $count } day
   *[other] { $count } days
}
wishes-timing-intro = When to leave and for how long, without precise dates. Either one is enough, and the whole group will see them. To suggest two periods, note two wishes: everyone will give their opinion on each.
wishes-timing-part = Season or month
wishes-timing-no-part = None
wishes-timing-seasons = Seasons
wishes-timing-months = Months
wishes-timing-year = Year
wishes-timing-year-hint = Optional, from 2000 to 2100.
wishes-timing-duration = Duration
wishes-timing-no-duration = None
wishes-timing-days = Number of days
wishes-timing-days-hint = From 1 to 365.

wishes-note = Note
wishes-note-hint = A price seen somewhere, a remark, a list. 5,000 characters at most.

wishes-links = Links
wishes-links-intro = Ten links at most. The whole group will see them: do not add the address of a private page. A click opens the page in your browser.
wishes-link-new = New link
wishes-link-address = Address
wishes-link-address-hint = The full address of the page, such as https://example.org.
wishes-link-name = Name
wishes-link-name-hint = Optional, such as “Opening hours and prices”. 100 characters at most.
wishes-link-add = Add a link
wishes-link-site = Site: { $site }
wishes-link-correct = Correct the link
wishes-link-remove = Remove the link

wishes-files-nearly-full = Little room is left: the images and the attached files of this trip take { $used } MB out of { $maximum } MB. Once it is full, no more can be added.
wishes-size-kilobytes = { NUMBER($size, maximumFractionDigits: 0) } KB
wishes-size-megabytes = { NUMBER($size, maximumFractionDigits: 1) } MB

wishes-images = Images
wishes-images-title = Images of “{ $text }”
wishes-images-intro = Ten images at most. The whole group will see them: add no identity document and no bank document.
wishes-images-add = Add images
wishes-images-add-hint = JPEG, PNG or WebP files, 50 MB each at most. You can also paste a copied image (Ctrl + V). Each image is reduced before it is sent, without the date or the place of the photo. Voyager does not keep the original: keep it yourself.
wishes-images-uploads = Images being added
wishes-image-pasted = Pasted image
wishes-image-place = Image { $index } of { $count }
wishes-image-open = See larger: { $name }
wishes-image-not-loaded = Image not loaded
wishes-image-loading = Loading the image
wishes-image-previous = Previous
wishes-image-next = Next
wishes-image-caption = Caption
wishes-image-caption-hint = What it shows, also for screen readers. Leave it empty for none. 100 characters at most.
wishes-image-remove = Remove the image
wishes-image-refused-too-heavy = This file is larger than 50 MB.
wishes-image-refused-heic = This photo is in the HEIC format of the iPhone, which Voyager cannot read. To get it as a JPEG: on the iPhone, choose Settings, Camera, Formats, “Most Compatible” before you take it; or open it on your computer and save it as a JPEG.
wishes-image-refused-not-accepted = This file is not a JPEG, PNG or WebP image.
wishes-image-refused-unreadable = This image cannot be read: it is damaged, or its dimensions are far too large.

wishes-attachments = Attached files
wishes-attachments-intro = Five PDF files at most. The whole group will see them: add no identity document and no bank document. A PDF is kept as it is: it may contain the name of its author.
wishes-attachments-add = Attach PDF files
wishes-attachments-add-hint = PDF files, 10 MB each at most.
wishes-attachments-uploads = Files being added
wishes-attachment-size = PDF, { $size }
wishes-attachment-save = Save on my computer
wishes-attachment-saving = Saving “{ $name }”
wishes-attachment-saved = “{ $name }” is saved on your computer. Open it with your PDF reader.
wishes-attachment-not-saved = “{ $name }” was not saved.
wishes-attachment-not-saved-busy = Another file is already being saved.
wishes-attachment-not-saved-not-written = Windows could not write it there: check that there is room left and that a file of the same name is not open, or choose another folder.
wishes-attachment-name = Name
wishes-attachment-remove = Remove the file

wishes-written-by = { $author }, on { $date }
wishes-written-by-edited = { $author }, on { $date } (edited)
wishes-written-by-former-member = Former member

wishes-select-now = Select
wishes-select = Select the wish
wishes-select-title = Select “{ $text }”?
wishes-select-not-ready = This wish is not ready to be selected yet:
wishes-select-not-agreed = In agreement: { $agreeing } of { $members ->
    [one] { $members } member
   *[other] { $members } members
}, while it takes { $threshold }%.
wishes-select-without-kind = It is still “To classify”: its type is missing.
wishes-select-ready = Nothing is missing any more: it is ready to be selected.
wishes-select-keeps = The group may select it right now. It may come back to “To work on”.

wishes-reject = Reject the wish
wishes-reject-title = Reject “{ $text }”?
wishes-reject-must-have = This wish is a must-have for:
wishes-reject-agreed = In agreement: { $agreeing } of { $members ->
    [one] { $members } member
   *[other] { $members } members
}. That is enough to select this wish.
wishes-reject-keeps = It is better to talk about it first. The rejected wish stays on the board, and may come back.

wishes-attached-to = Attached to “{ $destination }”
wishes-move-to = Move to “{ $status }”
wishes-more = More
wishes-attach-to = Attach to “{ $destination }”
wishes-detach = Detach from its place

wishes-page = Wish “{ $text }”
wishes-page-back = Back to the board
wishes-page-identity = The wish
wishes-page-save = Saving the page
wishes-page-saving = Saving
wishes-page-saved = Saved: the whole group sees it.
wishes-page-saved-but-files = The rest is saved. At least one file is refused: the reason is next to it.
wishes-page-stop = Stop saving
wishes-page-interrupted = Saving stopped: what is left is not saved, and only you can see it.
wishes-page-unsaved = Some changes are not saved: only you see them.
wishes-page-partly-saved = Some of it is not saved: the reason is next to it. Correct it, then save again.
wishes-page-partly-dropped = Some of it was not saved: another member changed this wish in the meantime, and it no longer has a place there.
wishes-page-gone-unsaved = Another member deleted this wish: nothing can be saved here any more. Copy what you want to keep before you go back to the board.
wishes-page-leave-title = Save your changes to “{ $text }”?
wishes-page-leave-title-lost = Give up your changes to “{ $text }”?
wishes-page-leave-warning = What you changed is not saved. The group will not see it, and all of it will be lost if you give it up.
wishes-page-leave-give-up = Give up
wishes-page-leave-stay = Stay here
wishes-conflict = Changed by another member
wishes-conflict-changed = Another member changed the same thing in the meantime. Here is what the group sees now:
wishes-conflict-removed = Another member removed it in the meantime.
wishes-conflict-keep-mine = Keep mine
wishes-conflict-remove-anyway = Remove anyway
wishes-conflict-take-theirs = Take theirs
wishes-conflict-accept-removal = Accept the removal
wishes-item-to-remove = Will be removed when you save.
wishes-item-keep = Keep
wishes-item-gone = Another member removed what you were changing. You had written: { $text }
wishes-part-gone = Another member changed the type of the wish: what you were changing no longer belongs there. You had written:
wishes-item-forget = Forget it
wishes-file-preparing = Preparing
wishes-file-to-add = Will be added when you save.
wishes-file-give-up = Do not add
wishes-group = What the group says
wishes-group-at-once = An opinion, a question or a decision goes at once, without waiting for you to save.
wishes-timing = Period and duration
wishes-link-give-up = Do not add this link
wishes-link-correct-not = Do not correct

wishes-change-detaches-attached = Once it is no longer a place, this wish will lose the wishes attached to it. They stay on the board:
wishes-change-detaches-itself = Neither a place nor a wish to classify can be attached to a place: this wish will be detached.
wishes-change-removes-position = A wish of this type has no position: this one will lose its own.
wishes-change-removes-timing = Only a moment has a period and a duration: this wish will lose its own.

wishes-delete-title = Delete “{ $text }”?
wishes-delete-warning = This is final: this wish will disappear for the whole group.
wishes-delete-note = Its note will be deleted too.
wishes-delete-position = Its position will be deleted too.
wishes-delete-timing = Its period and duration will be deleted too.
wishes-delete-links = Its links will be deleted too.
wishes-delete-images = Its images will be deleted too.
wishes-delete-attachments = Its attached files will be deleted too.
wishes-delete-opinions = The opinions given on this wish will be deleted too.
wishes-delete-questions = Its questions and their answers will be deleted too.
wishes-delete-detaches-attached = The wishes attached to it stay on the board: they will only be detached.

wishes-refused-text-required = The text of the wish is required.
wishes-refused-text-too-long = The text of the wish is longer than 200 characters.
wishes-refused-note-too-long = The note is longer than 5,000 characters.
wishes-refused-not-a-destination = A wish can only be attached to a place, and the chosen wish is no longer one.
wishes-refused-cannot-be-attached = Neither a place nor a wish to classify can be attached to a place.
wishes-refused-wish-not-found = This wish no longer exists.
wishes-refused-destination-not-found = This place no longer exists: the wish stayed where it was.
wishes-refused-status-change-not-allowed = This wish can no longer go to this column: another member may have moved it.
wishes-refused-opinion-malformed = Choose an opinion.
wishes-refused-comment-required = Say on what condition.
wishes-refused-comment-too-long = The comment is longer than 200 characters.
wishes-refused-too-many-must-haves = You already have three must-haves in this trip. Change or withdraw one of these opinions first.
wishes-refused-question-required = The question is empty.
wishes-refused-question-too-long = The question is longer than 200 characters.
wishes-refused-answer-required = The answer is empty.
wishes-refused-answer-too-long = The answer is longer than 1,000 characters.
wishes-refused-conclusion-required = Write the agreed answer: a question is not closed without it.
wishes-refused-conclusion-too-long = The agreed answer is longer than 500 characters.
wishes-refused-not-being-worked-on = This wish is no longer “To work on”: another member may have moved it. Its questions can no longer change.
wishes-refused-question-closed = This question is closed: another member may have just closed it. Open it again to come back to it.
wishes-refused-question-answered = This question already has an answer: it can no longer be deleted, only closed.
wishes-refused-not-the-author = Only its author may correct or delete this text.
wishes-refused-question-not-found = This question no longer exists: its author may have deleted it.
wishes-refused-answer-not-found = This answer no longer exists.
wishes-refused-coordinates-required = Click on the map or paste coordinates, such as 47.5622, -2.8371.
wishes-refused-coordinates-malformed = These are not coordinates: write the latitude, a comma, then the longitude, in decimal degrees, such as 47.5622, -2.8371.
wishes-refused-coordinates-out-of-range = These coordinates do not exist: the latitude goes from -90 to 90 and the longitude from -180 to 180, such as 47.5622, -2.8371.
wishes-refused-cannot-have-position = Only a place, an activity or a lodging has a position: another member may have changed the type of this wish.
wishes-refused-year-out-of-range = The year is a whole number, from 2000 to 2100.
wishes-refused-days-out-of-range = The number of days is a whole number, from 1 to 365.
wishes-refused-cannot-have-timing = Only a moment has a period and a duration: another member may have changed the type of this wish.
wishes-refused-address-required = The address of the link is required.
wishes-refused-address-too-long = The address of the link is longer than 2,000 characters.
wishes-refused-address-malformed = This is not the full address of a web page: it starts with https:// or http://, and has no space.
wishes-refused-address-has-credentials = This address holds a user name or a password, which the whole group would see. Remove it.
wishes-refused-link-name-too-long = The name of the link is longer than 100 characters.
wishes-refused-too-many-links = This wish already has ten links. Remove one to add another.
wishes-refused-link-not-found = This link no longer exists: another member may have removed it.
wishes-refused-caption-too-long = The caption is longer than 100 characters.
wishes-refused-too-many-images = This wish already has ten images. Remove one to add another.
wishes-refused-no-room-left = There is no room left for the files of this trip. Remove images or attached files to add others.
wishes-refused-image-not-found = This image no longer exists: another member may have removed it.
wishes-refused-attachment-not-a-pdf = This file is not a PDF, whatever its name.
wishes-refused-attachment-too-large = This file is larger than 10 MB.
wishes-refused-attachment-name-required = The name of the attached file is required.
wishes-refused-attachment-name-too-long = The name of the attached file is longer than 100 characters.
wishes-refused-too-many-attachments = This wish already has five attached files. Remove one to add another.
wishes-refused-attachment-not-found = This file no longer exists: another member may have removed it.
wishes-refused-changed-meanwhile = Another member changed the same thing in the meantime. Nothing is overwritten, and what you wrote is still there.
wishes-refused-file-not-readable = This file can no longer be read: it may have been moved or changed. Choose it again.
