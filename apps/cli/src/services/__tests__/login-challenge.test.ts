import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.RUNELAY_HOME = mkdtempSync(join(tmpdir(), "runelay-login-"));

const { readChallenge } = await import("../../commands/login.command");

const start = (patch: Record<string, unknown> = {}) => ({
  code: "ABCD-EFGH",
  pollToken: "p".repeat(43),
  verificationUrl: "https://runelay.example.com/cli/authorize?code=ABCD-EFGH",
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  intervalSeconds: 2,
  ...patch,
});

test("the verification link is shown without the code, so the user has to type it", () => {
  const challenge = readChallenge(start(), "https://runelay.example.com");
  expect(challenge.data).toMatchObject({
    userCode: "ABCD-EFGH",
    verificationUrl: "https://runelay.example.com/cli/authorize",
  });
});

test("a user_code field from the server wins over the legacy code", () => {
  expect(readChallenge(start({ user_code: "wxyz-1234" }), "https://runelay.example.com").data?.userCode).toBe(
    "WXYZ-1234",
  );
});

test("a link to another origin or scheme is refused", () => {
  for (const verificationUrl of ["https://evil.example/cli/authorize", "file:///Applications/Calculator.app"])
    expect(readChallenge(start({ verificationUrl }), "https://runelay.example.com").error?.code).toBe(
      "UPSTREAM_FAILED",
    );
});

test("a code with escape sequences or a malformed response is refused", () => {
  expect(readChallenge(start({ code: "\u001b]0;x\u0007" }), "https://runelay.example.com").error).not.toBeNull();
  expect(readChallenge({ code: "ABCD-EFGH" }, "https://runelay.example.com").error).not.toBeNull();
});
