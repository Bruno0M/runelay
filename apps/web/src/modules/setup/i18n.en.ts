import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { setupMessages as ptBR } from "./i18n.pt-BR";

export const setupMessages: MessagesShape<typeof ptBR> = {
  page: {
    title: "Set up agents",
    description: "A few steps so all your agents share the same accounts and the same context.",
  },
  progress: "{completed} of {total}",
  skip: "Skip for now",
  later: "Leave it for later",
  openCatalog: "Open catalog",
  copyClientConfig: "Copy {client} config",
  agentKey: {
    create: "Generate {client} key",
    creating: "Generating the {client} key…",
    onceNote: "This key belongs to {client} alone and shows only now. You can revoke it anytime in",
  },
  sourcesConnected: {
    one: "You already have {count} connected account.",
    other: "You already have {count} connected accounts.",
  },
  reloginPending: {
    one: "1 account needs you to sign in again.",
    other: "{count} accounts need you to sign in again.",
  },
  relogin: "Sign in again",
  agents: {
    commandLabel: "Paste it into Terminal (Applications › Utilities › Terminal) and press Enter",
    copyCommand: "Copy command",
    commandCaption: "Installs runelay, opens the browser for you to approve and hooks up your agents. Takes 1 minute.",
    waiting: "Waiting for your agents to show up…",
    waitingHint: "Open Claude Code or Cursor and send any message.",
    using: "{agent} is using runelay",
    notYet: "{agent} not yet",
    notYetHint: "Open {agent} and send any message.",
    named: "{agent}",
    cursorRules:
      "Optional: paste the runelay rule into Cursor → Settings → Rules → User Rules so it always uses your memories.",
    advanced: "Set it up by hand (advanced)",
  },
  done: {
    title: "All set.",
    using: "Using runelay:",
    tryIt: 'Open {agent} and ask: "what do you know about me?"',
    overview: "Go to overview",
  },
  steps: {
    desktop: {
      title: "Keep runelay always on",
      description:
        "Agents only find runelay while the app is running. With this option it opens with your computer, and closing the window keeps it in the tray instead of quitting.",
      doneSummary: "Opens with the computer.",
    },
    agents: {
      title: "Hook up your agents",
      description:
        "One command: it brings your memories, skills and accounts and hooks every agent on the computer up to runelay.",
      doneSummary: "Agents using runelay.",
      live: {
        one: "{agents} is using runelay.",
        other: "{agents} are using runelay.",
      },
      pending: {
        one: "{agents} joins when you open it.",
        other: "{agents} join when you open them.",
      },
    },
    accounts: {
      title: "Connect the accounts still missing",
      description:
        "Start with the ones asking to sign in again. Sign-ins stay safely stored in runelay, never in the agent.",
      doneSummary: "Accounts up to date.",
    },
  },
  desktop: {
    retry: "Try again",
    retryLabel: "Try connecting the agents again",
    openFile: "Open file",
    openFileLabel: "Open the instructions file",
    signIn: "Sign in to accounts",
    noAgents:
      "We didn't find any known agent on this computer. Just installed one? Click again. Using another app? Hook it up below.",
    pendingLogins: "Accounts asking you to sign in again: {count}",
    imported: "Brought {memories} memories and {skills} skills into runelay.",
    state: {
      pending: "In progress",
      ok: "Done",
      warn: "Needs attention",
    },
    steps: {
      preparing: "Getting ready…",
      detect: "Looking for your agents…",
      migrate: "Bringing memories and skills…",
      connect: "Hooking the agents up to runelay…",
      pull: "Updating the agents' instructions…",
      doctor: "Checking everything worked…",
    },
    agent: {
      pending: "Connecting {agent}…",
      ready: "{agent} now uses runelay",
      memoryReady: "{agent} now keeps its memories in runelay",
      notHooked: "Couldn't hook {agent} up to runelay",
      memoryOn: "{agent} still keeps memories on its own",
      detail: {
        notRegistered: "runelay isn't in its MCP config yet. Try again.",
        memoryOn: "Its own memory is still on.",
        memoryManual: "Turn off its own memory in the app's settings.",
        memoryError: "Couldn't check its memory.",
      },
    },
    errors: {
      generic: "Something went wrong. Try again.",
      unsupported: "This version of the app can't connect agents. Update runelay.",
      missingKey: "This computer doesn't have a key for this server yet.",
      cliFailed: "Couldn't check the agents on this computer.",
      unauthorized: "This computer's key no longer works on this server.",
      rateLimited: "Too many attempts in a row. Wait a minute and try again.",
      unreachable: "Couldn't reach the runelay server.",
      details: "Details",
    },
    checks: {
      instructions:
        "An instructions file tells the agent to save memories outside runelay. Open it and delete that line.",
      skills: "Some skills haven't reached runelay yet",
      leftoverMemories: "Some old memories were left on this computer",
    },
    agents: {
      title: "Connect my agents",
      description:
        "One click: runelay finds the agents installed on this computer, brings in their memories and skills, and takes care of the rest.",
      doneDescription: "Your agents already use runelay. Installed a new agent? Check again.",
      action: "Connect my agents",
      recheck: "Check again",
    },
    manual: {
      toggle: "My agent isn't listed",
      explain: "Any app that accepts an MCP server works. Paste these two values into its MCP settings.",
      serverUrl: "Server URL",
      copyUrl: "Copy server URL",
      name: "Agent name",
      defaultName: "other agent",
      generate: "Generate key",
      generateLabel: "Generate a key just for this agent",
      header: "Header",
      copyHeader: "Copy Authorization header",
      onceNote: "The key shows only now and belongs to this agent alone. You can revoke it anytime in",
      keysLink: "API keys",
      json: "Or paste this ready-made config",
      copyJson: "Copy JSON config",
      guides: "See guides per agent",
    },
    accounts: {
      title: "Connect my accounts",
      description:
        "Linear, GitHub, Notion and the rest get connected once, here, and show up in every agent. Sign-ins stay safely stored in runelay.",
      afterMigrate: {
        one: "Step 1 already brought {count} account from your agents. Connect the accounts still missing here.",
        other: "Step 1 already brought {count} accounts from your agents. Connect the accounts still missing here.",
      },
      action: "Connect my accounts",
      actionMissing: "Connect the missing ones",
      skip: "Leave it for later",
    },
  },
  celebration: {
    dialogTitle: "All set",
    supportAction: "Support the project",
  },
};
