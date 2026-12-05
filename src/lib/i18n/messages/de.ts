// The source messages: pt.ts must have exactly these keys (tsc checks it through `Messages`)
export const de = {
  locales: { de: "Deutsch", "pt-BR": "Português" },
  signIn: {
    title: "Anmelden",
    submit: "Mit Passkey anmelden",
    failed: "Anmeldung fehlgeschlagen. Bitte versuche es noch einmal.",
    toSignUp: "Neu hier? Registrieren",
  },
  signUp: {
    title: "Registrieren",
    name: "Name",
    email: "E-Mail",
    submit: "Mit Passkey registrieren",
    failed: "Registrierung fehlgeschlagen. Ist die E-Mail schon vergeben?",
    toSignIn: "Schon registriert? Anmelden",
  },
  nav: {
    home: "Start",
    profile: "Profil",
    music: "Musik",
    signOut: "Abmelden",
    signOutFailed: "Abmelden fehlgeschlagen. Du bist noch angemeldet.",
  },
  home: { greeting: "Hallo, {name}!" },
  profile: {
    title: "Profil",
    language: "Sprache",
    saveFailed: "Die Sprache konnte nicht gespeichert werden.",
    passkeys: "Passkeys",
    passkey: "Passkey",
    addedOn: "Hinzugefügt am {date}",
    addPasskey: "Passkey hinzufügen",
    delete: "Löschen",
    deletePasskey: "{name} löschen",
    lastPasskey: "Deinen letzten Passkey kannst du nicht löschen.",
    passkeyFailed: "Das hat nicht geklappt. Bitte versuche es noch einmal.",
  },
  music: {
    title: "Musik",
    views: "{count, plural, one {# Aufruf} other {# Aufrufe}}",
    playbackFailed:
      "Die Wiedergabe ist fehlgeschlagen. Lade die Seite neu, um es erneut zu versuchen.",
    unavailable:
      "Dieses Video lässt sich nicht abspielen: Es wurde entfernt, ist privat oder gesperrt.",
    upstream:
      "Invidious oder YouTube ist gerade nicht erreichbar. Das liegt nicht an deiner Verbindung; versuche es später erneut.",
    search: "Suchen",
    searchPlaceholder: "Suchbegriff oder YouTube-Link",
    searchEmpty: "Gib einen Suchbegriff ein oder füge einen YouTube-Link ein.",
    resultsFor: "Ergebnisse für „{query}“",
    searching: "Suche läuft …",
    noResults: "Keine Ergebnisse für diese Suche.",
    loadMore: "Mehr laden",
    loading: "Wird geladen …",
    videos: "Videos",
    noVideos: "Dieser Kanal hat noch keine Videos.",
    subscribers: "{count, plural, one {# Abonnent} other {# Abonnenten}}",
    skipped: "{kind} übersprungen",
    jumpBack: "Zurückspringen",
    kinds: {
      sponsor: "Sponsor",
      selfpromo: "Eigenwerbung",
      interaction: "Interaktionserinnerung",
      intro: "Intro",
      outro: "Outro",
    },
  },
  errors: {
    title: "Etwas ist schiefgelaufen",
    retry: "Erneut versuchen",
    notFound: "Seite nicht gefunden",
    toStart: "Zur Startseite",
  },
  update: { apply: "Aktualisieren" },
};

export type Messages = typeof de;
