export const authMessages = {
  signin: {
    title: "Entrar",
    description: "Suas conexões ficam aqui, iguais em todos os agentes.",
    submit: "Entrar",
    switchPrompt: "Primeira vez?",
    switch: "Criar conta",
  },
  signup: {
    title: "Criar conta",
    description: "A primeira conta vira a dona deste runelay.",
    submit: "Criar conta",
    switchPrompt: "Já tem conta?",
    switch: "Entrar",
  },
  setup: {
    title: "Configurar este runelay",
    description: "Crie a conta dona. Ela administra conexões, memória e chaves deste servidor.",
    submit: "Criar conta dona",
    switchPrompt: "",
    switch: "",
  },
  fallbackError: "O servidor não respondeu. Tente de novo em instantes.",
  fields: {
    name: "Nome",
    email: "E-mail",
    setupToken: "Código de acesso do servidor",
    setupTokenHint: "Quem instalou o runelay recebeu este código no fim da instalação. Pode colar o link inteiro.",
    password: "Senha",
    passwordHint: "Pelo menos 8 caracteres.",
  },
  serverErrors: {
    signupClosed: "Os cadastros estão fechados. Peça acesso a quem administra este runelay.",
    setupTokenRequired:
      "Para criar a primeira conta, cole o código de acesso do servidor que apareceu no fim da instalação.",
  },
};
