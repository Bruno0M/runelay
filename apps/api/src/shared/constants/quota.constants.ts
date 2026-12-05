export const QUOTA_MESSAGES = {
  memories: (max: number) => `A organização chegou ao limite de ${max} memórias.`,
  skillFiles: (max: number) => `A organização chegou ao limite de ${max} arquivos de habilidade.`,
  importItems: (max: number) => `Uma importação aceita no máximo ${max} itens.`,
} as const;
