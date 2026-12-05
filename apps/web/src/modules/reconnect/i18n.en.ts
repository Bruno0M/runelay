import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { reconnectMessages as ptBR } from "./i18n.pt-BR";

export const reconnectMessages: MessagesShape<typeof ptBR> = {
  banner: {
    pending: {
      one: "1 account needs sign-in",
      other: "{count} accounts need sign-in",
    },
    hint: "Do them all in one go.",
  },
  row: {
    connected: "Connected",
    waiting: "Waiting for sign-in in the other tab",
    next: "Next",
    skipped: "Skipped",
    queued: "Queued",
  },
  queue: {
    remaining: {
      one: "1 sign-in left",
      other: "{count} sign-ins left",
    },
    title: "Sign-ins",
    description: "Each account opens its sign-in in a new tab. When you come back, it already shows as connected.",
    connect: "Connect {name}",
    connectAll: "Connect all",
    skip: "Skip",
  },
  progress: "{done} of {total}",
  done: {
    none: "No pending sign-ins",
    almost: "Almost everything connected",
    all: "Everything connected",
    skipped: {
      one: "One account was left for later. It shows up in Connectors whenever you want.",
      other: "{count} accounts were left for later. They show up in Connectors whenever you want.",
    },
    ready: "Your agents already see these accounts through runelay.",
    viewConnectors: "View connectors",
  },
};
