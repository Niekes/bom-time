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
    music: "Música",
    signOut: "Terminar sessão",
    signOutFailed: "Não foi possível terminar a sessão. Continuas com a sessão iniciada.",
  },
  home: { greeting: "Olá, {name}!" },
  profile: {
    title: "Perfil",
    language: "Idioma",
    saveFailed: "Não foi possível guardar o idioma.",
  },
  music: {
    title: "Música",
    views: "{count, plural, one {# visualização} other {# visualizações}}",
    playbackFailed: "A reprodução falhou. Recarrega a página para tentar novamente.",
    unavailable: "Não é possível reproduzir este vídeo: foi removido, é privado ou está bloqueado.",
    upstream:
      "O Invidious ou o YouTube não está acessível de momento. Não é da tua ligação; tenta novamente mais tarde.",
  },
  errors: {
    title: "Algo correu mal",
    retry: "Tentar novamente",
    notFound: "Página não encontrada",
    toStart: "Ir para o início",
  },
};
