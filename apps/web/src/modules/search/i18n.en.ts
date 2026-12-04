import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { searchMessages as ptBR } from "./i18n.pt-BR";

export const searchMessages: MessagesShape<typeof ptBR> = {
  title: "Search",
  description: "Memories, skills and tools",
  placeholder: "Search memories, skills and tools",
  hint: "Search memories, skills and tools across every connector.",
  empty: "Nothing found for “{term}”.",
  groups: {
    memories: "Memories",
    skills: "Skills",
    tools: "Tools",
  },
};
