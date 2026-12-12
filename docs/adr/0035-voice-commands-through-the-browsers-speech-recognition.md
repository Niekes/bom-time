# 0035 — Voice Commands through the browser's speech recognition

- Status: superseded: removed on 2026-12-12. iOS Safari 27.2 hears nothing after the first listening of a page ([WebKit bug 321436](https://bugs.webkit.org/show_bug.cgi?id=321436)); a fresh recognition per tap, hold-to-speak and a spoken cue first did not help. To try again: a native shell (Capacitor, SFSpeechRecognizer) or recording in the app with a self-hosted Whisper.
- Date: 2026-12-11

## Context

The owner wants to speak a **Voice Command** ("öffne das Granola-Rezept",
"bota Menos é Mais") into a floating mic and have the app open or play the
match, with a **Choice** when several fit. Both users are on iPhones, with the
app installed on the home screen, each in their own **Language**. The owner's
other projects offer two starting points: brooz routes typed English text with
phrase rules and an optional 380 MB local model; aicn has in-browser
speech-to-text (Parakeet, about 1.2 GB) and a tool-calling local LLM (Qwen3,
580 MB to 2.8 GB), but both refuse to run on phones. The Search and
lucid-search were removed shortly before ([0034](0034-the-search-scores-in-the-client-with-lucid-search.md)).

## Decision

- Speech becomes text through the browser's own speech recognition
  (`webkitSpeechRecognition`), in the user's **Language** (de-DE or pt-BR),
  with a fresh recognition on every tap: the installed app on the iPhone heard
  nothing from a reused one after the first Voice Command. annyang, the first
  driver, reuses one and was dropped for that.
- Phrase patterns decide the action, one small list per
  **Language**: open (öffne, zeig, geh zu / abre, abrir, mostra) or play
  (spiel / bota, toca, coloca). A sentence that fits no pattern counts as open,
  with the whole sentence as the term.
- lucid-search comes back to match the term, tolerating speech typos,
  against the user's **Library** **Songs**, **Saved Playlists**, the
  **Recipes**, the Language and Theme settings and the named pages.
- One clear match acts at once: a **Song** plays, everything else opens. Several open
  a **Choice** (Konsta Actions) with at most four and Cancel; none shows a
  toast with what was heard.
- The mic is hidden **Offline** and where the browser has no speech recognition.

## Consequences

- No download, key or cost, but the audio goes to Apple's (or Google's)
  speech service, and nothing works **Offline**.
- Loose phrasing ("mach was Entspanntes an") is not understood; only the
  listed verbs and a title.

## Considered Options

- **aicn's Parakeet and local agent**: private and Offline, but about 1.8 GB
  and refused on phones.
- **Audio to a hosted speech service through the server**: reliable in the
  installed app, but a new key, a cost per command and audio leaving the
  house. The fallback if the prototype fails.
- **A hosted LLM (Claude) for the intent**: understands loose phrasing, but a
  round trip, a key and a cost for three actions that phrase rules cover.
