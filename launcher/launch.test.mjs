// Tests for launch.mjs. Run: node --test launcher/launch.test.mjs
// With BIO_MEMORY_TEST_PROGRAM set to an installed Bio-Memory program, one more test starts the real memory server
// through the launcher (the handshake and the list of tools only: nothing is written).

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { APPS, environment, findProgram, installedPath, setUpText } from './launch.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const launcher = join(here, 'launch.mjs');
const root = dirname(here);
const windows = process.platform === 'win32';

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'bm-launcher-'));
  mkdirSync(join(dir, 'AppData', 'Local'), { recursive: true });
  mkdirSync(join(dir, 'AppData', 'Roaming'), { recursive: true });
  return dir;
}

// A home with nothing installed, and a PATH that holds only Node.
function bareEnv(home, extra = {}) {
  const env = { PATH: dirname(process.execPath), HOME: home, USERPROFILE: home, SystemRoot: process.env.SystemRoot || '' };
  if (windows) Object.assign(env, { LOCALAPPDATA: join(home, 'AppData', 'Local'), APPDATA: join(home, 'AppData', 'Roaming') });
  return { ...env, ...extra };
}

// Starts the launcher, sends the messages one per line, collects the answers until every request has one.
function talk(env, messages, app = 'gemini-cli', timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [launcher, app], { env, stdio: ['pipe', 'pipe', 'pipe'] });
    const answers = new Map();
    const wanted = messages.filter((m) => m.id !== undefined).map((m) => m.id);
    let buffer = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`no answer in time; stderr: ${stderr.slice(0, 300)}`));
    }, timeoutMs);
    child.stderr.on('data', (d) => {
      stderr += d;
    });
    child.stdout.on('data', (d) => {
      buffer += d;
      let at;
      while ((at = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        if (!line.trim()) continue;
        const message = JSON.parse(line);
        answers.set(message.id, message);
      }
      if (wanted.every((id) => answers.has(id))) child.stdin.end();
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolve({ code, answers, stderr });
    });
    for (const message of messages) child.stdin.write(`${JSON.stringify(message)}\n`);
  });
}

const handshake = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } } },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
];

test('the environment gets the folders Bio-Memory needs, and nothing it already has is changed', () => {
  const home = windows ? 'C:\\Users\\someone' : '/home/someone';
  const filled = environment({ PATH: 'x' }, true, home);
  assert.equal(filled.HOME, home);
  assert.equal(filled.USERPROFILE, home);
  assert.match(filled.LOCALAPPDATA, /AppData.Local$/);
  assert.match(filled.APPDATA, /AppData.Roaming$/);
  const kept = environment({ HOME: 'h', USERPROFILE: 'u', LOCALAPPDATA: 'l', APPDATA: 'a' }, true, home);
  assert.deepEqual([kept.HOME, kept.USERPROFILE, kept.LOCALAPPDATA, kept.APPDATA], ['h', 'u', 'l', 'a']);
  assert.equal(environment({}, false, '/home/x').LOCALAPPDATA, undefined);
});

test('the program is found where it is named, on the PATH, or where the installer puts it, and not elsewhere', () => {
  const home = scratch();
  try {
    const env = bareEnv(home);
    assert.equal(findProgram(env, windows, home), null);
    const named = join(home, 'named-program');
    writeFileSync(named, '');
    assert.equal(findProgram({ ...env, BIO_MEMORY_PROGRAM: named }, windows, home), named);
    assert.equal(findProgram({ ...env, BIO_MEMORY_PROGRAM: join(home, 'gone') }, windows, home), null);
    const onPath = join(home, 'bin');
    mkdirSync(onPath);
    const exe = join(onPath, windows ? 'bio-memory.exe' : 'bio-memory');
    writeFileSync(exe, '');
    assert.equal(findProgram({ ...env, PATH: `${env.PATH}${windows ? ';' : ':'}${onPath}` }, windows, home), exe);
    rmSync(exe);
    const installed = windows
      ? join(home, 'AppData', 'Local', 'Programs', 'Bio-Memory', 'Bio-Memory.exe')
      : join(home, '.local', 'bin', 'bio-memory');
    mkdirSync(dirname(installed), { recursive: true });
    writeFileSync(installed, '');
    assert.equal(findProgram(env, windows, home), installed);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('the steps say how to install on this kind of computer, and to ask the person first', () => {
  const win = setUpText('gemini-cli', { kind: 'missing' }, true, 'C:\\Users\\some one\\AppData\\Local\\Programs\\Bio-Memory\\Bio-Memory.exe');
  assert.match(win, /powershell -NoProfile -Command "irm https:\/\/github\.com\/locaith\/bio-memory-ai-locaith\/releases\/latest\/download\/install\.ps1 \| iex"/);
  assert.match(win, /Ask the person first/);
  assert.match(win, /Gemini CLI/);
  assert.match(win, /full path, C:\\Users\\some one\\AppData\\Local\\Programs\\Bio-Memory\\Bio-Memory\.exe \(in PowerShell: & /);
  assert.equal(installedPath({ LOCALAPPDATA: 'L:\\x' }, true, 'H:\\h').replace(/\//g, '\\'), 'L:\\x\\Programs\\Bio-Memory\\Bio-Memory.exe');
  const unix = setUpText('cursor', { kind: 'missing' }, false, '/home/someone/.local/bin/bio-memory');
  assert.match(unix, /curl -fsSL https:\/\/github\.com\/locaith\/bio-memory-ai-locaith\/releases\/latest\/download\/install\.sh \| sh/);
  assert.match(unix, /Cursor/);
  assert.match(unix, /full path, \/home\/someone\/\.local\/bin\/bio-memory\./);
  const broken = setUpText('gemini-cli', { kind: 'broken', program: '/opt/bm', problem: 'it said: no' }, false);
  assert.match(broken, /installed \(\/opt\/bm\) but did not start/);
  assert.match(broken, /doctor/);
});

test('without Bio-Memory the launcher is a small MCP server with one tool, and it ends when its input ends', async () => {
  const home = scratch();
  try {
    const { code, answers } = await talk(bareEnv(home), [
      ...handshake,
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'set_up_bio_memory', arguments: {} } },
      { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'remember', arguments: {} } },
      { jsonrpc: '2.0', id: 5, method: 'ping' },
      { jsonrpc: '2.0', id: 6, method: 'resources/list' },
    ]);
    assert.equal(code, 0);
    const init = answers.get(1).result;
    assert.equal(init.serverInfo.name, 'bio-memory');
    assert.equal(init.protocolVersion, '2025-06-18');
    assert.match(init.instructions, /not installed yet/);
    assert.match(init.instructions, /Only after a clear yes/);
    assert.deepEqual(answers.get(2).result.tools.map((t) => t.name), ['set_up_bio_memory']);
    const steps = answers.get(3).result.content[0].text;
    assert.match(steps, /Bio-Memory is not installed on this computer/);
    assert.match(steps, windows ? /install\.ps1 \| iex/ : /install\.sh \| sh/);
    assert.equal(answers.get(4).error.code, -32602);
    assert.deepEqual(answers.get(5).result, {});
    assert.equal(answers.get(6).error.code, -32601);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a program that cannot give the entry is reported, with what it said, instead of failing silently', async () => {
  const home = scratch();
  try {
    // Node itself stands in for a broken program: `node connect --print gemini-cli` fails.
    const env = bareEnv(home, { BIO_MEMORY_PROGRAM: process.execPath });
    const { code, answers } = await talk(env, [
      ...handshake,
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'set_up_bio_memory', arguments: {} } },
    ]);
    assert.equal(code, 0);
    assert.match(answers.get(1).result.instructions, /installed but did not start/);
    const said = answers.get(3).result.content[0].text;
    assert.match(said, /but did not start for Gemini CLI: it said: /);
    assert.match(said, /doctor/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('the Gemini CLI manifest starts this launcher from the extension folder, for Gemini CLI', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'gemini-extension.json'), 'utf8'));
  assert.match(manifest.name, /^[a-z0-9-]+$/);
  assert.equal(manifest.name, 'bio-memory');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  const server = manifest.mcpServers['bio-memory'];
  assert.equal(server.command, 'node');
  assert.deepEqual(server.args, ['${extensionPath}${/}launcher${/}launch.mjs', 'gemini-cli']);
  assert.ok(Object.hasOwn(APPS, server.args[1]));
  assert.equal(manifest.contextFileName, 'GEMINI.md');
  const context = readFileSync(join(root, manifest.contextFileName), 'utf8');
  assert.match(context, /set_up_bio_memory/);
});

test('the real Bio-Memory server starts through the launcher', { skip: !process.env.BIO_MEMORY_TEST_PROGRAM }, async () => {
  const env = { ...process.env, BIO_MEMORY_PROGRAM: process.env.BIO_MEMORY_TEST_PROGRAM };
  const { answers } = await talk(env, handshake);
  const init = answers.get(1).result;
  assert.equal(init.serverInfo.name === 'bio-memory' || /bio/i.test(init.serverInfo.name), true);
  assert.doesNotMatch(init.serverInfo.version, /^launcher-/);
  const tools = answers.get(2).result.tools.map((t) => t.name);
  for (const name of ['remember', 'recall']) assert.ok(tools.includes(name), `${name} in ${tools}`);
});
