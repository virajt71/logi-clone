// The macOS audit: runs the four layers and writes docs/reports/macos-test-report.md. `npm run audit:mac`.
// Layer 3 drives the packaged app, so build it first: `npm run dist:mac`, with TACTILE_APP naming the binary
// where it is not in release/ or ~/tactile-release/. Layer 4 sends a few harmless events and needs Accessibility.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { report } from './report.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tactile-audit-'));
const file = (name) => path.join(dir, name);
const inside = 'mac-arm64/Tactile.app/Contents/MacOS/Tactile';
// `release/`, or `~/tactile-release/` where the checkout is in a folder iCloud syncs and cannot be signed in.
const built = [path.join(repo, 'release', inside), path.join(os.homedir(), 'tactile-release', inside)];
// The newer of the two: a build that failed to sign is left behind in `release/`.
const builtAt = (app) => fs.statSync(path.join(app, '../../Resources/app.asar'), { throwIfNoEntry: false })?.mtimeMs ?? 0;
const binary = process.env.TACTILE_APP ?? built.sort((a, b) => builtAt(b) - builtAt(a))[0];
const cargo = fs.existsSync(path.join(os.homedir(), '.cargo/bin/cargo')) ? path.join(os.homedir(), '.cargo/bin/cargo') : 'cargo';
const helper = path.join(repo, 'native/hidpp-helper');

const step = (name, command, args, options = {}) => {
  console.log(`\n== ${name}`);
  const done = spawnSync(command, args, { cwd: repo, stdio: 'inherit', ...options, env: { ...process.env, ...options.env } });
  if (done.status !== 0) console.error(`${name} did not finish (${done.status ?? done.signal}); the report says what it could`);
};

step('Layer 1: settings to helper', 'npx', ['vitest', 'run', 'electron/devices/audit.test.ts'], { env: { AUDIT_OUT: file('cases.json') } });
step('Layer 2: simulated presses', cargo, ['test', '--locked', 'engine::audit_tests'],
  { cwd: helper, env: { AUDIT_CASES: file('cases.json'), AUDIT_RESULTS: file('engine.json') } });

console.log('\n== Layer 3: the app');
if (fs.existsSync(binary)) {
  console.log(binary);
  // A check copies the keyboard's serial number; what was on the clipboard is put back.
  const clipboard = execFileSync('pbpaste');
  step('Layer 3: clicking through', process.execPath, ['scripts/audit/ui-sweep.mjs', binary, repo, file('cases.json'), file('ui.json'), file('profile')],
    { timeout: 900_000 });
  execFileSync('pbcopy', { input: clipboard });
} else {
  console.error(`No app at ${binary}: layer 3 is left out`);
}

step('Layer 4: real input, caught before any app sees it', cargo, ['test', '--locked', '--', '--ignored', 'real_input'],
  { cwd: helper, env: { AUDIT_REAL: file('real.json') } });

const read = (name) => (fs.existsSync(file(name)) ? JSON.parse(fs.readFileSync(file(name), 'utf8')) : null);
const out = path.join(repo, 'docs/reports/macos-test-report.md');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, report({ cases: read('cases.json'), engine: read('engine.json'), ui: read('ui.json'), real: read('real.json') },
  new Date().toLocaleDateString('sv')));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`\nReport: ${path.relative(repo, out)}`);
