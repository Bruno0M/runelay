import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { secretsMessages as ptBR } from "./i18n.pt-BR";

export const secretsMessages: MessagesShape<typeof ptBR> = {
  title: "Secrets",
  description:
    "Values an agent needs in hand, like the login for a test environment. Encrypted on the server, kept out of search and the brief, and read only by the keys you allow, inside execute_write.",
  newSecret: "New secret",
  empty: "No secrets yet.",
  meta: "updated {updated}",
  keys: {
    none: "no key can read it",
    one: "{count} key can read it",
    other: "{count} keys can read it",
  },
  edit: "Edit",
  delete: "Delete",
  deleteTitle: "Delete {name}?",
  deleteDescription: "Agents that read this secret stop getting its value right away.",
  deleted: "{name} deleted.",
  form: {
    createTitle: "New secret",
    createDescription: "Once saved, the value is never shown again, not even to you.",
    editTitle: "Edit {name}",
    editDescription: "Leave the value empty to keep the current one.",
    name: "Name",
    nameHint: "The agent reads it with runelay.read_secret({ name }).",
    renameHint: "Agents that still use the old name stop finding it.",
    namePlaceholder: "staging-login",
    value: "Value",
    valueHint: "Write-only: it is never shown back.",
    newValue: "New value",
    keys: "Keys that can read it",
    keysHint: "Only these keys read the value, and each read shows up in the key's activity.",
    noKeys: "Create an API key first.",
    unnamedKey: "Unnamed",
    submit: "Save",
    created: "Secret created.",
    saved: "Secret saved.",
  },
};
