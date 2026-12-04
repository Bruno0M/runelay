import { describe, expect, test } from "bun:test";
import {
  hasRequiredArgs,
  jsDoc,
  namespaceDeclaration,
  schemaToType,
  toIdentifier,
} from "@/modules/gateway/utils/schema-to-typescript";

describe("toIdentifier", () => {
  test("keeps valid names and sanitizes the rest", () => {
    expect(toIdentifier("search_messages")).toBe("search_messages");
    expect(toIdentifier("list-items.v2")).toBe("list_items_v2");
    expect(toIdentifier("9lives")).toBe("_9lives");
    expect(toIdentifier("")).toBe("_");
  });
});

describe("schemaToType", () => {
  test("converts an object schema with docs, required keys and nested types", () => {
    const type = schemaToType({
      type: "object",
      required: ["query", "mode"],
      properties: {
        query: { type: "string", description: "What to look for */ here" },
        mode: { enum: ["fast", "deep"] },
        limit: { type: "integer" },
        tags: { type: "array", items: { type: "string" } },
        "x-trace": { type: ["string", "null"] },
        filter: { anyOf: [{ type: "boolean" }, { const: 1 }] },
        nested: { type: "object", properties: { ok: { oneOf: [{ type: "number" }] } } },
        loose: { type: "object" },
        odd: { type: "date" },
        ref: { $ref: "#/x" },
      },
    });
    expect(type).toBe(
      [
        "{",
        "  /** What to look for *\\/ here */",
        "  query: string;",
        '  mode: "fast" | "deep";',
        "  limit?: number;",
        "  tags?: Array<string>;",
        '  "x-trace"?: string | null;',
        "  filter?: boolean | 1;",
        "  nested?: {",
        "    ok?: number;",
        "  };",
        "  loose?: Record<string, unknown>;",
        "  odd?: unknown;",
        "  ref?: unknown;",
        "}",
      ].join("\n"),
    );
  });

  test("falls back for empty or invalid schemas", () => {
    expect(schemaToType(null)).toBe("unknown");
    expect(schemaToType({ enum: [] })).toBe("never");
    expect(schemaToType({ anyOf: [] })).toBe("unknown");
    expect(schemaToType({ type: "array" })).toBe("Array<unknown>");
  });

  test("reports required args and builds declarations", () => {
    expect(hasRequiredArgs({ required: ["a"] })).toBe(true);
    expect(hasRequiredArgs({ required: [] })).toBe(false);
    expect(hasRequiredArgs(undefined)).toBe(false);
    expect(jsDoc("  ", "  ")).toBe("");
    expect(namespaceDeclaration("gmail", ["  ping(): Result;"])).toBe("declare const gmail: {\n  ping(): Result;\n};");
  });
});
