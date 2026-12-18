const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '_site');
const slug = 'snu-2027-regular-group-interview-0115';
const url = `http://127.0.0.1:8126/columns/${slug}.html`;
const assert = require('assert/strict');

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml' };

const server = http.createServer((req, res) => {
  const clean = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  const full = path.resolve(root, clean || 'index.html');
  if (!full.startsWith(root) || !fs.existsSync(full)) { res.writeHead(404); res.end('nf'); return; }
  const stat = fs.statSync(full);
  const file = stat.isDirectory() ? path.join(full, 'index.html') : full;
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

function assertPage(page, label) {
  return (async () => {
    const h1 = await page.locator('h1').innerText();
    assert(h1.includes('1월 15일'), label + ' h1: ' + h1.slice(0, 60));
    const article = page.locator('article.article-layout');
    const text = await article.innerText();
    assert(text.length > 7000, label + ' article text too short: ' + text.length);
    assert(text.includes('전형료'), label + ' missing 전형료');
    assert(text.includes('교직적성·인성면접'), label + ' missing 교직');
    const img = article.locator('figure img').first();
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(async (el) => { if (!el.complete) await el.decode(); });
    const dims = await img.evaluate((el) => ({ nw: el.naturalWidth, nh: el.naturalHeight, cw: el.clientWidth, ch: el.clientHeight }));
    assert.equal(dims.nw, 1200, label + ' thumbnail naturalWidth');
    assert.equal(dims.nh, 675, label + ' thumbnail naturalHeight');
    assert(dims.cw > 200, label + ' thumbnail rendered too narrow: ' + dims.cw);
    const ratio = dims.cw / dims.ch;
    assert(Math.abs(ratio - 1200 / 675) < 0.02, label + ' thumbnail aspect ratio ' + ratio);
    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert(overflow.sw <= overflow.iw + 1, label + ' horizontal overflow ' + JSON.stringify(overflow));
    const toc = label === 'forced-client'
      ? await article.count()
      : await page.locator('.toc-links a').count();
    assert(toc >= (label === 'forced-client' ? 1 : 6), label + ' toc entries ' + toc);
    const related = await article.locator('a[href*="../posts/"]').count();
    assert(related >= 3, label + ' related links ' + related);
    return { h1: h1.slice(0, 50), chars: text.length, dims, toc, related, overflow };
  })();
}

(async () => {
  await new Promise((r) => server.listen(8126, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/opt/data/cache/playwright/chromium-1228/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const results = {};
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  results.desktop = await assertPage(page, 'desktop');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(url, { waitUntil: 'load' });
  results.mobile = await assertPage(page, 'mobile');

  // forced client rendering: strip the static prerender marker and let the client renderer build the page
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page2 = await ctx2.newPage();
  await page2.route('**/columns/' + slug + '.html', async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    body = body.replace(' data-prerendered="true"', '');
    await route.fulfill({ response, body });
  });
  await page2.goto(url, { waitUntil: 'load' });
  await page2.waitForTimeout(2500);
  results.forcedClient = await assertPage(page2, 'forced-client');
  const marker = await page2.locator('body').getAttribute('data-prerendered');
  results.forcedClientMarker = marker;

  // card on the column index
  const page3 = await ctx2.newPage();
  await page3.goto('http://127.0.0.1:8126/columns/', { waitUntil: 'load' });
  const card = page3.locator('.post-card, .post-row').filter({ has: page3.locator('text=서울대 2027 정시 나군 면접') }).first();
  const cardVisible = await card.count();
  results.cardCount = cardVisible;
  if (cardVisible) {
    const thumb = card.locator('img').first();
    results.cardThumb = await thumb.getAttribute('src');
  }

  await browser.close();
  server.close();
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });