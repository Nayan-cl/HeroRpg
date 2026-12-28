// A small web server that serves a folder the way GitHub Pages does: under /HeroRpg/, with ETags.
// `site.root` can change while it runs (a new release) and `site.down` cuts every connection.
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp' };
const BASE = '/HeroRpg/';

exports.start = root => new Promise(ready => {
  const site = { root, down: false };
  const server = http.createServer((request, answer) => {
    if (site.down) { request.socket.destroy(); return; }
    const url = decodeURIComponent(request.url.split('?')[0]);
    const file = path.join(site.root, url.slice(BASE.length - 1).replace(/\/$/, '/index.html'));
    if (!url.startsWith(BASE) || !file.startsWith(site.root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      answer.writeHead(404);
      answer.end();
      return;
    }
    const data = fs.readFileSync(file);
    const tag = '"' + crypto.createHash('md5').update(data).digest('hex') + '"';
    const head = { 'content-type': TYPES[path.extname(file)] || 'text/plain', 'cache-control': 'max-age=600', etag: tag };
    const same = request.headers['if-none-match'] === tag;
    answer.writeHead(same ? 304 : 200, head);
    answer.end(same ? undefined : data);
  });
  server.listen(0, '127.0.0.1', () => {
    site.url = 'http://localhost:' + server.address().port + BASE;
    site.close = () => new Promise(done => { server.close(done); server.closeAllConnections(); });
    ready(site);
  });
});
