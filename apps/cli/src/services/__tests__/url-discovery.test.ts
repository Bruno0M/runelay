import { afterEach, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const home = mkdtempSync(join(tmpdir(), "runelay-discovery-"));
process.env.RUNELAY_HOME = home;

const { discoverUrl, isOwnProcess } = await import("../../commands/login.command");
const { DESKTOP_DISCOVERY_FILE: desktopFile } = await import("../../constants/cli.constants");
const original = globalThis.fetch;

const serve = (healthy: string[]) => {
  const probed: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const { origin } = new URL(String(input));
    probed.push(origin);
    return new Response(healthy.includes(origin) ? "ok" : "nope", { status: healthy.includes(origin) ? 200 : 503 });
  }) as typeof fetch;
  return probed;
};

const writeDesktop = (content: string) => {
  mkdirSync(dirname(desktopFile), { recursive: true });
  writeFileSync(desktopFile, content);
};

afterEach(() => {
  globalThis.fetch = original;
  rmSync(desktopFile, { force: true });
});

const deadPid = 2 ** 22 - 7;

test("the desktop app's published url wins when its process belongs to this user", async () => {
  writeDesktop(JSON.stringify({ url: "http://127.0.0.1:4317", pid: process.pid }));
  const probed = serve(["http://127.0.0.1:4317", "http://localhost:4312"]);
  expect(await discoverUrl()).toEqual({ url: "http://127.0.0.1:4317", verified: true });
  expect(probed).toEqual(["http://127.0.0.1:4317"]);
});

test("a desktop file from a dead process is ignored and localhost:4312 stays unverified", async () => {
  writeDesktop(JSON.stringify({ url: "http://127.0.0.1:4320", pid: deadPid }));
  const probed = serve(["http://127.0.0.1:4320", "http://localhost:4312"]);
  expect(await discoverUrl()).toEqual({ url: "http://localhost:4312", verified: false });
  expect(probed).toEqual(["http://localhost:4312"]);
});

test("a desktop file pointing outside loopback is never trusted", async () => {
  writeDesktop(JSON.stringify({ url: "https://evil.example", pid: process.pid }));
  const probed = serve(["https://evil.example", "http://localhost:4312"]);
  expect(await discoverUrl()).toEqual({ url: "http://localhost:4312", verified: false });
  expect(probed).toEqual(["http://localhost:4312"]);
});

test("a desktop file other users can write is ignored", async () => {
  writeDesktop(JSON.stringify({ url: "http://127.0.0.1:4317", pid: process.pid }));
  chmodSync(desktopFile, 0o666);
  const probed = serve(["http://127.0.0.1:4317"]);
  expect(await discoverUrl()).toBeNull();
  expect(probed).toEqual(["http://localhost:4312"]);
});

test("a missing or broken desktop file is ignored", async () => {
  serve(["http://localhost:4312"]);
  expect(await discoverUrl()).toEqual({ url: "http://localhost:4312", verified: false });
  writeDesktop("{not json");
  expect(await discoverUrl()).toEqual({ url: "http://localhost:4312", verified: false });
  writeDesktop(JSON.stringify({ pid: 1 }));
  serve([]);
  expect(await discoverUrl()).toBeNull();
});

test("only a live process owned by this user counts as the desktop app", () => {
  expect(isOwnProcess(process.pid)).toBe(true);
  expect(isOwnProcess(deadPid)).toBe(false);
  expect(isOwnProcess("1")).toBe(false);
  expect(isOwnProcess(-1)).toBe(false);
});
