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

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // PW_CHANNEL=msedge|chrome uses an installed browser when Playwright's own build is missing.
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  let made = 0;
  for (const { dir, kind, item, brand } of items) {
    const file = path.join(OUT, dir + "-" + item.slug + ".png");
    if (!force && fs.existsSync(file)) continue;
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${style}</style><div class="kind">${esc(kind)}</div><h1>${esc(item.title)}</h1><div class="brand"><img src="${logo}" alt="">${esc(brand || config.name)}</div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file });
    made++;
  }
  await browser.close();
  console.log(`og images: ${made} rendered, ${items.length} total`);
})().catch((error) => { console.error(error); process.exit(1); });
