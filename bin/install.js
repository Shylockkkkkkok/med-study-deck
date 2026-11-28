#!/usr/bin/env node
// Install the med-study-deck agent skill into local coding agents.
//
//   npx med-study-deck                          install for detected agents (user scope)
//   npx med-study-deck --target claude-code -a codex
//   npx med-study-deck --project               install into the current project
//   npx med-study-deck --dir ~/my-skills       install into any skills directory
//   npx med-study-deck --list
//   npx med-study-deck --uninstall
//
// The skill itself lives in skills/med-study-deck and follows the Agent Skills
// format, so `npx skills add Shylockkkkkkok/med-study-deck` also works.

"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SKILL_NAME = "med-study-deck";
const PACKAGE = require("../package.json");
const SOURCE = path.join(__dirname, "..", "skills", SKILL_NAME);
const SKIP = new Set([".git", "node_modules", "__pycache__", ".DS_Store", ".pytest_cache"]);

const TARGETS = {
  "claude-code": {
    label: "Claude Code",
    markers: [".claude"],
    global: ["~/.claude/skills"],
    project: [".claude/skills"],
  },
  codex: {
    label: "Codex",
    markers: [".codex"],
    codexHome: true,
    global: [],
    project: [".agents/skills"],
  },
  cursor: {
    label: "Cursor",
    markers: [".cursor"],
    global: ["~/.cursor/skills"],
    project: [".agents/skills"],
  },
  "gemini-cli": {
    label: "Gemini CLI",
    markers: [".gemini"],
    global: ["~/.gemini/skills"],
    project: [".agents/skills"],
  },
  opencode: {
    label: "OpenCode",
    markers: [".config/opencode"],
    global: ["~/.config/opencode/skills"],
    project: [".agents/skills"],
  },
  "github-copilot": {
    label: "GitHub Copilot",
    markers: [".copilot"],
    global: ["~/.copilot/skills"],
    project: [".agents/skills"],
  },
  windsurf: {
    label: "Windsurf",
    markers: [".codeium/windsurf"],
    global: ["~/.codeium/windsurf/skills"],
    project: [".windsurf/skills"],
  },
  universal: {
    label: "Universal (.agents)",
    markers: [],
    global: ["~/.agents/skills"],
    project: [".agents/skills"],
  },
};

const ALIASES = {
  claude: "claude-code",
  "claude-code": "claude-code",
  anthropic: "claude-code",
  codex: "codex",
  cursor: "cursor",
  gemini: "gemini-cli",
  "gemini-cli": "gemini-cli",
  opencode: "opencode",
  copilot: "github-copilot",
  "github-copilot": "github-copilot",
  windsurf: "windsurf",
  universal: "universal",
  agents: "universal",
  all: "all",
};

const HELP = `med-study-deck ${PACKAGE.version} — offline medical flashcards and quizzes as an agent skill

Usage:
  npx med-study-deck [install] [options]
  npx med-study-deck --list
  npx med-study-deck --uninstall [options]

Options:
  -a, --target <names>  Agents to install for, comma-separated or repeated.
                        ${Object.keys(TARGETS).join(", ")}, all
  -d, --dir <path>      Install into any skills directory (repeatable).
      --project         Install into the current project instead of the user scope.
  -g, --global          Install into the user scope (default).
  -l, --list            Show detected agents and installation status.
      --uninstall       Remove the skill from the selected agents.
      --dry-run         Print what would happen without writing files.
  -f, --force           Overwrite a directory that does not look like this skill.
  -y, --yes             Do not prompt (accepted for script compatibility).
  -h, --help            Show this help.
  -v, --version         Print the version.

Without --target, the installer detects installed agents and installs for each.
If none are detected it uses the universal ~/.agents/skills location. The skill
follows the Agent Skills format, so any agent that reads SKILL.md can use it.
`;

function home() {
  return os.homedir();
}

function expand(value) {
  if (value === "~") return home();
  if (value.startsWith("~/") || value.startsWith("~\\")) return path.join(home(), value.slice(2));
  return value;
}

function codexHome() {
  return process.env.CODEX_HOME ? path.resolve(expand(process.env.CODEX_HOME)) : path.join(home(), ".codex");
}

function globalDirs(name) {
  const target = TARGETS[name];
  if (target.codexHome) return [path.join(codexHome(), "skills")];
  return target.global.map((entry) => path.resolve(expand(entry)));
}

function projectDirs(name) {
  return TARGETS[name].project.map((entry) => path.resolve(process.cwd(), entry));
}

function isDetected(name) {
  const target = TARGETS[name];
  if (target.codexHome) return fs.existsSync(codexHome());
  return target.markers.some((marker) => fs.existsSync(path.join(home(), marker)));
}

function normalizeTarget(value) {
  const key = value.trim().toLowerCase();
  const resolved = ALIASES[key];
  if (!resolved) {
    fail(`Unknown target "${value}". Choose one of: ${Object.keys(TARGETS).join(", ")}, all`);
  }
  return resolved;
}

function parseArgs(argv) {
  const options = {
    targets: [],
    dirs: [],
    scope: "global",
    list: false,
    install: true,
    dryRun: false,
    force: false,
    help: false,
    version: false,
  };
  const args = [...argv];
  if (args[0] === "install" || args[0] === "add") args.shift();
  if (args[0] === "uninstall" || args[0] === "remove") {
    options.install = false;
    args.shift();
  }
  if (args[0] === "list") {
    options.list = true;
    args.shift();
  }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = () => {
      if (index + 1 >= args.length) fail(`Missing value for ${arg}`);
      index += 1;
      return args[index];
    };
    if (arg === "-a" || arg === "--target" || arg === "--agent" || arg === "--agents") {
      options.targets.push(...next().split(",").filter(Boolean).map(normalizeTarget));
    } else if (arg === "-d" || arg === "--dir" || arg === "--path") {
      options.dirs.push(path.resolve(expand(next())));
    } else if (arg === "--project") {
      options.scope = "project";
    } else if (arg === "-g" || arg === "--global" || arg === "--user") {
      options.scope = "global";
    } else if (arg === "-l" || arg === "--list") {
      options.list = true;
    } else if (arg === "--uninstall" || arg === "remove") {
      options.install = false;
    } else if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "-f" || arg === "--force") {
      options.force = true;
    } else if (arg === "-y" || arg === "--yes") {
      // accepted for script compatibility; the installer never prompts
    } else if (arg === "-h" || arg === "--help" || arg === "help") {
      options.help = true;
    } else if (arg === "-v" || arg === "--version") {
      options.version = true;
    } else {
      fail(`Unknown option "${arg}". Run with --help for usage.`);
    }
  }
  return options;
}

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function skillNameIn(directory) {
  try {
    const text = fs.readFileSync(path.join(directory, "SKILL.md"), "utf8");
    const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!frontmatter) return null;
    const name = frontmatter[1].match(/^name:\s*["']?([^"'\r\n]+)["']?\s*$/m);
    return name ? name[1].trim() : null;
  } catch {
    return null;
  }
}

function isInstalled(directory) {
  return skillNameIn(directory) === SKILL_NAME;
}

function copyTree(from, to) {
  const stats = fs.statSync(from);
  if (stats.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from)) {
      if (SKIP.has(entry) || entry.endsWith(".pyc")) continue;
      copyTree(path.join(from, entry), path.join(to, entry));
    }
    return;
  }
  fs.copyFileSync(from, to);
}

function removeTree(target) {
  if (fs.lstatSync(target).isSymbolicLink()) {
    fs.unlinkSync(target);
  } else {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

function destinationList(options) {
  const destinations = [];
  const seen = new Set();
  const add = (root, target) => {
    const destination = path.join(root, SKILL_NAME);
    const key = path.resolve(destination).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    destinations.push({ destination, target });
  };
  for (const dir of options.dirs) add(dir, "custom directory");
  if (options.dirs.length && !options.targets.length) return destinations;
  if (options.targets.length) {
    const targets = options.targets.includes("all") ? Object.keys(TARGETS) : options.targets;
    for (const name of targets) {
      const dirs = options.scope === "project" ? projectDirs(name) : globalDirs(name);
      for (const dir of dirs) add(dir, TARGETS[name].label);
    }
    return destinations;
  }
  if (options.install) {
    const detected = Object.keys(TARGETS).filter((name) => name !== "universal" && isDetected(name));
    const targets = detected.length ? detected : ["universal"];
    for (const name of targets) {
      const dirs = options.scope === "project" ? projectDirs(name) : globalDirs(name);
      for (const dir of dirs) add(dir, TARGETS[name].label);
    }
    if (!detected.length) {
      console.log("No supported agent was detected; using the universal skill directory.");
      console.log("Use --target to choose an agent explicitly.\n");
    }
    return destinations;
  }
  // Uninstall with no explicit targets: remove every existing installation.
  for (const name of Object.keys(TARGETS)) {
    const dirs = options.scope === "project" ? projectDirs(name) : globalDirs(name);
    for (const dir of dirs) {
      const destination = path.join(dir, SKILL_NAME);
      if (isInstalled(destination)) add(dir, TARGETS[name].label);
    }
  }
  return destinations;
}

function printList(options) {
  console.log(`med-study-deck ${PACKAGE.version}\n`);
  console.log("Agent                 Detected  Installed  Path");
  for (const [name, target] of Object.entries(TARGETS)) {
    const detected = isDetected(name) ? "yes" : "-";
    const dirs = options.scope === "project" ? projectDirs(name) : globalDirs(name);
    const status = dirs.some((dir) => isInstalled(path.join(dir, SKILL_NAME))) ? "yes" : "-";
    const shown = dirs.map((dir) => path.join(dir, SKILL_NAME)).join(" | ");
    console.log(`${target.label.padEnd(21)} ${detected.padEnd(9)} ${status.padEnd(10)} ${shown}`);
  }
  if (options.dirs.length) {
    for (const dir of options.dirs) {
      const destination = path.join(dir, SKILL_NAME);
      console.log(`${"Custom directory".padEnd(21)} ${"-".padEnd(9)} ${(isInstalled(destination) ? "yes" : "-").padEnd(10)} ${destination}`);
    }
  }
  console.log("\nAlso available through the open skills ecosystem:");
  console.log("  npx skills add Shylockkkkkkok/med-study-deck");
}

function install(options) {
  if (!fs.existsSync(path.join(SOURCE, "SKILL.md"))) {
    fail(`Skill files are missing from the package (expected ${SOURCE})`);
  }
  if (skillNameIn(SOURCE) !== SKILL_NAME) {
    fail(`The bundled skill is not named ${SKILL_NAME}`);
  }
  const destinations = destinationList(options);
  const verb = options.install ? "Installing" : "Removing";
  console.log(`${verb} ${SKILL_NAME} ${PACKAGE.version}\n`);
  let changed = 0;
  let failures = 0;
  for (const { destination, target } of destinations) {
    const exists = fs.existsSync(destination) || isSymlink(destination);
    const existingName = exists ? skillNameIn(destination) : null;
    if (options.install) {
      if (exists && existingName !== SKILL_NAME && !options.force) {
        console.error(`Skipped ${target}: ${destination} exists and is not ${SKILL_NAME}.`);
        console.error("  Move it away or pass --force to replace it.");
        failures += 1;
        continue;
      }
      if (options.dryRun) {
        console.log(`Would install for ${target}: ${destination}`);
        changed += 1;
        continue;
      }
      if (exists) removeTree(destination);
      copyTree(SOURCE, destination);
      console.log(`Installed for ${target}: ${destination}`);
      changed += 1;
    } else {
      if (!exists) {
        console.log(`Not installed for ${target}: ${destination}`);
        continue;
      }
      if (existingName !== SKILL_NAME && !options.force) {
        console.error(`Skipped ${target}: ${destination} is not ${SKILL_NAME}.`);
        failures += 1;
        continue;
      }
      if (options.dryRun) {
        console.log(`Would remove for ${target}: ${destination}`);
        changed += 1;
        continue;
      }
      removeTree(destination);
      console.log(`Removed for ${target}: ${destination}`);
      changed += 1;
    }
  }
  if (options.install && changed && !options.dryRun) {
    console.log("\nRestart your agent so it picks up the new skill.");
    console.log('Try: "把这些医学课件做成离线复习卡和习题". In Codex you can also call $med-study-deck.');
    console.log("The skill runs its scripts with Node.js 18+ or Python 3.9+.");
  }
  if (!changed && !failures) console.log("Nothing to do.");
  if (failures) process.exitCode = 1;
}

function isSymlink(target) {
  try {
    return fs.lstatSync(target).isSymbolicLink();
  } catch {
    return false;
  }
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    fail(error.message);
  }
  if (options.help) {
    console.log(HELP);
    return;
  }
  if (options.version) {
    console.log(PACKAGE.version);
    return;
  }
  if (options.list) {
    printList(options);
    return;
  }
  install(options);
}

main();
