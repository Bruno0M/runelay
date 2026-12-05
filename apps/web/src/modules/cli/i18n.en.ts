import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { cliMessages as ptBR } from "./i18n.pt-BR";

export const cliMessages: MessagesShape<typeof ptBR> = {
  openLink: "Open the link that runelay login printed in the terminal.",
  authorize: {
    title: "Allow this computer",
    requestFrom: "Request from",
    checkCode: "Make sure it matches the code in the terminal",
    scope: "This computer will be able to use your accounts, memories and skills.",
    approve: "Authorize",
    cancel: "Cancel",
    cancelled: "CLI sign-in canceled.",
  },
  authorized: {
    title: "Done. You can close this tab and go back to Terminal.",
  },
  error: {
    title: "Couldn't authorize",
    fallback: "Run runelay login again in the terminal.",
  },
};
