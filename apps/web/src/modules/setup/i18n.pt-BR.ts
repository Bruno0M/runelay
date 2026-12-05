export const setupMessages = {
  page: {
    title: "Configurar agentes",
    description: "Poucos passos para todos os seus agentes usarem as mesmas contas e o mesmo contexto.",
  },
  progress: "{completed} de {total}",
  skip: "Pular por enquanto",
  later: "Deixar para depois",
  openCatalog: "Abrir catálogo",
  copyClientConfig: "Copiar config do {client}",
  agentKey: {
    create: "Gerar chave do {client}",
    creating: "Gerando a chave do {client}…",
    onceNote: "Esta chave é só do {client} e aparece só agora. Dá para revogar a qualquer momento em",
  },
  sourcesConnected: {
    one: "Você já tem {count} conta conectada.",
    other: "Você já tem {count} contas conectadas.",
  },
  reloginPending: {
    one: "1 conta pede login de novo.",
    other: "{count} contas pedem login de novo.",
  },
  relogin: "Entrar de novo",
  agents: {
    commandLabel: "Cole no Terminal (Aplicativos › Utilitários › Terminal) e aperte Enter",
    copyCommand: "Copiar comando",
    commandCaption: "Instala o runelay, abre o navegador para você aprovar e liga seus agentes. Leva 1 minuto.",
    waiting: "Esperando seus agentes aparecerem…",
    waitingHint: "Abra o Claude Code ou o Cursor e mande qualquer mensagem.",
    using: "{agent} está usando o runelay",
    notYet: "{agent} ainda não",
    notYetHint: "Abra o {agent} e mande qualquer mensagem.",
    named: "o {agent}",
    cursorRules:
      "Opcional: cole a regra do runelay em Cursor → Settings → Rules → User Rules para ele usar as memórias sempre.",
    advanced: "Configurar à mão (avançado)",
  },
  done: {
    title: "Tudo pronto.",
    using: "Usando o runelay:",
    tryIt: 'Abra o {agent} e peça: "o que você sabe sobre mim?"',
    overview: "Ir para a visão geral",
  },
  steps: {
    desktop: {
      title: "Deixe o runelay sempre ligado",
      description:
        "Os agentes só acham o runelay com o app rodando. Com esta opção ele abre junto com o computador, e fechar a janela o deixa na bandeja em vez de encerrar.",
      doneSummary: "Abre com o computador.",
    },
    agents: {
      title: "Ligue seus agentes",
      description:
        "Um comando só: ele traz suas memórias, habilidades e contas e liga todos os agentes do computador ao runelay.",
      doneSummary: "Agentes usando o runelay.",
      live: {
        one: "{agents} está usando o runelay.",
        other: "{agents} estão usando o runelay.",
      },
      pending: {
        one: "{agents} entra quando você abrir ele.",
        other: "{agents} entram quando você abrir eles.",
      },
    },
    accounts: {
      title: "Conecte as contas que ainda faltam",
      description:
        "Comece pelas que pedem login de novo. O login fica guardado com segurança no runelay, nunca no agente.",
      doneSummary: "Contas em dia.",
    },
  },
  desktop: {
    retry: "Tentar de novo",
    retryLabel: "Tentar conectar os agentes de novo",
    openFile: "Abrir arquivo",
    openFileLabel: "Abrir o arquivo de instruções",
    signIn: "Entrar nas contas",
    noAgents:
      "Não encontramos nenhum agente conhecido neste computador. Acabou de instalar um? Clique de novo. Usa outro app? Ligue ele aqui embaixo.",
    pendingLogins: "Contas que pedem para você entrar de novo: {count}",
    imported: "Trouxe {memories} memórias e {skills} habilidades para o runelay.",
    state: {
      pending: "Em andamento",
      ok: "Pronto",
      warn: "Precisa de atenção",
    },
    steps: {
      preparing: "Preparando…",
      detect: "Procurando seus agentes…",
      migrate: "Trazendo memórias e habilidades…",
      connect: "Ligando os agentes ao runelay…",
      pull: "Atualizando as instruções dos agentes…",
      doctor: "Conferindo se ficou tudo certo…",
    },
    agent: {
      pending: "Conectando o {agent}…",
      ready: "{agent} agora usa o runelay",
      memoryReady: "{agent} agora guarda as memórias no runelay",
      notHooked: "Não consegui ligar o {agent} ao runelay",
      memoryOn: "{agent} ainda guarda memórias por conta própria",
      detail: {
        notRegistered: "O runelay ainda não está na config de MCP dele. Tente de novo.",
        memoryOn: "A memória própria dele continua ligada.",
        memoryManual: "Desligue a memória própria dele nas configurações do app.",
        memoryError: "Não consegui conferir a memória dele.",
      },
    },
    errors: {
      generic: "Algo deu errado. Tente de novo.",
      unsupported: "Esta versão do app não consegue conectar os agentes. Atualize o runelay.",
      missingKey: "Este computador ainda não tem uma chave para este servidor.",
      cliFailed: "Não consegui conferir os agentes deste computador.",
      unauthorized: "A chave deste computador não vale mais neste servidor.",
      rateLimited: "Muitas tentativas seguidas. Espere um minuto e tente de novo.",
      unreachable: "Não consegui falar com o servidor do runelay.",
      details: "Detalhes",
    },
    checks: {
      instructions:
        "Um arquivo de instruções manda o agente guardar memórias fora do runelay. Abra e apague essa linha.",
      skills: "Algumas habilidades ainda não chegaram ao runelay",
      leftoverMemories: "Algumas memórias antigas ficaram neste computador",
    },
    agents: {
      title: "Conectar meus agentes",
      description:
        "Um clique: o runelay acha os agentes instalados neste computador, traz as memórias e habilidades deles e passa a cuidar de tudo.",
      doneDescription: "Seus agentes já usam o runelay. Instalou um agente novo? Confira de novo.",
      action: "Conectar meus agentes",
      recheck: "Conferir de novo",
    },
    manual: {
      toggle: "Meu agente não aparece aqui",
      explain:
        "Qualquer app que aceite um servidor MCP funciona. Cole estes dois valores nas configurações de MCP dele.",
      serverUrl: "URL do servidor",
      copyUrl: "Copiar URL do servidor",
      name: "Nome do agente",
      defaultName: "outro agente",
      generate: "Gerar chave",
      generateLabel: "Gerar uma chave só para este agente",
      header: "Cabeçalho",
      copyHeader: "Copiar cabeçalho Authorization",
      onceNote: "A chave aparece só agora e é só deste agente. Dá para revogar a qualquer momento em",
      keysLink: "Chaves de API",
      json: "Ou cole esta config pronta",
      copyJson: "Copiar config JSON",
      guides: "Ver guias por agente",
    },
    accounts: {
      title: "Conectar minhas contas",
      description:
        "Linear, GitHub, Notion e o resto entram uma vez aqui e aparecem em todos os agentes. O login fica guardado com segurança no runelay.",
      afterMigrate: {
        one: "O passo 1 já trouxe {count} conta dos seus agentes. Conecte aqui as contas que ainda faltam.",
        other: "O passo 1 já trouxe {count} contas dos seus agentes. Conecte aqui as contas que ainda faltam.",
      },
      action: "Conectar minhas contas",
      actionMissing: "Conectar as que faltam",
      skip: "Deixar para depois",
    },
  },
  celebration: {
    dialogTitle: "Tudo pronto",
    supportAction: "Apoie o projeto",
  },
};
