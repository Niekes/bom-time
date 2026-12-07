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
Becoming a **User** by giving a name and an email and creating a first
**Passkey**. Only possible while the owner has opened sign-up; closed by default.
_Avoid_: registration, invite, onboarding

**Passkey**:
The only way a **User** proves who they are. A **User** can hold several (one
per device or password manager) and always keeps at least one; losing all of
them locks the **User** out.
_Avoid_: password, credential, login

**Language**:
The language a user sees the app in: German or Brazilian Portuguese. Each user
picks their own; before sign-in the browser's language decides, and a new
**User** starts in the language they **signed up** in. Only the app's
own text is translated, never what users write.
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
The part of Bom Time for listening to YouTube videos without YouTube's ads,
with skip segments jumped over. It plays only the sound, never the picture; it
plays any video, not only music.
_Avoid_: YouTube (for our app), player (for the whole area), songs app

**Channel**:
A YouTube channel that publishes videos.
_Avoid_: creator, uploader

**Subscription**:
A user following a channel, so its new videos appear in that user's feed.
Each user has their own subscriptions.
_Avoid_: abo, follow

**Feed**:
The recent videos of a user's subscriptions, newest first.
_Avoid_: home, timeline

**Audio-only mode**:
Playing a video's sound without its picture, so it keeps playing with the phone locked or the
browser in the background. **Music** is always in it.
_Avoid_: background mode, podcast mode

**Now Playing**:
The phone's own display of what is playing, on the lock screen, in the control
center and in the Dynamic Island: the video's title, its **Channel** and its
thumbnail, with play, pause, previous and next, and seeking along its bar.
_Avoid_: lock-screen player, start screen (for this display; the home screen is where the app is installed)

**Speaker**:
Something else in the home, such as a HomePod or an Apple TV, that plays the
**Playing** video's sound in place of the phone. The user picks it in the
phone's control center, not in Bom Time.
_Avoid_: device (too general), cast, output, AirPlay (Apple's name for the technology)

**Start Screen**:
The picture the phone shows while the app installed on the home screen opens,
until the first page is there.
_Avoid_: splash, launch screen

**Saved Videos**:
The single videos a user keeps in their **Library**, each one either at its
top or in one **Folder**.
_Avoid_: watch later (its old name), liked songs, bookmarks, playlist

**Playlist**:
A list of videos someone made on YouTube. Bom Time plays it but never
changes it; it always shows the playlist as it is on YouTube now.
_Avoid_: list, queue, mix (for playlists in general)

**Saved Playlist**:
A **Playlist** a user keeps in their own collection to come back to. Each
user has their own; saving copies nothing, so the videos stay whatever the
playlist holds on YouTube.
It sits either at the top of the **Library** or in one **Folder**.
_Avoid_: favourite, bookmark, library (that is the whole collection)

**Album**:
A record's tracks as YouTube lists them. To Bom Time it is a **Playlist** like
any other: opened, saved and kept as **Local Copies** the same way.
_Avoid_: record, LP, release

**Playlist Search**:
A search that returns only **Playlists**. YouTube matches them by name and
description, not by the videos they hold, so most will contain what was
searched for, but not all. It can be started from the **Playing** video, using
its title as the search.
_Avoid_: playlist filter, find in playlists

**Search Suggestion**:
A search phrase YouTube proposes while a search is being typed; choosing one
runs it as the search, in **Playlist Search** too.
_Avoid_: autocomplete result, hint, prediction

**Library**:
Everything a user keeps in **Music**: their **Subscriptions**, **Folders**,
**Saved Playlists**, **Saved Videos** and history. Each user has their own.
In the tab bar it is labelled "Musik" ("Música"), but in conversation it is the **Library**.
_Avoid_: collection, my music, favourites

**Folder**:
A named place in a user's **Library** that holds **Saved Playlists**, **Saved
Videos** and other folders, nested as deep as the user likes. Each saved item
is in exactly one place. Deleting a folder unsaves nothing: what it held moves
up one level.
_Avoid_: directory, collection, playlist (a folder is not played as one)

**Playing**:
The one video a user is currently playing from **Music**. It keeps playing on
every page of the app and only stops when the user stops it, picks another
video or signs out.
_Avoid_: now playing (that is the phone's own display), current track, player, queue

**Mini Bar**:
The small bar floating above the tab bar on every page while something is **Playing**: what plays,
play or pause and next. A tap on it opens the **Playing View**.
_Avoid_: mini player, player

**Playing View**:
The large view of what is **Playing**, opened from the **Mini Bar**: the cover, the controls, the
list it plays from and what can be done with the video.
_Avoid_: full player, now playing, player, sheet (that is how it is drawn, not what it is)

**Autoplay**:
Going on to the next video by itself when one ends, but only while playing
from a list the user can see: a **Playlist**, **Saved Videos**, the **Feed** or
a **Channel**'s newest videos. It follows the order the list shows and stops
at its end; a single video, a search result or one from history just stops.
The **Feed** passes over videos the user already watched; **Saved Videos** and a
**Channel** do not. **Offline**, it goes through the phone's **Local Copies**
in the order they are listed. It keeps going in **Audio-only mode** with the phone locked.
_Avoid_: continuous play, recommendations

**Up Next**:
The next few videos **Autoplay** will play, shown on the **Playing** screen.
Only shown, never edited.
_Avoid_: queue, playlist

**Shuffle**:
Playing a **Playlist** in random order. On unless the user turns it off.
_Avoid_: random mode

**Progress**:
How far a user got in a video and when they last watched it. Watching resumes
from it, unless the user saw 95% or more: then the video counts as watched and
starts over. A user's progress entries, newest first, are their history.
**Offline**, the phone remembers it and hands it on once the network is back,
unless a newer one is already there.
_Avoid_: watch history and playback position (as separate things)

**Skip Segment**:
A part of a video that the SponsorBlock community marked as a sponsor,
self-promotion, interaction reminder, intro or outro, and that is skipped
automatically. Each user chooses which of these kinds are skipped. A **Local
Copy** keeps its segments, so they are skipped **Offline** too.
_Avoid_: ad (that is YouTube's own advertising), sponsor (for all kinds)

**Download**:
A video saved as a file on a user's device, with picture and sound or with sound only,
to play outside Bom Time. Bom Time keeps no copy. Either User may download.
_Avoid_: save (that is Saved Videos), offline mode, export

**Local Copy**:
A video kept inside Bom Time on one phone, with picture and sound or with sound only, so it
plays from the phone instead of streaming. It belongs to that phone, not to the **User**, and
stays until the **User** deletes it. Unlike a **Download**, it never leaves Bom Time.
_Avoid_: download, offline mode, cache, save

**Offline**:
Bom Time on a phone with no network. It then only plays that phone's **Local
Copies**, without asking anyone to sign in; everything else waits for the
network. It begins and ends on its own, never switched on by hand.
_Avoid_: offline mode, flight mode, airplane mode
