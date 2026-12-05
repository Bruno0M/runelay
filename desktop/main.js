import { execFile, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import {
  appendFileSync,
  chmodSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createConnection, createServer } from "node:net";
import { delimiter, dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  Notification,
  nativeImage,
  nativeTheme,
  safeStorage,
  screen,
  session,
  shell,
  Tray,
} from "electron";
import { canStoreKey, createConfirmGate, keyApproval, readKeyStatus } from "./agent-key.js";
import { createSkillSync, skillDirectories } from "./skills-sync.js";
import { fetchExpectedHash, findUpdate, sha256File } from "./update.js";

const PREFERRED_PORT = 4312;
const PORT_ATTEMPTS = 20;
const PORT_PROBE_MS = 400;
const originFor = (port) => `http://127.0.0.1:${port}`;
const HEALTH_TIMEOUT_MS = 20_000;
const PROBE_TIMEOUT_MS = 6_000;
const STOP_TIMEOUT_MS = 5_000;
const HANDOFF_TIMEOUT_MS = 4_000;
const FADE_MS = 220;
const FADE_STEPS = 12;
const MAX_URL_LENGTH = 2048;
const MAX_NAME_LENGTH = 60;
const MAX_ID_LENGTH = 64;
const MAX_KEY_LENGTH = 512;
const MAX_LICENSE_LENGTH = 4000;
const PROTOCOL = "runelay";
const LICENSE_PAGE_PATH = "/license";
const CLI_TIMEOUT_MS = 10 * 60 * 1000;
const CONFIRM_COOLDOWN_MS = 60_000;
const SHELL_PATH_TIMEOUT_MS = 5_000;
const PLAIN_HTTP_HOSTS = new Set(["localhost", "127.0.0.1"]);
const LOCAL_SERVER = Object.freeze({ id: "local", name: "Este computador", kind: "local" });
const HIDDEN_FLAG = "--hidden";
const UPDATE_FIRST_CHECK_MS = 15_000;
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const TRAY_ICON_SIZE = { win32: 16, linux: 22 };
const TRAY_PLACE = process.platform === "darwin" ? "na barra de menus" : "na bandeja do sistema";
const PANEL_WIDTH = 360;
const PANEL_MIN_HEIGHT = 160;
const PANEL_MAX_HEIGHT = 1200;
const PANEL_GAP = process.platform === "darwin" ? 4 : 8;
const PANEL_REOPEN_MS = 250;
const PANEL_FETCH_MS = 4_000;
const PANEL_SHADOW_MS = 200;
const PANEL_PAGES = Object.freeze({
  home: "/",
  settings: "/settings",
  connectors: "/connectors",
  reconnect: "/connectors/reconnect",
  activity: "/activity",
});
const PANEL_RECENT_CALLS = 3;
const PANEL_CATALOG_ICONS = 3;
const PANEL_SEARCH_LIMIT = 5;
const PANEL_LOCALE_MS = 500;
const PANEL_LOCALES = ["pt-BR", "en"];
const PANEL_ITEMS = Object.freeze({
  memory: { path: "/memory/", pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  skill: { path: "/skills/", pattern: /^[a-z0-9]+(?:[-:][a-z0-9]+)*$/ },
});
const MAX_SLUG_LENGTH = 120;
const MAX_QUERY_LENGTH = 300;
const MAX_NOTE_LENGTH = 100_000;
const NOTE_SLUG_WORDS = 6;
const NOTE_SLUG_LENGTH = 80;
const NOTE_NAME_LENGTH = 60;
const NOTE_ATTEMPTS = 4;
const RESERVED_SOURCES = new Set(["skills", "memories", "runelay"]);
const SIMPLE_ICONS_URL = "https://cdn.simpleicons.org";
const EXTERNAL_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);
const WEB_PROTOCOLS = new Set(["https:", "http:"]);
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write"]);

const ERRORS = {
  invalidUrl: "Endereço inválido. Use algo como https://runelay.exemplo.com.",
  insecureUrl: "Use https. Endereço http só vale para localhost, 127.0.0.1 ou .ts.net.",
  unreachable: "Não achei um servidor runelay nesse endereço. Confira o endereço e se o servidor está no ar.",
  invalidRequest: "Pedido inválido.",
  invalidName: "O nome precisa ter de 1 a 60 caracteres.",
  duplicate: "Esse servidor já está na lista.",
  notFound: "Servidor não encontrado.",
  renameLocal: "O servidor deste computador não pode ser renomeado.",
  removeLocal: "O servidor deste computador não pode ser removido.",
  removeActive: "Troque para outro servidor antes de remover este.",
  startupFailed: "Não consegui mudar a inicialização com o sistema.",
  missingKey: "Este computador ainda não tem uma chave para este servidor.",
  invalidKey: "Essa chave não vale neste servidor.",
  cliFailed: "Não consegui conferir os agentes deste computador.",
  cancelled: "Cancelado.",
  busy: "Já tem um pedido igual esperando resposta.",
  cooldown: "Pedido cancelado há pouco. Espere um minuto e tente de novo.",
  localOnly: "Isso só pode ser feito na tela do runelay deste computador. Troque para Este computador no menu Servidor.",
};

let server = null;
let window = null;
let chooser = null;
let config = null;
let home = null;
let activeOrigin = null;
let failurePromptOpen = false;
let handoff = null;
let tray = null;
let pendingEntry = null;
let updateBusy = false;
let skillSync = null;
let skillStatus = null;
let localPort = PREFERRED_PORT;
let localOrigin = originFor(PREFERRED_PORT);
let launched = false;
let pendingLicense = null;
let panel = null;
let panelHeight = 420;
let panelPlacement = "below";
let panelHiddenAt = 0;
let panelSearch = null;

const SERVER = process.platform === "win32" ? "runelay-server.exe" : "runelay-server";

const appFile = (...parts) => join(import.meta.dirname, ...parts);

const userHome = () => process.env.RUNELAY_HOME || app.getPath("home");

const devIcon = () => appFile("build", "icon.png");

const windowIcon = () => (app.isPackaged || process.platform === "darwin" ? undefined : devIcon());

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const fade = async (target, from, to) => {
  if (!target || target.isDestroyed()) return;
  for (let step = 1; step <= FADE_STEPS; step += 1) {
    await wait(FADE_MS / FADE_STEPS);
    if (target.isDestroyed()) return;
    target.setOpacity(from + ((to - from) * step) / FADE_STEPS);
  }
};

const resource = (name) =>
  app.isPackaged ? join(process.resourcesPath, name) : join(import.meta.dirname, "resources", process.arch, name);

const webDist = () => (app.isPackaged ? join(process.resourcesPath, "web") : join(import.meta.dirname, "..", "apps", "web", "dist"));

const securePreferences = (preload) => ({
  preload,
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
});

const configPath = () => join(app.getPath("userData"), "config.json");

const prefsPath = () => join(app.getPath("userData"), "desktop-prefs.json");

const readPrefs = () => {
  try {
    const stored = JSON.parse(readFileSync(prefsPath(), "utf8"));
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
};

const writePrefs = (patch) => {
  mkdirSync(app.getPath("userData"), { recursive: true });
  writeFileSync(prefsPath(), JSON.stringify({ ...readPrefs(), ...patch }, null, 2), { mode: 0o600 });
};

const launchArgs = () => (app.isPackaged ? [HIDDEN_FLAG] : [app.getAppPath(), HIDDEN_FLAG]);

const autostartPath = () =>
  join(process.env.XDG_CONFIG_HOME || join(app.getPath("home"), ".config"), "autostart", "runelay.desktop");

const quoteExec = (value) =>
  `"${value
    .replace(/["`$\\]/g, (char) => `\\${char}`)
    .replace(/\\/g, "\\\\")
    .replace(/%/g, "%%")}"`;

const autostartEntry = () =>
  [
    "[Desktop Entry]",
    "Type=Application",
    "Name=runelay",
    `Exec=${[process.env.APPIMAGE ?? process.execPath, ...launchArgs()].map(quoteExec).join(" ")}`,
    "Terminal=false",
    "X-GNOME-Autostart-enabled=true",
    "",
  ].join("\n");

const loginItemSupported = () => app.isPackaged || process.platform !== "darwin";

const readOpenAtLogin = () => {
  if (!loginItemSupported()) return false;
  try {
    if (process.platform === "linux") return existsSync(autostartPath());
    return app.getLoginItemSettings({ args: launchArgs() }).openAtLogin;
  } catch {
    return false;
  }
};

const writeOpenAtLogin = (enabled) => {
  if (!loginItemSupported()) throw new Error("login item needs the packaged app on macOS");
  if (process.platform !== "linux") return app.setLoginItemSettings({ openAtLogin: enabled, args: launchArgs() });
  const file = autostartPath();
  if (!enabled) return rmSync(file, { force: true });
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, autostartEntry(), { mode: 0o644 });
};

const refreshAutostart = () => {
  if (process.platform !== "linux") return;
  try {
    const file = autostartPath();
    if (existsSync(file) && readFileSync(file, "utf8") !== autostartEntry()) writeOpenAtLogin(true);
  } catch {}
};

const openedHidden = () =>
  process.argv.includes(HIDDEN_FLAG) || (process.platform === "darwin" && app.getLoginItemSettings().wasOpenedAtLogin);

const parseServerUrl = (raw) => {
  let parsed;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { error: ERRORS.invalidUrl };
  }
  if (parsed.username || parsed.password) return { error: ERRORS.invalidUrl };
  const plainAllowed = PLAIN_HTTP_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith(".ts.net");
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && plainAllowed)) return { error: ERRORS.insecureUrl };
  return { url: `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}` };
};

const readName = (value) => {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name.length >= 1 && name.length <= MAX_NAME_LENGTH ? name : null;
};

const defaultName = (url) => new URL(url).hostname.slice(0, MAX_NAME_LENGTH);

const readId = (value) => (typeof value === "string" && value.length > 0 && value.length <= MAX_ID_LENGTH ? value : null);

const encryptionAvailable = () => {
  try {
    if (!safeStorage.isEncryptionAvailable()) return false;
    return process.platform !== "linux" || safeStorage.getSelectedStorageBackend() !== "basic_text";
  } catch {
    return false;
  }
};

const plaintextAllowed = () => readPrefs().allowPlaintextSecrets === true;

const unsealKey = (sealed) => {
  try {
    return safeStorage.decryptString(Buffer.from(sealed, "base64"));
  } catch {
    return null;
  }
};

const sealKey = (apiKey) => {
  if (encryptionAvailable()) return { apiKeySealed: safeStorage.encryptString(apiKey).toString("base64") };
  return plaintextAllowed() ? { apiKey } : {};
};

const readApiKey = (entry) => {
  const apiKey = typeof entry?.apiKeySealed === "string" ? unsealKey(entry.apiKeySealed) : entry?.apiKey;
  return typeof apiKey === "string" && apiKey.length > 0 ? { apiKey } : {};
};

const readRemote = (entry) => {
  if (!entry || entry.kind !== "remote" || !readId(entry.id) || entry.id === LOCAL_SERVER.id) return null;
  if (typeof entry.url !== "string") return null;
  const parsed = parseServerUrl(entry.url);
  if (parsed.error) return null;
  return {
    id: entry.id,
    name: readName(entry.name) ?? defaultName(parsed.url),
    kind: "remote",
    url: parsed.url,
    ...readApiKey(entry),
  };
};

const buildConfig = (remotes, active, { local, syncSkills } = {}) => {
  const servers = [{ ...LOCAL_SERVER, ...readApiKey(local) }];
  for (const remote of remotes) {
    if (servers.some((entry) => entry.id === remote.id || entry.url === remote.url)) continue;
    servers.push(remote);
  }
  return {
    active: servers.some((entry) => entry.id === active) ? active : LOCAL_SERVER.id,
    servers,
    syncSkills: syncSkills !== false,
  };
};

const migrateConfig = (stored) => {
  const options = { syncSkills: stored?.syncSkills };
  if (stored?.mode === "local") return buildConfig([], LOCAL_SERVER.id, options);
  if (stored?.mode === "remote") {
    const remote = readRemote({ id: randomUUID(), kind: "remote", url: stored.url });
    return remote ? buildConfig([remote], remote.id, options) : null;
  }
  if (!Array.isArray(stored?.servers)) return null;
  const local = stored.servers.find((entry) => entry?.id === LOCAL_SERVER.id);
  return buildConfig(stored.servers.map(readRemote).filter(Boolean), stored.active, { ...options, local });
};

const persistedConfig = (next) => ({
  ...next,
  servers: next.servers.map(({ apiKey, apiKeySealed: _sealed, ...entry }) => ({ ...entry, ...(apiKey ? sealKey(apiKey) : {}) })),
});

const stripSecrets = (entry) => {
  if (!entry || typeof entry !== "object") return entry;
  const { apiKey: _key, apiKeySealed: _sealed, ...rest } = entry;
  return rest;
};

const withoutSecrets = (value) => (Array.isArray(value?.servers) ? { ...value, servers: value.servers.map(stripSecrets) } : value);

const hasPlainKey = (stored) => Array.isArray(stored?.servers) && stored.servers.some((entry) => typeof entry?.apiKey === "string");

const writeConfig = (next) => {
  mkdirSync(app.getPath("userData"), { recursive: true });
  writeFileSync(configPath(), JSON.stringify(persistedConfig(next), null, 2), { mode: 0o600 });
  chmodSync(configPath(), 0o600);
};

const readConfig = () => {
  let stored;
  try {
    stored = JSON.parse(readFileSync(configPath(), "utf8"));
  } catch {
    return null;
  }
  const next = migrateConfig(stored);
  const changed = next && JSON.stringify(withoutSecrets(next)) !== JSON.stringify(withoutSecrets(stored));
  if (next && (changed || (hasPlainKey(stored) && encryptionAvailable()))) writeConfig(next);
  return next;
};

const saveConfig = (next) => {
  writeConfig(next);
  config = next;
  Menu.setApplicationMenu(buildMenu());
};

const activeServer = () => config.servers.find((entry) => entry.id === config.active) ?? LOCAL_SERVER;

const findServer = (id) => config.servers.find((entry) => entry.id === id) ?? null;

const findByUrl = (url) => config?.servers.find((entry) => entry.url === url) ?? null;

const isLocalActive = () => Boolean(config) && activeServer().kind === "local";

const logPath = () => join(app.getPath("userData"), "desktop.log");

const log = (line) => {
  try {
    appendFileSync(logPath(), `${new Date().toISOString()} ${line}\n`, { mode: 0o600 });
  } catch {}
};

const cliConfigPath = () =>
  join(process.env.XDG_CONFIG_HOME || join(userHome(), ".config"), "runelay", "config.json");

const serverIdentity = (raw) => {
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname === "localhost" ? "127.0.0.1" : parsed.hostname;
    return `${parsed.protocol}//${host}:${parsed.port}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
};

const readCliKey = (url) => {
  try {
    const stored = JSON.parse(readFileSync(cliConfigPath(), "utf8"));
    if (typeof stored?.apiKey !== "string" || !stored.apiKey) return null;
    return serverIdentity(stored.url) === serverIdentity(url) ? stored.apiKey : null;
  } catch {
    return null;
  }
};

const skillConnection = () => {
  const active = activeServer();
  const url = active.kind === "local" ? localOrigin : active.url;
  const apiKey = active.apiKey ?? readCliKey(url);
  return apiKey ? { url, apiKey } : null;
};

const activeUrl = () => {
  const active = activeServer();
  return active.kind === "local" ? localOrigin : active.url;
};

const keyStatus = (url, apiKey) => readKeyStatus(url, apiKey, { timeoutMs: PROBE_TIMEOUT_MS });

const agentConnection = async () => {
  const connection = skillConnection();
  if (!connection) return null;
  return (await keyStatus(connection.url, connection.apiKey)).status === "invalid" ? null : connection;
};

const storeApiKey = (apiKey, approval) => {
  if (!canStoreKey(approval)) return false;
  saveConfig({
    ...config,
    servers: config.servers.map((entry) => (entry.id === config.active ? { ...entry, apiKey } : entry)),
  });
  startSkillSync();
  return true;
};

const cliInvocation = () => {
  if (app.isPackaged || existsSync(resource(SERVER))) return { command: resource(SERVER), args: ["cli"] };
  return { command: "bun", args: [join(import.meta.dirname, "..", "apps", "cli", "src", "index.ts")] };
};

const EXTRA_PATH_DIRS = [
  [".local", "bin"],
  [".bun", "bin"],
  [".claude", "local"],
  [".npm-global", "bin"],
  [".volta", "bin"],
  [".cargo", "bin"],
];

const SYSTEM_PATH_DIRS = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"];

const PATH_MARKER = "__RUNELAY_PATH__";

const loginShellPath = () =>
  new Promise((resolve) => {
    if (process.platform === "win32") return resolve("");
    execFile(
      process.env.SHELL || "/bin/sh",
      ["-ilc", `printf '${PATH_MARKER}%s${PATH_MARKER}' "$PATH"`],
      { timeout: SHELL_PATH_TIMEOUT_MS, encoding: "utf8" },
      (_error, stdout) => resolve(String(stdout ?? "").split(PATH_MARKER)[1] ?? ""),
    );
  });

let agentPathPromise = null;

const agentPath = () => {
  agentPathPromise ??= loginShellPath().then((shellPath) => {
    const home = userHome();
    const parts = [
      ...shellPath.split(delimiter),
      ...(process.env.PATH ?? "").split(delimiter),
      ...EXTRA_PATH_DIRS.map((segments) => join(home, ...segments)),
      ...(process.platform === "win32" ? [] : SYSTEM_PATH_DIRS),
    ];
    return [...new Set(parts.filter(Boolean))].join(delimiter);
  });
  return agentPathPromise;
};

const lastJsonLine = (output) => {
  const lines = output.trim().split("\n").reverse();
  for (const line of lines) {
    try {
      return JSON.parse(line);
    } catch {}
  }
  return null;
};

const runCli = async (args, connection) => {
  const { command, args: prefix } = cliInvocation();
  const env = {
    ...process.env,
    PATH: await agentPath(),
    RUNELAY_URL: connection.url,
    RUNELAY_API_KEY: connection.apiKey,
    NO_COLOR: "1",
  };
  return new Promise((resolve) => {
    let stdout = "";
    let child;
    try {
      child = spawn(command, [...prefix, ...args, "--json"], { env, stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      return resolve({ code: -1, report: null, error: error instanceof Error ? error.message : String(error) });
    }
    const timer = setTimeout(() => child.kill(), CLI_TIMEOUT_MS);
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) log(`cli ${args[0]}: ${line}`);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ code: -1, report: null, error: error.message });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const report = lastJsonLine(stdout);
      resolve({ code, report, error: report?.error?.message ?? null, errorCode: report?.error?.code ?? null });
    });
  });
};

let openablePaths = new Set();

const rememberPaths = (checks) => {
  openablePaths = new Set((checks ?? []).flatMap((check) => check.paths ?? []));
};

const runDoctorReport = async (connection) => {
  const { report, error, errorCode } = await runCli(["doctor"], connection);
  if (!report || report.command !== "doctor")
    return { error: error ?? ERRORS.cliFailed, errorCode: errorCode ?? null, agents: [], checks: [] };
  rememberPaths(report.checks);
  return { error: null, agents: report.agents, checks: report.checks };
};

const agentKeyGate = createConfirmGate({ cooldownMs: CONFIRM_COOLDOWN_MS });

const setupGate = createConfirmGate({ cooldownMs: CONFIRM_COOLDOWN_MS });

const setupAgents = async (emit, connection) => {
  const step = (id, status, message = null) => emit({ type: "step", step: id, status, message });

  step("detect", "running");
  const detected = await runDoctorReport(connection);
  if (detected.error) {
    step("detect", "failed", detected.error);
    return { error: detected.error, code: "cli_failed", errorCode: detected.errorCode };
  }
  emit({ type: "agents", agents: detected.agents });
  step("detect", "done");

  step("migrate", "running");
  const migrated = await runCli(["migrate", "--yes"], connection);
  const migrate = migrated.report?.command === "migrate" ? migrated.report : null;
  step("migrate", migrate ? "done" : "failed", migrate ? null : migrated.error);

  step("connect", "running");
  const connected = await runCli(["connect"], connection);
  const connect = connected.report?.command === "connect" ? connected.report : null;
  if (connect) emit({ type: "agents", agents: connect.agents });
  step("connect", connect ? "done" : "failed", connect ? null : connected.error);

  step("pull", "running");
  const pulled = await runCli(["pull"], connection);
  step("pull", pulled.code === 0 ? "done" : "failed", pulled.code === 0 ? null : pulled.error);

  if (isLocalActive() && !readOpenAtLogin()) {
    try {
      writeOpenAtLogin(true);
    } catch {}
  }

  step("doctor", "running");
  const doctor = await runDoctorReport(connection);
  if (!doctor.error) emit({ type: "agents", agents: doctor.agents });
  step("doctor", doctor.error ? "failed" : "done", doctor.error);
  startSkillSync();

  return {
    error: null,
    code: null,
    agents: doctor.error ? (connect?.agents ?? detected.agents) : doctor.agents,
    checks: doctor.checks,
    imported: migrate?.imported ?? null,
    archived: migrate?.archived ?? null,
    pendingLogins: migrate?.pendingLogins ?? [],
    reconnectUrl: migrate?.reconnectUrl ?? null,
    failed: [migrate ? null : "migrate", connect ? null : "connect", pulled.code === 0 ? null : "pull"].filter(Boolean),
  };
};

const runsInBackground = () => Boolean(config) && Boolean(tray);

const isRunelayServer = async (base) => {
  const signal = AbortSignal.timeout(PROBE_TIMEOUT_MS);
  const health = await fetch(`${base}/health`, { signal })
    .then(async (response) => response.ok && (await response.text()).trim() === "ok")
    .catch(() => false);
  if (health) return true;
  return fetch(`${base}/v1/setup`, { signal })
    .then((response) => response.status === 401)
    .catch(() => false);
};

const resolveRemoteUrl = async (raw) => {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_URL_LENGTH) return { error: ERRORS.invalidRequest };
  const parsed = parseServerUrl(raw);
  if (parsed.error) return parsed;
  if (findByUrl(parsed.url)) return { error: ERRORS.duplicate };
  if (!(await isRunelayServer(parsed.url))) return { error: ERRORS.unreachable };
  return parsed;
};

const hasOnlyKeys = (input, allowed) =>
  Boolean(input) && typeof input === "object" && !Array.isArray(input) && Object.keys(input).every((key) => allowed.includes(key));

const resolveChoice = async (input) => {
  if (!hasOnlyKeys(input, ["mode", "url"])) return { error: ERRORS.invalidRequest };
  if (input.mode === "local" && input.url === undefined) return { config: buildConfig([], LOCAL_SERVER.id) };
  if (input.mode !== "remote") return { error: ERRORS.invalidRequest };
  const result = await resolveRemoteUrl(input.url);
  if (result.error) return result;
  const remote = { id: randomUUID(), name: defaultName(result.url), kind: "remote", url: result.url };
  return { config: buildConfig([remote], remote.id) };
};

const isFromWindow = (event, target) =>
  Boolean(target && !target.isDestroyed() && event.sender === target.webContents && event.senderFrame && !event.senderFrame.parent);

const senderOrigin = (event) => {
  try {
    return new URL(event.senderFrame.url).origin;
  } catch {
    return null;
  }
};

const isFromMainWindow = (event) => Boolean(config) && isFromWindow(event, window) && senderOrigin(event) === activeOrigin;

const isFromLocalUi = (event) => isFromMainWindow(event) && isLocalActive() && senderOrigin(event) === localOrigin;

const hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return String(url);
  }
};

const confirmAction = async ({ message, detail, confirmLabel }) => {
  const { response } = await messageBox({
    type: "warning",
    buttons: ["Cancelar", confirmLabel],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
    message,
    detail,
  });
  return response === 1;
};

const organizationText = (organization) =>
  organization?.name ? `a organização "${organization.name}"` : "uma organização sem nome";

const confirmSetup = (organization) => {
  const target = organizationText(organization);
  if (isLocalActive())
    return confirmAction({
      message: "Conectar os agentes deste computador ao runelay?",
      detail: `O runelay vai importar as contas, memórias e skills dos seus agentes para ${target} no servidor deste computador e apontar os agentes para ele.`,
      confirmLabel: "Conectar",
    });
  const host = hostOf(activeUrl());
  return confirmAction({
    message: `Enviar as credenciais dos seus agentes para ${target} em ${host}?`,
    detail: `O runelay vai enviar para ${target} em ${host} os tokens de login (OAuth) do Codex, Claude Code e Grok, as suas memórias, skills e instruções, e apontar os agentes deste computador para essa organização. Quem administra essa organização passa a ver esses dados. Só continue se essa é a sua organização e você confia em ${host}.`,
    confirmLabel: "Enviar",
  });
};

const confirmAgentKey = (organization, changed) => {
  const target = organizationText(organization);
  const host = hostOf(activeUrl());
  return confirmAction({
    message: changed
      ? `Trocar a organização deste computador para ${target} em ${host}?`
      : `Usar a chave de ${target} em ${host} neste computador?`,
    detail: changed
      ? `A chave salva hoje é de outra organização. Se continuar, a sincronização de skills e os próximos envios dos seus agentes passam a ir para ${target}. Só continue se foi você que pediu essa troca.`
      : `A sincronização de skills e os próximos envios dos seus agentes vão para ${target}. Só continue se essa é a sua organização.`,
    confirmLabel: changed ? "Trocar organização" : "Usar chave",
  });
};

const stopServer = () =>
  new Promise((resolve) => {
    if (!server || server.exitCode !== null || server.signalCode !== null) return resolve();
    const timer = setTimeout(resolve, STOP_TIMEOUT_MS);
    server.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    server.kill();
  });

const relaunch = async () => {
  await stopServer();
  app.relaunch();
  app.exit(0);
};

const activateServer = async (id) => {
  if (!config || id === config.active || !findServer(id)) {
    if (config) Menu.setApplicationMenu(buildMenu());
    return;
  }
  saveConfig({ ...config, active: id });
  await relaunch();
};

const serverMenu = () => ({
  label: "Servidor",
  submenu: config.servers.map((entry) => ({
    label: entry.name,
    type: "radio",
    checked: entry.id === config.active,
    click: () => activateServer(entry.id),
  })),
});

function buildMenu() {
  const servers = config ? [serverMenu(), { type: "separator" }] : [];
  const skills = config && !tray ? [...skillMenuItems(), { type: "separator" }] : [];
  if (process.platform === "darwin") {
    return Menu.buildFromTemplate([
      {
        label: app.name,
        submenu: [
          { role: "about" },
          { label: "Buscar atualizações…", click: () => checkForUpdate(true) },
          { type: "separator" },
          ...servers,
          ...skills,
          { role: "services" },
          { type: "separator" },
          { role: "hide" },
          { role: "hideOthers" },
          { role: "unhide" },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      { role: "fileMenu" },
      { role: "editMenu" },
      { role: "viewMenu" },
      { role: "windowMenu" },
    ]);
  }
  return Menu.buildFromTemplate([
    {
      label: "Arquivo",
      submenu: [
        ...servers,
        { label: "Buscar atualizações…", click: () => checkForUpdate(true) },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    { role: "editMenu" },
    { role: "viewMenu" },
    { role: "windowMenu" },
  ]);
}

const guard = (handler) => (event, ...args) => {
  if (!isFromMainWindow(event)) throw new Error("forbidden");
  return handler(...args);
};

const localGuard = (handler) => (event, ...args) => {
  if (!isFromMainWindow(event)) throw new Error("forbidden");
  if (!isFromLocalUi(event)) return { error: ERRORS.localOnly };
  return handler(...args);
};

const registerBridge = () => {
  ipcMain.handle(
    "runelay:list-servers",
    guard(() => ({
      active: config.active,
      servers: config.servers.map(({ id, name, kind, url }) => ({ id, name, kind, url: kind === "local" ? localOrigin : (url ?? null) })),
    })),
  );
  ipcMain.handle(
    "runelay:add-server",
    localGuard(async (input) => {
      if (!hasOnlyKeys(input, ["name", "url"])) return { error: ERRORS.invalidRequest, id: null };
      const name = input.name === undefined ? undefined : readName(input.name);
      if (name === null) return { error: ERRORS.invalidName, id: null };
      const result = await resolveRemoteUrl(input.url);
      if (result.error) return { error: result.error, id: null };
      if (findByUrl(result.url)) return { error: ERRORS.duplicate, id: null };
      const approved = await confirmAction({
        message: `Adicionar o servidor ${hostOf(result.url)}?`,
        detail: `Endereço completo: ${result.url}. Só adicione servidores em que você confia: quem controla o servidor vê o que os seus agentes enviam para ele.`,
        confirmLabel: "Adicionar",
      });
      if (!approved) return { error: ERRORS.cancelled, id: null };
      const remote = { id: randomUUID(), name: name ?? defaultName(result.url), kind: "remote", url: result.url };
      saveConfig({ ...config, servers: [...config.servers, remote] });
      return { error: null, id: remote.id };
    }),
  );
  ipcMain.handle(
    "runelay:switch-server",
    localGuard(async (id) => {
      const target = readId(id) ? findServer(id) : null;
      if (!target) return { error: ERRORS.notFound };
      if (id === config.active) return { error: null };
      const approved = await confirmAction({
        message: `Trocar para ${target.name}?`,
        detail:
          target.kind === "local"
            ? "O runelay vai reiniciar usando o servidor deste computador."
            : `O runelay vai reiniciar conectado a ${target.url}. As páginas desse servidor passam a aparecer nesta janela.`,
        confirmLabel: "Trocar",
      });
      if (!approved) return { error: ERRORS.cancelled };
      await activateServer(id);
      return { error: null };
    }),
  );
  ipcMain.handle(
    "runelay:rename-server",
    localGuard((id, rawName) => {
      if (!readId(id) || !findServer(id)) return { error: ERRORS.notFound };
      if (id === LOCAL_SERVER.id) return { error: ERRORS.renameLocal };
      const name = readName(rawName);
      if (!name) return { error: ERRORS.invalidName };
      saveConfig({ ...config, servers: config.servers.map((entry) => (entry.id === id ? { ...entry, name } : entry)) });
      return { error: null };
    }),
  );
  ipcMain.handle(
    "runelay:remove-server",
    localGuard((id) => {
      if (!readId(id) || !findServer(id)) return { error: ERRORS.notFound };
      if (id === LOCAL_SERVER.id) return { error: ERRORS.removeLocal };
      if (id === config.active) return { error: ERRORS.removeActive };
      saveConfig({ ...config, servers: config.servers.filter((entry) => entry.id !== id) });
      return { error: null };
    }),
  );
  ipcMain.handle(
    "runelay:get-startup",
    guard(() => ({ supported: Boolean(config) && loginItemSupported(), local: isLocalActive(), openAtLogin: readOpenAtLogin() })),
  );
  ipcMain.handle(
    "runelay:agent-key-status",
    guard(async () => ({ ready: Boolean(await agentConnection()) })),
  );
  ipcMain.handle("runelay:save-agent-key", async (event, apiKey) => {
    if (!isFromMainWindow(event)) throw new Error("forbidden");
    if (typeof apiKey !== "string" || apiKey.length < 8 || apiKey.length > MAX_KEY_LENGTH) {
      return { error: ERRORS.invalidRequest };
    }
    const trustedOrigin = isFromLocalUi(event);
    const origin = activeOrigin;
    return agentKeyGate.run(
      async (cancel) => {
        const url = activeUrl();
        const next = await keyStatus(url, apiKey);
        if (next.status !== "valid") return { error: next.status === "invalid" ? ERRORS.invalidKey : ERRORS.unreachable };
        const stored = skillConnection();
        if (stored?.apiKey === apiKey) return { error: null };
        const current = stored ? await keyStatus(stored.url, stored.apiKey) : null;
        const approval = keyApproval({ trustedOrigin, current, next });
        if (approval.required) {
          if (!(await confirmAgentKey(next.organization, approval.organizationChanged))) {
            cancel();
            return { error: ERRORS.cancelled, code: "cancelled" };
          }
          if (origin !== activeOrigin || activeUrl() !== url) return { error: ERRORS.cancelled, code: "cancelled" };
          approval.confirmed = true;
        }
        return storeApiKey(apiKey, approval) ? { error: null } : { error: ERRORS.cancelled, code: "cancelled" };
      },
      { busy: { error: ERRORS.busy, code: "busy" }, cooldown: { error: ERRORS.cooldown, code: "cooldown" } },
    );
  });
  ipcMain.handle("runelay:setup-agents", async (event) => {
    if (!isFromMainWindow(event)) throw new Error("forbidden");
    const sender = event.sender;
    const emit = (payload) => {
      if (!sender.isDestroyed()) sender.send("runelay:setup-progress", payload);
    };
    const origin = activeOrigin;
    return setupGate.run(
      async (cancel) => {
        const connection = skillConnection();
        const checked = connection ? await keyStatus(connection.url, connection.apiKey) : null;
        if (!checked || checked.status === "invalid") return { error: ERRORS.missingKey, code: "missing_key" };
        if (checked.status !== "valid") return { error: ERRORS.unreachable, code: "unreachable" };
        if (!(await confirmSetup(checked.organization))) {
          cancel();
          return { error: ERRORS.cancelled, code: "cancelled" };
        }
        const current = skillConnection();
        if (origin !== activeOrigin || current?.url !== connection.url || current?.apiKey !== connection.apiKey) {
          return { error: ERRORS.cancelled, code: "cancelled" };
        }
        return setupAgents(emit, connection);
      },
      { cooldown: { error: ERRORS.cooldown, code: "cooldown" } },
    );
  });
  ipcMain.handle(
    "runelay:doctor",
    guard(async () => {
      const connection = await agentConnection();
      if (!connection) return { error: ERRORS.missingKey, code: "missing_key", agents: [], checks: [] };
      return { ...(await runDoctorReport(connection)), code: null };
    }),
  );
  ipcMain.handle(
    "runelay:skills-sync-status",
    guard(() => skillSyncSnapshot()),
  );
  ipcMain.handle(
    "runelay:set-skills-sync",
    localGuard((enabled) => {
      if (typeof enabled !== "boolean") return { error: ERRORS.invalidRequest, ...skillSyncSnapshot() };
      setSkillSync(enabled);
      return { error: null, ...skillSyncSnapshot() };
    }),
  );
  ipcMain.handle(
    "runelay:open-path",
    guard(async (path) => {
      if (typeof path !== "string" || !openablePaths.has(path)) return { error: ERRORS.invalidRequest };
      const failure = await shell.openPath(path);
      return { error: failure || null };
    }),
  );
  ipcMain.handle(
    "runelay:set-startup",
    guard((enabled) => {
      if (typeof enabled !== "boolean") return { error: ERRORS.invalidRequest, openAtLogin: readOpenAtLogin() };
      try {
        writeOpenAtLogin(enabled);
      } catch {
        return { error: ERRORS.startupFailed, openAtLogin: readOpenAtLogin() };
      }
      return { error: null, openAtLogin: readOpenAtLogin() };
    }),
  );
};

const chooseServer = () =>
  new Promise((resolve) => {
    let chosen = false;
    chooser = new BrowserWindow({
      width: 560,
      height: 640,
      center: true,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      title: "runelay",
      titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
      backgroundColor: nativeTheme.shouldUseDarkColors ? "#0c0d0e" : "#fdfdfd",
      show: false,
      icon: windowIcon(),
      webPreferences: securePreferences(appFile("chooser", "preload.cjs")),
    });
    chooser.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    chooser.webContents.on("will-navigate", (event) => event.preventDefault());
    ipcMain.handle("chooser:choose", async (event, input) => {
      if (!isFromWindow(event, chooser)) throw new Error("forbidden");
      const result = await resolveChoice(input);
      if (result.error) return { error: result.error };
      if (chosen) return { error: ERRORS.invalidRequest };
      chosen = true;
      writeConfig(result.config);
      ipcMain.removeHandler("chooser:choose");
      handoff = { ready: deferred(), done: deferred() };
      resolve(result.config);
      await handoff.ready.promise;
      const active = activeServer();
      return { error: null, kind: active.kind, host: active.kind === "remote" ? new URL(active.url).host : null };
    });
    ipcMain.handle("chooser:done", (event) => {
      if (!isFromWindow(event, chooser)) throw new Error("forbidden");
      handoff?.done.resolve();
    });
    chooser.once("ready-to-show", () => chooser?.show());
    chooser.on("closed", () => {
      chooser = null;
      ipcMain.removeHandler("chooser:done");
      handoff?.ready.resolve();
      handoff?.done.resolve();
      if (!chosen) app.quit();
    });
    chooser.loadFile(appFile("chooser", "index.html"));
  });

const generateSecrets = () => ({
  secret: randomBytes(32).toString("hex"),
  setupToken: randomBytes(18).toString("hex"),
});

const askPlaintextSecrets = async () => {
  if (plaintextAllowed()) return true;
  const { response } = await dialog.showMessageBox({
    type: "warning",
    buttons: ["Sair", "Guardar sem criptografia"],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
    message: "O cofre de senhas do sistema não está disponível",
    detail:
      "Sem um cofre (por exemplo, GNOME Keyring ou KWallet), a chave que protege os seus tokens fica num arquivo sem criptografia, ao lado dos dados. Quem copiar a pasta do runelay leva os dois. Instale ou destrave um cofre e abra de novo, ou continue mesmo assim.",
  });
  if (response !== 1) return false;
  writePrefs({ allowPlaintextSecrets: true });
  return true;
};

const loadSecrets = async () => {
  const dir = app.getPath("userData");
  mkdirSync(dir, { recursive: true });
  const sealed = join(dir, "secrets.bin");
  const plain = join(dir, "secrets.json");
  if (existsSync(sealed)) return JSON.parse(safeStorage.decryptString(readFileSync(sealed)));
  const secrets = existsSync(plain) ? JSON.parse(readFileSync(plain, "utf8")) : generateSecrets();
  if (!encryptionAvailable()) {
    if (!(await askPlaintextSecrets())) return null;
    writeFileSync(plain, JSON.stringify(secrets, null, 2), { mode: 0o600 });
    return secrets;
  }
  writeFileSync(sealed, safeStorage.encryptString(JSON.stringify(secrets)), { mode: 0o600 });
  rmSync(plain, { force: true });
  return secrets;
};

const portAnswers = (port) =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host: "127.0.0.1" });
    const done = (answered) => {
      socket.destroy();
      resolve(answered);
    };
    socket.setTimeout(PORT_PROBE_MS, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });

const portBindable = (port) =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen({ port, host: "127.0.0.1", exclusive: true }, () => probe.close(() => resolve(true)));
  });

const portFree = async (port) => !(await portAnswers(port)) && (await portBindable(port));

const pickLocalPort = async () => {
  const remembered = Number(readPrefs().localPort);
  const range = Array.from({ length: PORT_ATTEMPTS }, (_, index) => PREFERRED_PORT + index);
  const candidates = [...new Set([...(Number.isInteger(remembered) && remembered > 0 ? [remembered] : []), ...range])];
  for (const port of candidates) if (await portFree(port)) return port;
  return null;
};

const discoveryPath = () => join(userHome(), ".runelay", "desktop.json");

const publishLocalUrl = () => {
  try {
    mkdirSync(dirname(discoveryPath()), { recursive: true });
    writeFileSync(discoveryPath(), JSON.stringify({ url: localOrigin, pid: process.pid }, null, 2), { mode: 0o600 });
  } catch (error) {
    log(`não consegui gravar ${discoveryPath()}: ${error instanceof Error ? error.message : error}`);
  }
};

const unpublishLocalUrl = () => {
  try {
    const stored = JSON.parse(readFileSync(discoveryPath(), "utf8"));
    if (stored?.pid === process.pid) rmSync(discoveryPath(), { force: true });
  } catch {}
};

const healthy = () =>
  fetch(`${localOrigin}/health`, { signal: AbortSignal.timeout(1000) })
    .then((response) => response.ok)
    .catch(() => false);

const waitForServer = async () => {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await healthy()) return true;
    if (server?.exitCode !== null) return false;
    await wait(25);
  }
  return false;
};

const startServer = (secrets) => {
  const userData = app.getPath("userData");
  const log = createWriteStream(join(userData, "server.log"), { flags: "a", mode: 0o600 });
  server = spawn(resource(SERVER), [], {
    env: {
      HOME: process.env.HOME,
      USERPROFILE: process.env.USERPROFILE,
      SYSTEMROOT: process.env.SYSTEMROOT,
      PATH: process.env.PATH,
      RUNELAY_SECRET: secrets.secret,
      RUNELAY_SETUP_TOKEN: secrets.setupToken,
      RUNELAY_DATA: join(userData, "data"),
      RUNELAY_DESKTOP: "true",
      RUNELAY_ENABLE_STDIO: "true",
      WEB_DIST: webDist(),
      PUBLIC_URL: localOrigin,
      HOST: "127.0.0.1",
      PORT: String(localPort),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.pipe(log);
  server.stderr.pipe(log);
};

const firstScreen = async (secrets) => {
  const setup = await fetch(`${localOrigin}/v1/setup`)
    .then((response) => response.json())
    .catch(() => null);
  return setup?.data?.needsSetup ? `${localOrigin}/login?mode=signup&token=${secrets.setupToken}` : localOrigin;
};

const isWebUrl = (url) => {
  try {
    return WEB_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
};

const openExternalSafely = (url) => {
  try {
    const parsed = new URL(url);
    if (!EXTERNAL_PROTOCOLS.has(parsed.protocol) || parsed.username || parsed.password) {
      log(`link externo bloqueado: ${parsed.protocol}`);
      return;
    }
    shell.openExternal(parsed.href).catch(() => null);
  } catch {}
};

const hardenChildWindow = (child) => {
  child.webContents.setWindowOpenHandler(({ url: target }) => {
    openExternalSafely(target);
    return { action: "deny" };
  });
  const keepOnWeb = (event, target) => {
    if (!isWebUrl(target)) event.preventDefault();
  };
  child.webContents.on("will-navigate", keepOnWeb);
  child.webContents.on("will-redirect", keepOnWeb);
};

const isInternal = (url) => {
  if (url === "about:blank") return true;
  try {
    return new URL(url).origin === activeOrigin;
  } catch {
    return false;
  }
};

const promptRemoteFailure = async (_event, code, _description, failedUrl, isMainFrame) => {
  if (!isMainFrame || code === -3 || failurePromptOpen || !window) return;
  failurePromptOpen = true;
  dropHandoff();
  window.show();
  const { response } = await dialog.showMessageBox(window, {
    type: "warning",
    buttons: ["Tentar de novo", "Trocar servidor", "Sair"],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
    message: "Não consegui falar com o servidor",
    detail: `${activeServer().name} (${home}) não respondeu. Confira se o servidor está no ar ou volte para ${LOCAL_SERVER.name}.`,
  });
  failurePromptOpen = false;
  if (response === 0) return window?.loadURL(isInternal(failedUrl) ? failedUrl : home).catch(() => null);
  if (response === 1) return activateServer(LOCAL_SERVER.id);
  app.quit();
};

const createWindow = async (url) => {
  window = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: "runelay",
    ...(process.platform === "darwin" && { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 14, y: 14 } }),
    backgroundColor: "#0c0d0f",
    show: false,
    icon: windowIcon(),
    webPreferences: securePreferences(appFile("preload.cjs")),
  });
  window.webContents.setWindowOpenHandler(({ url: target }) => {
    if (isInternal(target)) return { action: "allow", overrideBrowserWindowOptions: { width: 560, height: 720 } };
    openExternalSafely(target);
    return { action: "deny" };
  });
  window.webContents.on("did-create-window", hardenChildWindow);
  const keepInside = (event, target) => {
    if (isInternal(target)) return;
    event.preventDefault();
    openExternalSafely(target);
  };
  window.webContents.on("will-navigate", keepInside);
  window.webContents.on("will-redirect", keepInside);
  window.once("ready-to-show", () => {
    if (handoff) return handoff.ready.resolve();
    window?.show();
    focusApp();
  });
  window.on("show", applyDock);
  window.on("hide", applyDock);
  window.on("closed", () => {
    window = null;
    applyDock();
    const others = BrowserWindow.getAllWindows().filter((entry) => entry !== panel && !entry.isDestroyed() && entry.isVisible());
    if (panel && others.length === 0) notifyBackground();
  });
  if (activeServer().kind !== "remote") return window.loadURL(url);
  window.webContents.on("did-fail-load", promptRemoteFailure);
  await window.loadURL(url).catch(() => null);
};

const dropHandoff = () => {
  if (!handoff) return;
  handoff.ready.resolve();
  handoff = null;
  chooser?.destroy();
};

const completeHandoff = async () => {
  if (!handoff) return;
  const current = handoff;
  await current.ready.promise;
  await Promise.race([current.done.promise, wait(HANDOFF_TIMEOUT_MS)]);
  if (handoff !== current) return;
  handoff = null;
  if (window && !window.isDestroyed()) {
    window.setOpacity(0);
    window.show();
    focusApp();
  }
  await Promise.all([fade(chooser, 1, 0), fade(window, 0, 1)]);
  window?.setOpacity(1);
  chooser?.destroy();
};

const showWindow = async () => {
  if (window && !window.isDestroyed()) {
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
    focusApp();
    return;
  }
  if (!home) return;
  const entry = pendingEntry ?? home;
  pendingEntry = null;
  await createWindow(entry);
};

// macOS draws a template image in the menu bar's own colour, so the mark is
// as big as the other icons there and follows light and dark bars.
const trayIcon = () =>
  process.platform === "darwin"
    ? nativeImage.createFromPath(appFile("build", "trayTemplate.png"))
    : nativeImage.createFromPath(appFile("build", "icon.png")).resize({
        width: TRAY_ICON_SIZE[process.platform] ?? 22,
        height: TRAY_ICON_SIZE[process.platform] ?? 22,
      });

const formatTime = (date) => date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

const skillSyncState = () => {
  if (!config?.syncSkills) return "off";
  if (skillStatus?.missingKey) return "missing_key";
  if (skillStatus?.ok) return "synced";
  if (skillStatus) return "failed";
  return skillSync?.watching() ? "watching" : "no_folders";
};

const skillSyncSnapshot = () => ({
  enabled: Boolean(config?.syncSkills),
  state: skillSyncState(),
  label: skillStatusLabel(),
  at: skillStatus?.at instanceof Date ? skillStatus.at.toISOString() : null,
  count: skillStatus?.ok ? skillStatus.count : null,
  message: skillStatus && !skillStatus.ok && !skillStatus.missingKey ? (skillStatus.message ?? null) : null,
});

const skillMenuItems = () => [
  {
    label: "Sincronizar skills",
    type: "checkbox",
    checked: Boolean(config?.syncSkills),
    click: (item) => setSkillSync(item.checked),
  },
  { label: skillStatusLabel(), enabled: false },
];

const skillStatusLabel = () => {
  if (!config?.syncSkills) return "Sincronização de skills desligada";
  if (skillStatus?.missingKey) return "Skills: abra o runelay e use Conectar meus agentes";
  if (skillStatus?.ok) return `Skills sincronizadas às ${formatTime(skillStatus.at)}`;
  if (skillStatus) return `Falha ao sincronizar skills às ${formatTime(skillStatus.at)}`;
  return skillSync?.watching() ? "Skills: aguardando mudanças" : "Skills: nenhuma pasta encontrada";
};

const prefersHiddenDock = () => process.platform === "darwin" && Boolean(tray) && readPrefs().hideDock === true;

const windowShown = () => Boolean(window) && !window.isDestroyed() && window.isVisible();

const dockHidden = () => prefersHiddenDock() && !windowShown();

const applyDock = () => {
  if (process.platform !== "darwin" || !app.dock) return;
  if (dockHidden()) return app.dock.hide();
  app.dock.show().catch(() => {});
};

const focusApp = () => {
  if (prefersHiddenDock()) app.focus({ steal: true });
};

const keepOutOfDock = () => {
  if (!dockHidden() || !app.dock.isVisible()) return;
  app.dock.hide();
  focusApp();
};

const setDockVisible = (visible) => {
  writePrefs({ hideDock: !visible });
  applyDock();
  refreshTrayMenu();
};

const dockMenuItems = () =>
  process.platform === "darwin"
    ? [
        {
          label: "Mostrar no Dock",
          type: "checkbox",
          checked: !prefersHiddenDock(),
          click: (item) => setDockVisible(item.checked),
        },
        { type: "separator" },
      ]
    : [];

const trayMenu = () =>
  Menu.buildFromTemplate([
    { label: "Abrir runelay", click: () => showWindow() },
    { label: "Buscar atualizações…", click: () => checkForUpdate(true) },
    { type: "separator" },
    ...skillMenuItems(),
    { type: "separator" },
    ...dockMenuItems(),
    { label: "Sair", click: () => app.quit() },
  ]);

const refreshTrayMenu = () => {
  if (tray) {
    if (process.platform !== "darwin") tray.setContextMenu(trayMenu());
    return;
  }
  if (process.platform === "darwin" && config) Menu.setApplicationMenu(buildMenu());
};

const mcpEndpoint = () => `${activeOrigin}/v1/mcp`;

const panelBounds = () => {
  const anchor = tray.getBounds();
  const center = { x: Math.round(anchor.x + anchor.width / 2), y: Math.round(anchor.y + anchor.height / 2) };
  const { bounds, workArea } = screen.getDisplayNearestPoint(center);
  const below = center.y < bounds.y + bounds.height / 2;
  const minX = workArea.x + PANEL_GAP;
  const maxX = workArea.x + workArea.width - PANEL_WIDTH - PANEL_GAP;
  const x = Math.min(Math.max(center.x - Math.round(PANEL_WIDTH / 2), minX), maxX);
  const height = Math.min(panelHeight, workArea.height - PANEL_GAP * 2);
  const y = below
    ? Math.max(anchor.y + anchor.height + PANEL_GAP, workArea.y)
    : Math.min(anchor.y - height - PANEL_GAP, workArea.y + workArea.height - height - PANEL_GAP);
  panelPlacement = below ? "below" : "above";
  return { x, y, width: PANEL_WIDTH, height };
};

const placePanel = () => {
  if (!panel || panel.isDestroyed() || !tray) return;
  const bounds = panelBounds();
  panel.setBounds(bounds);
  if (panel.getBounds().height !== bounds.height) {
    panel.setResizable(true);
    panel.setBounds(bounds);
    panel.setResizable(false);
  }
  if (process.platform === "darwin") panel.invalidateShadow();
};

const hidePanel = () => {
  if (!panel || panel.isDestroyed() || !panel.isVisible()) return;
  panelHiddenAt = Date.now();
  panel.hide();
};

const createPanel = () => {
  panel = new BrowserWindow({
    width: PANEL_WIDTH,
    height: panelHeight,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: process.platform === "darwin",
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: "runelay",
    webPreferences: { ...securePreferences(appFile("tray", "preload.cjs")), backgroundThrottling: false },
  });
  if (process.platform === "darwin") panel.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
  panel.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  panel.webContents.on("will-navigate", (event) => event.preventDefault());
  panel.on("blur", hidePanel);
  panel.on("hide", () => panel?.webContents.send("tray:hidden"));
  panel.on("closed", () => {
    panel = null;
  });
  panel.loadFile(appFile("tray", "index.html"));
  return panel;
};

const revealPanel = () => {
  if (!panel || panel.isDestroyed()) return;
  placePanel();
  panel.webContents.send("tray:shown", {
    placement: panelPlacement,
    server: { name: activeServer().name, endpoint: mcpEndpoint() },
    locale: knownLocale(),
  });
  panel.show();
  panel.focus();
  if (process.platform === "darwin") setTimeout(() => panel?.invalidateShadow(), PANEL_SHADOW_MS);
};

const showPanel = () => {
  const anchor = tray.getBounds();
  if (!anchor.width && !anchor.height) return showWindow();
  if (panel && !panel.isDestroyed()) return revealPanel();
  createPanel().once("ready-to-show", revealPanel);
};

const togglePanel = () => {
  if (panel && !panel.isDestroyed() && panel.isVisible()) return hidePanel();
  if (Date.now() - panelHiddenAt < PANEL_REOPEN_MS) return;
  showPanel();
};

const panelRequest = async (path, { method = "GET", body, signal } = {}) => {
  try {
    const response = await session.defaultSession.fetch(`${activeOrigin}${path}`, {
      method,
      credentials: "include",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(PANEL_FETCH_MS)]) : AbortSignal.timeout(PANEL_FETCH_MS),
    });
    const payload = await response.json().catch(() => null);
    return { status: response.status, data: payload?.data ?? null };
  } catch {
    return { status: 0, data: null };
  }
};

const systemLocale = () =>
  (app.getPreferredSystemLanguages()[0] ?? app.getLocale()).toLowerCase().startsWith("pt") ? "pt-BR" : "en";

const knownLocale = () => readPrefs().panelLocale ?? systemLocale();

const storedLocale = async () => {
  if (!window || window.isDestroyed() || !isInternal(window.webContents.getURL())) return null;
  try {
    const value = await Promise.race([
      window.webContents.executeJavaScript('localStorage.getItem("runelay-locale")'),
      wait(PANEL_LOCALE_MS).then(() => null),
    ]);
    return PANEL_LOCALES.includes(value) ? value : null;
  } catch {
    return null;
  }
};

const panelLocale = async () => {
  const stored = await storedLocale();
  if (stored && stored !== readPrefs().panelLocale) writePrefs({ panelLocale: stored });
  return stored ?? knownLocale();
};

const plainText = (value) =>
  String(value ?? "")
    .replace(/\*\*/g, "")
    .replace(/[`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const cancelPanelSearch = () => {
  panelSearch?.abort();
  panelSearch = null;
};

const searchPanel = async (query) => {
  cancelPanelSearch();
  const controller = new AbortController();
  panelSearch = controller;
  const { status, data } = await panelRequest(
    `/v1/context/search?${new URLSearchParams({ query, limit: String(PANEL_SEARCH_LIMIT) })}`,
    { signal: controller.signal },
  );
  if (panelSearch === controller) panelSearch = null;
  if (controller.signal.aborted) return { error: "aborted", results: [] };
  if (!Array.isArray(data)) return { error: status === 401 ? "unauthorized" : "failed", results: [] };
  return {
    error: null,
    results: data
      .filter(({ kind, slug }) => Object.hasOwn(PANEL_ITEMS, kind) && typeof slug === "string")
      .map(({ kind, slug, name, description, snippet }) => {
        const title = plainText(name) || slug;
        const same = (value) => [title, slug].some((other) => other.trim().toLowerCase() === value.trim().toLowerCase());
        const text = [plainText(snippet), plainText(description)].find((value) => value && !same(value)) ?? "";
        return { kind, slug, name: title, text };
      }),
  };
};

const noteSlug = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, NOTE_SLUG_WORDS)
    .join("-")
    .slice(0, NOTE_SLUG_LENGTH)
    .replace(/-+$/, "") || "nota";

const noteName = (text) => {
  const line = text.trim().split("\n")[0].trim();
  return line.length > NOTE_NAME_LENGTH ? `${line.slice(0, NOTE_NAME_LENGTH).trimEnd()}…` : line;
};

const captureNote = async (text) => {
  const base = noteSlug(text);
  const slugs = [base, ...Array.from({ length: NOTE_ATTEMPTS - 1 }, () => `${base}-${100 + Math.floor(Math.random() * 900)}`)];
  for (const slug of slugs) {
    const { status } = await panelRequest("/v1/memories", {
      method: "POST",
      body: { slug, name: noteName(text), description: "", type: "project", body: text },
    });
    if (status === 409) continue;
    if (status === 200 || status === 201) return { error: null, slug };
    return { error: status === 401 ? "unauthorized" : status === 0 ? "offline" : "failed", slug: null };
  }
  return { error: "failed", slug: null };
};

const countOf = (value) => (Number.isFinite(value) ? value : null);

const iconOf = (icon) => {
  if (typeof icon !== "string" || !icon) return null;
  if (icon.endsWith(".png")) return { url: new URL(icon, activeOrigin).href, tint: false, bleed: true };
  if (icon.startsWith("/")) return { url: new URL(icon, activeOrigin).href, tint: true, bleed: false };
  return { url: `${SIMPLE_ICONS_URL}/${encodeURIComponent(icon)}/e4e4e7`, tint: false, bleed: false };
};

const panelSnapshot = async () => {
  const { name } = activeServer();
  const [health, memories, skills, sources, activity, calls, catalog] = await Promise.all([
    panelRequest("/health"),
    panelRequest("/v1/memories?limit=1"),
    panelRequest("/v1/skills?limit=1"),
    panelRequest("/v1/sources"),
    panelRequest("/v1/activity/summary?days=7"),
    panelRequest(`/v1/activity/calls?limit=${PANEL_RECENT_CALLS}`),
    panelRequest("/v1/catalog"),
  ]);
  const accounts = Array.isArray(sources.data)
    ? sources.data.map(({ name: source, icon, status }) => ({ name: source, icon: iconOf(icon), needsAuth: status === "needs_auth" }))
    : null;
  const iconFor = (source) => accounts?.find((account) => account.name === source)?.icon ?? null;
  const week = Array.isArray(activity.data?.daily)
    ? activity.data.daily.map(({ day, calls: count, errors }) => ({ day, calls: count, errors }))
    : null;
  const connectors = Array.isArray(catalog.data?.sections)
    ? catalog.data.sections.flatMap(({ items }) => (Array.isArray(items) ? items : [])).filter(({ installed }) => !installed)
    : null;
  return {
    server: { name, endpoint: mcpEndpoint(), online: health.status === 200 },
    signedIn: ![memories, skills, sources, activity, calls, catalog].some(({ status }) => status === 401),
    memories: countOf(memories.data?.total),
    skills: countOf(skills.data?.total),
    accounts,
    week,
    recent: Array.isArray(calls.data?.items)
      ? calls.data.items.map(({ id, source, tool, ok, createdAt }) => ({
          id,
          source,
          tool,
          ok,
          at: createdAt,
          runelay: RESERVED_SOURCES.has(source),
          icon: iconFor(source),
        }))
      : null,
    catalog: connectors
      ? {
          available: connectors.length,
          icons: connectors
            .map(({ name: connector, icon }) => ({ name: connector, icon: iconOf(icon) }))
            .filter(({ icon }) => icon)
            .slice(0, PANEL_CATALOG_ICONS),
        }
      : null,
    skillSync: { state: skillSyncState() },
    locale: await panelLocale(),
  };
};

const openPage = async (path) => {
  const page = new URL(path, activeOrigin).href;
  if (!window || window.isDestroyed()) {
    pendingEntry ??= page;
    return showWindow();
  }
  await showWindow();
  const current = window.webContents.getURL();
  if (current && new URL(current).pathname !== path) await window.loadURL(page).catch(() => null);
};

const panelGuard = (handler) => (event, ...args) => {
  if (!isFromWindow(event, panel)) throw new Error("forbidden");
  return handler(...args);
};

const registerPanelBridge = () => {
  ipcMain.handle(
    "tray:snapshot",
    panelGuard(() => panelSnapshot()),
  );
  ipcMain.handle(
    "tray:open",
    panelGuard(async (target, slug) => {
      const item = Object.hasOwn(PANEL_ITEMS, target) ? PANEL_ITEMS[target] : null;
      const validItem = item && typeof slug === "string" && slug.length <= MAX_SLUG_LENGTH && item.pattern.test(slug);
      if (!validItem && (slug !== undefined || !Object.hasOwn(PANEL_PAGES, target))) return { error: ERRORS.invalidRequest };
      hidePanel();
      if (validItem) await openPage(`${item.path}${slug}`);
      else if (target === "home") await showWindow();
      else await openPage(PANEL_PAGES[target]);
      return { error: null };
    }),
  );
  ipcMain.handle(
    "tray:search",
    panelGuard((query) => {
      if (typeof query !== "string" || query.trim().length < 2 || query.length > MAX_QUERY_LENGTH) {
        return { error: "invalid", results: [] };
      }
      return searchPanel(query.trim());
    }),
  );
  ipcMain.handle(
    "tray:cancel-search",
    panelGuard(() => cancelPanelSearch()),
  );
  ipcMain.handle(
    "tray:capture",
    panelGuard((text) => {
      if (typeof text !== "string" || !text.trim() || text.length > MAX_NOTE_LENGTH) return { error: "invalid", slug: null };
      return captureNote(text.trim());
    }),
  );
  ipcMain.handle(
    "tray:copy-endpoint",
    panelGuard(() => {
      clipboard.writeText(mcpEndpoint());
      return { error: null };
    }),
  );
  ipcMain.handle(
    "tray:quit",
    panelGuard(() => app.quit()),
  );
  ipcMain.handle(
    "tray:hide",
    panelGuard(() => hidePanel()),
  );
  ipcMain.handle(
    "tray:resize",
    panelGuard((height) => {
      if (!Number.isFinite(height)) return;
      const next = Math.min(Math.max(Math.ceil(height), PANEL_MIN_HEIGHT), PANEL_MAX_HEIGHT);
      if (next === panelHeight && panel.getBounds().height === panelBounds().height) return;
      panelHeight = next;
      placePanel();
    }),
  );
};

const popTrayMenu = () => tray.popUpContextMenu(trayMenu());

const createTray = () => {
  if (tray) return;
  tray = new Tray(trayIcon());
  tray.setToolTip("runelay");
  if (process.platform === "darwin") tray.on("right-click", popTrayMenu);
  else tray.setContextMenu(trayMenu());
  tray.on("click", (event) => (process.platform === "darwin" && event.ctrlKey ? popTrayMenu() : togglePanel()));
  Menu.setApplicationMenu(buildMenu());
  applyDock();
};

const startSkillSync = () => {
  skillSync?.stop();
  skillSync = null;
  if (!config?.syncSkills) return refreshTrayMenu();
  const connection = skillConnection();
  if (!connection) {
    if (!skillStatus?.missingKey) log(`skills: sem chave de API para ${activeServer().name}; sincronização parada até Conectar meus agentes.`);
    skillStatus = { missingKey: true };
    return refreshTrayMenu();
  }
  if (skillStatus?.missingKey) skillStatus = null;
  skillSync = createSkillSync({
    directories: skillDirectories(userHome(), process.env.RUNELAY_SKILLS_DIR),
    connection,
    log,
    onStatus: (status) => {
      skillStatus = status;
      refreshTrayMenu();
    },
  });
  skillSync.start();
  refreshTrayMenu();
};

const setSkillSync = (enabled) => {
  saveConfig({ ...config, syncSkills: enabled });
  startSkillSync();
};

const notifyBackground = () => {
  if (readPrefs().backgroundNoticeShown || !Notification.isSupported()) return;
  writePrefs({ backgroundNoticeShown: true });
  const body = isLocalActive()
    ? `O runelay continua rodando em segundo plano para os seus agentes. Para sair de vez, use Sair no ícone ${TRAY_PLACE}.`
    : `O runelay continua aberto no ícone ${TRAY_PLACE}. Para sair de vez, use Sair nesse ícone.`;
  new Notification({ title: "runelay", body }).show();
};

const messageBox = (options) =>
  window && !window.isDestroyed() ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options);

const RELEASES_PAGE = "https://github.com/runelay/runelay/releases/latest";

const UPDATE_ERRORS = {
  unsigned: "Esta versão do runelay não tem a chave para conferir atualizações.",
  missing_manifest: "A versão nova não tem o manifesto assinado.",
  bad_signature: "A assinatura do manifesto da versão nova não confere.",
  missing_hash: "O manifesto assinado não cita o instalador desta plataforma.",
  mismatch: "O instalador baixado não confere com o manifesto assinado e foi apagado.",
};

const openReleasePage = async (update, reason) => {
  const { response } = await messageBox({
    type: "warning",
    message: "Não dá para instalar esta atualização automaticamente",
    detail: `${UPDATE_ERRORS[reason] ?? reason} Baixe a versão ${update.version} pela página oficial de releases.`,
    buttons: ["Abrir a página de releases", "Agora não"],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) openExternalSafely(update.pageUrl ?? RELEASES_PAGE);
};

const verifyInstaller = async (file, hash) => {
  if ((await sha256File(file)) === hash) return;
  rmSync(file, { force: true });
  throw new Error(UPDATE_ERRORS.mismatch);
};

const downloadInstaller = async ({ fileName, url }) => {
  const target = join(app.getPath("downloads"), fileName);
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Download respondeu ${response.status}`);
  const total = Number(response.headers.get("content-length")) || 0;
  let received = 0;
  const progress = async function* (source) {
    for await (const chunk of source) {
      received += chunk.length;
      if (total && window && !window.isDestroyed()) window.setProgressBar(received / total);
      yield chunk;
    }
  };
  try {
    await pipeline(Readable.fromWeb(response.body), progress, createWriteStream(target));
  } catch (error) {
    rmSync(target, { force: true });
    throw error;
  } finally {
    if (window && !window.isDestroyed()) window.setProgressBar(-1);
  }
  return target;
};

const openInstaller = async (file) => {
  if (process.platform === "linux") {
    chmodSync(file, 0o755);
    shell.showItemInFolder(file);
    await messageBox({
      type: "info",
      message: "A versão nova foi baixada",
      detail: `Feche o runelay e abra o arquivo novo:\n${file}`,
    });
    return;
  }
  const failure = await shell.openPath(file);
  if (failure) throw new Error(failure);
  if (process.platform === "win32") return app.quit();
  const { response } = await messageBox({
    type: "info",
    message: "O instalador abriu",
    detail: "Feche o runelay, arraste o runelay novo para Aplicativos e abra de novo.",
    buttons: ["Fechar o runelay", "Depois"],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) app.quit();
};

const checkForUpdate = async (manual = false) => {
  if (updateBusy || (!manual && !app.isPackaged)) return;
  updateBusy = true;
  let downloading = false;
  try {
    const update = await findUpdate({ current: app.getVersion(), platform: process.platform, arch: process.arch });
    if (!update) {
      if (manual) await messageBox({ type: "info", message: `Você já está na versão mais recente (${app.getVersion()}).` });
      return;
    }
    if (!manual && readPrefs().skippedUpdate === update.version) return;
    const { response } = await messageBox({
      type: "info",
      message: `runelay ${update.version} disponível`,
      detail: `Você está na ${app.getVersion()}. O instalador vai para a pasta Downloads e abre em seguida.`,
      buttons: ["Baixar e instalar", "Agora não", "Pular esta versão"],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 2) writePrefs({ skippedUpdate: update.version });
    if (response !== 0) return;
    const expected = await fetchExpectedHash(update).catch((error) => ({
      error: error instanceof Error ? error.message : String(error),
    }));
    if (expected.error) return openReleasePage(update, expected.error);
    downloading = true;
    if ((!window || window.isDestroyed()) && Notification.isSupported()) {
      new Notification({ title: `Baixando o runelay ${update.version}…`, body: "O instalador abre quando terminar." }).show();
    }
    const file = await downloadInstaller(update);
    await verifyInstaller(file, expected.hash);
    await openInstaller(file);
  } catch (error) {
    if (manual || downloading) dialog.showErrorBox("Não consegui atualizar", error instanceof Error ? error.message : String(error));
  } finally {
    updateBusy = false;
  }
};

const scheduleUpdateChecks = () => {
  setTimeout(() => checkForUpdate(), UPDATE_FIRST_CHECK_MS);
  setInterval(() => checkForUpdate(), UPDATE_CHECK_INTERVAL_MS);
};

const fail = (message) => {
  dialog.showErrorBox("runelay não abriu", message);
  app.quit();
};

const openRemote = async (hidden) => {
  home = activeServer().url;
  activeOrigin = new URL(home).origin;
  createTray();
  startSkillSync();
  if (hidden && tray) return;
  await createWindow(home);
  await completeHandoff();
};

const openLocal = async (hidden) => {
  const port = await pickLocalPort();
  if (!port) {
    return fail(`As portas ${PREFERRED_PORT} a ${PREFERRED_PORT + PORT_ATTEMPTS - 1} estão ocupadas. Feche o que estiver usando uma delas e abra de novo.`);
  }
  if (port !== PREFERRED_PORT) log(`porta ${PREFERRED_PORT} ocupada; servidor local em ${port}`);
  localPort = port;
  localOrigin = originFor(port);
  let secrets;
  try {
    secrets = await loadSecrets();
  } catch {
    return fail("Não consegui ler a chave do runelay no cofre do sistema (Keychain). Abra de novo e permita o acesso quando o sistema pedir.");
  }
  if (!secrets) return app.quit();
  startServer(secrets);
  if (!(await waitForServer())) {
    return fail(`O servidor não subiu. Veja o log em ${join(app.getPath("userData"), "server.log")}.`);
  }
  writePrefs({ localPort });
  publishLocalUrl();
  home = localOrigin;
  activeOrigin = localOrigin;
  createTray();
  startSkillSync();
  const entry = await firstScreen(secrets);
  if (hidden) {
    pendingEntry = entry;
    return;
  }
  await createWindow(entry);
  await completeHandoff();
};

const protocolUrlIn = (argv) => argv.find((arg) => arg.startsWith(`${PROTOCOL}://`)) ?? null;

const licenseKeyFrom = (url) => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== `${PROTOCOL}:` || parsed.hostname !== "activate") return null;
    const key = (parsed.searchParams.get("key") ?? "").replace(/\s+/g, "");
    return key && key.length <= MAX_LICENSE_LENGTH ? key : null;
  } catch {
    return null;
  }
};

const openLicense = async (key) => {
  if (!launched || !activeOrigin) {
    pendingLicense = key;
    return;
  }
  const page = new URL(LICENSE_PAGE_PATH, activeOrigin);
  page.hash = new URLSearchParams({ key }).toString();
  if (window && !window.isDestroyed()) {
    await window.loadURL(page.href).catch(() => null);
    return showWindow();
  }
  pendingEntry = page.href;
  await showWindow();
};

const handleProtocolUrl = (url) => {
  const key = licenseKeyFrom(url);
  if (key) return openLicense(key);
};

if (!app.requestSingleInstanceLock()) app.quit();

if (app.isPackaged) app.setAsDefaultProtocolClient(PROTOCOL);
else app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [app.getAppPath()]);

pendingLicense = licenseKeyFrom(protocolUrlIn(process.argv));

app.on("open-url", (event, url) => {
  event.preventDefault();
  handleProtocolUrl(url);
});

app.on("second-instance", (_event, argv) => {
  const key = licenseKeyFrom(protocolUrlIn(argv));
  if (key && launched) return openLicense(key);
  if (key) pendingLicense = key;
  if (!window && !chooser && runsInBackground()) return showWindow();
  const target = window ?? (chooser?.isVisible() ? chooser : null);
  if (target?.isMinimized()) target.restore();
  target?.focus();
});

const denyPermissions = (target) => {
  target.setPermissionRequestHandler((_webContents, permission, callback) => callback(ALLOWED_PERMISSIONS.has(permission)));
  target.setPermissionCheckHandler((_webContents, permission) => ALLOWED_PERMISSIONS.has(permission));
  target.setDevicePermissionHandler(() => false);
};

app.on("web-contents-created", (_event, contents) => {
  contents.on("will-attach-webview", (event) => event.preventDefault());
});

app.whenReady().then(async () => {
  denyPermissions(session.defaultSession);
  if (!app.isPackaged && process.platform === "darwin") {
    app.dock?.setIcon(devIcon());
    app.setLoginItemSettings({ openAtLogin: false });
  }
  Menu.setApplicationMenu(buildMenu());
  registerBridge();
  registerPanelBridge();
  const stored = readConfig();
  config = stored ?? (await chooseServer());
  Menu.setApplicationMenu(buildMenu());
  scheduleUpdateChecks();
  if (app.isPackaged) refreshAutostart();
  const hidden = Boolean(stored) && openedHidden();
  await (activeServer().kind === "remote" ? openRemote(hidden) : openLocal(hidden));
  launched = true;
  const key = pendingLicense;
  pendingLicense = null;
  if (key) await openLicense(key);
});

app.on("did-become-active", keepOutOfDock);

app.on("activate", async () => {
  keepOutOfDock();
  if (!window && home) await showWindow();
});

app.on("window-all-closed", () => {
  if (runsInBackground()) return notifyBackground();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  skillSync?.stop();
  unpublishLocalUrl();
  if (server) server.kill();
});
