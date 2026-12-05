const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

const PRIMITIVES: Record<string, string> = {
  string: "string",
  number: "number",
  integer: "number",
  boolean: "boolean",
  null: "null",
};

type Schema = Record<string, unknown>;

const isSchema = (value: unknown): value is Schema =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const toIdentifier = (name: string) => {
  const clean = name.replace(/[^A-Za-z0-9_$]/g, "_");
  return /^[0-9]/.test(clean) ? `_${clean}` : clean || "_";
};

const propertyKey = (name: string) => (IDENTIFIER.test(name) ? name : JSON.stringify(name));

export const jsDoc = (text: unknown, indent: string) => {
  const clean = typeof text === "string" ? text.replace(/\s+/g, " ").replaceAll("*/", "*\\/").trim() : "";
  return clean ? `${indent}/** ${clean} */\n` : "";
};

const objectType = (schema: Schema, indent: string): string => {
  const properties = isSchema(schema.properties) ? Object.entries(schema.properties) : [];
  if (properties.length === 0) return "Record<string, unknown>";
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);
  const inner = `${indent}  `;
  const lines = properties.map(
    ([name, property]) =>
      `${jsDoc(isSchema(property) ? property.description : undefined, inner)}${inner}${propertyKey(name)}${required.has(name) ? "" : "?"}: ${schemaToType(property, inner)};`,
  );
  return `{\n${lines.join("\n")}\n${indent}}`;
};

export const schemaToType = (schema: unknown, indent = ""): string => {
  if (!isSchema(schema)) return "unknown";
  if ("const" in schema) return JSON.stringify(schema.const) ?? "unknown";
  if (Array.isArray(schema.enum)) return schema.enum.map((value) => JSON.stringify(value)).join(" | ") || "never";
  const union = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(union)) return union.map((each) => schemaToType(each, indent)).join(" | ") || "unknown";
  const { type } = schema;
  if (Array.isArray(type)) return type.map((each) => schemaToType({ ...schema, type: each }, indent)).join(" | ");
  if (type === "array") return `Array<${schemaToType(schema.items, indent)}>`;
  if (type === "object" || isSchema(schema.properties)) return objectType(schema, indent);
  return (typeof type === "string" && PRIMITIVES[type]) || "unknown";
};

export const hasRequiredArgs = (schema: unknown) =>
  isSchema(schema) && Array.isArray(schema.required) && schema.required.length > 0;

export const namespaceDeclaration = (name: string, methods: string[]) =>
  `declare const ${name}: {\n${methods.join("\n")}\n};`;
