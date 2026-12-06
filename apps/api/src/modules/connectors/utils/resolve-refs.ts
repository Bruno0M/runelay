import { MAX_REF_NODES } from "@/modules/sources/constants/network.constants";

interface RefBudget {
  left: number;
  parent?: RefBudget;
}

export const newRefBudget = (nodes = MAX_REF_NODES, parent?: RefBudget): RefBudget => ({ left: nodes, parent });

const spend = (budget: RefBudget) => {
  for (let current: RefBudget | undefined = budget; current; current = current.parent) {
    current.left -= 1;
    if (current.left < 0) throw new Error("A spec expande $ref demais.");
  }
};

const pointer = (root: unknown, ref: string) =>
  ref
    .slice(2)
    .split("/")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part.replace(/~1/g, "/").replace(/~0/g, "~")],
      root,
    );

export const resolveRefs = <T>(
  node: T,
  root: unknown,
  budget: RefBudget = newRefBudget(),
  seen: ReadonlySet<string> = new Set(),
): T => {
  spend(budget);
  if (Array.isArray(node)) return node.map((item) => resolveRefs(item, root, budget, seen)) as T;
  if (!node || typeof node !== "object") return node;
  const ref = (node as { $ref?: unknown }).$ref;
  if (typeof ref === "string" && ref.startsWith("#/")) {
    if (seen.has(ref)) return {} as T;
    return resolveRefs(pointer(root, ref) as T, root, budget, new Set([...seen, ref]));
  }
  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [key, resolveRefs(value, root, budget, seen)]),
  ) as T;
};
