#!/usr/bin/env node
// Render a 1200x630 share card per published post/column into assets/og/.
// Runs locally (needs Playwright); the PNGs are committed so the Pages build needs no browser.
// Existing cards are skipped; pass --force after a title change.
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "assets/og");
const force = process.argv.includes("--force");
const ctx = { window: { SiteData: {} } };
vm.createContext(ctx);
for (const file of ["site.config.js", "posts.js", "columns.js", "classes.js"]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, "data", file), "utf8"), ctx, { filename: file });
}
const { config, posts, columns, classes } = ctx.window.SiteData;
const esc = (value) => String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const font = (file) => "data:font/woff2;base64," + fs.readFileSync(path.join(ROOT, "assets/fonts", file)).toString("base64");
const logo = "data:image/svg+xml;base64," + fs.readFileSync(path.join(ROOT, "assets/icons/plus-literacy.svg")).toString("base64");
const style = `@font-face{font-family:SUIT;src:url(${font("SUIT-Variable.woff2")})}@font-face{font-family:Paperlogy;src:url(${font("Paperlogy-8ExtraBold.woff2")})}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#fbfaf7;font-family:SUIT,sans-serif;color:#182235;display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px;border-top:16px solid #20395f}
.kind{font-size:30px;font-weight:700;color:#12785f}h1{font-family:Paperlogy,SUIT,sans-serif;font-size:62px;line-height:1.3;word-break:keep-all;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.brand{display:flex;align-items:center;gap:16px;font-size:32px;font-weight:800;color:#20395f}.brand img{width:56px;height:56px}`;

const items = [
  ...posts.filter((item) => item.status === "published").map((item) => ({ dir: "posts", kind: "탐구 가이드", item })),
  ...columns.filter((item) => item.status === "published").map((item) => ({ dir: "columns", kind: "칼럼", item })),
  ...classes.map((item) => ({ dir: "classes", kind: "탐구 클래스", item })),
  // Default card for pages without their own (config.shareImage): site name, tagline and domain.
  { dir: "site", kind: config.tagline, item: { slug: "default", title: config.name }, brand: config.url.replace(/^https?:\/\//, "") }
];

// Site-wide share card (KakaoTalk/Facebook preview of the home and list pages): navy panel, the clay
// course icons and the site name set in the site fonts, so the Korean text stays exact. No counts in the
// image: it would go stale as posts are added.
function siteCard() {
  const icon = (name) => "data:image/webp;base64," + fs.readFileSync(path.join(ROOT, "assets/images/classes", name + ".webp")).toString("base64");
  const css = `@font-face{font-family:SUIT;src:url(${font("SUIT-Variable.woff2")})}@font-face{font-family:Paperlogy;src:url(${font("Paperlogy-8ExtraBold.woff2")})}
*{margin:0;box-sizing:border-box}body{position:relative;width:1200px;height:630px;overflow:hidden;font-family:SUIT,sans-serif;color:#fff;background:radial-gradient(circle at 82% 30%,rgba(127,214,185,.28),transparent 42%),linear-gradient(135deg,#20395f 0%,#172a47 100%);padding:70px 76px}
.brand{display:flex;align-items:center;gap:14px;font-size:28px;font-weight:800;color:#7fd6b9}.brand img{width:52px;height:52px;border-radius:12px;background:#fff;padding:4px}
h1{margin-top:58px;font-family:Paperlogy,SUIT,sans-serif;font-size:96px;line-height:1.1;letter-spacing:-1px}
.tag{margin-top:22px;font-size:34px;font-weight:700;color:rgba(255,255,255,.86)}
.chips{position:absolute;left:76px;bottom:64px;display:flex;gap:12px}.chips span{padding:10px 22px;border:2px solid rgba(255,255,255,.35);border-radius:999px;font-size:24px;font-weight:700}
.domain{position:absolute;right:76px;bottom:72px;font-size:26px;font-weight:700;color:rgba(255,255,255,.7)}
.art img{position:absolute;filter:drop-shadow(0 22px 28px rgba(0,0,0,.35))}.a{width:300px;right:96px;top:120px}.b{width:170px;right:20px;top:24px}.c{width:150px;right:330px;top:40px}`;
  return `<!doctype html><meta charset="utf-8"><style>${css}</style><div class="brand"><img src="${logo}" alt="">${esc(config.tagline)}</div>` +
    `<h1>${esc(config.name)}</h1><p class="tag">과목 선택부터 탐구보고서·세특·면접까지</p>` +
    `<div class="chips"><span>탐구 클래스</span><span>세특·면접</span><span>추천도서</span></div><p class="domain">${esc(config.url.replace(/^https?:\/\//, ""))}</p>` +
    `<div class="art"><img class="a" src="${icon("first-research-report")}" alt=""><img class="b" src="${icon("record-based-interview")}" alt=""><img class="c" src="${icon("student-record-connection")}" alt=""></div>`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // PW_CHANNEL=msedge|chrome uses an installed browser when Playwright's own build is missing.
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  let made = 0;
  for (const { dir, kind, item, brand } of items) {
    const file = path.join(OUT, dir + "-" + item.slug + ".png");
    if (!force && fs.existsSync(file)) continue;
    await page.setContent(dir === "site" ? siteCard() : `<!doctype html><meta charset="utf-8"><style>${style}</style><div class="kind">${esc(kind)}</div><h1>${esc(item.title)}</h1><div class="brand"><img src="${logo}" alt="">${esc(brand || config.name)}</div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file });
    made++;
  }
  await browser.close();
  console.log(`og images: ${made} rendered, ${items.length} total`);
})().catch((error) => { console.error(error); process.exit(1); });
