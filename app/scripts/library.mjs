// Design library pass in headless Chrome (spec §4, §6.1): 20 presets listed and ranked, pinned cards, select,
// compare, a design-file round trip through the Design import tab, My designs persisting across a reload,
// rename/delete, and a share link selecting a preset. Fails on any console error.
// Usage: node scripts/library.mjs [baseUrl] [outDir]     (dev server must be running)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:5180/';
const OUT = resolve(process.argv[3] ?? '../screenshots/library');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = Number(process.env.CDP_PORT) || 9337; // CDP_PORT lets several runs share a machine
const ONLY = process.env.ONLY;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'gm-lib-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,1000', 'about:blank',
], { stdio: 'ignore' });

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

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
    // leaving a page with unsaved editor changes asks "Leave site?" (beforeunload), which blocks Page.navigate: leave.
    // Any other dialog (alert/confirm/prompt) is an error: the app must never use them.
    if (msg.method === 'Page.javascriptDialogOpening') {
      if (msg.params.type !== 'beforeunload') errors.push(`dialog: ${msg.params.type} ${msg.params.message}`);
      ws.send(JSON.stringify({ id: ++id, method: 'Page.handleJavaScriptDialog', params: { accept: true } }));
    }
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
  const viewport = (w, h, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
  const go = async (query, { fresh = true } = {}) => {
    if (fresh) await evaluate('try { localStorage.clear() } catch {}').catch(() => {});
    await send('Page.navigate', { url: BASE + query });
    await sleep(500);
    return until('!!(window.__gm && window.__gm.controls && window.__gm.controls.ready())', 30000);
  };
  const click = (sel, text) => evaluate(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => ${text ? `x.textContent.includes(${JSON.stringify(text)})` : 'true'}); if (!b) return false; b.click(); return true; })()`);
  const key = async (k, code = k) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: k === 'Escape' ? 27 : 0 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code });
  };
  const defaultState = `(() => { const c = window.__gm.controls; const s = c.snapshot(); const r = c.map.getReveal();
    return { w: s.w, sel: s.selected, view: s.view, reveal: Object.values(r).every(v => v === 1), overlay: !!document.querySelector('.tour-bar, .spot, .welcome-scrim') }; })()`;
  const isDefault = (s) => s && s.w === null && s.sel === null && s.view === 'both' && s.reveal && !s.overlay;

  await send('Page.enable');
  await send('Runtime.enable');
  await viewport(1600, 1000);
  await send('Page.navigate', { url: BASE + '?onboarding=0' });
  await sleep(1500);
  const lib = () => evaluate('window.__gm.library()');
  const libReady = (n = 20) => until(`window.__gm && window.__gm.library().filter(e => e.source === 'preset').length >= ${n}`, 30000);

  // ---- A. W = 12: 20 rows, ranked, two pinned cards (LOW + HIGH pass)
  await go('?onboarding=0&w=12');
  check('A library has 20 presets', await libReady());
  await until(`document.querySelectorAll('.lib-row').length === 20`, 5000);
  const rows = await evaluate(`document.querySelectorAll('.lib-row').length`);
  check('A 20 rows in the list', rows === 20, `rows ${rows}`);
  const L = await lib();
  const lessonsLast = L.findIndex((e) => e.family === 'lesson');
  check('A lessons ranked last', lessonsLast > 0 && L.slice(lessonsLast).every((e) => e.family === 'lesson'));
  const pinned = await evaluate(`[...document.querySelectorAll('.pinned .card.design')].map(c => c.querySelector('.title').textContent + '|' + c.querySelector('.tag').textContent + '|' + c.querySelector('.verdict').textContent)`);
  check('A two pinned cards: a passing LOW and a passing HIGH', pinned.length === 2 && pinned[0].includes('LOW|PASS') && pinned[1].includes('HIGH|PASS'), pinned.join(' / '));
  await evaluate(`document.querySelector('.pinned')?.scrollIntoView({ block: 'start' })`);
  await sleep(800);
  await shot('01-pinned-w12');

  // ---- B. select a preset by clicking its row; compare with another
  check('B click selects a preset', await click('.lib-main', 'Terraced tower') && await until(`window.__gm.controls.snapshot().selected === 'tower-terraced'`, 3000));
  check('B its card opens with the checklist', await until(`!!document.querySelector('.sel-card .card.design.selected table.check')`, 3000));
  check('B compare via the row button', await evaluate(`(() => { const r = [...document.querySelectorAll('.lib-row')].find(x => x.textContent.includes('Courtyard')); r?.querySelector('.lib-cmp')?.click(); return !!r; })()`) && await until(`!!document.querySelector('.compare table.cmp')`, 3000));
  await sleep(1500);
  await evaluate(`document.querySelector('.compare')?.scrollIntoView({ block: 'start' })`);
  await sleep(500);
  await shot('02-compare');
  check('B compare closes', await click('.cmp-head button') && await until(`!document.querySelector('.compare')`, 2000));

  // ---- C. filters
  await click('.lib-filters button', 'Mistakes');
  const mistakes = await evaluate(`[...document.querySelectorAll('.lib-row')].every(r => r.classList.contains('lesson')) && document.querySelectorAll('.lib-row').length === 4`);
  check('C "Mistakes" filter shows the 4 lessons', mistakes);
  await click('.lib-filters button', 'All');

  // ---- D. design file round trip: export a preset, re-import it through the Design tab, keep it after reload
  const file = await evaluate(`JSON.stringify(window.__gm.designFile('tower-point'))`);
  check('D a preset exports to a design file', !!file && JSON.parse(file).format === 'bkk-design', file ? `${JSON.parse(file).bands.length} bands` : 'null');
  const before = L.find((e) => e.id === 'tower-point');
  const f2 = JSON.parse(file); f2.name = 'My point tower';
  await evaluate(`document.querySelector('details.import').open = true`);
  await click('.import .tabs button', 'Design');
  await evaluate(`(() => { const t = document.querySelector('.import textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, ${JSON.stringify(JSON.stringify(f2))}); t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('.import button', 'Check this design');
  check('D import says added', await until(`(document.querySelector('.import .okmsg')?.textContent ?? '').includes('added to My designs')`, 5000));
  check('D it appears under My designs and is selected', await until(`window.__gm.library().some(e => e.source === 'mine') && window.__gm.controls.snapshot().selected === 'my-1'`, 5000));
  const mine1 = (await lib()).find((e) => e.id === 'my-1');
  check('D re-imported design checks to the same result', mine1 && mine1.status === before.status && Math.abs(mine1.gfa - before.gfa) < 1 && mine1.floors === before.floors, JSON.stringify({ mine1, before }));
  check('D "My designs" group shown', await evaluate(`[...document.querySelectorAll('.lib-group')].some(g => g.textContent === 'My designs')`));
  await evaluate(`document.querySelector('.sel-card')?.scrollIntoView({ block: 'start' })`);
  await sleep(1200);
  await shot('03-my-design');
  await go('?onboarding=0&w=12', { fresh: false });
  await libReady();
  check('D My designs persist across a reload', await until(`window.__gm.library().some(e => e.id === 'my-1')`, 5000));

  // ---- E. invalid files are refused with readable errors
  await evaluate(`document.querySelector('details.import').open = true`);
  await click('.import .tabs button', 'Design');
  const bad = { ...f2, bands: [{ ...f2.bands[0], floors: 500, floorHeight: 1 }] };
  await evaluate(`(() => { const t = document.querySelector('.import textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, ${JSON.stringify(JSON.stringify(bad))}); t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('.import button', 'Check this design');
  const errs = await evaluate(`[...document.querySelectorAll('.import .warn ul.errs li')].map(l => l.textContent)`);
  check('E invalid file lists its problems by band', errs.length >= 2 && errs.some((e) => e.includes('floors')), errs.join(' | '));
  check('E nothing added', (await lib()).filter((e) => e.source === 'mine').length === 1);

  // ---- F. rename and delete
  await evaluate(`window.__gm.select('my-1')`);
  await until(`!!document.querySelector('.design-actions input')`, 3000);
  await evaluate(`(() => { const i = document.querySelector('.design-actions input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'Renamed tower'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
  check('F rename', await until(`window.__gm.mine()[0]?.file.name === 'Renamed tower'`, 3000));
  // delete moves it to the bin (undo-bin-rotate spec §3): Undo in the toast, Restore from the bin, Delete forever
  const inLib = `window.__gm.library().some(e => e.id === 'my-1')`;
  const binned = `!!window.__gm.mine().find(m => m.id === 'my-1')?.deletedAt`;
  await click('.design-actions button', 'Delete');
  check('F delete moves it to the bin (out of the library, still stored)', await until(`${binned} && !${inLib} && window.__gm.controls.snapshot().selected === null`, 3000));
  check('F the toast offers Undo and it brings it back', await until(`/Moved .Renamed tower. to the bin/.test(document.querySelector('.toast')?.textContent ?? '')`, 2000)
    && await click('.toast-act', 'Undo') && await until(`!${binned} && ${inLib}`, 3000));
  await evaluate(`window.__gm.select('my-1')`);
  await until(`!!document.querySelector('.design-actions input')`, 3000);
  await click('.design-actions button', 'Delete');
  await until(binned, 3000);
  await evaluate(`document.querySelector('details.bin').open = true`);
  check('F the bin lists it; Restore brings it back', await until(`/Renamed tower/.test(document.querySelector('details.bin')?.textContent ?? '')`, 2000)
    && await click('.bin-list button', 'Restore') && await until(`!${binned} && ${inLib}`, 3000));
  await evaluate(`window.__gm.select('my-1')`);
  await until(`!!document.querySelector('.design-actions input')`, 3000);
  await click('.design-actions button', 'Delete');
  await until(binned, 3000);
  await evaluate(`document.querySelector('details.bin').open = true`);
  await click('.bin-list button', 'Delete forever');
  check('F "Delete forever" asks in place', await until(`/can't be undone/.test(document.querySelector('.bin-ask')?.textContent ?? '')`, 2000));
  await click('.bin-ask button', 'Delete');
  check('F delete forever removes it', await until(`window.__gm.mine().length === 0 && !document.querySelector('details.bin')`, 3000));

  // ---- G. W = 6: no tower passes, the second card is a low-rise alternative with the H1 reason
  await go('?onboarding=0');
  await libReady();
  const note = await evaluate(`document.querySelector('.pinned .verdict-banner')?.textContent ?? ''`);
  check('G W = 6: note explains why no tower passes (H1)', note.includes('H1'), note);
  await until(`(() => { const t = [...document.querySelectorAll('.pinned .card.design .tag')].map(t => t.textContent); return t.length === 2 && t.every(x => x === 'LOW'); })()`, 8000);
  const p6 = await evaluate(`[...document.querySelectorAll('.pinned .card.design .tag')].map(t => t.textContent)`);
  check('G W = 6: both pinned cards are low-rise', p6.length === 2 && p6.every((t) => t === 'LOW'), p6.join(','));
  await evaluate(`document.querySelector('.pinned')?.scrollIntoView({ block: 'start' })`);
  await sleep(800);
  await shot('04-pinned-w6');

  // ---- H. share link selecting a preset
  await go('?onboarding=0&w=12&sel=mistake-podium-over-fire-lane');
  await libReady();
  check('H sel= link selects a preset', await until(`!!document.querySelector('.sel-card .card.design.selected') && document.querySelector('.sel-card .title').textContent.includes('fire lane')`, 8000));
  // ---- I. gallery: open from the map button, tabs, pick a card, Esc
  await go('?onboarding=0&w=12');
  await libReady();
  check('I map button opens the gallery', await click('.gallery-fab') && await until(`document.querySelectorAll('.g-card').length === 20`, 5000));
  check('I every buildable card has a drawing', await evaluate(`[...document.querySelectorAll('.g-card:not(.s-na) svg.thumb')].every(s => s.querySelectorAll('path').length > 2)`));
  await click('.g-tabs button', 'Common mistakes');
  check('I "Common mistakes" tab shows 4 cards', await until(`document.querySelectorAll('.g-card').length === 4`, 2000));
  await shot('05-gallery-mistakes');
  await click('.g-tabs button', 'All');
  check('I picking a card selects it and closes', await evaluate(`(() => { const c = [...document.querySelectorAll('.g-card')].find(x => x.textContent.includes('Twin bars')); c?.querySelector('.g-pick')?.click(); return !!c; })()`)
    && await until(`!document.querySelector('.gallery') && window.__gm.controls.snapshot().selected === 'low-twin-bars'`, 3000));
  await click('.gallery-fab');
  await until(`!!document.querySelector('.gallery')`, 2000);
  await key('Escape');
  check('I Esc closes the gallery', await until(`!document.querySelector('.gallery')`, 2000));

  // ---- J. the tour's end card offers the gallery
  await go('?tour=1');
  await until('!!window.__tour && window.__tour.state === "playing"', 40000);
  await evaluate('window.__tour.seek(8)');
  check('J end card has "Browse the designs"', await until(`[...document.querySelectorAll('.tour-end button')].some(b => b.textContent.includes('Browse the designs'))`, 30000));
  await click('.tour-end button', 'Browse the designs');
  check('J it opens the gallery', await until(`document.querySelectorAll('.g-card').length >= 20`, 5000));
  await shot('06-gallery-from-tour');

  // ---- K. guided editor: edit a copy, drag a corner outside the plot → G1 fails → apply the fix → passes; undo; save
  await go('?onboarding=0&w=12&sel=A');
  await libReady();
  check('K "Edit a copy" opens the editor', await until(`!!document.querySelector('.edit-copy')`, 15000) && await click('.edit-copy') && await until(`!!document.querySelector('.panel.editor') && !!window.__gm.editor().view`, 8000));
  const ed0 = await evaluate(`window.__gm.editor().view`);
  check('K the copy checks like the original (no fails)', ed0 && ed0.fails.length === 0, JSON.stringify(ed0));
  await sleep(800);
  // the selected band's outline is on the map: drag its first corner 120 px away from the plot's middle
  const px = await evaluate(`(() => { const g = window.__gm, b = g.editor().design.bands[g.editor().session.band]; const c = g.controls.map;
    const pts = b.outline.map(p => c.project(g.toLngLat(p))); const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return { x: pts[0][0], y: pts[0][1], cx, cy }; })()`);
  const dl = Math.hypot(px.x - px.cx, px.y - px.cy) || 1;
  const to = { x: px.x + ((px.x - px.cx) / dl) * 120, y: px.y + ((px.y - px.cy) / dl) * 120 };
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px.x, y: px.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: px.x, y: px.y, button: 'left', clickCount: 1 });
  for (let k = 1; k <= 12; k++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px.x + ((to.x - px.x) * k) / 12, y: px.y + ((to.y - px.y) * k) / 12, button: 'left', buttons: 1 }); await sleep(30); }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', clickCount: 1 });
  check('K dragging a corner outside the plot fails G1', await until(`(window.__gm.editor().view?.fails ?? []).includes('G1')`, 5000), JSON.stringify(await evaluate(`window.__gm.editor().view`)));
  await click('.ed-steps button', 'Check');
  await shot('07-editor-check-fail');
  check('K the G1 row offers a fix', await until(`[...document.querySelectorAll('.ed-fix')].some(f => /Clip/.test(f.textContent))`, 3000));
  await evaluate(`[...document.querySelectorAll('.ed-fix')].find(f => /Clip/.test(f.textContent)).querySelector('button.primary').click()`);
  check('K after "Apply" G1 passes', await until(`!(window.__gm.editor().view?.fails ?? ['x']).includes('G1')`, 5000), JSON.stringify(await evaluate(`window.__gm.editor().view`)));
  await shot('08-editor-fixed');
  await evaluate(`document.activeElement?.blur()`);
  await key('z', 'KeyZ'); // without modifiers: nothing
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  check('K Cmd/Ctrl+Z undoes the fix', await until(`(window.__gm.editor().view?.fails ?? []).includes('G1')`, 3000));
  await click('.ed-actions button[aria-label^="Redo"]');
  check('K redo re-applies it', await until(`!(window.__gm.editor().view?.fails ?? ['x']).includes('G1')`, 3000));
  const nMine = (await evaluate('window.__gm.mine()')).length;
  await click('.ed-actions button.primary', 'Save');
  check('K save adds it to My designs', await until(`window.__gm.mine().length === ${nMine + 1}`, 3000));
  await click('.ed-actions button', 'Close');
  check('K closing shows the saved design selected', await until(`!document.querySelector('.panel.editor') && /^my-/.test(window.__gm.controls.snapshot().selected ?? '')`, 4000));

  // ---- L. undo/redo for the plot and settings (undo-bin-rotate spec §8): drag a corner, undo, redo; reset, undo; typed W coalesces
  await go('?onboarding=0&w=12');
  await libReady();
  await sleep(1500);
  const areaOf = `((r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) * 1e10; })(window.__gm.work().plot)`;
  const a0 = await evaluate(areaOf), plot0 = JSON.stringify(await evaluate('window.__gm.work().plot'));
  const c = await evaluate(`(() => { const g = window.__gm, r = g.work().plot, m = g.controls.map; const pts = r.map(p => m.project(p));
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length; return { x: pts[0][0], y: pts[0][1], cx, cy }; })()`);
  {
    const dl = Math.hypot(c.x - c.cx, c.y - c.cy) || 1, to = { x: c.x + ((c.x - c.cx) / dl) * 60, y: c.y + ((c.y - c.cy) / dl) * 60 };
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', clickCount: 1, buttons: 1 });
    for (let k = 1; k <= 20; k++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x + ((to.x - c.x) * k) / 20, y: c.y + ((to.y - c.y) * k) / 20, button: 'left', buttons: 1 }); await sleep(25); }
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', clickCount: 1 });
  }
  await sleep(800);
  const w1 = await evaluate('window.__gm.work()');
  const a1 = await evaluate(areaOf);
  check('L dragging a corner is one undo step ("Move corner")', w1.steps === 1 && w1.undoLabel === 'Move corner' && Math.abs(a1 - a0) > 1, JSON.stringify({ steps: w1.steps, labels: w1.labels, a0, a1 }));
  await evaluate('document.activeElement?.blur()');
  const cmdZ = async (shift = false) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: shift ? 'Z' : 'z', code: 'KeyZ', modifiers: 4 | (shift ? 8 : 0), windowsVirtualKeyCode: 90 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: shift ? 'Z' : 'z', code: 'KeyZ', modifiers: 4 | (shift ? 8 : 0), windowsVirtualKeyCode: 90 });
  };
  await cmdZ();
  check('L Cmd/Ctrl+Z puts the plot back (same area) and says so', await until(`JSON.stringify(window.__gm.work().plot) === ${JSON.stringify(plot0)}`, 3000) && await until(`/Undid: move corner/.test(document.querySelector('.toast')?.textContent ?? '')`, 2000),
    JSON.stringify({ a0, now: await evaluate(areaOf) }));
  await sleep(600); // the map's echo of the restored ring must not add a step
  check('L the restore is not recorded as a new step', (await evaluate('window.__gm.work()')).redoLabel === 'Move corner');
  await cmdZ(true);
  check('L Shift+Cmd/Ctrl+Z redoes it', await until(`Math.abs(${areaOf} - ${a1}) < 0.5`, 3000));
  await click('button', 'Reset to default plot');
  await sleep(500);
  check('L reset is one step ("Reset plot")', (await evaluate('window.__gm.work()')).undoLabel === 'Reset plot');
  await click('.undo-btns button[aria-label^="Undo"]');
  check('L the panel ↶ undoes the reset', await until(`Math.abs(${areaOf} - ${a1}) < 0.5`, 3000));
  // typed road width: 6 → 7 → 12 within a second is one step
  const steps0 = (await evaluate('window.__gm.work()')).steps;
  await evaluate(`(async () => { const g = window.__gm; for (const w of [7, 9, 14]) { g.setW(w); await new Promise(r => setTimeout(r, 120)); } })()`);
  const wk = await evaluate('window.__gm.work()');
  check('L typing a road width quickly is one step', wk.steps === steps0 + 1 && /^Road width 12 → 14 m$/.test(wk.undoLabel ?? ''), JSON.stringify(wk.undoLabel));

  // ---- M. rotate tool (undo-bin-rotate spec §4): R 90 Enter turns the tower; Cmd+Z puts it back; Esc cancels; ↺ 90° on the whole building
  await go('?onboarding=0&w=12&sel=tower-point');
  await libReady();
  await until(`!!document.querySelector('.edit-copy')`, 15000); await click('.edit-copy');
  await until(`!!window.__gm.editor().view`, 8000);
  const lastBand = await evaluate(`window.__gm.editor().design.bands.length - 1`);
  await evaluate(`window.__gm.editor().select(${lastBand})`);
  await sleep(500);
  const ring0 = await evaluate(`window.__gm.editor().design.bands[${lastBand}].outline`);
  const cen = (r) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
  const keyPress = async (k, code) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k.length === 1 ? k : undefined, windowsVirtualKeyCode: k === 'Enter' ? 13 : k === 'Escape' ? 27 : k.toUpperCase().charCodeAt(0) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code }); };
  await evaluate('document.activeElement?.blur()');
  await keyPress('r', 'KeyR');
  check('M R enters rotate mode (hint in the panel)', await until(`/Rotating/.test(document.querySelector('.ed-sel')?.textContent ?? '')`, 2000));
  await keyPress('9', 'Digit9'); await keyPress('0', 'Digit0');
  await shot('09-rotate-typed');
  await keyPress('Enter', 'Enter');
  await sleep(600);
  const ring1 = await evaluate(`window.__gm.editor().design.bands[${lastBand}].outline`);
  // +90° about the centroid: (dx, dy) → (−dy, dx)
  const c0 = cen(ring0), v0 = [ring0[0][0] - c0[0], ring0[0][1] - c0[1]], v1 = [ring1[0][0] - c0[0], ring1[0][1] - c0[1]];
  check('M R 90 Enter turns the band +90° about its centroid', Math.abs(v1[0] + v0[1]) < 0.05 && Math.abs(v1[1] - v0[0]) < 0.05, JSON.stringify({ v0, v1 }));
  const st = await evaluate('window.__gm.editor()');
  check('M it is one undo step, labelled, and the checklist re-ran', /^Rotate .* \+90°$/.test(st.undoLabel ?? '') && !!st.view, JSON.stringify(st.undoLabel));
  await evaluate('document.activeElement?.blur()');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  check('M Cmd/Ctrl+Z puts it back', await until(`JSON.stringify(window.__gm.editor().design.bands[${lastBand}].outline) === ${JSON.stringify(JSON.stringify(ring0))}`, 3000));
  // Esc cancels: no change, no step
  const edSteps0 = await evaluate('window.__gm.editor().steps');
  await keyPress('r', 'KeyR');
  const rmid = await evaluate(`(() => { const g = window.__gm, r = g.editor().design.bands[${lastBand}].outline; const c = [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]; return g.controls.map.project(g.toLngLat(c)); })()`);
  for (let k = 0; k <= 8; k++) { const t = (k / 8) * 1.2; await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rmid[0] + 120 * Math.cos(t), y: rmid[1] - 120 * Math.sin(t) }); await sleep(60); }
  await sleep(300);
  const rmoved = await evaluate(`JSON.stringify(window.__gm.editor().design.bands[${lastBand}].outline) !== ${JSON.stringify(JSON.stringify(ring0))}`);
  await shot('10-rotate-mouse');
  await keyPress('Escape', 'Escape');
  await sleep(400);
  check('M the mouse turns it live; Esc puts it back and adds no step', rmoved && await until(`JSON.stringify(window.__gm.editor().design.bands[${lastBand}].outline) === ${JSON.stringify(JSON.stringify(ring0))}`, 2000)
    && (await evaluate('window.__gm.editor().steps')) === edSteps0, JSON.stringify({ rmoved, edSteps0, steps: await evaluate('window.__gm.editor().steps'), label: await evaluate('window.__gm.editor().undoLabel') }));
  // whole building ↺ 90°: every band keeps its offset from one pivot
  await click('.ed-whole');
  const wb0 = await evaluate('window.__gm.editor().design.bands.map(b => b.outline[0])');
  await click('.ed-angle button[aria-label="Rotate 90 degrees anticlockwise"]');
  await sleep(400);
  const wb1 = await evaluate('window.__gm.editor().design.bands.map(b => b.outline[0])');
  const wbD = wb0.map((p, i) => [Math.hypot(p[0] - wb0[0][0], p[1] - wb0[0][1]), Math.hypot(wb1[i][0] - wb1[0][0], wb1[i][1] - wb1[0][1])]);
  check('M ↺ 90° on the whole building turns every band together', wb1.some((p, i) => Math.hypot(p[0] - wb0[i][0], p[1] - wb0[i][1]) > 0.5) && wbD.every(([a, b]) => Math.abs(a - b) < 0.05)
    && /^Rotate building \+90°$/.test((await evaluate('window.__gm.editor()')).undoLabel ?? ''), JSON.stringify(wbD));

  // ---- N. gap fixes §10.1 (local-only design in a share link) and §10.3 (estimated road width prompt)
  await go('?onboarding=0&w=12&sel=A');
  await libReady();
  await until(`!!document.querySelector('.edit-copy')`, 15000); await click('.edit-copy');
  await until(`!!document.querySelector('.panel.editor')`, 8000);
  await click('.ed-actions button.primary', 'Save');
  await until('window.__gm.mine().length === 1', 3000);
  await click('.ed-actions button', 'Close');
  await until(`/^my-/.test(window.__gm.controls.snapshot().selected ?? '')`, 4000);
  await evaluate(`navigator.clipboard.writeText = async (t) => { window.__copied = t; }`); // no prompt dialog in headless runs
  await click('.share button', 'Copy link');
  check('N Copy link with one of My designs selected warns it is saved only in this browser, with Download', await until(`/saved only in this browser/.test(document.querySelector('.toast')?.textContent ?? '') && /Download design/.test(document.querySelector('.toast-act')?.textContent ?? '')`, 3000)
    && await evaluate('!!window.__copied'));
  await go(`?onboarding=0&sel=my-9`);
  check('N a link to a design saved in someone else\'s browser says so', await until(`/saved in someone else’s browser/.test(document.querySelector('.panel')?.textContent ?? '')`, 15000));
  // §10.3: the default plot's road is estimated below 10 m, so the tower fails H1 on it
  await go('?onboarding=0');
  await libReady();
  check('N an estimated road under 10 m: the prompt under the cards', await until(`/The road width is estimated .* A tower needs at least 10 m/.test(document.querySelector('.road-prompt')?.textContent ?? '')`, 10000),
    await evaluate(`document.querySelector('.road-prompt')?.textContent ?? '(none)'`));
  await click('.road-prompt button', 'Enter the road width');
  check('N its button focuses the road-width field', await until(`document.activeElement?.id === 'w-input'`, 3000));
  await evaluate(`(() => { const i = document.getElementById('w-input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '12'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await keyPress('Enter', 'Enter');
  check('N a typed road width is one undo step and the prompt goes', await until(`window.__gm.work().w === 12 && !document.querySelector('.road-prompt.fails')`, 4000) && /^Road width .* → 12 m$/.test((await evaluate('window.__gm.work()')).undoLabel ?? ''),
    JSON.stringify(await evaluate('window.__gm.work().undoLabel')));

  // ---- Q. designs for an earlier shape of the plot (undo-bin-rotate spec §10.2): save a design, move a corner 30 m,
  // the "earlier shape" line shows; Open its plot (one step, Cmd+Z returns); Check on this plot (toast with Undo)
  await go('?onboarding=0&w=12&sel=A');
  await libReady();
  await until(`!!document.querySelector('.edit-copy')`, 15000); await click('.edit-copy');
  await until(`!!document.querySelector('.panel.editor') && !!window.__gm.editor().view`, 8000);
  await click('.ed-actions button.primary', 'Save');
  await until(`window.__gm.mine().length === 1`, 3000);
  await click('.ed-actions button', 'Close');
  await until(`!document.querySelector('.panel.editor')`, 4000);
  const qd = (await evaluate('window.__gm.mine()'))[0];
  check('Q the saved design is filed under this plot and has its plot in the file', !!qd && Array.isArray(qd.file.plot) && qd.file.plot.length >= 3
    && await until(`window.__gm.library().some(e => e.id === ${JSON.stringify(qd?.id)})`, 3000) && !(await evaluate(`!!document.querySelector('.earlier')`)), JSON.stringify(qd?.plot));
  await sleep(1200);
  // drag the plot's first corner 30 m straight out from the plot's centroid
  const qc = await evaluate(`(() => { const g = window.__gm, r = g.work().plot, m = g.controls.map;
    const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cy = r.reduce((s, p) => s + p[1], 0) / r.length;
    const kx = 111320 * Math.cos(cy * Math.PI / 180), ky = 110540, dx = (r[0][0] - cx) * kx, dy = (r[0][1] - cy) * ky, d = Math.hypot(dx, dy);
    const to = [r[0][0] + (dx / d) * 30 / kx, r[0][1] + (dy / d) * 30 / ky];
    const a = m.project(r[0]), b = m.project(to); return { x: a[0], y: a[1], tx: b[0], ty: b[1] }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: qc.x, y: qc.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: qc.x, y: qc.y, button: 'left', clickCount: 1, buttons: 1 });
  for (let k = 1; k <= 20; k++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: qc.x + ((qc.tx - qc.x) * k) / 20, y: qc.y + ((qc.ty - qc.y) * k) / 20, button: 'left', buttons: 1 }); await sleep(25); }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: qc.tx, y: qc.ty, button: 'left', clickCount: 1 });
  await sleep(800);
  const qMoved = JSON.stringify(await evaluate('window.__gm.work().plot'));
  check('Q moving a corner 30 m is one step and the design leaves the list', (await evaluate('window.__gm.work()')).undoLabel === 'Move corner'
    && await until(`!window.__gm.library().some(e => e.id === ${JSON.stringify(qd.id)})`, 4000));
  check('Q the "earlier shape" line shows at the end of My designs', await until(`/1 design is saved for an earlier shape of this plot/.test(document.querySelector('.library .earlier')?.textContent ?? '')`, 4000),
    await evaluate(`document.querySelector('.library')?.textContent.slice(0, 200)`));
  await click('.earlier-toggle', 'Show');
  check('Q Show lists it with both actions', await until(`[...document.querySelectorAll('.earlier-list li')].some(li => li.textContent.includes(${JSON.stringify(qd.file.name)}) && li.querySelector('.earlier-here') && li.querySelector('.earlier-plot'))`, 2000));
  await shot('11-earlier-shape');
  // Open its plot: one work step "Load plot of ‘X’"; the design is back; Cmd+Z returns to the moved shape
  await click('.earlier-plot');
  check('Q Open its plot loads it as one step ("Load plot of ‘…’") and the design is back in the list',
    await until(`window.__gm.work().undoLabel === ${JSON.stringify(`Load plot of ‘${qd.file.name}’`)}`, 3000)
    && await until(`window.__gm.library().some(e => e.id === ${JSON.stringify(qd.id)}) && !document.querySelector('.earlier')`, 4000),
    JSON.stringify((await evaluate('window.__gm.work()')).undoLabel));
  await sleep(600);
  await evaluate('document.activeElement?.blur()');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  check('Q Cmd/Ctrl+Z returns to the moved shape and the line again', await until(`JSON.stringify(window.__gm.work().plot) === ${JSON.stringify(qMoved)}`, 3000)
    && await until(`!!document.querySelector('.library .earlier')`, 3000));
  await sleep(600);
  // Check on this plot: refiled (only `plot` changes), back in the list, toast with Undo
  await click('.earlier-toggle', 'Show');
  await until(`!!document.querySelector('.earlier-here')`, 2000);
  await click('.earlier-here');
  const qHere = await until(`window.__gm.mine()[0].plot !== ${JSON.stringify(qd.plot)} && window.__gm.library().some(e => e.id === ${JSON.stringify(qd.id)}) && !document.querySelector('.earlier')`, 4000);
  const qAfter = (await evaluate('window.__gm.mine()'))[0];
  check('Q Check on this plot files it here and it is checked in the list', qHere && JSON.stringify({ ...qAfter, plot: qd.plot }) === JSON.stringify(qd), JSON.stringify({ was: qd.plot, now: qAfter.plot }));
  check('Q the toast says "Moved ‘…’ to this plot." with Undo', await until(`(document.querySelector('.toast')?.textContent ?? '').includes(${JSON.stringify(`Moved ‘${qd.file.name}’ to this plot.`)}) && /Undo/.test(document.querySelector('.toast-act')?.textContent ?? '')`, 2000));
  await click('.toast-act', 'Undo');
  check('Q Undo files it back under the earlier shape', await until(`window.__gm.mine()[0].plot === ${JSON.stringify(qd.plot)} && !!document.querySelector('.library .earlier')`, 3000));

  // ---- P. plots outside ย.10 (undo-bin-rotate spec §10.5): the zone named in words, "Move to a ย.10 plot nearby" as one
  // undo step, the ย.10 areas layer on while outside; Cmd+Z puts the plot back in ย.9
  await go('?onboarding=0');
  await libReady();
  await sleep(1000);
  const zoneOf = `(async () => { const z = (await (await fetch('/data/bkk-zoning-2556.geojson')).json()).features; window.__zf = z;
    const { checkZone } = await import('/src/data/site.ts'); return checkZone(window.__gm.work().plot, z); })()`;
  const in9 = await evaluate(`(async () => { const z = (await (await fetch('/data/bkk-zoning-2556.geojson')).json()).features, bb = (await (await fetch('/data/osm-meta.json')).json()).bbox;
    const { placeInZone } = await import('/src/data/placeInZone.ts'); return placeInZone(window.__gm.work().plot, z, 'ย.9', bb); })()`);
  check('P the default plot can be shifted into ย.9', Array.isArray(in9) && in9.length === 4);
  check('P the ย.10 areas layer is off on a ย.10 plot', !(await evaluate('window.__gm.zoneAreas()')).shown && !(await evaluate('window.__gm.zoneAreas()')).line);
  await evaluate(`window.__gm.placeImported(${JSON.stringify(in9)})`);
  check('P the panel names "ย.9 · high-density residential" (badge, zone section) and the headline says it in words',
    await until(`(() => { const t = document.querySelector('.panel')?.textContent ?? ''; return /Zone ย\\.9 · high-density residential: not covered/.test(document.querySelector('.jur-badge')?.textContent ?? '')
      && /ย\\.9 · high-density residential/.test(document.querySelector('.zone')?.textContent ?? '') && /NOT ASSESSED: this plot is in ย\\.9 \\(high-density residential\\)\\. The rules are encoded for ย\\.10 only/.test(t); })()`, 8000),
    await evaluate(`document.querySelector('.zone')?.textContent + ' | ' + document.querySelector('.jur-badge')?.textContent`));
  check('P outside ย.10 the ย.10 areas layers are on, with a legend row', await until(`(() => { const z = window.__gm.zoneAreas(); return z.shown && z.fill && z.line && document.querySelector('.zone-areas-chk')?.checked
    && /ย\\.10 areas \\(2013 plan, unofficial digitisation\\)/.test(document.querySelector('.map-legend')?.textContent ?? ''); })()`, 5000), JSON.stringify(await evaluate('window.__gm.zoneAreas()')));
  await sleep(1200);
  await shot('11-outside-y10');
  const steps9 = (await evaluate('window.__gm.work()')).steps;
  const plot9 = JSON.stringify((await evaluate('window.__gm.work()')).plot);
  check('P the "Move to a ย.10 plot nearby" button shows', await click('.zone-move-btn', 'Move to a ย.10 plot nearby'));
  await until(`JSON.stringify(window.__gm.work().plot) !== ${JSON.stringify(plot9)}`, 5000);
  await sleep(800);
  const wm = await evaluate('window.__gm.work()');
  const zm = await evaluate(zoneOf);
  check('P after the move the plot is in ย.10 with no boundary crossing, one step "Move plot into ย.10"',
    zm.zone === 'ย.10' && !zm.crossesBoundary && wm.steps === steps9 + 1 && wm.undoLabel === 'Move plot into ย.10', JSON.stringify({ zm, steps: wm.steps, steps9, label: wm.undoLabel }));
  check('P it is assessed again, with the "check them" note; the layer goes back to off',
    await until(`!/NOT ASSESSED/.test(document.querySelector('.panel')?.textContent ?? '') && /estimated again: check them/.test(document.querySelector('.zone-move.done')?.textContent ?? '') && !window.__gm.zoneAreas().line`, 8000));
  await shot('12-moved-into-y10');
  await evaluate('document.activeElement?.blur()');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', modifiers: 4, windowsVirtualKeyCode: 90 });
  check('P Cmd/Ctrl+Z puts it back in ย.9', await until(`JSON.stringify(window.__gm.work().plot) === ${JSON.stringify(plot9)}`, 3000) && (await evaluate(zoneOf)).zone === 'ย.9'
    && await until(`!!document.querySelector('.zone-move-btn')`, 3000));
  // the user can switch the layer off while outside; inside again it follows their own choice (off)
  await evaluate(`document.querySelector('.zone-areas-chk').click()`);
  check('P the checkbox switches the layer off while outside', await until('!window.__gm.zoneAreas().line', 2000));
  // in ย.10 but east of the building and road extract: "Move into the mapped area"
  await evaluate(`window.__gm.placeImported(${JSON.stringify(JSON.parse(plot0).map(([x, y]) => [x + 0.012, y]))})`);
  check('P a ย.10 plot outside the mapped area offers "Move into the mapped area", with the line about Thong Lo and Ekkamai',
    await until(`/mapped around Thong Lo and Ekkamai only/.test(document.querySelector('.zone-move')?.textContent ?? '') && /Move into the mapped area/.test(document.querySelector('.zone-move-btn')?.textContent ?? '')`, 5000));
  await click('.zone-move-btn');
  check('P after it the plot is inside the mapped area and in ย.10', await until(`!document.querySelector('.zone-move-btn') && window.__gm.work().undoLabel === 'Move plot into the mapped area'`, 5000)
    && (await evaluate(zoneOf)).zone === 'ย.10' && await evaluate(`(async () => { const bb = (await (await fetch('/data/osm-meta.json')).json()).bbox; return window.__gm.work().plot.every(([x, y]) => x >= bb.w && x <= bb.e && y >= bb.s && y <= bb.n); })()`));

  // ---- R. corner plots and dual carriageways (reality check, NOTES 2026-12-05): a 45 × 55 m plot on the corner of
  // Sukhumvit Road (two one-way carriageways) and Soi Sukhumvit 59 (6 m): the wider road governs (MR 55 ข้อ 46), ~26 m wide
  await go('?onboarding=0');
  await libReady();
  await evaluate(`window.__gm.placeImported([[100.5812769, 13.7224475], [100.5816135, 13.7222091], [100.5816771, 13.7226999], [100.5813405, 13.7229383]])`);
  check('R a corner plot on Sukhumvit and a 6 m soi: Sukhumvit governs, with the reason shown', await until(`window.__gm.controls.read().roadName === 'Sukhumvit Road' && /corner plot, the wider road governs \\(MR 55 ข้อ 46\\)/.test(document.querySelector('[data-guide="road"]')?.textContent ?? '')`, 8000),
    await evaluate(`window.__gm.controls.read().roadName`));
  check('R Sukhumvit is estimated across both carriageways (24–32 m), not one (14 m)', await until(`/dual carriageway/.test(document.querySelector('[data-guide="road"]')?.textContent ?? '') && (() => { const w = window.__gm.controls.read().site?.W ?? Number((document.querySelector('[data-guide="road"] .field b')?.textContent ?? '').replace(/[^0-9.]/g, '')); return w >= 24 && w <= 32; })()`, 4000),
    await evaluate(`document.querySelector('[data-guide="road"] .field b')?.textContent`));
  check('R a tower passes on it', await until(`[...document.querySelectorAll('.design-strip .ds')].some(x => /storeys/.test(x.textContent) && Number(x.textContent.match(/(\\d+) storeys/)[1]) >= 15 && x.classList.contains('pass'))`, 4000),
    await evaluate(`[...document.querySelectorAll('.design-strip .ds')].map(x => x.textContent).join(' | ')`));
  await shot('13-corner-plot');

  check('H no console errors in the whole run', errors.length === 0, errors.join(' | '));
} finally {
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  chrome.kill();
  // each run gets a fresh ~200 MB Chrome profile: remove it once Chrome has exited
  await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 3000); });
  rmSync(profile, { recursive: true, force: true });
  process.exitCode = failed ? 1 : 0;
}
