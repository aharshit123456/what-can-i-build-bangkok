// Onboarding pass in headless Chrome: welcome card, the full tour (a screenshot per chapter), the end card,
// the guide (every target present, one step advanced by doing it), share links skipping the welcome,
// Esc mid-tour restoring the app, the phone layout, and reduced motion.
// Usage: node scripts/onboarding.mjs [baseUrl] [outDir]     (dev server must be running)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:5180/';
const OUT = resolve(process.argv[3] ?? '../screenshots/onboarding');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = Number(process.env.CDP_PORT) || 9336; // CDP_PORT lets several runs share a machine
const CHAPTER_MS = [4000, 4000, 4000, 5000, 4000, 5000, 4000, 7000, 3000];
const ONLY = process.env.ONLY;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'gm-onb-'));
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
    errors = [];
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

  // ---- A. first visit: welcome card over the orbiting map
  if (!ONLY || ONLY === 'A') {
    check('A loads', await go(''));
    check('A welcome card shown on first visit', await until('!!document.querySelector(".welcome-card")', 3000));
    await sleep(2500);
    check('A envelopes held back behind the welcome', await evaluate('Object.values(window.__gm.controls.map.getReveal()).every(v => v === 0)'));
    await shot('01-welcome');

    // ---- B. the tour, one screenshot per chapter
    await click('.welcome-card button', 'tour');
    for (let k = 1; k <= 9; k++) {
      const ok = await until(`document.querySelector('.tour-step')?.textContent === '${k}/9'`, 20000);
      if (!ok) { check(`B chapter ${k} reached`, false); break; }
      await sleep(Math.round(CHAPTER_MS[k - 1] * 0.7));
      // a headless screenshot takes seconds under software GL: hold the tour still while it is taken
      await evaluate('window.__tour.pause()');
      const cap = await evaluate(`document.querySelector('.tour-caption')?.textContent ?? ''`);
      const stat = await evaluate(`document.querySelector('.tour-stat')?.textContent ?? ''`);
      await sleep(700);
      await shot(`02-tour-${k}`);
      await evaluate('window.__tour.resume()');
      check(`B chapter ${k}`, cap.length > 5, `${cap}${stat ? ` | ${stat}` : ''}`);
    }
    check('B end card', await until('!!document.querySelector(".tour-end")', 15000));
    await sleep(600);
    await shot('03-tour-end');
    const st = await evaluate(defaultState);
    check('B app back to default after the tour', isDefault(st), JSON.stringify(st));
    check('B no console errors during the tour', errors.length === 0, errors.join(' | '));

    // ---- C. guide from the end card ("start with my own plot" → step 2)
    await click('.tour-end button', 'own plot');
    check('C guide opens at step 2', await until(`document.querySelector('.spot-n')?.textContent.startsWith('Step 2 of 7')`, 4000));
    const targets = ['plot', 'road', 'designs', 'library', 'assumptions', 'share'];
    for (let k = 0; k < targets.length; k++) {
      await sleep(900);
      const vis = await evaluate(`(() => { const el = document.querySelector('[data-guide="${targets[k]}"]'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })()`);
      check(`C step ${k + 2} target "${targets[k]}" present`, vis);
      await shot(`04-guide-${k + 2}-${targets[k]}`);
      if (targets[k] === 'road') {
        // do the step instead of pressing Next: it should tick and move on by itself
        await evaluate('window.__gm.setW(12)');
        check('C road step advances when W changes', await until(`document.querySelector('.spot-n')?.textContent.startsWith('Step 4 of 7')`, 4000));
        continue;
      }
      await click('.spot-tip button', k === targets.length - 1 ? 'Done' : 'Next');
    }
    check('C guide finished with a toast', await until('!!document.querySelector(".ob-toast")', 3000));
    await shot('05-guide-done');
    check('C guide left no overlay', !(await evaluate('!!document.querySelector(".spot")')));
    check('C no console errors in the guide', errors.length === 0, errors.join(' | '));

    // ---- D. a return visit: no welcome
    await go('', { fresh: false });
    await sleep(800);
    check('D no welcome on a return visit', !(await evaluate('!!document.querySelector(".welcome-card")')));
  }

  // ---- E. a share link never shows the welcome, even on a first visit
  if (!ONLY || ONLY === 'E') {
    await go('?plot=100.5800,13.7280;100.5804,13.7280;100.5804,13.7284;100.5800,13.7284&w=12');
    await sleep(800);
    check('E share link skips the welcome', !(await evaluate('!!document.querySelector(".welcome-card")')));
    await click('.help-btn');
    await sleep(300);
    await shot('06-help-menu');
    check('E help menu offers tour and guide', await evaluate(`(document.querySelector('.help-menu')?.textContent ?? '').includes('Replay the tour')`));
  }

  // ---- F. Esc mid-tour restores the app
  if (!ONLY || ONLY === 'F') {
    for (const k of [2, 5, 8]) {
      await go('?tour=1');
      await until(`document.querySelector('.tour-step')?.textContent === '${k}/9'`, 40000);
      await sleep(1200);
      await key('Escape');
      await sleep(1500);
      const st = await evaluate(defaultState);
      check(`F Esc in chapter ${k} restores the default state`, isDefault(st), JSON.stringify(st));
    }
    // pause / resume and chapter jumps
    await go('?tour=1');
    await until(`document.querySelector('.tour-step')?.textContent === '2/9'`, 20000);
    await key(' ', 'Space');
    await sleep(2500);
    check('F Space pauses', await evaluate(`document.querySelector('.tour-step')?.textContent === '2/9' && !!document.querySelector('.tour-bar.paused')`));
    await key(' ', 'Space');
    await key('ArrowRight');
    check('F → jumps a chapter', await until(`document.querySelector('.tour-step')?.textContent === '3/9'`, 3000));
    await evaluate(`document.querySelectorAll('.tour-dots button')[7].click()`);
    check('F a dot seeks to chapter 8', await until(`document.querySelector('.tour-step')?.textContent === '8/9'`, 3000));
    await sleep(6500);
    await evaluate('window.__tour.pause()');
    await shot('07-seek-to-8');
    await evaluate('window.__tour.resume()');
    await key('Escape');
    await sleep(1500);
    const st = await evaluate(defaultState);
    check('F state default after seek + Esc', isDefault(st), JSON.stringify(st));
    check('F no console errors', errors.length === 0, errors.join(' | '));
  }

  // ---- G. phone: welcome bottom sheet, caption bar, guide tip docked
  if (!ONLY || ONLY === 'G') {
    await viewport(390, 844, true);
    await go('');
    await until('!!document.querySelector(".welcome-card")', 3000);
    await sleep(1500);
    await shot('08-mobile-welcome');
    await click('.welcome-card button', 'tour');
    await until(`document.querySelector('.tour-step')?.textContent === '4/9'`, 30000);
    await sleep(3000);
    await evaluate('window.__tour.pause()');
    await shot('09-mobile-tour-4');
    await key('Escape');
    await sleep(1200);
    await click('.help-btn');
    await click('.help-menu button', 'guide');
    await sleep(1200);
    await shot('10-mobile-guide-1');
    check('G no console errors on the phone', errors.length === 0, errors.join(' | '));
    await viewport(1600, 1000);
  }

  // ---- H. reduced motion: same chapters, no flights; still ends in the default state
  if (!ONLY || ONLY === 'H') {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await go('?tour=1');
    await until(`document.querySelector('.tour-step')?.textContent === '6/9'`, 40000);
    await sleep(1500);
    await evaluate('window.__tour.pause()');
    await shot('11-reduced-motion-6');
    await evaluate('window.__tour.resume()');
    check('H reduced motion reaches the end card', await until('!!document.querySelector(".tour-end")', 40000));
    const st = await evaluate(defaultState);
    check('H default state after a reduced-motion tour', isDefault(st), JSON.stringify(st));
    check('H no console errors', errors.length === 0, errors.join(' | '));
    await send('Emulation.setEmulatedMedia', { features: [] });
  }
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
