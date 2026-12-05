import { expect, test } from "bun:test";
import { browserUrl } from "../browser";
import { parseServerUrl, sameOrigin } from "../server-url";

test("an address without a scheme defaults to https", () => {
  expect(parseServerUrl("runelay.example.com").data).toBe("https://runelay.example.com");
  expect(parseServerUrl(" https://runelay.example.com/base/ ").data).toBe("https://runelay.example.com/base");
});

test("plain http is refused for remote hosts unless --insecure is given", () => {
  expect(parseServerUrl("http://runelay.example.com").error?.code).toBe("INVALID_INPUT");
  expect(parseServerUrl("http://runelay.example.com", { insecure: true }).data).toBe("http://runelay.example.com");
});

test("plain http stays allowed for loopback and tailnet hosts", () => {
  expect(parseServerUrl("http://localhost:4312").data).toBe("http://localhost:4312");
  expect(parseServerUrl("http://127.0.0.1:4317/").data).toBe("http://127.0.0.1:4317");
  expect(parseServerUrl("http://[::1]:4312").data).toBe("http://[::1]:4312");
  expect(parseServerUrl("http://box.tail1234.ts.net").data).toBe("http://box.tail1234.ts.net");
  expect(parseServerUrl("http://localhost.evil.com").error).not.toBeNull();
});

test("other schemes, credentials, queries and fragments are rejected", () => {
  for (const raw of [
    "file:///etc/passwd",
    "ftp://x.test",
    "https://u:p@x.test",
    "https://x.test/?a=1",
    "https://x.test/#a",
  ])
    expect(parseServerUrl(raw).error).not.toBeNull();
});

test("only http and https links reach the system browser", () => {
  expect(browserUrl("https://x.test/cli/authorize")).toBe("https://x.test/cli/authorize");
  for (const raw of ["file:///Applications/Calculator.app", "smb://evil/share", "-a Calculator", "javascript:alert(1)"])
    expect(browserUrl(raw)).toBeNull();
  expect(sameOrigin("https://x.test/a", "https://x.test")).toBe(true);
  expect(sameOrigin("https://evil.test/a", "https://x.test")).toBe(false);
});
