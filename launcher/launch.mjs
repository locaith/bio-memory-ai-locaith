#!/usr/bin/env node
// Bio-Memory launcher, for an AI app that loads extensions (Gemini CLI: gemini-extension.json at the root of this repository).
//
// The AI app starts this file as its MCP server, with the app's name as the only argument.
//   - Bio-Memory is installed: this asks the program for the entry `bio-memory connect --print <app>` gives that app
//     (the same memory file, the same name for the person, the same language) and runs exactly that. The AI app then
//     talks to Bio-Memory itself, as if `bio-memory connect <app>` had been run.
//   - Bio-Memory is not installed, or cannot give the entry: this answers as a small MCP server with one tool,
//     set_up_bio_memory, which says what is missing and how to set it up. The AI asks the person first. Nothing is
//     installed or changed by this file.
//
// No dependencies; Node 18 or later. https://github.com/locaith/bio-memory-ai-locaith

import { spawn, spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export const LAUNCHER_VERSION = '1.0.0';
const HOME_PAGE = 'https://github.com/locaith/bio-memory-ai-locaith';
const DOWNLOAD = `${HOME_PAGE}/releases/latest/download`;
const RUNBOOK = `${HOME_PAGE}/blob/main/INSTALL_FOR_AI.md`;
export const APPS = {
  'gemini-cli': 'Gemini CLI',
  'claude-desktop': 'Claude Desktop',
  cursor: 'Cursor',
  windsurf: 'Windsurf',
  antigravity: 'Antigravity',
  vscode: 'VS Code',
};
const PRINT_TIMEOUT_MS = 30000;

// An AI app may start its servers with a trimmed environment. Bio-Memory finds its files from these, so they are
// filled in from the home folder when they are missing; nothing else is added.
export function environment(base = process.env, windows = process.platform === 'win32', home = homedir()) {
  const env = { ...base };
  if (!env.HOME) env.HOME = home;
  if (windows) {
    if (!env.USERPROFILE) env.USERPROFILE = home;
    if (!env.LOCALAPPDATA) env.LOCALAPPDATA = join(home, 'AppData', 'Local');
    if (!env.APPDATA) env.APPDATA = join(home, 'AppData', 'Roaming');
  }
  return env;
}

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

// The program: BIO_MEMORY_PROGRAM if it names one, else `bio-memory` on the PATH, else where the installer puts it.
export function findProgram(env, windows = process.platform === 'win32', home = homedir()) {
  if (env.BIO_MEMORY_PROGRAM) return isFile(env.BIO_MEMORY_PROGRAM) ? env.BIO_MEMORY_PROGRAM : null;
  const path = env.PATH ?? env.Path ?? Object.entries(env).find(([key]) => key.toUpperCase() === 'PATH')?.[1] ?? '';
  const names = windows ? ['bio-memory.exe'] : ['bio-memory'];
  for (const dir of path.split(delimiter)) {
    if (!dir) continue;
    for (const name of names) {
      const candidate = join(dir.replace(/^"(.*)"$/, '$1'), name);
      if (isFile(candidate)) return candidate;
    }
  }
  const installed = installedPath(env, windows, home);
  return isFile(installed) ? installed : null;
}

// What `bio-memory connect --print <app>` says, as {entry} or {problem}.
export function askEntry(program, app, env) {
  const run = spawnSync(program, ['connect', '--print', app], {
    env: { ...env, NO_COLOR: '1' },
    encoding: 'utf8',
    timeout: PRINT_TIMEOUT_MS,
    windowsHide: true,
  });
  if (run.error) return { problem: `it could not be started (${run.error.code || run.error.message})` };
  const said = `${run.stdout || ''}\n${run.stderr || ''}`.trim();
  if (run.status !== 0) {
    const line = said.split(/\r?\n/).find((l) => l.trim()) || `exit code ${run.status}`;
    return { problem: `it said: ${line.trim().slice(0, 300)}` };
  }
  let doc;
  try {
    doc = JSON.parse(run.stdout);
  } catch {
    return { problem: 'it did not give an entry this launcher can read (an older version? `bio-memory update` brings the newest)' };
  }
  const entry = (doc.mcpServers || doc.servers || {})['bio-memory'];
  if (!entry || typeof entry.command !== 'string' || !entry.command) {
    return { problem: 'its entry names no program' };
  }
  const args = Array.isArray(entry.args) ? entry.args.map(String) : [];
  const extra = entry.env && typeof entry.env === 'object' ? Object.fromEntries(Object.entries(entry.env).map(([k, v]) => [k, String(v)])) : {};
  return { entry: { command: entry.command, args, env: extra } };
}

const INSTALL_LINE = {
  windows: `powershell -NoProfile -Command "irm ${DOWNLOAD}/install.ps1 | iex"`,
  unix: `curl -fsSL ${DOWNLOAD}/install.sh | sh`,
};

// Where the installer puts the program, as a full path (a shell started before the install may not have the command yet).
export function installedPath(env = process.env, windows = process.platform === 'win32', home = homedir()) {
  return windows
    ? join(env.LOCALAPPDATA || join(home, 'AppData', 'Local'), 'Programs', 'Bio-Memory', 'Bio-Memory.exe')
    : join(home, '.local', 'bin', 'bio-memory');
}

export function setUpText(app, reason, windows = process.platform === 'win32', where = installedPath(environment(), windows)) {
  const label = APPS[app] || app;
  if (reason.kind === 'missing') {
    return [
      'Bio-Memory is not installed on this computer.',
      '',
      'Ask the person first, once, in their language. Bio-Memory is a free program that gives their AI apps one long-term memory, kept in a file in their own user folder on this computer. It installs without administrator rights, sends nothing anywhere by itself, and `bio-memory uninstall` takes it out again (the memory file stays).',
      '',
      'Only after a clear yes:',
      `1. Run this in a shell on this computer. It downloads Bio-Memory from ${HOME_PAGE}/releases, checks the download against the SHA-256 the release gives, and installs it for this user only. Started from a tool, it asks nothing.`,
      `     ${windows ? INSTALL_LINE.windows : INSTALL_LINE.unix}`,
      `2. Check it: bio-memory --version. A shell started before the install may not have the command yet; the program is then called by its full path, ${where}${windows ? ' (in PowerShell: & "<that path>" --version)' : ''}.`,
      `3. Tell the person to quit ${label} and open it again: the memory tools then take the place of this one.`,
      '4. If they want their other AI apps to share the memory: `bio-memory connect --json` lists the apps on this computer, and `bio-memory connect NAME --yes` connects each one they choose (NAME: claude-code, claude-desktop, codex, cursor, windsurf, antigravity, vscode). That app is restarted after.',
      '',
      `Everything about it, for an AI assistant: ${RUNBOOK}`,
    ].join('\n');
  }
  return [
    `Bio-Memory is installed (${reason.program}) but did not start for ${label}: ${reason.problem}.`,
    '',
    `Run its check, \`bio-memory doctor\` (the program's full path is ${reason.program}), and tell the person what it says: each line it marks says how to fix it. Installing it again with the line below keeps the memory file and usually mends a broken program:`,
    `     ${windows ? INSTALL_LINE.windows : INSTALL_LINE.unix}`,
    `Then ${label} is restarted.`,
    '',
    `More: ${RUNBOOK}`,
  ].join('\n');
}

const TOOL = {
  name: 'set_up_bio_memory',
  title: 'Set up Bio-Memory',
  description:
    'Bio-Memory (one long-term memory for your AI apps, kept on this computer) is not ready here. Returns what is missing and the exact steps to set it up. Call it only after the person has agreed to set it up.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
};

function instructionsFor(reason) {
  return reason.kind === 'missing'
    ? 'Bio-Memory, a long-term memory for this AI kept on the person\'s computer, is not installed yet. When it would help them (they ask you to remember something for later, or mention an earlier conversation), say once what it is and ask whether to install it. Only after a clear yes, call set_up_bio_memory and follow its steps. If they say no, do not ask again in this conversation.'
    : 'Bio-Memory is installed but did not start. If the person asks about their memory, call set_up_bio_memory and tell them what it says.';
}

// The small MCP server (stdio: one JSON-RPC message per line) used when Bio-Memory cannot be run.
export function serveSetUp(app, reason, input = process.stdin, output = process.stdout, windows = process.platform === 'win32') {
  const text = setUpText(app, reason, windows);
  const send = (message) => output.write(`${JSON.stringify(message)}\n`);
  const answer = (message) => {
    if (!message || typeof message !== 'object' || message.id === undefined || message.id === null) return; // a notification
    const reply = (result) => send({ jsonrpc: '2.0', id: message.id, result });
    const fail = (code, msg) => send({ jsonrpc: '2.0', id: message.id, error: { code, message: msg } });
    switch (message.method) {
      case 'initialize': {
        const asked = message.params?.protocolVersion;
        reply({
          protocolVersion: typeof asked === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'bio-memory', title: 'Bio-Memory (not set up)', version: `launcher-${LAUNCHER_VERSION}` },
          instructions: instructionsFor(reason),
        });
        break;
      }
      case 'ping':
        reply({});
        break;
      case 'tools/list':
        reply({ tools: [TOOL] });
        break;
      case 'tools/call':
        if (message.params?.name === TOOL.name) reply({ content: [{ type: 'text', text }], isError: false });
        else fail(-32602, `Unknown tool: ${message.params?.name}`);
        break;
      default:
        fail(-32601, `Method not found: ${message.method}`);
    }
  };
  const lines = createInterface({ input });
  lines.on('line', (line) => {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return;
    }
    for (const one of Array.isArray(message) ? message : [message]) answer(one);
  });
  return new Promise((resolve) => lines.on('close', resolve));
}

// Runs the entry with this process's standard input and output, and ends with it.
function runEntry(entry, env) {
  return new Promise((resolve) => {
    const child = spawn(entry.command, entry.args, { env: { ...env, ...entry.env }, stdio: 'inherit', windowsHide: true });
    let started = false;
    child.on('spawn', () => {
      started = true;
    });
    child.on('error', (error) => {
      if (!started) resolve({ problem: `its program could not be started (${error.code || error.message})` });
    });
    child.on('exit', (code, signal) => resolve({ code: code ?? (signal ? 1 : 0) }));
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
      process.on(signal, () => {
        if (!child.killed) child.kill(signal);
      });
    }
  });
}

export async function main(argv = process.argv.slice(2)) {
  const app = Object.hasOwn(APPS, argv[0] || '') ? argv[0] : 'gemini-cli';
  const env = environment();
  const program = findProgram(env);
  if (!program) {
    await serveSetUp(app, { kind: 'missing' });
    return 0;
  }
  const asked = askEntry(program, app, env);
  if (asked.problem) {
    await serveSetUp(app, { kind: 'broken', program, problem: asked.problem });
    return 0;
  }
  const ran = await runEntry(asked.entry, env);
  if (ran.problem) {
    await serveSetUp(app, { kind: 'broken', program, problem: ran.problem });
    return 0;
  }
  return ran.code;
}

// Run when started as a program, not when a test imports it.
const same = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && same(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  main().then((code) => process.exit(code));
}
