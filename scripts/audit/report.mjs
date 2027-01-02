// Turns the four layers' results into the audit report.
import { homedir } from 'node:os';
const VERDICTS = {
  fails: 'Fails', native: 'Left to the device', simulated: 'Passes (simulated)', real: 'Passes (real input)', app: 'Passes (in the app)',
  unavailable: 'Not available', manual: 'Needs a hand check', device: 'Needs the device'
};

const DEVICE = [
  'The helper finds a Bolt or Unifying receiver, and a Bluetooth or cabled device',
  'macOS asks for Input Monitoring, and the devices open once it is allowed',
  'Pairing a device to a receiver',
  'A real button, wheel and key press arrives, and the control keeps working after the app quits',
  'macOS acts on each shortcut: window tiling, Mission Control, Show Desktop, screenshots, Lock',
  'Scroll direction and speed with "natural scrolling" on and off',
  'DPI, SmartShift and backlight changes are felt and seen on the devices',
  'Devices come back after sleep'
];

// The report is committed, so the home folder of whoever ran it is left out.
const cell = (text) => String(text ?? '').replaceAll(homedir(), '~').replaceAll('|', '\\|').replaceAll('\n', ' ');
const table = (rows) => ['| Area | What | Result | Detail |', '| --- | --- | --- | --- |',
  ...rows.map((r) => `| ${cell(r.area)} | ${cell(r.what)} | ${VERDICTS[r.verdict]} | ${cell(r.detail)} |`)].join('\n');

/** The same fault seen on many controls is listed once. */
function grouped(rows) {
  const found = new Map();
  for (const row of rows) {
    const key = `${row.area}\n${row.detail.replace(/\[data-anchor=[^\]]+\]/g, '')}`;
    if (!found.has(key)) found.set(key, []);
    found.get(key).push(row);
  }
  return [...found.values()];
}

export function report({ cases, engine, ui, real }, date) {
  const rows = [];
  const missing = [];
  if (cases && engine) {
    const simulated = new Map(engine.map((r) => [r.id, r]));
    for (const c of cases) {
      const done = simulated.get(c.id);
      const what = `${c.control}: ${c.option}`;
      const verdict = c.known ? c.known.verdict : done ? (done.pass ? 'simulated' : 'fails') : 'fails';
      const detail = c.known?.detail ?? done?.detail ?? 'The simulation did not report on it';
      rows.push({ area: c.area, what, verdict, detail, steps: c.steps, layer: 'simulation' });
    }
  } else missing.push('Layers 1 and 2 (simulated presses) did not run.');
  if (ui) {
    for (const r of ui.results) {
      rows.push({ area: r.area, what: r.feature, verdict: r.verdict === 'passes' ? 'app' : r.verdict, detail: r.detail, steps: r.steps, layer: 'app' });
    }
  } else missing.push('Layer 3 (the app) did not run.');
  if (real?.ran) {
    for (const r of real.results) rows.push({ area: 'Real input', what: r.name, verdict: r.pass ? 'real' : 'fails', detail: r.detail, steps: '', layer: 'real' });
  } else missing.push(`Layer 4 (real input) did not run${real ? `: ${real.results[0].detail}` : ''}.`);
  for (const what of DEVICE) rows.push({ area: 'Hardware', what, verdict: 'device', detail: '', steps: '', layer: 'hardware' });

  const count = (v) => rows.filter((r) => r.verdict === v).length;
  const failures = grouped(rows.filter((r) => r.verdict === 'fails'));
  const areas = [...new Set(rows.map((r) => r.area))];
  return `# macOS test report

Made ${date} by \`npm run audit:mac\`, with a pretend mouse and keyboard. **A pass is not proof on hardware:** simulated
passes show that the right thing would be sent, and passes in the app that a screen works and tells the helper. Neither
shows that a real device responds or that macOS acts on a shortcut. The real-input events were caught before macOS
acted on them, and for volume only their kind was read back, not which key they carry.

## Summary

| Result | Count |
| --- | --- |
${Object.entries(VERDICTS).map(([v, name]) => `| ${name} | ${count(v)} |`).join('\n')}
${missing.length ? `\n${missing.map((m) => `**${m}**`).join('\n')}\n` : ''}
## To fix (${failures.length})

${failures.length ? failures.map((group, i) => {
    const [first] = group;
    const more = group.length > 1 ? ` (and ${group.length - 1} more: ${group.slice(1, 6).map((r) => r.what).join('; ')}${group.length > 6 ? '; …' : ''})` : '';
    return `### ${i + 1}. ${first.area}: ${first.what}\n\n${first.detail}${more}\n${first.steps ? `\nTo see it: ${first.steps}\n` : ''}`;
  }).join('\n') : 'Nothing failed.'}

## Needs a hand check

${table(rows.filter((r) => r.verdict === 'manual'))}

## Needs the device

${DEVICE.map((d) => `- [ ] ${d}`).join('\n')}

## Everything tested

${areas.filter((a) => a !== 'Hardware').map((area) => `<details>\n<summary>${area} (${rows.filter((r) => r.area === area).length})</summary>\n\n${table(rows.filter((r) => r.area === area))}\n\n</details>`).join('\n\n')}
`;
}
