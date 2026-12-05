import type { Messages } from "./de";

// Brazilian Portuguese (pt-BR), informal "você"
export const pt: Messages = {
  locales: { de: "Deutsch", "pt-BR": "Português" },
  signIn: {
    title: "Entrar",
    submit: "Entrar com passkey",
    failed: "Não foi possível entrar. Tente de novo.",
    toSignUp: "Primeira vez aqui? Cadastre-se",
  },
  signUp: {
    title: "Cadastro",
    name: "Nome",
    email: "E-mail",
    submit: "Cadastrar com passkey",
    failed: "Não foi possível concluir o cadastro. Esse e-mail já está em uso?",
    toSignIn: "Já tem cadastro? Entrar",
  },
  nav: {
    home: "Início",
    profile: "Perfil",
    signOut: "Sair",
    signOutFailed: "Não foi possível sair. Você continua conectado.",
  },
  home: { greeting: "Oi, {name}!" },
  profile: {
    title: "Perfil",
    language: "Idioma",
    saveFailed: "Não foi possível salvar o idioma.",
    passkeys: "Passkeys",
    passkey: "Passkey",
    addedOn: "Adicionada em {date}",
    addPasskey: "Adicionar passkey",
    delete: "Excluir",
    deletePasskey: "Excluir {name}",
    lastPasskey: "Você não pode excluir sua última passkey.",
    passkeyFailed: "Não deu certo. Tente de novo.",
  },
  errors: {
    title: "Algo deu errado",
    retry: "Tentar de novo",
    notFound: "Página não encontrada",
    toStart: "Ir para o início",
  },
};
