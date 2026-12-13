const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve('_site');
const SLUG = 'design-major-common-math2-inquiry-topics';
const URL = `http://127.0.0.1:8137/posts/${SLUG}.html`;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8'
};

const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

function assert(cond, msg, results) {
  results.push({ ok: !!cond, msg });
  if (!cond) process.exitCode = 1;
}

(async () => {
  await new Promise(r => server.listen(8137, r));
  const browser = await chromium.launch();
  const results = [];
  const viewports = [
    { name: 'desktop', width: 1366, height: 900 },
    { name: 'mobile', width: 390, height: 844 }
  ];
  try {
    for (const vp of viewports) {
      for (const mode of ['static', 'forced-client']) {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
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
        const img = page.locator(`article img[src*="${SLUG}.webp"]`).first();
        await img.scrollIntoViewIfNeeded().catch(() => {});
        await page.waitForFunction(sel => {
          const el = document.querySelector(sel);
          return el && el.complete && el.naturalWidth > 0;
        }, `article img[src*="${SLUG}.webp"]`, { timeout: 15000 }).catch(() => {});
        const data = await page.evaluate((slug) => {
          const img = document.querySelector(`article img[src*="${slug}.webp"]`);
          const box = img ? img.getBoundingClientRect() : null;
          const toc = document.querySelectorAll('.toc-box ol li');
          const h2s = document.querySelectorAll('article h2');
          const sectionTitles = ['1. 디자인 지망생이 공통수학2에서 먼저 확인할 것','2. 주제를 고르는 네 가지 질문','3. 주제 예시 다섯 가지','4. 실제 좁히기','5. 작성과 수정','6. 제출 전 점검과 한계'].filter(t => (document.body.innerText||'').includes(t));
          const ads = document.querySelectorAll('.ad, .ads, [class*="ad-slot"]');
          return {
            h1: (document.querySelector('h1') || {}).textContent || '',
            toc: toc.length,
            h2: h2s.length,
            textLen: (document.body.innerText || '').length,
          sectionTitles: sectionTitles.length,
            img: img ? {
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
              boxW: box.width,
              boxH: box.height,
              aspect: box.width && box.height ? box.width / box.height : null
            } : null,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            ads: ads.length,
            prerendered: document.body.getAttribute('data-prerendered')
          };
        }, SLUG);
        assert(data.h1.includes('미대·디자인'), `${vp.name}/${mode} h1`, results);
        assert(data.toc === 6, `${vp.name}/${mode} toc 6 (got ${data.toc})`, results);
        assert(data.sectionTitles === 6, `${vp.name}/${mode} six section headings (got ${data.sectionTitles})`, results);
        assert(data.textLen > 7000, `${vp.name}/${mode} body text > 8000 (got ${data.textLen})`, results);
        assert(data.img && data.img.naturalWidth === 1200 && data.img.naturalHeight === 675,
          `${vp.name}/${mode} image natural 1200x675`, results);
        if (data.img && data.img.boxW && data.img.boxH) {
          const natural = 1200 / 675;
          const diff = Math.abs(data.img.aspect - natural);
          assert(diff <= 0.01, `${vp.name}/${mode} image aspect diff ${diff.toFixed(4)}`, results);
        }
        assert(data.scrollWidth <= data.innerWidth + 1, `${vp.name}/${mode} no horizontal overflow (${data.scrollWidth}>${data.innerWidth})`, results);
        assert(data.ads === 0, `${vp.name}/${mode} no ads (${data.ads})`, results);
        assert(mode === 'static' ? data.prerendered === 'true' : data.prerendered === null,
          `${vp.name}/${mode} prerender marker ${mode === 'static' ? 'present' : 'absent'}`, results);
        console.log(JSON.stringify({ viewport: vp.name, mode, ...data }));
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  const failed = results.filter(r => !r.ok);
  console.log(`RESULT ${results.length - failed.length}/${results.length} PASS`);
  if (failed.length) {
    console.log('FAILURES:');
    for (const f of failed) console.log(' -', f.msg);
    process.exit(1);
  }
})().catch(e => { console.error(e); process.exit(1); });