import { describe, expect, test } from "bun:test";
import { newRefBudget, resolveRefs } from "@/modules/connectors/utils/resolve-refs";

describe("resolveRefs", () => {
  test("returns primitives and null untouched", () => {
    expect(resolveRefs(3, {})).toBe(3);
    expect(resolveRefs("text", {})).toBe("text");
    expect(resolveRefs(null, {})).toBeNull();
    expect(resolveRefs(undefined, {})).toBeUndefined();
  });

  test("resolves local refs inside arrays and nested objects", () => {
    const root = { defs: { name: { type: "string" }, "a/b": { type: "number" }, "c~d": { type: "boolean" } } };
    const node = {
      list: [{ $ref: "#/defs/name" }, 1],
      nested: { slash: { $ref: "#/defs/a~1b" }, tilde: { $ref: "#/defs/c~0d" } },
    };
    expect(resolveRefs<unknown>(node, root)).toEqual({
      list: [{ type: "string" }, 1],
      nested: { slash: { type: "number" }, tilde: { type: "boolean" } },
    });
  });

  test("keeps external refs and resolves missing pointers to undefined", () => {
    expect(resolveRefs({ $ref: "other.json#/x" }, {})).toEqual({ $ref: "other.json#/x" });
    expect(resolveRefs({ $ref: "#/missing/deep" }, {})).toBeUndefined();
  });

  test("breaks reference cycles with an empty object", () => {
    const root = { defs: { node: { type: "object", properties: { child: { $ref: "#/defs/node" } } } } };
    expect(resolveRefs<unknown>({ $ref: "#/defs/node" }, root)).toEqual({
      type: "object",
      properties: { child: {} },
    });
  });
});

test("stops a spec that expands $ref exponentially", () => {
  const schemas: Record<string, unknown> = { L40: { type: "string" } };
  for (let level = 39; level >= 0; level -= 1) {
    schemas[`L${level}`] = { properties: { a: { $ref: `#/s/L${level + 1}` }, b: { $ref: `#/s/L${level + 1}` } } };
  }
  expect(() => resolveRefs({ $ref: "#/s/L0" }, { s: schemas })).toThrow("$ref");
});

test("a shared parent budget caps the total across separate budgets", () => {
  const parent = newRefBudget(5);
  const node = { a: 1, b: 2 };
  resolveRefs(node, {}, newRefBudget(100, parent));
  expect(() => resolveRefs(node, {}, newRefBudget(100, parent))).toThrow("$ref");
});
