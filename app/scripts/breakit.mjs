// Browser "try to break it" pass: load adversarial scenarios in headless Chrome, collect exceptions and
// console errors, check the panel text, and save a screenshot of each.
// Usage: node scripts/breakit.mjs [baseUrl] [outDir]     (dev server must be running)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:5180/';
const OUT = resolve(process.argv[3] ?? '../screenshots/breakit');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = Number(process.env.CDP_PORT) || 9334; // CDP_PORT lets several runs share a machine
const Y9 = '100.571500,13.717500;100.571870,13.717500;100.571870,13.717950;100.571500,13.717950';
const CROSS = '100.584400,13.717500;100.584770,13.717500;100.584770,13.717950;100.584400,13.717950';
const SILOM = '100.5300,13.7270;100.5304,13.7270;100.5304,13.7274;100.5300,13.7274'; // outside the OSM extract
const BOWTIE = '100.5793,13.72855;100.57968,13.72808;100.5793,13.72808;100.57968,13.72855';

// [name, query, expectations on panel text, optional script run after load, viewport]
const ONLY = process.env.ONLY;
const SCENARIOS = [
  ['01-zone-y9', `?plot=${Y9}`, { has: ['NOT ASSESSED', 'ย.9'], not: ['PASS 5 storeys'] }],
  ['02-crosses-zone-boundary', `?plot=${CROSS}`, { has: ['CONDITIONAL', 'also touches'] }],
  ['03-outside-osm-data', `?plot=${SILOM}`, { has: ['outside the area where 3D buildings and roads are mapped'] }],
  ['04-bowtie-plot-in-link', `?plot=${BOWTIE}`, { has: ['edges cross'] }],
  ['05-garbage-plot-in-link', '?plot=hello;1,2', { has: ['need at least 3'] }],
  ['06-w-negative', '?w=-5', { has: ['W = 6.0 m'] }],
  ['07-w-huge', '?w=99999&sel=B', { has: ['W = 100.0 m'] }],
  ['08-w-text', '?w=abc&cam=nope&sel=Z&view=up', { has: ['What can I build here?'] }],
  ['09-rapid-w-sweep', '?sel=B', { has: ['What can I build here?'] },
    `(async () => { const t0 = performance.now(); for (let i = 0; i < 120; i++) { window.__gm.setW(1 + (i * 7) % 60); await new Promise(r => requestAnimationFrame(r)); } window.__gm.setW(12); return Math.round(performance.now() - t0); })()`],
  ['10-options-thrash', '?w=12&sel=B', { has: ['What can I build here?'] },
    `(async () => { const uses = ['condo','apartment','mixed','hotel','office','retail']; const o = { use: 'condo', nearStation: false, openSpaceBase: 'plot', parkingCountsTowardFAR: true, farBonus: 0, condoUnitInterpretation: 'units_ge_60', areaBasis: 'total_gfa', plantedBase: 'provided' }; for (let i = 0; i < 48; i++) { window.__gm.setOptions({ ...o, use: uses[i % 6], nearStation: i % 4 === 0, farBonus: i % 2 ? 0.2 : 0, parkingCountsTowardFAR: i % 3 > 0, plantedBase: i % 2 ? 'required' : 'provided', openSpaceBase: i % 5 ? 'plot' : 'largestFloor' }); await new Promise(r => requestAnimationFrame(r)); } window.__gm.setOptions(o); return 'ok'; })()`],
  ['11-orbit-then-presets', '?w=12', { has: ['What can I build here?'] },
    `(async () => { const s = (ms) => new Promise(r => setTimeout(r, ms)); window.__gm.setOrbit(true); await s(1500); window.__gm.select('B'); window.__gm.preset('street'); await s(400); window.__gm.preset('top'); await s(400); window.__gm.setOrbit(true); await s(800); window.__gm.preset('iso'); await s(1500); return 'ok'; })()`],
  ['12-mobile-390', '?sel=B', { has: ['What can I build here?'] }, null, { width: 390, height: 844, mobile: true }],
  ['14-mobile-iso-preset', '?cam=iso&sel=A', { has: ['What can I build here?'], not: ['Map cannot fit'] }, null, { width: 390, height: 844, mobile: true }],
  ['15-import-utm-paste', '', { has: ['Coordinates: placed', 'UTM zone 47N'] },
    `(async () => { const { toUtm } = await import('/src/geo/utm.ts');
      const ring = [[100.58040,13.72420],[100.58085,13.72420],[100.58085,13.72460],[100.58040,13.72460]];
      const txt = 'Point N E\\n' + ring.map(([x,y],i) => { const [E,N] = toUtm(y,x); return 'P'+(i+1)+' '+N.toFixed(3)+' '+E.toFixed(3); }).join('\\n');
      document.querySelector('details.import').open = true;
      const ta = document.querySelector('details.import textarea');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, txt);
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 200));
      [...document.querySelectorAll('details.import button')].find(b => b.textContent === 'Place plot').click();
      await new Promise(r => setTimeout(r, 4000));
      window.__shared = location.search;
      return location.search.slice(0, 60); })()`],
  ['16-export-glb-csv', '?w=12&sel=B', { has: ['What can I build here?'] },
    `(async () => { const btn = (t) => [...document.querySelectorAll('.share button')].find(b => b.textContent.includes(t));
      btn('.csv').click(); await new Promise(r => setTimeout(r, 1500)); btn('.glb').click(); await new Promise(r => setTimeout(r, 4000)); return 'clicked'; })()`],
  ['17-type-hotel-w10', '?type=hotel&w=10&sel=B', { has: ['Hotel (โรงแรม)', 'Use gate: hotel'] }],
  ['18-type-retail-w12', '?type=retail&w=12&sel=B', { has: ['Retail / shopping', 'NOT PERMITTED'] }],
  ['19-type-mixed-share', '?type=mixed&opt=stn&sel=A', { has: ['Condo over ground-floor retail', 'GFA retail (ground floor)'] }],
  ['13-design-params-extreme', '?w=12&sel=B', { has: ['What can I build here?'] },
    `(async () => { for (const dp of [{ ftfLow: 0.5, podiumFloors: 0, ftfPodium: 0.5, ftfTower: 0.5, towerPlate: 10, unitSize: 1 }, { ftfLow: 20, podiumFloors: 30, ftfPodium: 10, ftfTower: 10, towerPlate: 100000, unitSize: 1000 }, { ftfLow: 2.9, podiumFloors: 4, ftfPodium: 3, ftfTower: 3.1, towerPlate: 750, unitSize: 45 }]) { window.__gm.setDp(dp); await new Promise(r => setTimeout(r, 300)); } return 'ok'; })()`],
  // rule guide (rule-registry spec §8.6)
  ['20-chip-hover-card', '?w=12&sel=tower-point', { has: ['Click for the full entry'] },
    // headless pages have no window focus, so .focus() fires no focus event: send the one React listens to
    `(async () => { let c; for (let k = 0; k < 50 && !(c = document.querySelector('table.check .rchip')); k++) await new Promise(r => setTimeout(r, 200)); c.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 300)); c.focus(); c.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); return c.dataset.code; })()`],
  ['21-chip-opens-guide-entry', '?w=12&sel=tower-point', { has: ['Rule guide', 'How we check it', 'FOCUSED:H3'] },
    `(async () => { let c; for (let k = 0; k < 50 && !(c = [...document.querySelectorAll('table.check .rchip')].find(x => x.dataset.code === 'H3')); k++) await new Promise(r => setTimeout(r, 200)); c.click();
      await new Promise(r => setTimeout(r, 800)); const e = document.querySelector('.rg-inst.focus')?.dataset.entry;
      document.body.insertAdjacentText('beforeend', ' FOCUSED:' + e); return e; })()`],
  ['22-guide-search-sky', '?w=12', { has: ['Sky plane', 'HITS:'] },
    `(async () => { document.querySelector('.guide-btn').click(); await new Promise(r => setTimeout(r, 400));
      const i = document.querySelector('.rg-search'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'sky'); i.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 400)); const n = document.querySelectorAll('.rg-body .rg-inst').length;
      if (n > 0) document.body.insertAdjacentText('beforeend', ' HITS:' + n); return n; })()`],
  ['23-guide-laws-draft', '?w=12', { has: ['Draft, not in force', 'MR 33'] },
    `(async () => { document.querySelector('.guide-btn').click(); await new Promise(r => setTimeout(r, 400));
      [...document.querySelectorAll('.rg-tabs button')].find(b => b.textContent === 'Laws').click(); return true; })()`],
  ['24-other-zone-not-covered', `?plot=${Y9}`, { has: ['not covered', 'NOT ASSESSED'] }],
  ['25-old-share-link', '?w=12&sel=L-courtyard', { has: ['SEL:low-courtyard'] },
    `(() => { const s = window.__gm.controls.snapshot().selected; document.body.insertAdjacentText('beforeend', ' SEL:' + s); return s; })()`],
  // second break-it pass (2026-12-05)
  ['26-small-plot-in-y10', '?plot=100.57213,13.72669;100.5721855,13.72669;100.5721855,13.7268709;100.57213,13.7268709', { has: ['ย.10 · high-density'], not: ['NOT ASSESSED'] }],
  ['27-small-plot-in-y9', '?plot=100.57603,13.72339;100.576215,13.72339;100.576215,13.7235709;100.57603,13.7235709', { has: ['NOT ASSESSED', 'ย.9'] }],
  ['28-hourglass-plot', '?w=12&plot=100.5793140,13.7285495;100.5796841,13.7285373;100.5794912,13.7283187;100.5796684,13.7280879;100.5792983,13.7281001;100.5794912,13.7283187', { has: ['edges cross'] }],
  ['29-dp-out-of-range', '?dp=0.01,0.01,0.01,0.01,0.01,0.01&w=12', { has: ['What can I build here?'], not: ['1145709', '150 st', '· 1 m ·'] }],
];

// the onboarding welcome card would cover every scenario: switch it off unless a scenario asks for it
const noOnboarding = (q) => (/[?&](onboarding|tour)=/.test(q) ? q : (q ? q + '&' : '?') + 'onboarding=0');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'gm-chrome-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,1000', 'about:blank',
], { stdio: 'ignore' });

const report = [];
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
  let errors = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text).split('\n')[0]);
    if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || (msg.params.type === 'warning' && /cannot fit/i.test(JSON.stringify(msg.params.args))))) errors.push('console.error: ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').split('\n')[0]);
  });
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: join(OUT, 'downloads') });

  for (const [name, query, expect, script, vp] of SCENARIOS) {
    if (ONLY && !name.startsWith(ONLY)) continue;
    errors = [];
    const v = vp ?? { width: 1600, height: 1000, mobile: false };
    await send('Emulation.setDeviceMetricsOverride', { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.mobile });
    await send('Page.navigate', { url: BASE + noOnboarding(query) });
    await sleep(12000);
    let scriptResult = null;
    if (script) {
      const r = await send('Runtime.evaluate', { expression: script, awaitPromise: true, returnByValue: true });
      scriptResult = r.result?.result?.value ?? r.result?.exceptionDetails?.text ?? null;
      await sleep(1500);
    }
    const t = await send('Runtime.evaluate', { expression: "document.body.innerText", returnByValue: true });
    const text = t.result?.result?.value ?? '';
    const missing = (expect.has ?? []).filter((s) => !text.includes(s));
    const forbidden = (expect.not ?? []).filter((s) => text.includes(s));
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, `${name}.png`), Buffer.from(shot.result.data, 'base64'));
    const ok = !missing.length && !forbidden.length && !errors.length;
    report.push({ name, ok, missing, forbidden, errors: [...new Set(errors)].slice(0, 5), scriptResult });
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${scriptResult !== null ? ` (script: ${scriptResult})` : ''}${missing.length ? ` missing=${JSON.stringify(missing)}` : ''}${forbidden.length ? ` forbidden=${JSON.stringify(forbidden)}` : ''}${errors.length ? ` errors=${JSON.stringify([...new Set(errors)].slice(0, 3))}` : ''}`);
  }
  ws.close();
} finally {
  chrome.kill();
  // each run gets a fresh ~200 MB Chrome profile: remove it once Chrome has exited
  await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 3000); });
  rmSync(profile, { recursive: true, force: true });
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
}
