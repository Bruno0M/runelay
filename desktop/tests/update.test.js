import { expect, test } from "bun:test";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fetchExpectedHash, findUpdate, parseManifest, sha256File, verifyManifest } from "../update.js";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const publicPem = publicKey.export({ type: "spki", format: "pem" });
const other = generateKeyPairSync("ed25519").privateKey;
const hash = "a".repeat(64);
const manifest = `${hash}  runelay-mac-arm64.dmg\n${"b".repeat(64)}  runelay-win-x64.exe\n`;
const signed = (key = privateKey, text = manifest) => sign(null, Buffer.from(text), key).toString("base64");
const prefix = "https://github.com/runelay/runelay/releases/download/v9.0.0/";

const release = (names) => ({
  tag_name: "v9.0.0",
  html_url: "https://github.com/runelay/runelay/releases/tag/v9.0.0",
  assets: names.map((name) => ({ name, browser_download_url: `${prefix}${name}` })),
});

const respond = (routes) => async (url) => {
  const body = routes[url];
  if (body === undefined) return new Response("nope", { status: 404 });
  return typeof body === "string" ? new Response(body) : Response.json(body);
};

test("a manifest signed with the embedded key yields the installer hashes", () => {
  const verified = verifyManifest({ manifest, signature: signed(), publicKey: publicPem });
  expect(verified.hashes.get("runelay-mac-arm64.dmg")).toBe(hash);
});

test("a manifest signed with another key, or edited after signing, is rejected", () => {
  expect(verifyManifest({ manifest, signature: signed(other), publicKey: publicPem }).error).toBe("bad_signature");
  const edited = manifest.replace("a".repeat(64), "c".repeat(64));
  expect(verifyManifest({ manifest: edited, signature: signed(), publicKey: publicPem }).error).toBe("bad_signature");
  expect(verifyManifest({ manifest, signature: "garbage", publicKey: publicPem }).error).toBe("bad_signature");
});

test("without an embedded public key the updater refuses to verify anything", () => {
  expect(verifyManifest({ manifest, signature: signed(), publicKey: "" }).error).toBe("unsigned");
});

test("manifest lines that are not sha256 plus a plain file name are ignored", () => {
  const hashes = parseManifest(`${hash}  ../evil.dmg\nnot a line\n${hash} *runelay-linux-arm64.AppImage\n`);
  expect([...hashes.keys()]).toEqual(["runelay-linux-arm64.AppImage"]);
});

test("the expected hash comes from the signed manifest of the same release", async () => {
  const fetchFn = respond({
    "https://api.github.com/repos/runelay/runelay/releases/latest": release([
      "runelay-mac-arm64.dmg",
      "SHA256SUMS",
      "SHA256SUMS.sig",
    ]),
    [`${prefix}SHA256SUMS`]: manifest,
    [`${prefix}SHA256SUMS.sig`]: signed(),
  });
  const update = await findUpdate({ current: "1.0.0", platform: "darwin", arch: "arm64", fetchFn });
  expect(update).toMatchObject({ version: "9.0.0", manifestUrl: `${prefix}SHA256SUMS` });
  expect(await fetchExpectedHash(update, { fetchFn, publicKey: publicPem })).toEqual({ hash });
});

test("a release without the signed manifest can't be installed automatically", async () => {
  const fetchFn = respond({
    "https://api.github.com/repos/runelay/runelay/releases/latest": release(["runelay-mac-arm64.dmg"]),
  });
  const update = await findUpdate({ current: "1.0.0", platform: "darwin", arch: "arm64", fetchFn });
  expect(await fetchExpectedHash(update, { fetchFn, publicKey: publicPem })).toEqual({ error: "missing_manifest" });
});

test("the downloaded file hash is computed over its bytes", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "runelay-update-")), "x.dmg");
  writeFileSync(file, "installer");
  expect(await sha256File(file)).toBe(createHash("sha256").update("installer").digest("hex"));
});
