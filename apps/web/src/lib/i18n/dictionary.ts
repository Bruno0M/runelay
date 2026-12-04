import type { dictionary } from "./dictionary.pt-BR";
import type { Locale } from "./locale";

export type Dictionary = typeof dictionary;

const LOADERS: Record<Locale, () => Promise<{ dictionary: Dictionary }>> = {
  "pt-BR": () => import("./dictionary.pt-BR"),
  en: () => import("./dictionary.en"),
};

export const DICTIONARIES: Partial<Record<Locale, Dictionary>> = {};

export const loadDictionary = async (locale: Locale) => {
  DICTIONARIES[locale] ??= (await LOADERS[locale]()).dictionary;
};
