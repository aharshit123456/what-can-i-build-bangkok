// Record a hands-on profiling session in real Chrome (real GPU) while you use the app.
//
// Usage:  node scripts/profile-session.mjs [url] [--no-video] [--out dir]
//         url defaults to http://localhost:4173/ (run `npx vite build && npx vite preview --port 4173` first)
//
// While it runs, Chrome shows two buttons bottom-left:
//   ● Mark   drop a numbered marker ("this felt slow") into the recording
//   ■ Stop   end the session and write the results
// You can also stop it with Ctrl+C here, or by creating the file <out>/STOP.
//
// Output (profiles/<timestamp>/):
//   trace.json      full Chrome performance trace: open it in Chrome DevTools > Performance > Load profile, or ui.perfetto.dev
//   summary.md      frame rate over time, janky frames, long tasks, slow interactions, engine timings, memory, errors, markers
//   perf-log.json   the raw in-page measurements behind the summary
//   metrics.csv     heap, DOM nodes, layouts and script time every 2 s
//   console.log     console messages and uncaught exceptions
//   video.mp4       screen recording (if ffmpeg is installed; the frames stay in frames/ otherwise)
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const URL_ = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--out') ?? 'http://localhost:4173/';
const VIDEO = !flag('--no-video');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT = resolve(opt('--out') ?? join('..', 'profiles', stamp));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9335;
mkdirSync(OUT, { recursive: true });
if (VIDEO) mkdirSync(join(OUT, 'frames'), { recursive: true });
const log = (...a) => console.log('[profile]', ...a);

// ---------------------------------------------------------------- injected into the page before the app loads
const INJECT = `(() => {
  window.__PERF__ = true;
  const L = window.__perfLog = { t0: performance.timeOrigin, secs: [], longtasks: [], events: [], measures: {}, slowMeasures: [], marks: [] };
  // frame sampler: one bucket per second (frames, worst gap, gaps > 33 / 50 / 100 ms)
  let last = performance.now(), b = { t: Math.floor(last / 1000), frames: 0, worst: 0, g33: 0, g50: 0, g100: 0, gaps: [] };
  const tick = (now) => {
    const gap = now - last; last = now;
    const s = Math.floor(now / 1000);
    if (s !== b.t) { L.secs.push({ t: b.t, frames: b.frames, worst: Math.round(b.worst), g33: b.g33, g50: b.g50, g100: b.g100 }); b = { t: s, frames: 0, worst: 0, g33: 0, g50: 0, g100: 0 }; }
    b.frames++; if (gap > b.worst) b.worst = gap;
    if (gap > 33) b.g33++; if (gap > 50) b.g50++; if (gap > 100) b.g100++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const po = (type, fn, extra) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...extra }); } catch {} };
  po('longtask', (e) => L.longtasks.push({ t: Math.round(e.startTime), dur: Math.round(e.duration) }));
  po('event', (e) => { if (e.duration >= 40) L.events.push({ t: Math.round(e.startTime), name: e.name, dur: Math.round(e.duration), target: e.target ? (e.target.id ? '#' + e.target.id : (e.target.className && typeof e.target.className === 'string' ? e.target.tagName.toLowerCase() + '.' + e.target.className.split(' ')[0] : e.target.tagName?.toLowerCase())) : '' }); }, { durationThreshold: 40 });
  po('measure', (e) => {
    if (!e.name.startsWith('gm:')) return;
    const k = e.name.slice(3), m = L.measures[k] || (L.measures[k] = { n: 0, sum: 0, max: 0, durs: [] });
    m.n++; m.sum += e.duration; if (e.duration > m.max) m.max = e.duration;
    if (m.durs.length < 20000) m.durs.push(Math.round(e.duration * 100) / 100);
    if (e.duration >= 16) L.slowMeasures.push({ t: Math.round(e.startTime), name: k, dur: Math.round(e.duration) });
    performance.clearMeasures(e.name);
  });
  const ui = () => {
    if (document.getElementById('__perf_ui')) return;
    const box = document.createElement('div'); box.id = '__perf_ui';
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;display:flex;gap:6px;font:600 12px system-ui;pointer-events:auto';
    const btn = (txt, bg, fn) => { const x = document.createElement('button'); x.textContent = txt; x.style.cssText = 'padding:6px 10px;border:0;border-radius:6px;color:#fff;cursor:pointer;background:' + bg; x.onclick = (ev) => { ev.stopPropagation(); fn(x); }; box.appendChild(x); return x; };
    let n = 0;
    btn('● Mark', '#c77d00', (x) => { n++; const t = performance.now(); L.marks.push({ t: Math.round(t), n }); performance.mark('user:mark ' + n); x.textContent = '● Mark (' + n + ')'; console.debug('__PROFILE_MARK__ ' + n); });
    btn('■ Stop profiling', '#c1121f', (x) => { x.textContent = 'Saving…'; x.disabled = true; console.debug('__PROFILE_STOP__'); });
    document.body.appendChild(box);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
})();`;

// ---------------------------------------------------------------- Chrome + CDP
const profileDir = mkdtempSync(join(tmpdir(), 'gm-profile-'));
const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--no-default-browser-check',
  '--window-size=1600,1000', '--disable-features=Translate', 'about:blank',
], { stdio: 'ignore' });
let chromeGone = false;
chrome.on('exit', () => { chromeGone = true; });

async function target() {
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const p = list.find((t) => t.type === 'page');
      if (p) return p;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Chrome did not expose a page target');
}

const page = await target();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let id = 0;
const pending = new Map();
const handlers = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
  if (m.id && pending.has(m.id)) { const { r, j } = pending.get(m.id); pending.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); }
  else if (m.method) (handlers.get(m.method) ?? []).forEach((h) => h(m.params));
});
ws.addEventListener('close', () => { if (!stopping) { log('Chrome closed before Stop: the trace is lost, but the summary keeps what was collected so far.'); finish(false); } });
const send = (method, params = {}) => new Promise((r, j) => { const n = ++id; pending.set(n, { r, j }); ws.send(JSON.stringify({ id: n, method, params })); });
const on = (method, h) => handlers.set(method, [...(handlers.get(method) ?? []), h]);

const consoleOut = createWriteStream(join(OUT, 'console.log'));
const errors = [];
const t0wall = Date.now();
const rel = () => ((Date.now() - t0wall) / 1000).toFixed(1).padStart(7) + 's';
let stopping = false;

on('Runtime.consoleAPICalled', (p) => {
  const text = p.args.map((a) => a.value ?? a.description ?? '').join(' ');
  if (text === '__PROFILE_STOP__') { finish(true); return; }
  if (text.startsWith('__PROFILE_MARK__')) { log(`marker ${text.split(' ')[1]} at ${rel().trim()}`); return; }
  consoleOut.write(`${rel()} [${p.type}] ${text}\n`);
  if (p.type === 'error') errors.push(text);
});
on('Runtime.exceptionThrown', (p) => {
  const d = p.exceptionDetails, text = d.exception?.description ?? d.text;
  consoleOut.write(`${rel()} [exception] ${text}\n`);
  errors.push(text);
});
on('Log.entryAdded', (p) => { if (p.entry.level === 'error') { consoleOut.write(`${rel()} [browser] ${p.entry.text} ${p.entry.url ?? ''}\n`); errors.push(p.entry.text); } });
on('Tracing.bufferUsage', (p) => { if (p.percentFull > 0.8) log(`trace buffer ${Math.round(p.percentFull * 100)}% full: stop soon`); });

// screencast frames → frames/NNNNNN.jpg + timestamps
const frames = [];
on('Page.screencastFrame', (p) => {
  const n = frames.length;
  writeFileSync(join(OUT, 'frames', String(n).padStart(6, '0') + '.jpg'), Buffer.from(p.data, 'base64'));
  frames.push(p.metadata.timestamp);
  send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
});

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Performance.enable', { timeDomain: 'timeTicks' });
await send('DOM.enable');
await send('Overlay.enable');
await send('Overlay.setShowFPSCounter', { show: true }).catch(() => {});
await send('Page.addScriptToEvaluateOnNewDocument', { source: INJECT });
await send('Tracing.start', {
  transferMode: 'ReturnAsStream',
  bufferUsageReportingInterval: 5000,
  traceConfig: {
    recordMode: 'recordUntilFull',
    traceBufferSizeInKb: 800 * 1024,
    includedCategories: [
      'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame',
      'disabled-by-default-devtools.timeline.stack', 'v8.execute', 'disabled-by-default-v8.cpu_profiler',
      'blink.user_timing', 'latencyInfo', 'loading', 'toplevel', 'gpu', 'blink.console',
    ],
    excludedCategories: ['*'],
  },
});
if (VIDEO) await send('Page.startScreencast', { format: 'jpeg', quality: 45, maxWidth: 1000, maxHeight: 1000, everyNthFrame: 3 });
await send('Page.navigate', { url: URL_ });
log(`recording ${URL_}`);
log(`output: ${OUT}`);
log('use the app normally. ● Mark drops a marker, ■ Stop profiling ends the session (or Ctrl+C here).');

// metrics every 2 s
const metricsOut = createWriteStream(join(OUT, 'metrics.csv'));
const MKEYS = ['JSHeapUsedSize', 'JSHeapTotalSize', 'Nodes', 'JSEventListeners', 'LayoutCount', 'RecalcStyleCount', 'ScriptDuration', 'TaskDuration'];
metricsOut.write(['t_s', ...MKEYS].join(',') + '\n');
const metricRows = [];
const metricTimer = setInterval(async () => {
  try {
    const { metrics } = await send('Performance.getMetrics');
    const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
    const row = [((Date.now() - t0wall) / 1000).toFixed(1), ...MKEYS.map((k) => m[k] ?? '')];
    metricRows.push(row.map(Number));
    metricsOut.write(row.join(',') + '\n');
  } catch {}
}, 2000);
const stopFileTimer = setInterval(() => { if (existsSync(join(OUT, 'STOP'))) finish(true); }, 1000);
process.on('SIGINT', () => finish(true));
process.on('SIGTERM', () => finish(true));

// ---------------------------------------------------------------- stop: collect, write, summarise
async function finish(alive) {
  if (stopping) return;
  stopping = true;
  clearInterval(metricTimer);
  clearInterval(stopFileTimer);
  log('stopping…');
  let perf = null;
  if (alive && !chromeGone) {
    try {
      const r = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__perfLog)', returnByValue: true });
      perf = JSON.parse(r.result.value);
    } catch (e) { log('could not read the in-page log:', e.message); }
    if (VIDEO) await send('Page.stopScreencast').catch(() => {});
    try {
      const done = new Promise((r) => on('Tracing.tracingComplete', r));
      await send('Tracing.end');
      const { stream } = await done;
      const out = createWriteStream(join(OUT, 'trace.json'));
      for (;;) {
        const { data, eof, base64Encoded } = await send('IO.read', { handle: stream, size: 4 * 1024 * 1024 });
        out.write(base64Encoded ? Buffer.from(data, 'base64') : data);
        if (eof) break;
      }
      await new Promise((r) => out.end(r));
      await send('IO.close', { handle: stream });
      log('trace.json written');
    } catch (e) { log('trace not saved:', e.message); }
  }
  if (perf) writeFileSync(join(OUT, 'perf-log.json'), JSON.stringify(perf));
  writeFileSync(join(OUT, 'summary.md'), summary(perf));
  log('summary.md written');
  if (VIDEO && frames.length > 1) makeVideo();
  consoleOut.end();
  metricsOut.end();
  try { if (alive && !chromeGone) await send('Browser.close'); } catch {}
  setTimeout(() => { try { chrome.kill(); } catch {} try { rmSync(profileDir, { recursive: true, force: true }); } catch {} log(`done: ${OUT}`); process.exit(0); }, 800);
}

function makeVideo() {
  const ff = spawnSync('which', ['ffmpeg']).status === 0;
  if (!ff) { log(`ffmpeg not found: ${frames.length} frames kept in frames/ (brew install ffmpeg, then rerun with the concat list)`); }
  // concat list with real frame durations, so the video plays at wall-clock speed
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    lines.push(`file 'frames/${String(i).padStart(6, '0')}.jpg'`);
    const dur = i + 1 < frames.length ? Math.max(0.001, frames[i + 1] - frames[i]) : 0.5;
    lines.push(`duration ${dur.toFixed(3)}`);
  }
  lines.push(`file 'frames/${String(frames.length - 1).padStart(6, '0')}.jpg'`);
  writeFileSync(join(OUT, 'frames.txt'), lines.join('\n') + '\n');
  if (!ff) return;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-vsync', 'vfr', '-pix_fmt', 'yuv420p', 'video.mp4'], { cwd: OUT });
  if (r.status === 0) {
    rmSync(join(OUT, 'frames'), { recursive: true, force: true });
    rmSync(join(OUT, 'frames.txt'), { force: true });
    log('video.mp4 written');
  } else log('ffmpeg failed; frames kept in frames/');
}

function pct(a, p) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; }
const fmtT = (ms, base) => `${((ms - base) / 1000).toFixed(1)} s`;

function summary(perf) {
  const L = [];
  const dur = (Date.now() - t0wall) / 1000;
  L.push(`# Profiling session ${stamp}`, '', `- URL: ${URL_}`, `- Duration: ${dur.toFixed(0)} s`, `- Machine: ${process.platform} ${process.arch}, real Chrome (GPU)`, `- Times below are seconds since the page started loading.`, '');
  if (!perf) { L.push('**The in-page log could not be read** (Chrome was closed before Stop). See console.log and metrics.csv.', ''); }
  else {
    const base = 0; // performance.now() is already measured from the start of page load
    const secs = perf.secs.slice(1); // first second is partial (page load)
    const fps = secs.map((s) => s.frames);
    const frames = secs.reduce((a, s) => a + s.frames, 0);
    const j33 = secs.reduce((a, s) => a + s.g33, 0), j50 = secs.reduce((a, s) => a + s.g50, 0), j100 = secs.reduce((a, s) => a + s.g100, 0);
    L.push('## Frame rate', '');
    L.push(`Frames are counted with requestAnimationFrame, so an idle page (nothing moving) still shows ~60 fps; jank shows up as long gaps.`, '');
    L.push('| | |', '|---|---|',
      `| fps (median / 5th percentile / worst second) | ${pct(fps, 50)} / ${pct(fps, 5)} / ${Math.min(...fps, Infinity)} |`,
      `| frames longer than 33 ms (dropped ≥ 1 frame) | ${j33} of ${frames} (${frames ? ((100 * j33) / frames).toFixed(1) : 0}%) |`,
      `| frames longer than 50 ms | ${j50} |`,
      `| frames longer than 100 ms (visible stutter) | ${j100} |`, '');
    const bad = secs.filter((s) => s.worst > 50).sort((a, b) => b.worst - a.worst).slice(0, 12);
    if (bad.length) {
      L.push('### Worst moments (second with the longest frame gap)', '', '| at | longest frame | fps that second | nearest marker |', '|---|---|---|---|');
      for (const s of bad) {
        const near = perf.marks.reduce((best, m) => (Math.abs(m.t - s.t * 1000) < Math.abs((best?.t ?? Infinity) - s.t * 1000) ? m : best), null);
        L.push(`| ${fmtT(s.t * 1000, base)} | ${s.worst} ms | ${s.frames} | ${near && Math.abs(near.t - s.t * 1000) < 5000 ? `● ${near.n} (${fmtT(near.t, base)})` : ''} |`);
      }
      L.push('');
    }
    L.push('### fps over time (5 s windows: min fps · longest frame)', '', '```');
    for (let i = 0; i < secs.length; i += 5) {
      const w = secs.slice(i, i + 5);
      const mn = Math.min(...w.map((s) => s.frames)), worst = Math.max(...w.map((s) => s.worst));
      const bar = '█'.repeat(Math.round(mn / 4));
      L.push(`${fmtT(w[0].t * 1000, base).padStart(8)}  ${String(mn).padStart(3)} fps  ${String(worst).padStart(5)} ms  ${bar}${worst > 100 ? '  ← stutter' : ''}`);
    }
    L.push('```', '');

    L.push('## Long tasks (main thread busy ≥ 50 ms)', '');
    const lt = perf.longtasks;
    L.push(`${lt.length} long tasks, ${lt.reduce((a, x) => a + x.dur, 0)} ms in total.`, '');
    if (lt.length) {
      L.push('| at | duration |', '|---|---|');
      for (const x of [...lt].sort((a, b) => b.dur - a.dur).slice(0, 15)) L.push(`| ${fmtT(x.t, base)} | ${x.dur} ms |`);
      L.push('');
    }
    L.push('## Slow interactions (input to next paint ≥ 40 ms)', '', 'Over 200 ms feels sluggish (Google\'s INP "poor" threshold is 500 ms).', '');
    const ev = perf.events;
    if (ev.length) {
      L.push('| at | event | target | duration |', '|---|---|---|---|');
      for (const x of [...ev].sort((a, b) => b.dur - a.dur).slice(0, 15)) L.push(`| ${fmtT(x.t, base)} | ${x.name} | \`${x.target}\` | ${x.dur} ms |`);
      L.push('');
    } else L.push('None recorded.', '');

    L.push('## Engine and render timings (gm:* marks)', '', '| step | calls | median | 95th pct | max | total |', '|---|---|---|---|---|---|');
    for (const [k, m] of Object.entries(perf.measures).sort((a, b) => b[1].sum - a[1].sum)) {
      L.push(`| ${k} | ${m.n} | ${pct(m.durs, 50).toFixed(2)} ms | ${pct(m.durs, 95).toFixed(2)} ms | ${m.max.toFixed(1)} ms | ${(m.sum / 1000).toFixed(2)} s |`);
    }
    L.push('');
    if (perf.slowMeasures.length) {
      L.push('Steps that took a whole frame or more (≥ 16 ms):', '', '| at | step | duration |', '|---|---|---|');
      for (const x of [...perf.slowMeasures].sort((a, b) => b.dur - a.dur).slice(0, 15)) L.push(`| ${fmtT(x.t, base)} | ${x.name} | ${x.dur} ms |`);
      L.push('');
    }
    if (perf.marks.length) {
      L.push('## Your markers', '', ...perf.marks.map((m) => `- ● ${m.n} at ${fmtT(m.t, base)}`), '');
    }
  }
  if (metricRows.length) {
    const col = (k) => metricRows.map((r) => r[1 + MKEYS.indexOf(k)]).filter((x) => !Number.isNaN(x));
    const heap = col('JSHeapUsedSize').map((x) => x / 1048576), nodes = col('Nodes');
    L.push('## Memory', '', '| | start | end | max |', '|---|---|---|---|',
      `| JS heap used | ${heap[0]?.toFixed(0)} MB | ${heap.at(-1)?.toFixed(0)} MB | ${Math.max(...heap).toFixed(0)} MB |`,
      `| DOM nodes | ${nodes[0]} | ${nodes.at(-1)} | ${Math.max(...nodes)} |`, '',
      'A heap that keeps climbing across repeated actions points to a leak (e.g. meshes or listeners not freed).', '');
  }
  L.push('## Errors', '');
  L.push(errors.length ? `${errors.length} console errors / exceptions (full list in console.log):\n\n` + [...new Set(errors)].slice(0, 20).map((e) => `- \`${e.split('\n')[0].slice(0, 200)}\``).join('\n') : 'None.', '');
  L.push('## Files', '', '- `trace.json`: Chrome DevTools → Performance → ⤒ Load profile (or https://ui.perfetto.dev). The gm:* marks are in the Timings track; your markers are `user:mark N`.', '- `video.mp4` / `frames/`: what the screen showed.', '- `metrics.csv`, `perf-log.json`, `console.log`: raw data.', '');
  return L.join('\n');
}
