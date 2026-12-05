// The source messages: pt.ts must have exactly these keys (tsc checks it through `Messages`)
export const de = {
  locales: { de: "Deutsch", "pt-PT": "Português" },
  signIn: {
    title: "Anmelden",
    email: "E-Mail",
    password: "Passwort",
    submit: "Anmelden",
    failed: "Anmeldung fehlgeschlagen. Bitte prüfe E-Mail und Passwort.",
  },
  nav: {
    home: "Start",
    profile: "Profil",
    signOut: "Abmelden",
    signOutFailed: "Abmelden fehlgeschlagen. Du bist noch angemeldet.",
  },
  home: { greeting: "Hallo, {name}!" },
  profile: {
    title: "Profil",
    language: "Sprache",
    saveFailed: "Die Sprache konnte nicht gespeichert werden.",
  },
  errors: {
    title: "Etwas ist schiefgelaufen",
    retry: "Erneut versuchen",
    notFound: "Seite nicht gefunden",
    toStart: "Zur Startseite",
  },
};

export type Messages = typeof de;
