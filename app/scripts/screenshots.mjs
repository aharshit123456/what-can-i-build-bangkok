// Capture headless-Chrome screenshots of the app via the Chrome DevTools Protocol.
// Real-time waits, so map tiles and the manifold WASM finish loading. (--virtual-time-budget stops too early.)
// Usage: node scripts/screenshots.mjs [baseUrl] [outDir]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:5180/';
const OUT = resolve(process.argv[3] ?? '../screenshots');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = Number(process.env.CDP_PORT) || 9333; // CDP_PORT lets several runs share a machine
const SHOTS = [
  ['01-default-iso-w6-selA', '?cam=iso&sel=A'],
  ['02-designB-blocked-w6', '?cam=iso&sel=B'],
  ['03-top-down-w6', '?cam=top'],
  ['04-street-level-w6', '?cam=street'],
  ['05-iso-w12-selB', '?w=12&cam=iso&sel=B'],
  ['06-street-level-w12', '?w=12&cam=street&sel=B'],
  ['07-low-only-w6', '?cam=iso&view=LOW&sel=A'],
  ['08-high-only-w12', '?w=12&cam=iso&view=HIGH&sel=B'],
  ['09-z4-inspector-w12-selB', '?w=12&cam=iso&sel=B', "document.querySelector('.z4')?.scrollIntoView({block:'start'})"],
  ['10-library-w12', '?w=12&cam=iso', "document.querySelector('[data-guide=pinned]')?.scrollIntoView({block:'start'})"],
  ['11-library-list-w6', '?cam=iso', "document.querySelector('.library')?.scrollIntoView({block:'start'})"],
  ['12-preset-selected-w12', '?w=12&cam=iso&sel=tower-terraced', "document.querySelector('.sel-card')?.scrollIntoView({block:'start'})"],
  ['13-compare-w12', '?w=12&cam=iso&sel=tower-point', "[...document.querySelectorAll('.lib-row')].find(r => r.textContent.includes('Courtyard'))?.querySelector('.lib-cmp')?.click(); setTimeout(() => document.querySelector('.compare')?.scrollIntoView({block:'start'}), 300)"],
  ['14-lesson-w12', '?w=12&cam=iso&sel=mistake-podium-over-fire-lane', "document.querySelector('.sel-card')?.scrollIntoView({block:'start'})"],
  ['15-gallery-w12', '?w=12&cam=iso', "document.querySelector('.gallery-fab')?.click()"],
  ['16-gallery-w6', '?cam=iso', "document.querySelector('.gallery-fab')?.click()"],
  ['17-gallery-mistakes-w12', '?w=12&cam=iso&sel=tower-point', "document.querySelector('.gallery-fab')?.click(); setTimeout(() => [...document.querySelectorAll('.g-tabs button')].find(b => b.textContent.startsWith('Common'))?.click(), 200)"],
];
const ONLY = process.env.ONLY; // e.g. ONLY=09 to capture a subset
// the onboarding welcome card would cover every scenario: switch it off unless a scenario asks for it
const noOnboarding = (q) => (/[?&](onboarding|tour)=/.test(q) ? q : (q ? q + '&' : '?') + 'onboarding=0');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'gm-chrome-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,1000', 'about:blank',
], { stdio: 'ignore' });

try {
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { await sleep(200); }
  }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  for (const [name, query, js] of SHOTS) {
    if (ONLY && !name.startsWith(ONLY)) continue;
    await send('Page.navigate', { url: BASE + noOnboarding(query) });
    await sleep(14000); // tiles, buildings, WASM, camera animation
    if (js) { await send('Runtime.evaluate', { expression: js }); await sleep(800); }
    const res = await send('Page.captureScreenshot', { format: 'png' });
    const file = join(OUT, `${name}.png`);
    writeFileSync(file, Buffer.from(res.result.data, 'base64'));
    console.log('wrote', file);
  }
  ws.close();
} finally {
  chrome.kill();
  // each run gets a fresh ~200 MB Chrome profile: remove it once Chrome has exited
  await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 3000); });
  rmSync(profile, { recursive: true, force: true });
}
