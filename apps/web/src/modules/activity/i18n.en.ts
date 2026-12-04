import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { activityMessages as ptBR } from "./i18n.pt-BR";

export const activityMessages: MessagesShape<typeof ptBR> = {
  title: "Activity",
  description: "Every call your agents made through runelay, live.",
  live: "Live",
  stats: {
    calls: "Calls",
    callsMeta: "7 days",
    errors: "Error rate",
    errorsCaption: "{count} failed",
    latency: "Average time",
    latencyCaption: "per call",
    agents: "Agents",
    agentsCaption: "active keys",
  },
  filters: {
    agent: "Agent",
    allAgents: "All agents",
    connector: "Connector",
    allConnectors: "All connectors",
    status: "Status",
    all: "All",
    ok: "Success",
    error: "Error",
    search: "Search tool or connector",
    clear: "Clear filters",
    noAgent: "No key",
  },
  list: {
    total: {
      one: "{count} call",
      other: "{count} calls",
    },
    emptyTitle: "No calls yet",
    emptyDescription: "When an agent uses a tool through runelay, it shows up here right away.",
    emptyFilteredTitle: "Nothing with these filters",
    emptyFilteredDescription: "Try another agent, connector or status.",
    failed: "Failed",
  },
};
