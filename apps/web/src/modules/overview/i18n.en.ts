import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { overviewMessages as ptBR } from "./i18n.pt-BR";

export const overviewMessages: MessagesShape<typeof ptBR> = {
  header: {
    welcome: "Welcome back, {name}",
    welcomeNew: "Welcome, {name}",
    range: "Last {days} days in {organization}.",
  },
  kinds: {
    connectors: "Connectors",
    skills: "Skills",
    memories: "Memories",
    search: "Search",
    context: "Context",
  },
  calls: {
    one: "{count} call",
    other: "{count} calls",
  },
  errors: {
    one: "{count} error",
    other: "{count} errors",
  },
  callsWidget: {
    title: "Calls",
    days: "{days} days",
    noPrevious: "No previous period to compare.",
    vsPrevious: "Compared with the previous period.",
    sparkline: "Calls per day",
  },
  delta: {
    tooltip: "Compared with the previous 30 days",
  },
  errorRate: {
    title: "Error rate",
    average: "{ms} ms on average",
    failed: {
      one: "{count} call failed",
      other: "{count} calls failed",
    },
    strip: "Errors per day",
  },
  connections: {
    title: "Connections",
    viewAll: "View all",
    tools: "{count} tools",
    attention: "{count} need attention",
  },
  daily: {
    title: "Daily activity",
    figure: "Calls per day",
    barLabel: "{day}: {connectors} connector calls, {context} context, {errors} errors",
  },
  usageByKind: {
    title: "Usage by type",
    gauge: "Calls by type",
    callsShare: "{calls} calls · {share}",
    callsUnit: "calls",
  },
  topConnectors: {
    title: "Top connectors",
    empty: "No connector was called in this period.",
  },
  topTools: {
    title: "Most used tools",
    empty: "No tool was called in this period.",
  },
  recentSkills: {
    title: "Recent skills",
    reads: {
      one: "{count} read",
      other: "{count} reads",
    },
    empty: "No skill was read in this period.",
  },
  recentMemories: {
    title: "Recent memories",
    accesses: {
      one: "{count} access",
      other: "{count} accesses",
    },
    empty: "No memory was used in this period.",
  },
  empty: {
    title: "No calls yet",
    description: "Create an API key and connect your first agent. Calls show up here.",
    action: "Create API key",
    live: {
      one: "{agents} is already connected. Ask it something and calls will show up here.",
      other: "{agents} are already connected. Ask them something and calls will show up here.",
    },
  },
};
