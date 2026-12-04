#!/usr/bin/env node
// Local static server for the Pixel Art & ASCII Art Studio. No dependencies.
//
// Why: the app must run the same way locally as on Netlify, including the CSP and the
// Cache-Control headers. This server reads netlify.toml at startup, so its headers can never
// drift from the deployed config. The toml format it understands is the small subset that
// netlify.toml uses: [build], [[headers]], for = "...", [headers.values] and "string" values.
//
// Usage: PORT=8080 node scripts/serve.js   (open http://localhost:8080/)
//
// Path matching follows Netlify: "*" matches any run of characters. Requests for paths
// with ".." segments return 404, so nothing outside public/ can be read.

'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const TOML = path.join(REPO, 'netlify.toml');
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '127.0.0.1';

// Extensions the app serves. .gz is application/gzip and is never sent with Content-Encoding,
// because the worker gunzips the file itself (docs/04 §1).
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.sha256': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.webmanifest': 'application/manifest+json',
};

/**
 * Parse the subset of TOML that netlify.toml uses.
 * @param {string} text  The contents of netlify.toml.
 * @returns {{ publish: string, headers: Array<{for: string, values: Object<string,string>}> }}
 *   publish is [build].publish (default "public"). headers keeps the order of the file.
 * @throws {Error} If a line is not a supported construct, so a bad config fails loudly.
 */
function parseNetlifyToml(text) {
  const out = { publish: 'public', headers: [] };
  let table = null; // 'build' | 'rule' | 'values' | 'other'
  let rule = null;

  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = stripComment(raw).trim();
    if (line === '') continue;

    if (line === '[[headers]]') {
      rule = { for: null, values: {} };
      out.headers.push(rule);
      table = 'rule';
    } else if (line === '[headers.values]') {
      if (!rule) throw new Error(`netlify.toml line ${i + 1}: [headers.values] without [[headers]]`);
      table = 'values';
    } else if (line === '[build]') {
      table = 'build';
    } else if (/^\[.*\]$/.test(line)) {
      table = 'other'; // tables we do not use ([[redirects]], etc.)
    } else {
      const m = /^("?[^"=]+"?)\s*=\s*"((?:[^"\\]|\\.)*)"\s*$/.exec(line);
      if (!m) throw new Error(`netlify.toml line ${i + 1}: unsupported line: ${raw}`);
      const key = m[1].replace(/^"|"$/g, '').trim();
      const value = m[2].replace(/\\(.)/g, '$1');
      if (table === 'build' && key === 'publish') out.publish = value;
      else if (table === 'rule' && key === 'for') rule.for = value;
      else if (table === 'values') rule.values[key] = value;
    }
  }
  for (const r of out.headers) {
    if (!r.for) throw new Error('netlify.toml: a [[headers]] table has no "for" path');
  }
  return out;
}

/**
 * Remove a trailing "# comment" that is not inside a double-quoted string.
 * @param {string} line  One raw line of TOML.
 * @returns {string} The line without its comment.
 */
function stripComment(line) {
  let inStr = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && line[i - 1] !== '\\') inStr = !inStr;
    else if (c === '#' && !inStr) return line.slice(0, i);
  }
  return line;
}

/**
 * Turn a Netlify path pattern into a RegExp. "*" matches any run of characters.
 * @param {string} pattern  For example "/vendor/*" or "/*.wasm".
 * @returns {RegExp} An anchored regex that tests the request pathname.
 */
function patternToRegExp(pattern) {
  const body = pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\/]/g, '\\$&')).join('.*');
  return new RegExp(`^${body}$`);
}

/**
 * Collect the headers that apply to a path. Later rules override earlier ones for the same name.
 * @param {Array} rules  The parsed [[headers]] rules.
 * @param {string} pathname  The request pathname, for example "/vendor/opencv-4.13.0.js.gz".
 * @returns {Object<string,string>} Header name to value.
 */
function headersFor(rules, pathname) {
  const found = {};
  for (const r of rules) {
    if (patternToRegExp(r.for).test(pathname)) {
      for (const [k, v] of Object.entries(r.values)) found[k] = v;
    }
  }
  return found;
}

/**
 * Resolve a request pathname to a file inside the publish folder, or null.
 * @param {string} root  Absolute path of the publish folder.
 * @param {string} pathname  Decoded request pathname.
 * @returns {string|null} Absolute file path, or null when the request must get a 404.
 */
function resolveFile(root, pathname) {
  if (pathname.includes('\0')) return null;
  if (pathname.split('/').includes('..')) return null; // no traversal, even if it would stay inside
  let file = path.join(root, pathname);
  if (!file.startsWith(root + path.sep) && file !== root) return null;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  return file;
}

function main() {
  if (!fs.existsSync(TOML)) throw new Error(`netlify.toml not found at ${TOML}`);
  const config = parseNetlifyToml(fs.readFileSync(TOML, 'utf8'));
  const root = path.resolve(REPO, config.publish);
  if (!fs.existsSync(root)) throw new Error(`publish folder not found: ${root}`);

  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end();
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      return res.end('Bad request');
    }
    const file = resolveFile(root, pathname);
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end('Not found');
    }
    const headers = headersFor(config.headers, pathname);
    headers['Content-Type'] = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    headers['Content-Length'] = fs.statSync(file).size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });

  server.listen(PORT, HOST, () => {
    console.log(`Serving ${path.relative(REPO, root) || '.'} at http://${HOST}:${PORT}/`);
    console.log(`Loaded ${config.headers.length} header rules from netlify.toml`);
  });
}

if (require.main === module) main();

module.exports = { parseNetlifyToml, patternToRegExp, headersFor, resolveFile };
