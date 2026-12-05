import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

const BLOCKED_V6_PREFIXES: [number, number][] = [
  [0xfc00, 7],
  [0xfe80, 10],
  [0xfec0, 10],
  [0xff00, 8],
];

export const dnsResolver = { lookup };

const LOCAL_HOSTNAMES = /(^|\.)(localhost|internal|local|localdomain|home\.arpa)$/;

const parseV4 = (address: string): number | null => {
  const parts = address.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) return null;
  return parts.reduce((total, part) => total * 256 + Number(part), 0);
};

const isBlockedV4Number = (value: number) =>
  BLOCKED_V4.some(([base, bits]) => {
    const network = parseV4(base) ?? 0;
    return Math.floor(value / 2 ** (32 - bits)) === Math.floor(network / 2 ** (32 - bits));
  });

const parseV6 = (address: string): number[] | null => {
  let text = address.toLowerCase().split("%")[0] ?? "";
  const dotted = text.match(/(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (dotted) {
    const value = parseV4(dotted);
    if (value === null) return null;
    text = `${text.slice(0, -dotted.length)}${(value >>> 16).toString(16)}:${(value & 0xffff).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const toGroups = (part: string | undefined) => (part ? part.split(":") : []);
  const head = toGroups(halves[0]);
  const tail = toGroups(halves[1]);
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.map((group) => Number.parseInt(group, 16));
};

const embeddedV4 = (high: number, low: number) => high * 65536 + low;

const isBlockedV6 = (address: string) => {
  const groups = parseV6(address);
  if (!groups) return true;
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups;
  const lastV4 = embeddedV4(g6, g7);
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0) {
    if (g4 === 0 && g5 === 0) return lastV4 <= 1 || isBlockedV4Number(lastV4);
    if ((g4 === 0 && g5 === 0xffff) || (g4 === 0xffff && g5 === 0)) return isBlockedV4Number(lastV4);
    return true;
  }
  if (g0 === 0x64 && g1 === 0xff9b) return g2 !== 0 || g3 !== 0 || g4 !== 0 || g5 !== 0 || isBlockedV4Number(lastV4);
  if (g0 === 0x2002) return isBlockedV4Number(embeddedV4(g1, g2));
  if (g0 === 0x2001 && g1 === 0) return true;
  if (g0 === 0x2001 && g1 === 0xdb8) return true;
  if (g0 === 0x100 && g1 === 0 && g2 === 0 && g3 === 0) return true;
  return BLOCKED_V6_PREFIXES.some(([prefix, bits]) => g0 >> (16 - bits) === prefix >> (16 - bits));
};

export const isPrivateAddress = (address: string) => {
  const host = address.replace(/^\[|\]$/g, "");
  const family = isIP(host);
  if (family === 4) {
    const value = parseV4(host);
    return value === null || isBlockedV4Number(value);
  }
  return isBlockedV6(host);
};

const isLocalHostname = (host: string) => LOCAL_HOSTNAMES.test(host.toLowerCase().replace(/\.$/, ""));

export interface ResolvedAddress {
  address: string;
  family: number;
}

export const resolvePublicAddress = async (hostname: string): Promise<ResolvedAddress | null> => {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (isLocalHostname(host)) return null;
  const family = isIP(host);
  if (family) return isPrivateAddress(host) ? null : { address: host, family };
  const addresses = await dnsResolver.lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateAddress(address))) return null;
  return addresses[0] ?? null;
};

export const resolvesToPrivateAddress = async (hostname: string) => {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (isLocalHostname(host)) return true;
  if (isIP(host)) return isPrivateAddress(host);
  const addresses = await dnsResolver.lookup(host, { all: true }).catch(() => []);
  return addresses.some(({ address }) => isPrivateAddress(address));
};
