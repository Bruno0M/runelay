import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { onboardingMessages as ptBR } from "./i18n.pt-BR";

export const onboardingMessages: MessagesShape<typeof ptBR> = {
  title: "Getting started",
  nextStep: "Next step: {step}.",
  continue: "Continue",
  dismiss: "Dismiss",
};
