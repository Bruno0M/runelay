import { ok, type Result } from "@runelay/shared";
import { cliEnv } from "@/config/env";
import { LOCAL_SERVER_URL } from "@/constants/cli.constants";
import { openBrowser } from "@/lib/browser";
import { parseServerUrl, wantsInsecure } from "@/lib/server-url";
import { hyperlink, mark } from "@/lib/terminal";
import { readStoredConfig } from "@/services/config.service";

export const openCommand = async (): Promise<Result<null>> => {
  const stored = readStoredConfig();
  const insecure = wantsInsecure() || (!cliEnv.RUNELAY_URL && stored.data?.insecure === true);
  const url = parseServerUrl(cliEnv.RUNELAY_URL ?? stored.data?.url ?? LOCAL_SERVER_URL, { insecure });
  if (url.error) return url;
  console.log(openBrowser(url.data) ? `${mark.ok} Opened ${hyperlink(url.data, url.data)}` : url.data);
  return ok(null);
};
