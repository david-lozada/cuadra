#!/usr/bin/env node
/**
 * Serve the Next.js static export for E2E.
 *
 * `serve` does not send Service-Worker-Allowed, so Serwist cannot register
 * `/serwist/sw.js` with scope `/`. Next.js (dev and production hosts) does.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2] ?? 'frontend/out');
const port = Number(process.argv[3] ?? process.env.PORT ?? 3000);

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function safeJoin(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0] ?? '/');
  const resolved = path.resolve(root, `.${decoded}`);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    return null;
  }
  return resolved;
}

function existingFile(candidate) {
  if (!candidate || !existsSync(candidate)) return null;
  const stats = statSync(candidate);
  if (stats.isFile()) return candidate;
  if (stats.isDirectory()) {
    const index = path.join(candidate, 'index.html');
    if (existsSync(index) && statSync(index).isFile()) return index;
  }
  return null;
}

function resolveFile(urlPath) {
  const direct = existingFile(safeJoin(urlPath));
  if (direct) return { file: direct, status: 200 };

  if (!urlPath.endsWith('/')) {
    const withSlash = existingFile(safeJoin(`${urlPath}/`));
    if (withSlash) return { file: withSlash, status: 200 };
    const html = existingFile(safeJoin(`${urlPath}.html`));
    if (html) return { file: html, status: 200 };
  }

  const fallback = existingFile(path.join(root, '404.html'));
  if (fallback) return { file: fallback, status: 404 };
  return null;
}

const server = createServer((req, res) => {
  const urlPath = req.url ?? '/';
  const resolved = resolveFile(urlPath);
  if (!resolved) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const { file, status } = resolved;
  const ext = path.extname(file).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
  };

  if (urlPath.split('?')[0] === '/serwist/sw.js' || file.endsWith(`${path.sep}serwist${path.sep}sw.js`)) {
    headers['Service-Worker-Allowed'] = '/';
    headers['Cache-Control'] = 'no-cache';
  }

  res.writeHead(status, headers);
  createReadStream(file).pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  const script = path.relative(process.cwd(), fileURLToPath(import.meta.url));
  console.log(`Serving ${root} on http://0.0.0.0:${port} (${script})`);
});
