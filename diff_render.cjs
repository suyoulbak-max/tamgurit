const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve('_site');
const SLUG = 'design-major-common-math2-inquiry-topics';
const URL = `http://127.0.0.1:8138/posts/${SLUG}.html`;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json; charset=utf-8' };

const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise(r => server.listen(8138, r));
  const browser = await chromium.launch();
  const out = {};
  for (const mode of ['static', 'forced-client']) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    if (mode === 'forced-client') {
      await page.route('**/posts/' + SLUG + '.html', async route => {
        const resp = await route.fetch();
        let body = await resp.text();
        body = body.replace('data-prerendered="true"', '');
        await route.fulfill({ response: resp, body });
      });
    }
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(4000);
    out[mode] = await page.evaluate((slug) => {
      const h2s = [...document.querySelectorAll('article h2')].map(h => h.textContent.trim());
      const tocLinks = [...document.querySelectorAll('.toc-links a')].map(a => a.textContent.trim());
      const tocBox = document.querySelector('.toc-box');
      return {
        h2s,
        tocLinks,
        tocBox: tocBox ? tocBox.outerHTML.slice(0, 500) : null,
        textLen: (document.body.innerText || '').length,
        bodyStart: (document.body.innerText || '').slice(0, 200)
      };
    }, SLUG);
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log('STATIC h2 count', out.static.h2s.length);
  console.log('CLIENT h2 count', out['forced-client'].h2s.length);
  console.log('STATIC h2s:', JSON.stringify(out.static.h2s, null, 1));
  console.log('CLIENT h2s:', JSON.stringify(out['forced-client'].h2s, null, 1));
  console.log('STATIC toc', out.static.tocLinks.length, JSON.stringify(out.static.tocLinks));
  console.log('CLIENT toc', out['forced-client'].tocLinks.length, JSON.stringify(out['forced-client'].tocLinks));
  console.log('TEXT static/client', out.static.textLen, out['forced-client'].textLen);
  console.log('STATIC tocBox', (out.static.tocBox || '').slice(0, 300));
  console.log('CLIENT tocBox', (out['forced-client'].tocBox || '').slice(0, 300));
})().catch(e => { console.error(e); process.exit(1); });