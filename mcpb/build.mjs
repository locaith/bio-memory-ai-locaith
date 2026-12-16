#!/usr/bin/env node
// Pack the Claude Desktop extension (an MCP Bundle, .mcpb) from this repository:
//
//   node mcpb/build.mjs [out-file]        (default: ./bio-memory.mcpb)
//
// It puts manifest.json, icon.png, launcher/launch.mjs and LICENSE.md in a fresh folder, checks the manifest and packs it
// with the MCPB tool (npx @anthropic-ai/mcpb), then prints the file's size and SHA-256: server.json (the MCP Registry
// entry) names that SHA-256, so a new bundle means a new release asset, a new version and a new fileSha256 there.
// The bundle's version is manifest.json's and must be the launcher's LAUNCHER_VERSION.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MCPB = '@anthropic-ai/mcpb@2.1.2';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || 'bio-memory.mcpb');
const manifest = JSON.parse(readFileSync(join(root, 'mcpb', 'manifest.json'), 'utf8'));
const launcherVersion = (readFileSync(join(root, 'launcher', 'launch.mjs'), 'utf8').match(/LAUNCHER_VERSION = '([^']+)'/) || [])[1];
if (launcherVersion !== manifest.version) {
  console.error(`mcpb/manifest.json says ${manifest.version}, launcher/launch.mjs says ${launcherVersion}: make them the same`);
  process.exit(1);
}

// npx is a .cmd on Windows, which Node starts only through a shell: there it is one command line with each argument
// quoted, but not the program's name (a batch file started by a quoted bare name takes the current folder for its own).
const windows = process.platform === 'win32';
function mcpb(...args) {
  const r = windows
    ? spawnSync(['npx.cmd', ...['-y', MCPB, ...args].map((a) => `"${a}"`)].join(' '), { stdio: 'inherit', shell: true })
    : spawnSync('npx', ['-y', MCPB, ...args], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`mcpb ${args[0]} failed`);
    process.exit(1);
  }
}

const stage = mkdtempSync(join(tmpdir(), 'bio-memory-mcpb-'));
try {
  mkdirSync(join(stage, 'launcher'));
  copyFileSync(join(root, 'mcpb', 'manifest.json'), join(stage, 'manifest.json'));
  copyFileSync(join(root, 'mcpb', 'icon.png'), join(stage, 'icon.png'));
  copyFileSync(join(root, 'launcher', 'launch.mjs'), join(stage, 'launcher', 'launch.mjs'));
  copyFileSync(join(root, 'LICENSE.md'), join(stage, 'LICENSE.md'));
  mkdirSync(dirname(out), { recursive: true });
  mcpb('validate', join(stage, 'manifest.json'));
  mcpb('pack', stage, out);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
const bytes = readFileSync(out);
console.log(`${out}\n  ${bytes.length} bytes\n  sha256 ${createHash('sha256').update(bytes).digest('hex')}`);
