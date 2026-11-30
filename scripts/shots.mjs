// DEV TOOL (never part of the production export): headless Chrome over CDP.
//   node scripts/shots.mjs <steps.json | inline-json>
// One Chrome is launched on a free port with a throw-away profile; steps run in order:
//   { "do": "size", "w": 390, "h": 844, "dpr": 1 }   viewport (mobile emulation under 768 px; dpr optional, default 1)
//   { "do": "goto", "url": "...", "wait": 2500 }      navigate, then wait ms
//   { "do": "eval", "js": "...", "as": "name" }       run JS in the page, keep the JSON result
//   { "do": "click", "sel": ".x", "wait": 600 }       click the first match
//   { "do": "scroll", "sel": ".x", "offset": 120 }    scroll the match to the top (minus offset)
//   { "do": "scrollY", "y": 0 }
//   { "do": "wait", "ms": 500 }
//   { "do": "shot", "out": "path.png", "full": false } viewport (or full page) PNG
// Results of "eval" steps are printed as one JSON object at the end.
// Chrome path: env CHROME, else the usual Windows install locations.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const arg = process.argv[2];
if (!arg) {
  console.error('usage: node scripts/shots.mjs <steps.json | inline-json>');
  process.exit(2);
}
const steps = JSON.parse(existsSync(arg) ? readFileSync(arg, 'utf8') : arg);

const chromePath = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && existsSync(p));
if (!chromePath) {
  console.error('no Chrome/Edge found; set CHROME');
  process.exit(2);
}

const port = 9300 + Math.floor(Math.random() * 400);
const profile = join(tmpdir(), `menu-shots-${process.pid}`);
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  try {
    target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  } catch {
    await sleep(200);
  }
}
if (!target) {
  chrome.kill();
  console.error('Chrome did not start');
  process.exit(3);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let n = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
});
const send = (method, params = {}) =>
  new Promise((r) => {
    const id = ++n;
    pending.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evalJs = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) return { error: res.result.exceptionDetails.exception?.description ?? 'error' };
  return res.result?.result?.value;
};

await send('Page.enable');
const out = {};
let size = { w: 390, h: 844 };
for (const s of steps) {
  switch (s.do) {
    case 'size':
      size = { w: s.w, h: s.h ?? 844 };
      await send('Emulation.setDeviceMetricsOverride', {
        width: size.w,
        height: size.h,
        deviceScaleFactor: s.dpr ?? 1,
        mobile: size.w < 768,
      });
      break;
    case 'goto':
      await send('Page.navigate', { url: s.url });
      await sleep(s.wait ?? 2500);
      break;
    case 'eval': {
      const v = await evalJs(s.js);
      if (s.as) out[s.as] = v;
      break;
    }
    case 'click':
      await evalJs(`document.querySelector(${JSON.stringify(s.sel)})?.click()`);
      await sleep(s.wait ?? 600);
      break;
    case 'scroll':
      await evalJs(
        `(()=>{const el=document.querySelector(${JSON.stringify(s.sel)});if(el)window.scrollTo(0,el.getBoundingClientRect().top+scrollY-${s.offset ?? 0})})()`,
      );
      await sleep(s.wait ?? 700);
      break;
    case 'scrollY':
      await evalJs(`window.scrollTo(0,${s.y})`);
      await sleep(s.wait ?? 500);
      break;
    case 'wait':
      await sleep(s.ms);
      break;
    case 'shot': {
      mkdirSync(dirname(s.out), { recursive: true });
      let clip;
      if (s.full) {
        const h = await evalJs('Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)');
        clip = { x: 0, y: 0, width: size.w, height: Math.min(h, 12000), scale: 1 };
      }
      const r = await send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: !!s.full,
        ...(clip ? { clip } : {}),
      });
      writeFileSync(s.out, Buffer.from(r.result.data, 'base64'));
      break;
    }
    default:
      console.error('unknown step', s.do);
  }
}
console.log(JSON.stringify(out, null, 1));
ws.close();
chrome.kill();
await sleep(300);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {}
process.exit(0);
