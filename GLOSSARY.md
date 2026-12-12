# Glossary

The domain language of this project. Each term gets one canonical name, a
definition with no implementation details, and the words to avoid. Add terms
as they are resolved (the `domain-modeling` skill does this during
`/grill-with-docs`).

## Language

**User**:
One of the two people who use Bom Time. The first **User** to **sign up** is
the admin, every later one is a member.
_Avoid_: account (that is a sign-in method of a user), customer, member (for users in general)

**Sign-up**:
Becoming a **User** by giving a name and an email on the household's own
domain and creating a first **Passkey**. Only possible while the owner has
opened sign-up; closed by default.
_Avoid_: registration, invite, onboarding

**Passkey**:
The usual way a **User** proves who they are. A **User** can hold several (one
per device or password manager) and always keeps at least one. A device that
cannot hold one, or a **User** who lost all of them, uses **Email Sign-in**.
_Avoid_: password, credential, login

**Email Sign-in**:
The second way a **User** proves who they are: a one-time code, valid for a few
minutes, sent to their email on the household's own domain. It only signs in
an existing **User**, never makes a new one.
_Avoid_: magic link, OTP, password, login code

**Language**:
The language a user sees the app in: German or Brazilian Portuguese. Each user
picks their own; before sign-in the browser's language decides, and a new
**User** starts in the language they **signed up** in. Only the app's
own text is translated, never what users write; the one exception is a
**Recipe**, which has a German and a Portuguese version.
_Avoid_: locale (in conversation; fine in code), translation

**Theme**:
Whether a user sees the app light or dark: System (follows the device), Light
or Dark. Each user picks their own and it follows them to every device; a new
**User** starts on System, and before sign-in the device's last choice applies.
_Avoid_: appearance (in conversation; fine as the UI label), dark mode, color scheme

**Update**:
A newer version of Bom Time that is ready to take over from the one running.
It replaces the running app without asking whenever that interrupts no one;
while a user is busy, the app offers it with a button instead.
_Avoid_: refresh, upgrade, release, new version

**Build**:
One deploy of Bom Time, named by the commit it was made from and when it was
made. The page you're on, the server and the phone's offline support can each
run a different Build until an **Update** brings them together.
_Avoid_: version (in conversation; fine as the UI label), release, deployment

**Music**:
The part of Bom Time for listening to **Songs** without YouTube's ads,
with skip segments jumped over. It plays only the sound, never the picture.
_Avoid_: YouTube (for our app), player (for the whole area), songs app

**Song**:
One thing **Music** plays: a YouTube video heard as sound only, whatever it
holds; a talk played in **Music** is a **Song** too. Seeing a video's picture is
not part of **Music**.
_Avoid_: video (inside Music; fine in code), track

**Channel**:
A YouTube channel that publishes videos. Users play its newest as **Songs** but
never follow it: there are no subscriptions and no feed.
_Avoid_: creator, uploader, subscription, abo

**Audio-only mode**:
Playing a video's sound without its picture, so it keeps playing with the phone locked or the
browser in the background. **Music** is always in it.
_Avoid_: background mode, podcast mode

**Now Playing**:
The phone's own display of what is playing, on the lock screen, in the control
center and in the Dynamic Island: the **Song**'s title, its **Channel** and its
thumbnail, with play, pause, previous and next, and seeking along its bar.
_Avoid_: lock-screen player, start screen (for this display; the home screen is where the app is installed)

**Speaker**:
Something else in the home, such as a HomePod or an Apple TV, that plays the
**Playing** **Song** in place of the phone. The user picks it in the
phone's control center, not in Bom Time.
_Avoid_: device (too general), cast, output, AirPlay (Apple's name for the technology)

**Start Screen**:
The picture the phone shows while the app installed on the home screen opens,
until the first page is there.
_Avoid_: splash, launch screen

**Favourite**:
A single **Song** a user marks with the heart while it is **Playing**, and
unmarks the same way. A user's favourites, newest first, are played like a
**Playlist** and kept as **Local Copies** the same way.
_Avoid_: saved videos and watch later (its old names), liked songs, bookmarks

**Playlist**:
A list of videos someone made on YouTube. Bom Time plays it but never
changes it; it always shows the playlist as it is on YouTube now.
_Avoid_: list, queue, mix (for playlists in general)

**Saved Playlist**:
A **Playlist** a user keeps in their own collection to come back to. Each
user has their own; saving copies nothing, so the videos stay whatever the
playlist holds on YouTube. It is saved and un-saved on the **Playlist** itself,
even one that no longer loads; the **Library** only lists it.
_Avoid_: favourite (that is a single **Song**), bookmark, library (that is the whole collection)

**Album**:
A record's tracks as YouTube lists them. To Bom Time it is a **Playlist** like
any other: opened, saved and kept as **Local Copies** the same way.
_Avoid_: record, LP, release

**Voice Command**:
One spoken sentence that opens or plays something in Bom Time: a **Song**, a
**Saved Playlist**, a **Recipe**, a setting or a page. It is spoken in the
user's **Language** and works only while not **Offline**. When it matches
nothing it says so; when it matches several, a **Choice** asks.
_Avoid_: decision model, assistant, Siri, speech command

**Choice**:
The sheet that asks which one was meant when a **Voice Command** matches
several things, showing what was heard, at most four of them and a way out.
_Avoid_: overlay, popup, dialog

**YouTube Search**:
A search on YouTube for **Songs** and **Playlists** that are not in the
**Library** yet. YouTube decides what matches and in which order.
_Avoid_: music search, find

**Playlist Search**:
A **YouTube Search** that returns only **Playlists**. YouTube matches them by name and
description, not by the videos they hold, so most will contain what was
searched for, but not all. It can be started from the **Playing** **Song**, using
its title as the search.
_Avoid_: playlist filter, find in playlists

**Search Suggestion**:
A search phrase YouTube proposes while a **YouTube Search** is being typed; choosing one
runs it as the search, in **Playlist Search** too.
_Avoid_: autocomplete result, hint, prediction

**Library**:
Everything a user keeps in **Music**: their **Saved Playlists**,
**Favourites** and history, in one flat list with no folders. Each user has their own.
It opens on the **Favourites**, then the **Saved Playlists**. In the tab bar it is
labelled "Musik" ("Música"), but in conversation it is the **Library**.
_Avoid_: collection, my music, favourites

**Playing**:
The one **Song** a user is currently playing from **Music**. It keeps playing on
every page of the app and only stops when the user stops it, picks another
**Song** or signs out.
_Avoid_: now playing (that is the phone's own display), current track, player, queue

**Mini Bar**:
The small bar floating above the tab bar on every page while something is **Playing**: what plays,
play or pause and next. A tap on it opens the **Playing View**.
_Avoid_: mini player, player

**Playing View**:
The large view of what is **Playing**, opened from the **Mini Bar**: the cover, the controls, the
list it plays from and what can be done with the **Song**.
_Avoid_: full player, now playing, player, track detail view, sheet (that is how it is drawn, not what it is)

**Cover**:
The picture of what is **Playing**, shown in the **Playing View**, the
**Mini Bar** and **Now Playing**: the video's YouTube thumbnail, cropped to the
shape the Playing View and the Mini Bar give it. Lists show the thumbnail uncropped.
_Avoid_: album cover (an **Album** is a **Playlist**), artwork, art

**Autoplay**:
Going on to the next **Song** by itself when one ends, but only while playing
from a list the user can see: a **Playlist**, the **Favourites** or a
**Channel**'s newest **Songs**. It follows the order the list shows and stops
at its end; a single **Song**, a search result or one from history just stops.
**Offline**, it goes through the phone's **Local Copies**
in the order they are listed. It keeps going in **Audio-only mode** with the phone locked.
_Avoid_: continuous play, recommendations

**Start Time**:
How long it takes from a **Song** becoming **Playing**, by a tap or by **Autoplay**
going on to the next one, until its sound is heard. A **Song** is heard only once
its whole sound is on the phone, so a long one waits longer. The first play of a
**Song** waits longer than playing it again soon after; a **Local Copy** or a
**Pre-load** waits for no network.
_Avoid_: loading time, buffering, latency (each names only part of the wait)

**Up Next**:
The **Songs** **Autoplay** will play after the **Playing** one: the rest of the list
the **Playing View** shows, in the order they will play. Only shown, never edited.
_Avoid_: queue, playlist

**Pre-load**:
Getting the first **Up Next** **Song**'s whole sound onto the phone while the
**Playing** one plays, so it starts at once and cannot break off. The phone does
not keep it, unlike a **Local Copy**: a **Song** that leaves **Up Next** without
being played loses it, and so does closing the app.
_Avoid_: pre-buffer, prefetch, buffering, cache, download

**Shuffle**:
Playing a **Playlist** or the **Favourites** in random order. On unless the user turns it off.
The **Playing View** lists the **Songs** in that order; picking one there plays it without
changing the order, while switching **Shuffle** makes a new one.
_Avoid_: random mode

**Progress**:
How far a user got in a **Song** and when they last heard it. It only records:
every **Song** starts from the beginning, however it was picked, online or
**Offline**. A user's progress entries, newest first, are their history.
**Offline**, the phone remembers it and hands it on once the network is back,
unless a newer one is already there.
_Avoid_: watch history and playback position (as separate things)

**Skip Segment**:
A part of a **Song** that the SponsorBlock community marked as a sponsor,
self-promotion, interaction reminder, intro or outro, and that is skipped
automatically. Each user chooses which of these kinds are skipped. A **Local
Copy** keeps its segments, so they are skipped **Offline** too.
_Avoid_: ad (that is YouTube's own advertising), sponsor (for all kinds)

**Local Copy**:
A **Song** kept inside Bom Time on one phone, so it plays from the phone
instead of streaming. Only a whole **Playlist** or the **Favourites** are kept,
never a single **Song**. A **Song** in the list twice is kept once; one YouTube no
longer serves is counted as unavailable, and the list is kept once every other
**Song** is. It belongs to that phone, not to the **User**, and stays until the
**User** deletes it or it leaves every **Kept List** that holds it. It
never leaves Bom Time: there is no file to save outside the app.
_Avoid_: download (in conversation; fine as the UI label), offline mode, cache, save

**Kept List**:
A **Playlist** or the **Favourites** that one phone keeps as **Local Copies**,
following the list as it is now: a **Song** that joins it is copied, one that
leaves it is deleted unless another **Kept List** still holds it. The phone
catches up each time the app opens or comes back to the front with a network,
and at once when the user marks or unmarks a **Favourite**. A list whose **Songs**
are all on the phone already becomes a **Kept List** when it is next opened.
Only a list the phone could read changes its copies: one it cannot read keeps
them as they are. The **User** deletes its copies only with the whole list,
or with every list at once, never one by one. Kept **Favourites** are those of
the **User** who kept them, and follow only while that **User** is signed in.
It belongs to the phone, not to the **User**, and stays until the **User** stops
keeping it, un-saves the **Saved Playlist** on that phone, or deletes everything
from the phone; each deletes its copies that no other **Kept List** holds. Only
a **Kept List** shows that its copies are on their way, or why some stopped
short; a list that merely shares **Songs** with one shows neither. Lists kept one
after another are copied in that order, and a **Song** they share is copied once.
_Avoid_: synced playlist, offline playlist, download

**Offline**:
Bom Time on a phone with no network. It then only plays that phone's **Local
Copies**, without asking anyone to sign in; everything else waits for the
network. It begins and ends on its own, never switched on by hand.
_Avoid_: offline mode, flight mode, airplane mode

**Home**:
The page the app opens on: its **Tiles**, the **Weather** and below it the
**Photo of the Day**. The **Favourites** and the history
live in the **Library**, not here. In the tab bar it is
labelled "Start" ("Início").
_Avoid_: dashboard, start page, overview

**Weather**:
The conditions where the phone is: place, temperature and **Sky**, in the user's
**Language**. When it was last read is shown on **Profile**, not on **Home**.
It is read whenever **Home** is shown, or the app comes back to it, and the
last one is ten minutes old. When no new one can be read, the last one still
shows while it is under six hours old. The phone keeps the last one, but not
where it was; it is shown only while not **Offline**.
_Avoid_: weather widget, live weather

**Forecast**:
The expected **Sky** and the highest and lowest temperature for each of five days,
today and the next four, at the place of the **Weather**. Read together with it,
and as often.
_Avoid_: outlook, prediction, weather (for the days ahead)

**Sky**:
The kind of weather in a word: clear, clouds, fog, drizzle, rain, snow or
thunderstorm. It is told in the user's **Language**, in the app's own words, never
the weather service's, so it follows a change of **Language** at once. The
**Weather** and the **Forecast** name the same skies; rarer ones (haze, smoke,
dust) count as fog.
_Avoid_: description, condition

**Tile**:
One block on **Home**, such as the **Weather** or the **Photo of the Day**, under
its name. Tiles have no shape in common: the **Weather**'s is as tall as what it
shows, the **Photo of the Day**'s a little wider than tall (4:3), whether it
shows its photo, is still loading or shows a notice.
_Avoid_: widget, card, panel

**Photo Album**:
The one album in Immich, the photo library at home, that the **Photo of the Day**
is drawn from; it may hold either **User**'s photos. Only photos count: no
videos, and none deleted or locked away. Archived ones count.
_Avoid_: favourites, favourite photo, gallery

**Photo of the Day**:
One photo from the **Photo Album**, picked at random, each equally likely. It is
the same for both all day and only gives way if it leaves the **Photo Album**,
noticed the next time **Home** is shown after that; the day changes at midnight
in Lisbon. It is shown whole, never cropped, with where and when it was taken
when that is known. A photo may come again on a later day. It is shown only
while not **Offline**.
_Avoid_: image of the day, daily photo, wallpaper

**Recipe**:
A dish the household cooks, with its **Ingredients**, its **Preparation** and
at most one **Recipe Picture**. Recipes belong to both **Users** together,
not to one of them. Each has a German and a Portuguese version and is shown in
the reader's **Language**; a version that is missing falls back to the other.
_Avoid_: Rezept (in code), dish, meal, cookbook (for a single recipe)

**Ingredients**:
What goes into a **Recipe**, one line per ingredient, written as the cook
would say it, amount, alternatives and all ("125 g Honig (alternativ
Ahornsirup)"). Never split into amount, unit and name.
_Avoid_: Zutaten (in code), shopping list, components

**Preparation**:
How a **Recipe** is made, as running text.
_Avoid_: Zubereitung (in code), steps, instructions, method

**Recipe Picture**:
A photo of the dish, taken from the household's Immich photo library. Bom
Time only shows it and never copies it into the app.
_Avoid_: image, thumbnail, cover (that is **Music**'s)
