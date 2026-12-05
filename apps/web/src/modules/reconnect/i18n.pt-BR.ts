export const reconnectMessages = {
  banner: {
    pending: {
      one: "1 conta pede login",
      other: "{count} contas pedem login",
    },
    hint: "Faça todos em sequência.",
  },
  row: {
    connected: "Conectada",
    waiting: "Aguardando o login na outra aba",
    next: "Próxima",
    skipped: "Pulada",
    queued: "Na fila",
  },
  queue: {
    remaining: {
      one: "Falta 1 login",
      other: "Faltam {count} logins",
    },
    title: "Logins",
    description: "Cada conta abre o login numa aba nova. Quando você volta, ela já aparece conectada.",
    connect: "Conectar {name}",
    connectAll: "Conectar todas",
    skip: "Pular",
  },
  progress: "{done} de {total}",
  done: {
    none: "Nenhum login pendente",
    almost: "Quase tudo conectado",
    all: "Tudo conectado",
    skipped: {
      one: "Uma conta ficou para depois. Ela aparece em Conectores quando você quiser.",
      other: "{count} contas ficaram para depois. Ela aparece em Conectores quando você quiser.",
    },
    ready: "Seus agentes já enxergam essas contas pelo runelay.",
    viewConnectors: "Ver conectores",
  },
};
