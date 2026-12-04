import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { catalogMessages as ptBR } from "./i18n.pt-BR";

export const catalogMessages: MessagesShape<typeof ptBR> = {
  title: {
    catalog: "Catalog",
    installed: "Installed",
  },
  description: "Connect your accounts once. Every agent in the organization uses them.",
  search: "Search the catalog",
  add: "Add",
  customConnection: "Custom connection",
  importFromClient: "Import from another client",
  emptyQuery: "No connectors matching “{query}”",
  emptyCatalog: "Catalog is empty",
  emptyDescription: "Use Add and Custom connection to hook up any MCP or OpenAPI server.",
  finishLogin: "Finish sign-in",
  featured: {
    label: "Featured",
    connect: "Connect",
    conty: "Run your creator campaigns from your agent: briefs, invites, video approvals, coupons and sales.",
  },
  install: "Install {name}",
  options: "{name} options",
  open: "Open",
  reconnect: "Reconnect",
  addAccount: {
    action: "Add another account",
    title: "Another {name} account",
    description:
      "Creates a new connection with the name below and opens the sign-in. The current connection stays as it is.",
    label: "Connection name",
    submit: "Add and sign in",
    submitting: "Adding…",
  },
  remove: "Remove",
  removeTitle: "Remove {name}?",
  removeDescription: "Its tools disappear from every agent in the organization. This connection's sign-in is deleted.",
  retest: "Test installed connectors again",
  toasts: {
    retested: "Connectors tested again.",
    installed: "{name} installed.",
    tokenRejected: "{name} didn't accept the token.",
    alreadyConnected: "{name} is already connected.",
    removed: "{name} removed.",
  },
};
