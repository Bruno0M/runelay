export type RawSearch = Record<string, unknown>;

export const searchString = (value: unknown) =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : undefined;

export const searchBoolean = (value: unknown) => (typeof value === "boolean" ? value : undefined);

export const searchEnum = <const T extends readonly string[]>(values: T, value: unknown) =>
  values.find((candidate) => candidate === value) as T[number] | undefined;

type SearchOutput<T> = { [K in keyof T as undefined extends T[K] ? K : never]?: T[K] } & {
  [K in keyof T as undefined extends T[K] ? never : K]: T[K];
};

export const searchValidator = <T>(parse: (search: RawSearch) => T): ((search: RawSearch) => SearchOutput<T>) =>
  parse as (search: RawSearch) => SearchOutput<T>;
