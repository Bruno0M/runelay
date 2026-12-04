import { ERROR_CATALOG } from "@runelay/shared";
import { ApiError } from "@/lib/api-client";
import { DICTIONARIES } from "./dictionary";
import { getLocale } from "./locale";
import { errorMessages as ptErrors } from "./messages/errors.pt-BR";

const SECTIONS = ["known", "validation"] as const;

const activeErrors = () => DICTIONARIES[getLocale()]?.errors ?? ptErrors;

export const translateMessage = (message: string) => {
  const target = activeErrors();
  for (const section of SECTIONS) {
    const entry = Object.entries(ptErrors[section]).find(([, text]) => text === message);
    if (entry) return (target[section] as Record<string, string>)[entry[0]] ?? message;
  }
  return message;
};

export const translateError = (error: unknown, fallback?: string) => {
  if (error instanceof ApiError && error.message === ERROR_CATALOG[error.code].message) {
    return activeErrors().codes[error.code];
  }
  if (error instanceof Error && error.message) return translateMessage(error.message);
  return fallback ?? activeErrors().codes.INTERNAL;
};
