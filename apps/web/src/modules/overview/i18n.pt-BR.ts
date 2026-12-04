export const overviewMessages = {
  header: {
    welcome: "Bem-vindo de volta, {name}",
    welcomeNew: "Bem-vindo, {name}",
    range: "Últimos {days} dias em {organization}.",
  },
  kinds: {
    connectors: "Conectores",
    skills: "Skills",
    memories: "Memórias",
    search: "Busca",
    context: "Contexto",
  },
  calls: {
    one: "{count} chamada",
    other: "{count} chamadas",
  },
  errors: {
    one: "{count} erro",
    other: "{count} erros",
  },
  callsWidget: {
    title: "Chamadas",
    days: "{days} dias",
    noPrevious: "Sem período anterior para comparar.",
    vsPrevious: "Em relação ao período anterior.",
    sparkline: "Chamadas por dia",
  },
  delta: {
    tooltip: "Em relação aos 30 dias anteriores",
  },
  errorRate: {
    title: "Taxa de erro",
    average: "{ms} ms em média",
    failed: {
      one: "{count} chamada falhou",
      other: "{count} chamadas falharam",
    },
    strip: "Erros por dia",
  },
  connections: {
    title: "Conexões",
    viewAll: "Ver todas",
    tools: "{count} tools",
    attention: "{count} pedem atenção",
  },
  daily: {
    title: "Atividade por dia",
    figure: "Chamadas por dia",
    barLabel: "{day}: {connectors} chamadas de conectores, {context} de contexto, {errors} erros",
  },
  usageByKind: {
    title: "Uso por tipo",
    gauge: "Chamadas por tipo",
    callsShare: "{calls} chamadas · {share}",
    callsUnit: "chamadas",
  },
  topConnectors: {
    title: "Top conectores",
    empty: "Nenhum conector foi chamado no período.",
  },
  topTools: {
    title: "Tools mais usadas",
    empty: "Nenhuma tool foi chamada no período.",
  },
  recentSkills: {
    title: "Skills recentes",
    reads: {
      one: "{count} leitura",
      other: "{count} leituras",
    },
    empty: "Nenhuma skill foi lida no período.",
  },
  recentMemories: {
    title: "Memórias recentes",
    accesses: {
      one: "{count} acesso",
      other: "{count} acessos",
    },
    empty: "Nenhuma memória foi usada no período.",
  },
  empty: {
    title: "Nenhuma chamada ainda",
    description: "Crie uma chave de API e conecte seu primeiro agente. As chamadas aparecem aqui.",
    action: "Criar chave de API",
    live: {
      one: "{agents} já está ligado. Peça algo a ele e as chamadas aparecem aqui.",
      other: "{agents} já estão ligados. Peça algo a eles e as chamadas aparecem aqui.",
    },
  },
};
