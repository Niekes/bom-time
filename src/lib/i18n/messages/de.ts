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
  errors: {
    title: "Etwas ist schiefgelaufen",
    retry: "Erneut versuchen",
    notFound: "Seite nicht gefunden",
    toStart: "Zur Startseite",
  },
};

export type Messages = typeof de;
