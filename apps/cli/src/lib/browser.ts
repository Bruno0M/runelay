import { interactive } from "@/lib/terminal";

export const browserUrl = (url: string) => {
  const parsed = URL.parse(url.trim());
  if (!parsed || (parsed.protocol !== "https:" && parsed.protocol !== "http:")) return null;
  if (parsed.username || parsed.password) return null;
  return parsed.href;
};

export const openBrowser = (url: string) => {
  const target = browserUrl(url);
  const opener = process.platform === "darwin" ? "open" : process.platform === "linux" ? "xdg-open" : null;
  if (!target || !interactive || !opener || !Bun.which(opener)) return false;
  return Bun.spawnSync([opener, target], { stdout: "ignore", stderr: "ignore" }).exitCode === 0;
};
