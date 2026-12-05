// No WebGL, or a lost WebGL context (undo-bin-rotate spec §10.4), in headless Chrome.
// A: Chrome with WebGL turned off: the map area says so, no welcome/tour starts, the panel works (verdict for the
//    default plot, road width changes the numbers, a plot from a link loads), no uncaught errors.
// B: Chrome with WebGL (SwiftShader): a normal load shows no "stopped" card; losing the context shows it, and
//    "Reload the view" reloads with the state from the URL.
// C: the WebGL test passes but MapLibre can't get a context: the same message as A, no crash.
// Usage: node scripts/nowebgl.mjs [baseUrl] [outDir]     (dev server must be running; CDP_PORT as in library.mjs)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:5180/';
const OUT = resolve(process.argv[3] ?? '../screenshots/nowebgl');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = Number(process.env.CDP_PORT) || 9338;
const NO_WEBGL_FLAGS = ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'];
const GL_FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

/** Launch headless Chrome with `flags` and connect to its page over CDP. */
async function launch(flags) {
  const profile = mkdtempSync(join(tmpdir(), 'gm-nogl-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, ...flags, '--window-size=1600,1000', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { await sleep(200); }
  }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text).split('\n')[0]);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push('console.error: ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').split('\n')[0]);
  });
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  const until = async (expr, ms = 20000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await evaluate(expr).catch(() => false)) return true; await sleep(150); }
    return false;
  };
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.result.data, 'base64'));
  };
  const click = (sel, text) => evaluate(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => ${text ? `x.textContent.includes(${JSON.stringify(text)})` : 'true'}); if (!b) return false; b.click(); return true; })()`);
  const typeW = async (w) => {
    await evaluate(`(() => { const i = document.getElementById('w-input'); i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '${w}'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  const close = async () => {
    try { ws.close(); } catch { /* closed */ }
    chrome.kill();
    await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 3000); });
    rmSync(profile, { recursive: true, force: true });
  };
  return { send, evaluate, until, shot, click, typeW, errors, close };
}

const panelText = `(document.querySelector('.panel')?.textContent ?? '')`;
const strip = `[...document.querySelectorAll('.design-strip .ds')].map(b => b.className + ' | ' + b.textContent).join(' || ')`;
// the high-rise starter's card (B): its numbers depend on the road width
const cardB = `([...document.querySelectorAll('.design-strip .ds')].find(b => b.querySelector('b')?.textContent === 'Tower on podium')?.textContent ?? '')`;
const statusOk = `(() => { const ds = [...document.querySelectorAll('.design-strip .ds')]; return ds.length >= 1 && ds.every(b => /\\b(pass|conditional|fail)\\b/.test(b.className)); })()`;

try {
  // ---------------------------------------------------------------- A: no WebGL
  const A = await launch(NO_WEBGL_FLAGS);
  try {
    // a fresh profile: with WebGL this would open on the welcome card
    await A.send('Page.navigate', { url: BASE });
    await sleep(800);
    const gl = await A.evaluate(`({ webgl: !!document.createElement('canvas').getContext('webgl'), webgl2: !!document.createElement('canvas').getContext('webgl2') })`);
    check('A WebGL really is off in this Chrome', !gl.webgl && !gl.webgl2, JSON.stringify(gl));
    check('A the map area says the browser can’t show the 3D map', await A.until(`/can’t show the 3D map \\(WebGL is turned off or not supported\\)\\. The rules, numbers and checklists on the right still work\\.\\s*Try another browser, or turn on hardware acceleration\\./.test(document.querySelector('.map-msg')?.textContent ?? '')`, 20000),
      await A.evaluate(`document.querySelector('.map-msg')?.textContent ?? '(none)'`));
    check('A no map was created', await A.evaluate(`!document.querySelector('.maplibregl-map, .maplibregl-canvas')`));
    check('A the panel shows a verdict for the default plot', await A.until(`/What can I build here\\?/.test(${panelText}) && ${statusOk}`, 20000), await A.evaluate(strip));
    await sleep(1500);
    check('A no welcome card or tour without a map', await A.evaluate(`!document.querySelector('.welcome-scrim, .tour-bar')`));
    await A.shot('a-no-webgl');

    // let the starter library settle (it re-pins the two cards), then change the road width
    await A.until('window.__gm.library().length >= 20', 15000);
    await sleep(1000);
    const before = await A.evaluate(strip);
    await A.typeW(12);
    check('A a typed road width updates the numbers', await A.until(`window.__gm.work().w === 12 && /W = 12\\.0 m/.test(${panelText})`, 6000) && await A.until(`(${strip}) !== ${JSON.stringify(before)} && /storeys/.test(${cardB})`, 6000),
      `${before}  →  ${await A.evaluate(strip)}`);

    // the Help menu offers the guide but not the tour (it plays on the map)
    await A.click('.help-btn');
    await sleep(200);
    const menu = await A.evaluate(`document.querySelector('.help-menu')?.textContent ?? ''`);
    check('A Help: the guide is offered, the tour is not', /Show the guide/.test(menu) && !/Replay the tour/.test(menu), menu);
    await A.click('.help-menu button', 'Show the guide');
    check('A the step-by-step guide opens without a map', await A.until(`!!document.querySelector('.spot-tip')`, 5000));
    await A.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await A.evaluate(`(() => { const b = [...document.querySelectorAll('.spot-tip button')].find(x => /skip|close|✕/i.test(x.textContent)); b?.click(); })()`);

    // a plot placed without the map (import / link) is assessed, and a link to it loads it again
    const moved = await A.evaluate(`window.__gm.work().plot.map(([x, y]) => [x + 0.0001, y + 0.00005])`);
    await A.evaluate(`window.__gm.placeImported(${JSON.stringify(moved)})`);
    const same = (a, b) => a && b && a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-6 && Math.abs(p[1] - b[i][1]) < 1e-6);
    check('A an imported plot is assessed without the map', await A.until(`window.__gm.work().plot[0][0] === ${moved[0][0]} && ${statusOk}`, 6000));
    await A.until(`location.search.includes('plot=')`, 3000);
    await sleep(500);
    const link = await A.evaluate('location.search');
    await A.send('Page.navigate', { url: BASE + link });
    await sleep(800);
    await A.until(`!!window.__gm && /What can I build here\\?/.test(${panelText}) && ${statusOk}`, 20000);
    check('A a link with a plot loads it, with a verdict', same(await A.evaluate('window.__gm.work().plot'), moved) && await A.evaluate(statusOk), await A.evaluate(strip));

    // ?tour=1 without WebGL: no tour bar (it would wait for a map that never comes)
    await A.send('Page.navigate', { url: BASE + '?tour=1' });
    await sleep(800);
    await A.until(`/What can I build here\\?/.test(${panelText})`, 20000);
    await sleep(1500);
    check('A ?tour=1 starts no tour without a map', await A.evaluate(`!document.querySelector('.tour-bar, .welcome-scrim') && !!document.querySelector('.map-msg')`));

    check('A no console errors', A.errors.length === 0, A.errors.join(' | '));
  } finally { await A.close(); }

  // ---------------------------------------------------------------- B: WebGL on, then the context is lost
  const B = await launch(GL_FLAGS);
  try {
    await B.send('Page.navigate', { url: BASE + '?onboarding=0' });
    await sleep(500);
    check('B the map loads with WebGL', await B.until('!!(window.__gm && window.__gm.controls && window.__gm.controls.ready())', 90000),
      await B.evaluate(`JSON.stringify({ gm: !!window.__gm, canvas: !!document.querySelector('.maplibregl-canvas'), msg: document.querySelector('.map-msg')?.textContent ?? null })`).catch((e) => String(e)));
    await sleep(1000);
    check('B a normal load shows no "3D view stopped" card (map.remove() in a remount is not a reset)', await B.evaluate(`!document.querySelector('.map-msg')`));
    await B.typeW(12);
    await B.until(`location.search.includes('w=12')`, 3000);
    await B.evaluate('window.__mark = 1');
    const lost = await B.evaluate(`(() => { const c = document.querySelector('.maplibregl-canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); const x = gl && gl.getExtension('WEBGL_lose_context'); if (!x) return false; x.loseContext(); return true; })()`);
    check('B the context can be lost on purpose (WEBGL_lose_context)', lost);
    check('B the map says the 3D view stopped, with Reload the view', await B.until(`/The 3D view stopped \\(the graphics card reset it\\)\\./.test(document.querySelector('.map-lost')?.textContent ?? '') && /Reload the view/.test(document.querySelector('.map-lost button')?.textContent ?? '')`, 5000));
    check('B the panel still works after the loss', /What can I build here\?/.test(await B.evaluate(panelText)) && await B.evaluate(statusOk));
    await B.shot('b-context-lost');
    await B.click('.map-lost button', 'Reload the view');
    check('B Reload the view reloads the page with the state from the URL', await B.until(`!window.__mark && !!(window.__gm && window.__gm.controls && window.__gm.controls.ready()) && window.__gm.work().w === 12 && !document.querySelector('.map-lost')`, 30000));
    // errors logged by MapLibre / three.js while their context is gone are expected; uncaught exceptions are not
    const unc = B.errors.filter((e) => e.startsWith('exception'));
    check('B no uncaught exceptions', unc.length === 0, B.errors.join(' | '));

    // C: the WebGL test passes but MapLibre gets no context (its canvas is refused one): the same message, no crash
    B.errors.length = 0;
    await B.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return this.classList.contains('maplibregl-canvas') ? null : g.call(this, t, o); }; }` });
    await B.send('Page.navigate', { url: BASE + '?onboarding=0' });
    await sleep(800);
    check('C MapLibre without a context: the no-WebGL message instead of a crash', await B.until(`/can’t show the 3D map/.test(document.querySelector('.map-msg')?.textContent ?? '') && ${statusOk}`, 30000),
      await B.evaluate(`document.querySelector('.map-msg')?.textContent ?? '(none)'`).catch((e) => String(e)));
    check('C no console errors', B.errors.length === 0, B.errors.join(' | '));
  } finally { await B.close(); }
} finally {
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exitCode = failed ? 1 : 0;
}
