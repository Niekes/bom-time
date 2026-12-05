# Glossary

The domain language of this project. Each term gets one canonical name, a
definition with no implementation details, and the words to avoid. Add terms
as they are resolved (the `domain-modeling` skill does this during
`/grill-with-docs`).

## Language

**User**:
One of the two people who use Bom Time. The owner is the admin, the other
user is a member. Nobody can sign up; both accounts are created up front.
_Avoid_: account (that is a sign-in method of a user), customer, member (for users in general)

**Language**:
The language a user sees the app in: German or European Portuguese. Each user
picks their own; before sign-in the browser's language decides. Only the app's
own text is translated, never what users write.
_Avoid_: locale (in conversation; fine in code), translation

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

**Watch Later**:
A user's own list of videos saved to watch later.
_Avoid_: bookmarks, playlist

**Progress**:
How far a user got in a video and when they last watched it. Watching resumes
from it; a user's progress entries, newest first, are their history.
_Avoid_: watch history and playback position (as separate things)

**Skip Segment**:
A part of a video that the SponsorBlock community marked as a sponsor,
self-promotion, interaction reminder, intro or outro, and that is skipped
automatically. Each user chooses which of these kinds are skipped.
_Avoid_: ad (that is YouTube's own advertising), sponsor (for all kinds)
