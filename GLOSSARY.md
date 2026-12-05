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

**Update**:
A newer version of Bom Time that is ready to take over from the one running.
It replaces the running app without asking whenever that interrupts no one;
while a user is busy, the app offers it with a button instead.
_Avoid_: refresh, upgrade, release, new version

**Music**:
The part of Bom Time for watching YouTube videos without YouTube's ads, with
skip segments jumped over. Despite the name it plays any video, not only music.
_Avoid_: YouTube (for our app), player (for the whole area)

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
browser in the background.
_Avoid_: background mode, podcast mode

**Now Playing**:
The phone's own display of what is playing, on the lock screen, in the control
center and in the Dynamic Island: the video's title, its **Channel** and its
thumbnail, with play, pause and seeking.
_Avoid_: lock-screen player, start screen (for this display; the home screen is where the app is installed)

**Watch Later**:
A user's own list of videos saved to watch later.
_Avoid_: bookmarks, playlist

**Progress**:
How far a user got in a video and when they last watched it. Watching resumes
from it, unless the user saw 95% or more: then the video counts as watched and
starts over. A user's progress entries, newest first, are their history.
_Avoid_: watch history and playback position (as separate things)

**Skip Segment**:
A part of a video that the SponsorBlock community marked as a sponsor,
self-promotion, interaction reminder, intro or outro, and that is skipped
automatically. Each user chooses which of these kinds are skipped.
_Avoid_: ad (that is YouTube's own advertising), sponsor (for all kinds)
