#!/usr/bin/env node
/**
 * Dev-only screenshot helper. Drives the locally installed Chrome over CDP without
 * adding a browser automation dependency. Not part of the production build.
 *
 * node scripts/shoot.mjs <url> <out.png> [--width 1440] [--height 900] [--viewport] [--dark]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

function parseArgs(argv) {
  const positional = [];
  const options = { width: 1440, height: 900, fullPage: true, dark: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--width' || arg === '--height') {
      options[arg.slice(2)] = Number(argv[index + 1]);
      index += 1;
    } else if (arg === '--viewport') options.fullPage = false;
    else if (arg === '--dark') options.dark = true;
    else positional.push(arg);
  }
  return { url: positional[0], out: positional[1], ...options };
}

const args = parseArgs(process.argv.slice(2));
if (!args.url || !args.out) {
  console.error('用法：node scripts/shoot.mjs <url> <out.png> [--width 1440] [--height 900] [--viewport] [--dark]');
  process.exit(1);
}
const chromePath =
  process.env.CHROME_PATH ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(
    (candidate) => fs.existsSync(candidate),
  );
if (!chromePath) {
  console.error('找不到 Chrome/Edge，请设置 CHROME_PATH');
  process.exit(1);
}

const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'datazone-shoot-'));
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profileDir,
    'about:blank',
  ],
  { stdio: 'ignore', windowsHide: true },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForPort() {
  const file = path.join(profileDir, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (fs.existsSync(file)) {
      const [port, wsPath] = fs.readFileSync(file, 'utf8').trim().split('\n');
      if (port) return { port: Number(port), wsPath };
    }
    await sleep(100);
  }
  throw new Error('Chrome 启动超时');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    const pending = new Map();
    const events = [];
    let nextId = 0;
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        const { resolve: done, reject: fail } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) fail(new Error(message.error.message));
        else done(message.result);
      } else {
        events.push(message);
      }
    });
    socket.addEventListener('open', () => {
      const send = (method, params = {}) =>
        new Promise((done, fail) => {
          const id = ++nextId;
          pending.set(id, { resolve: done, reject: fail });
          socket.send(JSON.stringify({ id, method, params }));
        });
      resolve({ socket, send, events });
    });
    socket.addEventListener('error', () => reject(new Error('CDP 连接失败')));
  });
}

let exitCode = 0;
try {
  const { port } = await waitForPort();
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = targets.find((target) => target.type === 'page');
  if (!pageTarget) throw new Error('没有找到页面目标');
  const { socket, send, events } = await connect(pageTarget.webSocketDebuggerUrl);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: args.width,
    height: args.height,
    deviceScaleFactor: 1,
    mobile: args.width < 600,
  });
  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: args.dark ? 'dark' : 'light' }],
  });
  await send('Page.navigate', { url: args.url });
  let ready = false;
  for (let attempt = 0; attempt < 150; attempt += 1) {
    await sleep(100);
    try {
      const state = await send('Runtime.evaluate', {
        expression: 'document.readyState',
        returnByValue: true,
      });
      if (state.result.value === 'complete') {
        ready = true;
        break;
      }
    } catch {
      // navigation in progress
    }
  }
  if (!ready) throw new Error('页面加载超时');
  await send('Runtime.evaluate', {
    expression: 'document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true',
    awaitPromise: true,
    returnByValue: true,
  });
  await sleep(350);

  const metrics = await send('Runtime.evaluate', {
    expression: `(() => {
      const doc = document.documentElement;
      return {
        title: document.title,
        width: window.innerWidth,
        height: window.innerHeight,
        scrollWidth: doc.scrollWidth,
        scrollHeight: Math.max(doc.scrollHeight, document.body.scrollHeight),
        overflowX: doc.scrollWidth > window.innerWidth + 1,
        bodyFont: getComputedStyle(document.body).fontFamily,
        mainFont: getComputedStyle(document.querySelector('.prose') || document.body).fontFamily,
        links: document.querySelectorAll('a').length,
        scripts: [...document.scripts].filter(s => !['application/ld+json'].includes(s.type)).length,
        jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => { try { return JSON.parse(s.textContent)['@type']; } catch { return 'INVALID'; } })
      };
    })()`,
    returnByValue: true,
  });
  const info = metrics.result.value;
  const capture = await send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: args.fullPage,
    ...(args.fullPage
      ? {
          clip: {
            x: 0,
            y: 0,
            width: args.width,
            height: Math.min(info.scrollHeight, 16000),
            scale: 1,
          },
        }
      : {}),
  });
  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
  fs.writeFileSync(args.out, Buffer.from(capture.data, 'base64'));
  const errors = events
    .filter((event) => event.method === 'Log.entryAdded' && ['error', 'warning'].includes(event.params.entry.level))
    .map((event) => `${event.params.entry.level}: ${event.params.entry.text}`);
  const consoleErrors = events
    .filter((event) => event.method === 'Runtime.exceptionThrown')
    .map((event) => event.params.exceptionDetails.text);
  console.log(
    JSON.stringify(
      {
        saved: args.out,
        ...info,
        logEntries: errors,
        exceptions: consoleErrors,
      },
      null,
      2,
    ),
  );
  socket.close();
} catch (error) {
  console.error(error.stack || error.message);
  exitCode = 1;
} finally {
  try {
    chrome.kill();
  } catch {}
  await sleep(250);
  try {
    fs.rmSync(profileDir, { recursive: true, force: true });
  } catch {}
  process.exitCode = exitCode;
}
