<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg" />
  <img src=".github/assets/banner-light.svg" alt="runelay: all your agents, one brain" width="100%" />
</picture>

<p align="center">
  <img alt="FSL-1.1-MIT" src="https://img.shields.io/badge/license-FSL--1.1--MIT-f0a050?style=flat-square" />
  <img alt="self-hosted" src="https://img.shields.io/badge/self--hosted-docker-2496ED?style=flat-square&logo=docker&logoColor=white" />
  <img alt="MCP" src="https://img.shields.io/badge/protocol-MCP-7c5cff?style=flat-square" />
  <img alt="Bun" src="https://img.shields.io/badge/runtime-bun-fbf0df?style=flat-square&logo=bun&logoColor=black" />
  <img alt="SQLite" src="https://img.shields.io/badge/db-sqlite-0f80cc?style=flat-square&logo=sqlite&logoColor=white" />
</p>

<p align="center"><a href="https://runelay.com">runelay.com</a></p>

<p align="center">
  Connect Linear, GitHub and Notion <b>once</b>. Bring the skills and memories you already have.<br />
  Claude Code, Codex, Cursor, Antigravity and Grokbot all see the same tools and the same context, from <b>your</b> server.
</p>

<p align="center">
  <a href="#-quick-start"><b>Quick start</b></a> ·
  <a href="#-connect-your-agents"><b>Connect agents</b></a> ·
  <a href="https://docs.runelay.com"><b>Docs</b></a> ·
  <a href="https://x.com/andersonbrdev"><b>Follow the build</b></a> ·
  <a href="https://github.com/sponsors/Andsu-dev"><b>☕ Support</b></a>
</p>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/dark-overview.webp" />
    <img src=".github/assets/light-overview.webp" alt="runelay dashboard: connected accounts, tool calls per agent and recent activity" width="960" />
  </picture>
</p>

## ✨ Why

Every agent lives on its own island. You log into Linear four times, copy the same skill to four folders, and teach Claude a rule that Codex never hears about.

runelay is the bridge: **one MCP endpoint, on your server**, in front of every account, skill and memory. It runs no model. Your agent thinks; runelay is where it finds tools and context.

## 🎬 Features

<table>
<tr>
<td width="45%">
<h3>Connect once, every agent gets it</h3>
<p>Search the catalog and install a connector with one click. Public ones are ready right away, the rest ask for an OAuth sign-in once. Every agent in the organization sees its tools.</p>
<p><a href="https://docs.runelay.com/connections/">Docs →</a></p>
</td>
<td><img src=".github/assets/features/catalog.webp" alt="Searching the catalog for Hugging Face and installing it with one click" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>Memory your agents share</h3>
<p>Notes linked with <code>[[slug]]</code>, versioned and checked for broken links or isolated notes. Switch to the graph to see how they connect.</p>
<p><a href="https://docs.runelay.com/memories-and-skills/">Docs →</a></p>
</td>
<td><img src=".github/assets/features/memory.webp" alt="The memory list switching to the graph view of linked notes" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>Skills that travel</h3>
<p>Your <code>SKILL.md</code> folders in one place. Turn a skill off without deleting it, open it to read or edit the instructions.</p>
<p><a href="https://docs.runelay.com/memories-and-skills/#skills">Docs →</a></p>
</td>
<td><img src=".github/assets/features/skills.webp" alt="Turning a skill off and on, then opening its SKILL.md" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>One key per agent</h3>
<p>Create a key for each agent and get its config ready to paste for Claude Code, Codex, Grok and Cursor. Revoke one without touching the others.</p>
<p><a href="https://docs.runelay.com/connect-agents/">Docs →</a></p>
</td>
<td><img src=".github/assets/features/keys.webp" alt="Creating an API key for Grok and showing the config for each agent" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>See what your agents use</h3>
<p>Calls, error rate and daily activity on the overview. The activity log shows every tool call, live, filtered by agent or connector.</p>
<p><a href="https://docs.runelay.com/security/#abuse-and-visibility">Docs →</a></p>
</td>
<td><img src=".github/assets/features/usage.webp" alt="The overview charts, then the activity log filtered by the Codex agent" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>Hook up every agent in one command</h3>
<p>The setup guide gives you one command that installs the CLI, signs in through the browser and wires every agent on the computer. Each one gets a check when it is using runelay.</p>
<p><a href="https://docs.runelay.com/cli/#setup">Docs →</a></p>
</td>
<td><img src=".github/assets/features/setup.webp" alt="The setup guide with the one-line command and a check for each connected agent" width="100%" /></td>
</tr>
</table>

## 🚀 Quick start

```sh
curl -fsSL runelay.com/install | sh
```

That is it. The script creates `~/runelay`, writes a `.env` with a fresh `RUNELAY_SECRET`, pulls the image and starts it on `127.0.0.1:4312`. Open the link it prints, create your account and follow **Acesso → Configurar agentes**.

### Or the desktop app

No Docker needed: grab runelay for [Mac (Apple silicon)](https://runelay.com/download/mac), [Mac (Intel)](https://runelay.com/download/mac-intel), [Windows](https://runelay.com/download/windows) or [Linux](https://runelay.com/download/linux) (AppImage, also for [arm64](https://runelay.com/download/linux-arm)). The app runs the same server on `127.0.0.1:4312`, so the CLI and your agents find it on their own. Data lives in the app folder (`~/Library/Application Support/runelay` on Mac); the secret is kept in the system keychain when one is available.

The builds are not signed yet. On Mac, right-click the app and choose **Open** the first time. On Windows, choose **More info → Run anyway**. Keep the app running while your agents use it; quitting it stops the server.

### Migrate in one command

On the computer where your agents live:

```sh
curl -fsSL runelay.com/cli | sh
runelay migrate
```

`migrate` logs in through the browser if needed, then reads Claude Code, Codex, Cursor, Grok, Gemini and OpenCode: MCP servers, memories, skills and global instructions. It shows a summary per agent, asks once and sends everything.

Some accounts come connected, others ask for login, and local command servers stay on the agent. What each agent brings: [Migrate from your agents](https://docs.runelay.com/migrate/).

Installer options, Docker Compose by hand, building from source, HTTPS and environment variables: [Self-hosting](https://docs.runelay.com/self-hosting/).

### Security settings

All optional. The defaults fit a self-hosted install behind `127.0.0.1`.

| Variable | Default | What it does |
|---|---|---|
| `RUNELAY_TRUSTED_PROXY` | empty | Where the client IP comes from. Empty: the socket address (forwarding headers are ignored). `cloudflare`: `CF-Connecting-IP`. A number `N`: the entry the last `N` proxies appended to `X-Forwarded-For`. Only set it when every request really goes through that proxy. |
| `RUNELAY_RATE_LIMIT_PER_MINUTE` | `240` | Requests per minute per API key or logged-in user. |
| `RUNELAY_ORG_RATE_LIMIT_PER_MINUTE` | `1200` | Requests per minute per organization, across all its keys and users. |
| `RUNELAY_IP_RATE_LIMIT_PER_MINUTE` | `300` | Requests per minute per client IP on public routes (`/v1/auth/*`, `/v1/setup`, `/v1/cli/auth`, invitations, Drive links). |
| `RUNELAY_AUTH_RATE_LIMIT_PER_MINUTE` | `10` | Sign-in, sign-up and password changes per minute per client IP. Always on, whatever `NODE_ENV` is. |
| `RUNELAY_LOGIN_MAX_FAILURES` | `5` | Wrong passwords before an account is locked; the lock starts at 30 s and doubles up to 15 min. |
| `RUNELAY_BODY_LIMIT_BYTES` | `1048576` | Largest request body. |
| `RUNELAY_IMPORT_BODY_LIMIT_BYTES` | `26214400` | Largest body on `/v1/memories/import`, `/v1/sources/import` and `/v1/skills/*`. |
| `RUNELAY_IDLE_TIMEOUT_SECONDS` | `120` | Closes connections idle for longer than this (max 255). |
| `RUNELAY_QUOTAS` | `false` | Turns on the per-organization quotas below. |
| `RUNELAY_MAX_MEMORIES` | `10000` | Memories per organization. |
| `RUNELAY_MAX_SKILL_FILES` | `5000` | Skill files per organization. |
| `RUNELAY_MAX_MEMORY_VERSIONS` | `50` | Versions kept per memory; older ones are deleted. |
| `RUNELAY_MAX_IMPORT_ITEMS` | `500` | Items accepted in one import. |
| `RUNELAY_SECRET_PREVIOUS` | empty | The old `RUNELAY_SECRET` during a rotation, so stored tokens still open. |
| `RUNELAY_CLOUD_MODE` | `false` | Hosted mode: forces stdio connectors off, signup closed, `RUNELAY_TRUSTED_PROXY=cloudflare` and quotas on. |

Stored OAuth tokens and connector configs are sealed with AES-256-GCM under a key derived from `RUNELAY_SECRET` (HKDF, one key per purpose) and bound to their organization and row. The database files are created with mode `0600` and deleted rows are overwritten (`secure_delete`).

## 🤖 Connect your agents

1. In the panel, open **Acesso → Configurar agentes**. The guide walks you through connecting accounts, creating a key and wiring each client.
2. Or paste the config yourself (replace the URL and key):

**Claude Code**

```sh
claude mcp add --scope user --transport http runelay https://runelay.example.com/v1/mcp \
  --header "Authorization: Bearer rnl_..."
```

Codex, Grok and Cursor configs: [Connect agents](https://docs.runelay.com/connect-agents/).

**All of them at once** with the CLI (see below): `runelay login`, then `runelay connect`.

## 📥 Bring your context

The `runelay` CLI runs on your computer, because that is where your agents keep their files. Install it, log in through the browser, done: no env vars, no keys to copy.

```sh
curl -fsSL runelay.com/cli | sh

runelay login      # finds your server, opens the browser, saves this computer's key
runelay status     # server, organization and what is stored in it
runelay open       # opens the dashboard in the browser
runelay push       # memories, skills and global instructions from every installed agent
runelay pull       # brief into CLAUDE.md and AGENTS.md, new skills into ~/.claude/skills
runelay sync       # push, then pull
runelay connect    # registers the runelay MCP in Claude Code, Codex, Cursor and Grok
runelay import     # MCP servers from Claude, Codex, Grok and Cursor configs become connections
runelay logout     # revokes this computer's key and clears the config
```

Every command, CI usage and what `push` reads from each agent: [CLI](https://docs.runelay.com/cli/) and [Memories and skills](https://docs.runelay.com/memories-and-skills/).

## 📖 Docs

Everything else lives at **[docs.runelay.com](https://docs.runelay.com)**:

- [MCP tools](https://docs.runelay.com/mcp-tools/) and [REST API](https://docs.runelay.com/rest-api/)
- [🔒 Security](https://docs.runelay.com/security/)
- [Operations: backup, update, health](https://docs.runelay.com/operations/)
- [Integrations](https://docs.runelay.com/integrations/) and [Desktop app](https://docs.runelay.com/desktop-app/)
- [Troubleshooting](https://docs.runelay.com/troubleshooting/) and [FAQ](https://docs.runelay.com/faq/)
- [Development](https://docs.runelay.com/development/)

## 🗺️ Roadmap

- Tools page with per-tool approval policies
- Organization members and invites
- Activity log per API key
- Menu bar app for macOS (reconnect alerts)

## ☕ Support runelay

runelay is source-available under FSL-1.1-MIT and built by one person. If it saves you time, sponsoring it on GitHub keeps it alive: [github.com/sponsors/Andsu-dev](https://github.com/sponsors/Andsu-dev).

<br />

<p align="center">
  FSL-1.1-MIT · made by <a href="https://x.com/andersonbrdev"><b>@andersonbrdev</b></a> · <a href="https://runelay.com">runelay.com</a>. Follow the build on X.
</p>
