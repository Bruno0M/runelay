import { createHash, createPublicKey, verify } from "node:crypto";
import { createReadStream } from "node:fs";
import { UPDATE_PUBLIC_KEY } from "./update-key.js";

const RELEASE_URL = "https://api.github.com/repos/runelay/runelay/releases/latest";
const RELEASE_PAGE_PREFIX = "https://github.com/runelay/runelay/releases/";
const DOWNLOAD_PREFIX = "https://github.com/runelay/runelay/releases/download/";
const RELEASE_TIMEOUT_MS = 10_000;
const MANIFEST_MAX_BYTES = 64 * 1024;

export const MANIFEST_NAME = "SHA256SUMS";
export const SIGNATURE_NAME = "SHA256SUMS.sig";

const ASSETS = {
  "darwin-arm64": "runelay-mac-arm64.dmg",
  "darwin-x64": "runelay-mac-x64.dmg",
  "win32-x64": "runelay-win-x64.exe",
  "linux-x64": "runelay-linux-x86_64.AppImage",
  "linux-arm64": "runelay-linux-arm64.AppImage",
};

export const parseVersion = (raw) => {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(raw ?? "").trim());
  return match ? match.slice(1).map(Number) : null;
};

export const isNewer = (candidate, current) => {
  const next = parseVersion(candidate);
  const now = parseVersion(current);
  if (!next || !now) return false;
  for (let index = 0; index < next.length; index += 1) {
    if (next[index] !== now[index]) return next[index] > now[index];
  }
  return false;
};

export const installerName = (platform, arch) => ASSETS[`${platform}-${arch}`] ?? null;

const assetUrl = (assets, name) => {
  const url = assets.find((entry) => entry?.name === name)?.browser_download_url;
  return typeof url === "string" && url.startsWith(DOWNLOAD_PREFIX) ? url : null;
};

export const findUpdate = async ({ current, platform, arch, fetchFn = fetch }) => {
  const fileName = installerName(platform, arch);
  if (!fileName) return null;
  const response = await fetchFn(RELEASE_URL, {
    headers: { accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(RELEASE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`GitHub respondeu ${response.status}`);
  const release = await response.json();
  if (release?.draft || release?.prerelease || !isNewer(release?.tag_name, current)) return null;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const url = assetUrl(assets, fileName);
  if (!url) return null;
  const pageUrl =
    typeof release.html_url === "string" && release.html_url.startsWith(RELEASE_PAGE_PREFIX) ? release.html_url : null;
  return {
    version: parseVersion(release.tag_name).join("."),
    fileName,
    url,
    pageUrl,
    manifestUrl: assetUrl(assets, MANIFEST_NAME),
    signatureUrl: assetUrl(assets, SIGNATURE_NAME),
  };
};

export const parseManifest = (text) => {
  const hashes = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const match = /^([a-f0-9]{64}) [ *]?([A-Za-z0-9._-]+)$/.exec(line.trim());
    if (match) hashes.set(match[2], match[1]);
  }
  return hashes;
};

export const verifyManifest = ({ manifest, signature, publicKey = UPDATE_PUBLIC_KEY }) => {
  if (!publicKey) return { error: "unsigned" };
  try {
    const key = createPublicKey(publicKey);
    const valid = verify(null, Buffer.from(manifest, "utf8"), key, Buffer.from(String(signature).trim(), "base64"));
    return valid ? { hashes: parseManifest(manifest) } : { error: "bad_signature" };
  } catch {
    return { error: "bad_signature" };
  }
};

const readLimited = async (response) => {
  if (!response.ok) throw new Error(`GitHub respondeu ${response.status}`);
  const text = await response.text();
  if (text.length > MANIFEST_MAX_BYTES) throw new Error("Manifesto de atualização grande demais.");
  return text;
};

export const fetchExpectedHash = async (update, { fetchFn = fetch, publicKey = UPDATE_PUBLIC_KEY } = {}) => {
  if (!publicKey) return { error: "unsigned" };
  if (!update.manifestUrl || !update.signatureUrl) return { error: "missing_manifest" };
  const signal = AbortSignal.timeout(RELEASE_TIMEOUT_MS);
  const [manifest, signature] = await Promise.all([
    fetchFn(update.manifestUrl, { signal }).then(readLimited),
    fetchFn(update.signatureUrl, { signal }).then(readLimited),
  ]);
  const verified = verifyManifest({ manifest, signature, publicKey });
  if (verified.error) return verified;
  const hash = verified.hashes.get(update.fileName);
  return hash ? { hash } : { error: "missing_hash" };
};

export const sha256File = (file) =>
  new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(file)
      .on("data", (chunk) => hash.update(chunk))
      .on("error", reject)
      .on("end", () => resolve(hash.digest("hex")));
  });
