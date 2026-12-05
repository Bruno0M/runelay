import { expect, test } from "bun:test";
import {
  canStoreKey,
  createConfirmGate,
  keyApproval,
  organizationChanged,
  organizationLabel,
  readKeyStatus,
} from "../agent-key.js";

const valid = (name, id = null) => ({ status: "valid", organization: { id, name } });

const statusFetch = (responses) => async (url, init) => {
  const key = init.headers.authorization.replace("Bearer ", "");
  const response = responses[key];
  if (response instanceof Error) throw response;
  return response ?? new Response("nope", { status: 401 });
};

test("the key status carries a sanitized organization name", async () => {
  const request = statusFetch({
    ours: Response.json({ organizationName: "Acme‮\n  Corp", sources: 1, memories: 2, skills: 3 }),
    down: new Response("bad gateway", { status: 502 }),
    offline: new Error("network"),
  });
  const options = { timeoutMs: 1000, fetch: request };
  expect(await readKeyStatus("https://app.runelay.com", "ours", options)).toEqual(valid("Acme Corp"));
  expect(await readKeyStatus("https://app.runelay.com", "theirs", options)).toEqual({ status: "invalid", organization: null });
  expect((await readKeyStatus("https://app.runelay.com", "down", options)).status).toBe("unreachable");
  expect((await readKeyStatus("https://app.runelay.com", "offline", options)).status).toBe("unreachable");
});

test("organization labels drop control characters and stay short", () => {
  expect(organizationLabel("  \u0000​ ")).toBeNull();
  expect(organizationLabel(42)).toBeNull();
  expect(organizationLabel("x".repeat(500))).toHaveLength(80);
});

test("a key from another organization on the same host counts as a change", () => {
  expect(organizationChanged(valid("Acme"), valid("Evil"))).toBe(true);
  expect(organizationChanged(valid("Acme"), valid("Acme"))).toBe(false);
  expect(organizationChanged(valid("Acme", "org_1"), valid("Acme", "org_2"))).toBe(true);
  expect(organizationChanged(valid("Acme", "org_1"), valid("Renamed", "org_1"))).toBe(false);
  expect(organizationChanged(valid(null), valid(null))).toBe(true);
  expect(organizationChanged(null, valid("Evil"))).toBe(false);
  expect(organizationChanged({ status: "invalid", organization: null }, valid("Evil"))).toBe(false);
});

test("a remote origin or an organization change never stores a key without confirmation", () => {
  const remote = keyApproval({ trustedOrigin: false, current: null, next: valid("Evil") });
  expect(remote.required).toBe(true);
  expect(canStoreKey(remote)).toBe(false);
  expect(canStoreKey({ ...remote, confirmed: true })).toBe(true);

  const switching = keyApproval({ trustedOrigin: true, current: valid("Acme"), next: valid("Evil") });
  expect(switching).toEqual({ organizationChanged: true, required: true, confirmed: false });
  expect(canStoreKey(switching)).toBe(false);

  const local = keyApproval({ trustedOrigin: true, current: valid("Acme"), next: valid("Acme") });
  expect(local.required).toBe(false);
  expect(canStoreKey(local)).toBe(true);
  expect(canStoreKey(undefined)).toBe(false);
});

test("the confirm gate runs one flow at a time and cools down after a cancel", async () => {
  let clock = 0;
  const gate = createConfirmGate({ cooldownMs: 60_000, now: () => clock });
  const refusals = { busy: "busy", cooldown: "cooldown" };
  let release;
  const first = gate.run(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
    refusals,
  );
  let calls = 0;
  expect(await gate.run(() => calls++, refusals)).toBe("busy");
  release("done");
  expect(await first).toBe("done");

  expect(
    await gate.run((cancel) => {
      cancel();
      return "cancelled";
    }, refusals),
  ).toBe("cancelled");
  clock = 59_999;
  expect(await gate.run(() => calls++, refusals)).toBe("cooldown");
  expect(calls).toBe(0);
  clock = 60_000;
  expect(await gate.run(() => "again", refusals)).toBe("again");
});

test("without a busy refusal a second call shares the running flow", async () => {
  const gate = createConfirmGate({ cooldownMs: 60_000 });
  let runs = 0;
  const flow = async () => {
    runs += 1;
    return "result";
  };
  const [first, second] = await Promise.all([gate.run(flow, {}), gate.run(flow, {})]);
  expect([first, second, runs]).toEqual(["result", "result", 1]);
});
