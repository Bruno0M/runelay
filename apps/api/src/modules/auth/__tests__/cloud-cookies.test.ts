import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { env } from "@/config/env";
import { createAuth } from "@/modules/auth/lib/better-auth";
import { PASSWORD } from "../../../../test/auth-helpers";
import { resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";

const original = { ...env };

let account: TestAccount;
let cloudAuth: ReturnType<typeof createAuth>;

const authRequest = (path: string, init: RequestInit = {}) =>
  cloudAuth.handler(
    new Request(`${env.PUBLIC_URL}/v1/auth${path}`, {
      ...init,
      headers: { "content-type": "application/json", origin: env.PUBLIC_URL, ...init.headers },
    }),
  );

beforeAll(async () => {
  resetDatabase();
  account = await signUp("Cloud");
  env.RUNELAY_CLOUD_MODE = true;
  cloudAuth = createAuth();
});

afterAll(() => {
  Object.assign(env, original);
});

describe("cloud mode cookies", () => {
  test("self-hosted keeps the default session cookie", () => {
    expect(account.cookie).toStartWith("better-auth.session_token=");
  });

  test("every cookie is __Host- prefixed, secure, path=/ and without domain", async () => {
    const response = await authRequest("/sign-in/email", {
      method: "POST",
      body: JSON.stringify({ email: account.email, password: PASSWORD }),
    });
    expect(response.status).toBe(200);
    const cookies = response.headers.getSetCookie();
    expect(cookies.length).toBeGreaterThan(0);
    expect(cookies.some((cookie) => cookie.startsWith("__Host-runelay.session_token="))).toBe(true);
    for (const cookie of cookies) {
      const attributes = cookie.split(";").map((part) => part.trim().toLowerCase());
      expect(cookie).toStartWith("__Host-");
      expect(attributes).toContain("secure");
      expect(attributes).toContain("path=/");
      expect(attributes.some((part) => part.startsWith("domain="))).toBe(false);
    }
  });

  test("a request carrying only the __Host- cookie is authenticated", async () => {
    const signedIn = await authRequest("/sign-in/email", {
      method: "POST",
      body: JSON.stringify({ email: account.email, password: PASSWORD }),
    });
    const session = signedIn.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0] ?? "")
      .find((cookie) => cookie.startsWith("__Host-runelay.session_token="));
    expect(session).toBeDefined();
    const response = await authRequest("/get-session", { headers: { cookie: session ?? "" } });
    const data = (await response.json()) as { user?: { id: string } } | null;
    expect(data?.user?.id).toBe(account.userId);
    const legacy = (session ?? "").replace("__Host-runelay.", "better-auth.");
    const ignored = await authRequest("/get-session", { headers: { cookie: legacy } });
    expect(await ignored.json()).toBeNull();
  });
});
