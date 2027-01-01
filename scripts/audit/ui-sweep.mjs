// Layer 3 of the macOS audit: clicks through the built app with the fake helper, and records what the app sent
// and showed. Usage: node ui-sweep.mjs <Tactile binary> <repo> <cases.json> <results.json> <settings dir>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [binary, repo, casesFile, outFile, profile] = process.argv.slice(2);
const PORT = 9341;
const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
const results = [];
const consoleErrors = [];
const sent = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A window behind others would otherwise have its timers slowed to a crawl.
const app = spawn(binary, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], {
  env: { ...process.env, TACTILE_HIDPP_HELPER: path.join(repo, 'scripts/fake-helper.mjs'), FLOW_ENGINE: 'mock' }
});
let pending = '';
for (const stream of [app.stdout, app.stderr]) {
  stream.on('data', (data) => {
    const lines = (pending + data).split('\n');
    pending = lines.pop();
    for (const line of lines) {
      const at = line.indexOf('fake: {');
      if (at >= 0) { try { sent.push(JSON.parse(line.slice(at + 6))); } catch { /* cut short */ } }
    }
  });
}

async function connect(match) {
  for (let i = 0; i < 60; i++) {
    const pages = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).catch(() => []);
    const page = pages.find((p) => p.type === 'page' && match(p.url));
    if (page) {
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      let n = 0;
      const waiting = new Map();
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id) return waiting.get(m.id)?.(m);
        if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
      };
      const call = (method, params) => new Promise((resolve, reject) => {
        const id = ++n;
        const late = setTimeout(() => reject(new Error('The page did not answer')), 20_000);
        waiting.set(id, (m) => { clearTimeout(late); resolve(m); });
        ws.send(JSON.stringify({ id, method, params }));
      });
      await call('Runtime.enable', {});
      const run = async (expression) => {
        const m = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        const failed = m.result?.exceptionDetails;
        if (failed) throw new Error(failed.exception?.description?.split('\n')[0] ?? failed.text);
        return m.result?.result?.value;
      };
      return { run, close: () => ws.close() };
    }
    await sleep(250);
  }
  throw new Error('The window did not appear');
}

/** Helpers that live in the page. */
const PAGE = `
window.T = {
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  all: (s, root = document) => [...root.querySelectorAll(s)],
  one(s, text) {
    const found = this.all(s).find((e) => text === undefined || e.textContent.trim() === text || e.getAttribute('aria-label') === text);
    if (!found) throw new Error('Not on screen: ' + s + (text === undefined ? '' : ' "' + text + '"'));
    return found;
  },
  async click(s, text, wait = 250) { const e = this.one(s, text); if (e.disabled) throw new Error('Greyed out: ' + (text ?? s)); e.click(); await this.sleep(wait); },
  async type(s, value, label) {
    const e = this.one(s, label);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, String(value));
    e.dispatchEvent(new Event('input', { bubbles: true }));
    await this.sleep(250);
  },
  async key(s, init) { this.one(s).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init })); await this.sleep(250); },
  /** The full list of actions for a control, from whatever its pop-up is showing. */
  async list(anchor) {
    // Another control's pop-up may still be open.
    const close = document.querySelector('.popover header button:last-child');
    if (close) { close.click(); await this.sleep(200); }
    await this.click('[data-anchor=' + anchor + ']');
    // A chosen action with settings of its own shows those, which may hold a list too.
    const change = this.all('.popover button').find((b) => b.textContent.trim() === 'Change action');
    if (change) { change.click(); await this.sleep(250); }
    if (!document.querySelector('.popover .action-list')) await this.click('.popover button', 'All actions');
  },
  async home() {
    for (let i = 0; i < 4 && !document.querySelector('.home'); i++) {
      const close = document.querySelector('.popover [aria-label="Close"]');
      if (close) { close.click(); await this.sleep(200); }
      document.querySelector('button.back')?.click();
      await this.sleep(400);
    }
    const close = document.querySelector('.popover [aria-label="Close"]');
    if (close) { close.click(); await this.sleep(200); }
  }
};`;

let page;
const run = (body) => page.run(`(async () => { ${body} })()`);
const q = JSON.stringify;

/** Puts the app where the checks that follow start, so that one failure does not fail the rest. */
let place = async () => {};
async function check(area, feature, steps, fn) {
  const before = consoleErrors.length;
  console.log(`${results.length} ${area}: ${feature}`);
  try {
    await place();
    const detail = await fn();
    const raised = consoleErrors.slice(before);
    results.push({ area, feature, steps, verdict: raised.length ? 'fails' : 'passes', detail: raised.length ? `Console error: ${raised[0]}` : detail ?? '' });
  } catch (error) {
    const seen = await page.run(`[document.querySelector('main')?.className, document.querySelector('.popover')?.textContent.slice(0, 120)].join(' | ')`).catch(() => '');
    console.log(`failed on: ${seen}`);
    results.push({ area, feature, steps, verdict: 'fails', detail: String(error.message ?? error) });
    // Start the next check from a known place.
    await run('await T.home()').catch(() => {});
    // Closed so that it opens afresh.
  }
}
const note = (area, feature, verdict, detail, steps = '') => results.push({ area, feature, verdict, detail, steps });

async function until(what, test, ms = 3000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) {
    const found = test();
    if (found) return found;
  }
  throw new Error(`${what} did not reach the helper`);
}
const lastConfig = () => sent.findLast((m) => m.type === 'config')?.config;
const configIs = (what, read, wanted) => until(what, () => {
  const c = lastConfig();
  return c && q(read(c)) === q(wanted) ? true : null;
}).catch((error) => { throw new Error(`${error.message}: it has ${q(lastConfig() && read(lastConfig()))}, not ${q(wanted)}`); });
const message = (what, test) => { const from = sent.length; return () => until(what, () => sent.slice(from).find(test)); };

const onDevice = (name, tab, there) => async () => { if (!(await run(`return !!document.querySelector(${q(there)})`))) await openDevice(name, tab); };
const onRing = async () => { if (!(await run(`return !!document.querySelector('.ring-editor')`))) await run(`await T.home(); await T.click('button', 'Actions Ring', 700)`); await run(`await T.click('.popover [aria-label="Close"]').catch(() => {})`); };

async function openDevice(name, tab) {
  await run(`await T.home(); await T.click('.device-card', ${q(name)}, 700); ${tab ? `await T.click('.tabs button', ${q(tab)}, 500);` : ''}`);
}

async function main() {
  page = await connect((url) => !url.includes('#'));
  await page.run(PAGE);
  await sleep(1500);

  await check('Home', 'Both devices with their battery', 'Open the app.', async () => {
    const text = await run(`return document.querySelector('.home').textContent`);
    for (const want of ['MX Master 3', '78%', 'MX Mechanical', '64%']) if (!text.includes(want)) throw new Error(`"${want}" is not shown`);
  });
  await check('Home', 'First-start tour', 'Start the app with no settings.', async () => {
    await run(`await T.click('button', 'Skip for now', 500)`);
    return 'Can be skipped';
  });

  // Every choice in every mouse button's list.
  const mouse = { 'Wheel button': 'middle', 'Top button': 'shift', 'Forward button': 'forward', 'Back button': 'back', 'Thumb button': 'gesture', 'Thumb wheel': 'thumbwheel' };
  for (const [name, id] of Object.entries(mouse)) {
    place = onDevice('MX Master 3', 'Buttons', `[data-anchor=${id}]`);
    let offered = [];
    await check('Mouse buttons screen', `${name}: list opens`, `Mouse > Buttons > ${name} > All actions.`, async () => {
      await run(`await T.list(${q(id)})`);
      offered = await run(`return T.all('.popover .action-row').map((b) => ({ name: b.textContent.trim(), off: b.disabled, why: b.title }))`);
      if (!offered.length) throw new Error('The list is empty');
      return `${offered.length} actions, ${offered.filter((o) => o.off).length} greyed out`;
    });
    for (const { name: option, off, why } of offered) {
      const steps = `Mouse > Buttons > ${name} > ${option}.`;
      if (off) { note('Mouse buttons screen', `${name}: ${option}`, why ? 'unavailable' : 'fails', why || 'Greyed out without saying why', steps); continue; }
      if (option === 'Gestures') continue;
      const wanted = cases.find((c) => c.control === (name) && c.option === option && (c.area === 'Mouse button' || c.area === 'Thumb wheel'));
      await check('Mouse buttons screen', `${name}: ${option}`, steps, async () => {
        await run(`await T.list(${q(id)}); await T.click('.popover .action-row', ${q(option)}, 300)`);
        if (option === 'Keyboard shortcut') await run(`await T.key('.popover .recorder', { key: 'A', code: 'KeyA', shiftKey: true, metaKey: true })`);
        if (option === 'Open application') await run(`await T.type('.popover .search', 'Calculator'); await T.click('.popover .action-row', 'Calculator', 300)`);
        if (option === 'Open web page') await run(`await T.type('.popover input[type=url]', 'https://example.com')`);
        if (option === 'Open file' || option === 'Open folder') {
          await run(`T.one('.popover button', 'Choose…')`);
          return 'The Choose button is there; the system dialog needs a hand check';
        }
        if (id === 'thumbwheel') {
          await configIs(option, (c) => c.mouse.thumbwheel ?? null, wanted?.config?.mouse.thumbwheel ?? null);
        } else {
          await configIs(option, (c) => c.mouse.buttons?.[id] ?? null, wanted?.config?.mouse.buttons?.[id] ?? null);
        }
        return 'The choice reaches the helper';
      });
    }
  }

  place = onDevice('MX Master 3', 'Buttons', '[data-anchor=back]');
  await check('Mouse buttons screen', 'Shortcuts are shown with Mac key names', 'Mouse > Buttons > Back button > Keyboard shortcut, press Command+Shift+A.', async () => {
    await run(`await T.list('back'); await T.click('.popover .action-row', 'Keyboard shortcut', 300);
      await T.key('.popover .recorder', { key: 'A', code: 'KeyA', shiftKey: true, metaKey: true })`);
    const shown = await run(`return document.querySelector('.popover .recorder').value`);
    await run(`await T.click('.popover [aria-label="Close"]')`);
    if (shown.includes('Super')) throw new Error(`Shown as "${shown}", with Command called Super`);
  });

  // Gestures: each preset, then a custom direction.
  const presets = [...new Set(cases.filter((c) => c.area === 'Gesture' && c.control === 'Thumb button' && c.option.includes('(')).map((c) => c.option.split(':')[0]))];
  place = onDevice('MX Master 3', 'Buttons', '[data-anchor=gesture]');
  for (const preset of presets) {
    await check('Gestures', `Preset: ${preset}`, `Mouse > Buttons > Thumb button > Gestures > ${preset}.`, async () => {
      await run(`if (!document.querySelector('.popover')) await T.click('[data-anchor=gesture]');
        if (!document.querySelector('.popover .pad')) {
          if (!document.querySelector('.popover .action-list, .popover .action-tiles')) await T.click('.popover button', 'Change action');
          if (!document.querySelector('.popover .action-list')) await T.click('.popover button', 'All actions');
          await T.click('.popover .action-row', 'Gestures', 300);
        }
        await T.click('.popover .menu-button'); await T.click('.popover [role=menuitemradio]', undefined, 0).catch(() => {});`);
      await run(`if (!document.querySelector('.popover [role=menuitemradio]')) await T.click('.popover .menu-button');
        T.all('.popover [role=menuitemradio]').find((b) => b.querySelector('bdi').textContent === ${q(preset)}).click(); await T.sleep(300)`);
      const wanted = cases.find((c) => c.area === 'Gesture' && c.control === 'Thumb button' && c.option.startsWith(`${preset}:`));
      await configIs(preset, (c) => c.mouse.buttons?.gesture ?? null, wanted.config.mouse.buttons.gesture);
      return 'All five movements reach the helper';
    });
  }
  await check('Gestures', 'Custom direction', 'Mouse > Buttons > Thumb button > Gestures > Custom, set Up to Copy.', async () => {
    await run(`await T.click('.popover .menu-button'); T.all('.popover [role=menuitemradio]').find((b) => b.textContent.startsWith('Custom')).click(); await T.sleep(300);
      await T.click('.popover .pad .way-2'); if (!document.querySelector('.popover .action-list')) await T.click('.popover button', 'All actions'); await T.click('.popover .action-row', 'Copy', 300)`);
    await configIs('Custom up', (c) => c.mouse.buttons?.gesture?.gestures?.up ?? null, 'copy');
  });

  // Keys: a few in full; layers 1 and 2 cover every key with every action.
  place = onDevice('MX Mechanical', 'Keys', 'button.cap.key');
  let keys = [];
  await check('Keys screen', 'Remappable keys are shown', 'Keyboard > Keys.', async () => {
    keys = await run(`return T.all('button.cap.key').map((b) => ({ id: b.dataset.anchor, off: b.disabled }))`);
    if (keys.length !== 23) throw new Error(`${keys.length} keys, not 23`);
    if (keys.some((k) => k.off)) throw new Error(`Greyed: ${keys.filter((k) => k.off).map((k) => k.id)}`);
    return '23 keys, none greyed';
  });
  for (const { id } of keys) {
    await check('Keys screen', `Key ${id}: set to the Actions Ring and back`, `Keyboard > Keys > ${id} > Show Actions Ring.`, async () => {
      await run(`await T.list(${q(id)}); await T.click('.popover .action-row', 'Show Actions Ring', 300)`);
      await configIs(id, (c) => c.keyboard.keys?.[id] ?? null, 'actions_ring_open');
      await run(`await T.click('.popover [aria-label="Reset"]', undefined, 300); await T.click('.popover [aria-label="Close"]')`);
      await configIs(`${id} reset`, (c) => c.keyboard.keys?.[id] ?? null, null);
    });
  }

  // Scroll and pointer.
  place = onDevice('MX Master 3', 'Scroll', '[data-anchor=pointer]');
  const panel = (id) => `await T.click('.popover [aria-label="Close"]').catch(() => {}); await T.click('[data-anchor=${id}]');`;
  const setting = (name, panelId, act, read, wanted) => check('Scroll screen', name, `Mouse > Scroll > ${panelId} > ${name}.`, async () => {
    await run(panel(panelId) + act);
    await configIs(name, read, wanted);
  });
  await setting('Pointer speed 80%', 'pointer', `await T.type('.popover input[type=range]', 80)`, (c) => c.mouse.dpi, 2800);
  await setting('Wheel speed 90%', 'scroll', `await T.type('.popover input[type=range][aria-label=Speed]', 90)`, (c) => c.mouse.scroll?.speed, 90);
  await setting('Acceleration off', 'scroll', `await T.click('.popover [role=switch]', 'Acceleration')`, (c) => c.mouse.scroll?.acceleration, false);
  await setting('Direction inverted', 'scroll', `T.all('.popover input[type=radio]')[0].click(); await T.sleep(300)`, (c) => c.mouse.invertScroll, true);
  await setting('Smooth scrolling off', 'scroll', `await T.click('.popover [role=switch]', 'Smooth scrolling')`, (c) => c.mouse.scroll?.smooth, false);
  await setting('SmartShift sensitivity 30%', 'scroll', `await T.type('.popover input[type=range]', 30, 'SmartShift sensitivity')`, (c) => c.mouse.smartShift.threshold, 35);
  await setting('SmartShift off', 'scroll', `await T.click('.popover [role=switch]', 'SmartShift')`, (c) => c.mouse.smartShift.threshold, 255);
  await setting('Free spin', 'scroll', `T.all('.popover input[name=scroll-mode]')[0].click(); await T.sleep(300)`, (c) => c.mouse.smartShift.mode, 1);
  await setting('Thumb wheel inverted', 'thumb', `T.all('.popover input[type=radio]')[1].click(); await T.sleep(300)`, (c) => c.mouse.invertThumb, true);
  await setting('Thumb wheel speed 80%', 'thumb', `await T.type('.popover input[type=range]', 80)`, (c) => c.mouse.thumbSpeed, 80);

  // Backlight.
  place = onDevice('MX Mechanical', 'Light', '.light-stage');
  const light = (name, panelId, act, test) => check('Light screen', name, `Keyboard > Light > ${panelId} > ${name}.`, async () => {
    const arrived = message(name, (m) => m.type === 'backlight' && test(m.patch));
    await run(`await T.click('.popover [aria-label="Close"]').catch(() => {}); await T.click('[data-anchor=light-${panelId}-label]'); ${act}`);
    await arrived();
  });
  await light('Brightness level', 'brightness', `await T.type('.popover input[type=range]', 2)`, (p) => p.level === 2);
  await light('Automatic brightness', 'brightness', `await T.click('.popover [role=switch]')`, (p) => p.auto === true);
  await light('Effect', 'effect', `T.all('.popover input[type=radio]')[1].click(); await T.sleep(300)`, (p) => p.effect !== undefined);
  await light('Battery saving', 'power', `await T.click('.popover [role=switch]', 'Battery saving mode')`, (p) => p.batterySaving === true);
  await light('Turn off after', 'power', `await T.type('.popover input[type=range]', 1)`, (p) => p.duration !== undefined);
  await light('Backlighting off', 'power', `await T.click('.popover [role=switch]', 'On')`, (p) => p.on === false);

  place = () => openDevice('MX Mechanical', 'Easy-Switch');
  await check('Easy-Switch screen', 'Channels and their computers', 'Keyboard > Easy-Switch.', async () => {
    const text = await run(`return document.querySelector('.section-screen').textContent`);
    for (const want of ['This computer', 'Other computer']) if (!text.includes(want)) throw new Error(`"${want}" is not shown`);
  });

  // The gear on a device's own screen.
  place = async () => { await openDevice('MX Mechanical', 'Keys'); await run(`await T.click('[data-anchor=device-settings]', undefined, 600)`); };
  await check('Keyboard settings', 'Standard F keys', 'Keyboard > gear > Standard F keys.', async () => {
    const arrived = message('Standard F keys', (m) => m.type === 'keyboard-option' && m.standardFKeys === true);
    await run(`await T.click('.popover [role=switch]', 'Standard F keys')`);
    await arrived();
  });
  await check('Keyboard settings', 'OS layout switch is named for this system', 'Keyboard > gear.', async () => {
    const names = await run(`return T.all('.popover [role=switch]').map((b) => b.getAttribute('aria-label'))`);
    const layout = names.find((n) => n.endsWith('layout'));
    if (/Linux|Windows/.test(layout)) throw new Error(`On a Mac it is labelled "${layout}"`);
  });
  await check('Keyboard settings', 'Serial number can be copied', 'Keyboard > gear > Copy.', async () => {
    // Writing to the clipboard needs the window in front, which this run cannot promise.
    await run(`T.one('.popover button', 'Copy')`);
    return 'The button is there; copying needs a hand check';
  });
  await check('Keyboard settings', 'Disable keys', 'Keyboard > gear > Disable.', async () => {
    const arrived = message('Disable Caps lock', (m) => (m.type === 'disabled-keys' && m.keys.includes('caps-lock'))
      || (m.type === 'config' && m.config.keyboard.disabled?.includes('caps-lock')));
    await run(`await T.click('.popover .chips button', 'Caps lock', 600)`);
    await arrived();
  });

  place = () => openDevice('MX Master 3', 'Flow');
  await check('Flow', 'Add a computer (pretend engine)', 'Mouse > Flow > Add computer.', async () => {
    await run(`await T.click('.flow button', 'Add computer', 2500)`);
    return (await run(`return document.querySelector('.flow').textContent`)).slice(0, 80);
  });
  note('Flow', 'Sharing and crossing between two computers', 'manual', 'Needs a second computer; Flow has not been written or tried for macOS.');

  // Application profiles.
  place = () => openDevice('MX Master 3', 'Buttons');
  await check('App profiles', 'Application list', 'Mouse > Buttons > Add.', async () => {
    await run(`await T.click('[data-anchor=add-app]', undefined, 4000)`);
    const count = await run(`return T.all('.popover .action-row').length`);
    const icons = await run(`return T.all('.popover .action-row img').length`);
    if (count < 10) throw new Error(`Only ${count} applications`);
    return `${count} applications, ${icons} with icons`;
  });
  await check('App profiles', 'Search, add and remove', 'Add > search "Calculator" > pick it > × on its tab.', async () => {
    await run(`await T.click('[data-anchor=add-app]', undefined, 3000)`);
    await run(`await T.type('.popover .search', 'Calculator'); await T.click('.popover .action-row', 'Calculator', 500); T.one('.profile', 'Calculator'); await T.click('.remove', 'Remove Calculator', 400)`);
    if (await run(`return T.all('.profile').some((b) => b.getAttribute('aria-label') === 'Calculator')`)) throw new Error('The tab is still there');
  });

  // Actions Ring editor.
  place = onRing;
  const slot = (i) => `T.one('[data-anchor=slot-${i}]').getAttribute('aria-label')`;
  const assign = async (item) => run(`await T.click('[data-anchor=slot-1]');
    if (!document.querySelector('.popover .action-list')) await T.click('.popover button', 'All actions');
    await T.click('.popover .action-row', ${q(item)}, 300); await T.click('.popover [aria-label="Close"]').catch(() => {})`);
  await check('Ring editor', 'Put an action in a slot, undo and redo', 'Actions Ring > slot 2 > Paste, then Undo, Redo.', async () => {
    await assign('Paste');
    const set = await run(`return ${slot(1)}`);
    await run(`await T.click('.history button', 'Undo', 400)`);
    const undone = await run(`return ${slot(1)}`);
    await run(`await T.click('.history button', 'Redo', 400)`);
    const redone = await run(`return ${slot(1)}`);
    if (!set.endsWith('Paste') || !undone.endsWith('Screenshot') || redone !== set) throw new Error(`${set} / ${undone} / ${redone}`);
  });
  await check('Ring editor', 'Remove an action', 'Actions Ring > slot 2 > Remove action.', async () => {
    await run(`await T.click('[data-anchor=slot-1]'); await T.click('.popover button', 'Remove action', 400)`);
    if (!(await run(`return ${slot(1)}`)).endsWith('Add an action')) throw new Error('The slot is not empty');
  });
  await check('Ring editor', 'Every item is listed, and greyed ones say why', 'Actions Ring > a slot > All actions.', async () => {
    await run(`await T.click('[data-anchor=slot-2]'); if (!document.querySelector('.popover .action-list')) await T.click('.popover button', 'All actions')`);
    const rows = await run(`return T.all('.popover .action-row').map((b) => ({ name: b.textContent.trim(), off: b.disabled }))`);
    await run(`await T.click('.popover [aria-label="Close"]')`);
    const dead = cases.filter((c) => c.area === 'Actions Ring item' && c.known && c.known.verdict !== 'manual' && rows.some((r) => r.name === c.option && !r.off));
    if (dead.length) throw new Error(`${dead.length} items can be chosen but do nothing on a Mac: ${dead.map((c) => c.option).join(', ')}`);
    return `${rows.length} items`;
  });
  const gear = `await T.click('[data-anchor=ring-settings]', undefined, 400);`;
  await check('Ring editor', 'Size', 'Actions Ring > gear > Large.', async () => {
    await run(`${gear} await T.click('.popover [role=radio]', 'Large', 300)`);
    if ((await run(`return T.one('.popover [role=radio]', 'Large').getAttribute('aria-checked')`)) !== 'true') throw new Error('Not kept');
  });
  await check('Ring editor', 'Keyboard shortcut is registered with macOS', 'Actions Ring > gear > Shortcut, press Control+Option+Command+9.', async () => {
    await run(`${gear} await T.key('.popover .recorder', { key: '9', code: 'Digit9', ctrlKey: true, altKey: true, metaKey: true }); await T.sleep(600)`);
    const warning = await run(`return document.querySelector('.popover .chip-warning')?.textContent ?? ''`);
    const value = await run(`return document.querySelector('.popover .recorder').value`);
    await run(`await T.click('.popover [aria-label="Clear shortcut"]', undefined, 300)`);
    if (warning) throw new Error(`${value}: ${warning}`);
    return `${value} accepted`;
  });
  await check('Ring editor', 'Try the ring', 'Actions Ring > gear > Try the ring.', async () => {
    await run(`${gear} await T.click('.popover button', 'Try the ring', 1200)`);
    const ring = await connect((url) => url.includes('#ring'));
    const shown = await ring.run(`[...document.querySelectorAll('.bubble[aria-label]')].map((b) => b.getAttribute('aria-label')).join(', ')`);
    await ring.run(`window.ringBridge.close()`).catch(() => {});
    ring.close();
    if (!shown) throw new Error('The ring is empty');
    return shown;
  });
  await check('Ring editor', 'Ring for an application', 'Actions Ring > Add > For an application > Calculator.', async () => {
    await run(`await T.click('[data-anchor=ring-add]'); await T.click('.popover button', 'For an application', 3000);
      await T.type('.popover .search', 'Calculator'); await T.click('.popover .action-row', 'Calculator', 500)`);
    if (!(await run(`return T.all('.ring-column .profile').some((b) => b.textContent.includes('Calculator'))`))) throw new Error('No tab appeared');
  });
  note('Ring editor', 'Export and import of a ring', 'manual', 'Uses system file dialogs; the file format has unit tests.');

  // App settings.
  place = () => run('await T.home()');
  const settings = `await T.click('[data-anchor=app-settings]', undefined, 500);`;
  // A change of language draws the whole page anew, so the pop-up is opened again after each.
  const languages = `await T.home(); ${settings} T.all('.popover .pill.layout-choice')[1].click(); await T.sleep(500);`;
  await check('App settings', 'Language', 'Home > gear > Language > Deutsch, then back.', async () => {
    await run(`${languages} T.one('.popover [lang=de]').closest('button').click(); await T.sleep(1000)`);
    await run(`await T.home(); ${settings}`);
    const text = await run(`return document.body.textContent`);
    await run(`T.all('.popover .pill.layout-choice')[1].click(); await T.sleep(500); T.all('.popover .action-row')[0].click(); await T.sleep(1000)`);
    if (!text.includes('Sprache')) throw new Error('The text did not change');
  });
  await check('App settings', 'Theme and Home view', 'Home > gear > Appearance.', async () => {
    await run(`${settings} T.all('.popover .pill.layout-choice')[0].click(); await T.sleep(400); T.all('.popover .theme-tile')[12].click(); await T.sleep(300); await T.click('.popover [role=radio]', 'List', 500)`);
    const list = await run(`return document.querySelector('.devices').classList.contains('list')`);
    await run(`T.all('.popover .theme-tile')[0].click(); await T.click('.popover [role=radio]', 'Grid', 300); await T.home()`);
    if (!list) throw new Error('The view did not change');
  });
  await check('App settings', 'Keyboard layout', 'Home > gear > Keyboard layout.', async () => {
    await run(`${settings} T.all('.popover .pill.layout-choice')[2].click(); await T.sleep(600); await T.type('.popover .search', 'german'); T.all('.popover .action-row')[0].click(); await T.sleep(500); await T.home()`);
  });
  await check('App settings', 'Start in background at sign-in', 'Home > gear.', async () => {
    await run(settings);
    const there = await run(`return T.all('.popover [role=switch]').some((b) => b.getAttribute('aria-label').includes('sign-in'))`);
    await run('await T.home()');
    if (!there) throw new Error('There is no such switch on macOS: the app cannot start itself at sign-in');
  });
  await check('App settings', 'Notification switches', 'Home > gear > Notifications.', async () => {
    await run(`${settings} await T.click('.popover [role=switch]', 'Low battery'); await T.click('.popover [role=switch]', 'Low battery'); await T.home()`);
  });
  note('App settings', 'Backup and restore', 'manual', 'Uses system file dialogs; reading and writing have unit tests.');

  await check('Add Device', 'Pair through a receiver', 'Home > + > Logi Bolt.', async () => {
    await run(`await T.home(); await T.click('button', 'Add Device', 700)`);
    const arrived = message('Pairing', (m) => m.type === 'pair');
    await run(`T.all('.wizard-tile')[0].click(); await T.sleep(800)`);
    await arrived();
    return (await run(`return document.querySelector('.wizard h2')?.textContent ?? ''`));
  });
  // Choosing it opens System Settings, which an unattended run should not do.
  note('Add Device', 'Bluetooth opens the system settings', 'manual', 'Opens System Settings; what is opened has a unit test.', 'Home > + > Bluetooth.');

  await check('Window', 'Close hides, and the app keeps running', 'Press the window\'s ×.', async () => {
    await run(`await T.home(); await T.click('button', 'Close window', 800)`);
    if ((await run('return document.visibilityState')) !== 'hidden') throw new Error('The window is still showing');
  });
}

try {
  await main();
} catch (error) {
  note('Audit', 'The sweep itself', 'fails', `Stopped early: ${error.message}`);
} finally {
  fs.writeFileSync(outFile, JSON.stringify({ results, consoleErrors }, null, 1));
  app.kill();
  setTimeout(() => process.exit(0), 1500);
}
