import type { Messages } from "./de";

// European Portuguese (pt-PT), informal "tu" like the German "du"
export const pt: Messages = {
  locales: { de: "Deutsch", "pt-PT": "Português" },
  signIn: {
    title: "Iniciar sessão",
    email: "E-mail",
    password: "Palavra-passe",
    submit: "Iniciar sessão",
    failed: "Não foi possível iniciar sessão. Verifica o e-mail e a palavra-passe.",
  },
  nav: {
    home: "Início",
    profile: "Perfil",
    signOut: "Terminar sessão",
    signOutFailed: "Não foi possível terminar a sessão. Continuas com a sessão iniciada.",
  },
  home: { greeting: "Olá, {name}!" },
  profile: {
    title: "Perfil",
    language: "Idioma",
    saveFailed: "Não foi possível guardar o idioma.",
  },
  errors: {
    title: "Algo correu mal",
    retry: "Tentar novamente",
    notFound: "Página não encontrada",
    toStart: "Ir para o início",
  },
};
