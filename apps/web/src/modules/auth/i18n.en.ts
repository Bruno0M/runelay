import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { authMessages as ptBR } from "./i18n.pt-BR";

export const authMessages: MessagesShape<typeof ptBR> = {
  signin: {
    title: "Sign in",
    description: "Your connections live here, the same across every agent.",
    submit: "Sign in",
    switchPrompt: "First time?",
    switch: "Create account",
  },
  signup: {
    title: "Create account",
    description: "The first account becomes the owner of this runelay.",
    submit: "Create account",
    switchPrompt: "Already have an account?",
    switch: "Sign in",
  },
  setup: {
    title: "Set up this runelay",
    description: "Create the owner account. It manages this server's connections, memory and keys.",
    submit: "Create owner account",
    switchPrompt: "",
    switch: "",
  },
  fallbackError: "The server didn't respond. Try again in a moment.",
  fields: {
    name: "Name",
    email: "Email",
    setupToken: "Server access code",
    setupTokenHint: "Whoever installed runelay got this code at the end of the install. You can paste the whole link.",
    password: "Password",
    passwordHint: "At least 8 characters.",
  },
  serverErrors: {
    signupClosed: "Sign-ups are closed. Ask whoever runs this runelay for access.",
    setupTokenRequired: "To create the first account, paste the server access code shown at the end of the install.",
  },
};
