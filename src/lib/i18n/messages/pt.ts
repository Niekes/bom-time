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
    music: "Música",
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
  music: {
    title: "Música",
    views: "{count, plural, one {# visualização} other {# visualizações}}",
    playbackFailed: "A reprodução falhou. Recarregue a página para tentar de novo.",
    unavailable:
      "Não é possível reproduzir este vídeo: ele foi removido, é privado ou está bloqueado.",
    upstream:
      "O Invidious ou o YouTube está fora do ar no momento. Não é problema da sua conexão; tente de novo mais tarde.",
    search: "Pesquisar",
    searchPlaceholder: "Termo de pesquisa ou link do YouTube",
    searchEmpty: "Digite um termo de pesquisa ou cole um link do YouTube.",
    resultsFor: "Resultados para “{query}”",
    searching: "Pesquisando…",
    noResults: "Nenhum resultado para esta pesquisa.",
    loadMore: "Carregar mais",
    subscribers: "{count, plural, one {# inscrito} other {# inscritos}}",
    skipped: "Pulado: {kind}",
    jumpBack: "Voltar",
    kinds: {
      sponsor: "Patrocínio",
      selfpromo: "Autopromoção",
      interaction: "Lembrete de interação",
      intro: "Introdução",
      outro: "Encerramento",
    },
  },
  errors: {
    title: "Algo deu errado",
    retry: "Tentar de novo",
    notFound: "Página não encontrada",
    toStart: "Ir para o início",
  },
  update: { apply: "Atualizar" },
};
