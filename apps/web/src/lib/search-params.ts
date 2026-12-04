export type RawSearch = Record<string, unknown>;

export const searchString = (value: unknown) =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : undefined;

export const searchBoolean = (value: unknown) => (typeof value === "boolean" ? value : undefined);

export const searchEnum = <const T extends readonly string[]>(values: T, value: unknown) =>
  values.find((candidate) => candidate === value) as T[number] | undefined;
