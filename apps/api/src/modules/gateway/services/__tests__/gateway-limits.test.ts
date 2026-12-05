import { describe, expect, test } from "bun:test";
import { EXECUTE_CONCURRENCY, EXECUTE_LIMITS } from "@/modules/gateway/constants/sandbox.constants";
import { runInSandbox } from "@/modules/gateway/sandbox/run-in-sandbox";
import { acquireExecuteSlot, consumeMessages, countMessages } from "@/modules/gateway/services/gateway-limits";

describe("sandbox isolation", () => {
  test("an infinite loop in the guest does not block the main thread", async () => {
    let ticks = 0;
    const interval = setInterval(() => {
      ticks += 1;
    }, 20);
    const result = await runInSandbox("while (true) {}", {}, { ...EXECUTE_LIMITS, cpuMs: 600, wallMs: 2_000 });
    clearInterval(interval);
    expect(result.error?.message).toContain("processamento");
    expect(ticks).toBeGreaterThan(10);
  });
});

describe("execute concurrency", () => {
  test("rejects past the per-organization limit and frees slots on release", () => {
    const releases = Array.from({ length: EXECUTE_CONCURRENCY.perOrganization }, () => acquireExecuteSlot("org-a"));
    expect(releases.every((slot) => slot.error === null)).toBe(true);
    expect(acquireExecuteSlot("org-a").error?.code).toBe("RATE_LIMITED");
    const other = acquireExecuteSlot("org-b");
    expect(other.error).toBeNull();
    other.data?.();
    releases[0]?.data?.();
    releases[0]?.data?.();
    const again = acquireExecuteSlot("org-a");
    expect(again.error).toBeNull();
    again.data?.();
    for (const slot of releases.slice(1)) slot.data?.();
  });

  test("rejects past the per-process limit", () => {
    const slots = Array.from({ length: EXECUTE_CONCURRENCY.perProcess }, (_, index) =>
      acquireExecuteSlot(`org-${index}`),
    );
    expect(slots.every((slot) => slot.error === null)).toBe(true);
    expect(acquireExecuteSlot("org-extra").error?.code).toBe("RATE_LIMITED");
    for (const slot of slots) slot.data?.();
    const freed = acquireExecuteSlot("org-extra");
    expect(freed.error).toBeNull();
    freed.data?.();
  });
});

describe("message rate limit", () => {
  test("counts every JSON-RPC message of a batch", async () => {
    const batch = new Request("http://x/v1/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify([{ id: 1 }, { id: 2 }, { id: 3 }]),
    });
    expect(await countMessages(batch)).toBe(3);
    expect(await batch.json()).toHaveLength(3);
    const single = new Request("http://x/v1/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(await countMessages(single)).toBe(1);
    expect(await countMessages(new Request("http://x/v1/mcp"))).toBe(1);
  });

  test("consumes one token per message and reports retry-after", () => {
    const now = 1_000_000;
    expect(consumeMessages("key-a", 3, 4, now).allowed).toBe(true);
    expect(consumeMessages("key-a", 2, 4, now)).toEqual({ allowed: false, retryAfter: 60 });
    expect(consumeMessages("key-a", 1, 4, now).allowed).toBe(true);
    expect(consumeMessages("key-a", 1, 4, now + 60_000).allowed).toBe(true);
  });
});
