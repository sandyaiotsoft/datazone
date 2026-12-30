#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function detectBasePath() {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'site.config.json'), 'utf8'));
    const url = new URL(raw.url);
    let basePath = url.pathname.replace(/\/+$/, '');
    if (basePath === '/') basePath = '';
    return basePath;
  } catch {
    return '';
  }
}

export function startStaticServer({
  root,
  port = 4173,
  host = '127.0.0.1',
  quiet = false,
  basePath = detectBasePath(),
} = {}) {
  const rootDir = path.resolve(root);
  if (!fs.existsSync(rootDir)) throw new Error(`静态目录不存在：${rootDir}（先运行 npm run build）`);

  const server = http.createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Method Not Allowed');
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    } catch {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Bad Request');
      return;
    }
    if (pathname.includes('\0')) {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Bad Request');
      return;
    }
    if (basePath && (pathname === '/' || pathname === basePath)) {
      response.writeHead(308, { Location: `${basePath}/` });
      response.end();
      return;
    }
    if (basePath && pathname.startsWith(`${basePath}/`)) {
      pathname = pathname.slice(basePath.length) || '/';
    } else if (basePath) {
      pathname = '/__not_found__';
    }
    const relative = pathname.replace(/^\/+/, '');
    let target = path.resolve(rootDir, relative);
    if (target !== rootDir && !target.startsWith(rootDir + path.sep)) {
      response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Forbidden');
      return;
    }
    let stat = null;
    try {
      stat = fs.statSync(target);
    } catch {
      stat = null;
    }
    if (stat && stat.isDirectory()) {
      target = path.join(target, 'index.html');
      try {
        stat = fs.statSync(target);
      } catch {
        stat = null;
      }
    }
    let status = 200;
    if (!stat || !stat.isFile()) {
      status = 404;
      target = path.join(rootDir, '404.html');
      if (!fs.existsSync(target)) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Not Found');
        return;
      }
      stat = fs.statSync(target);
    }
    const headers = {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    response.writeHead(status, headers);
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    fs.createReadStream(target).pipe(response);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      const url = `http://${host}:${address.port}${basePath}/`;
      if (!quiet) console.log(`本地预览：${url}`);
      resolve({
        server,
        url,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const root = process.argv[2] || 'dist';
  const port = Number(process.env.PORT || process.argv[3] || 4173);
  startStaticServer({ root, port }).then(({ url }) => {
    console.log(`按 Ctrl+C 停止。`);
    process.on('SIGINT', () => process.exit(0));
    void url;
  }).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
