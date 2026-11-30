#!/usr/bin/env node
// Look up each book in data/books.js with the Kakao Book Search API and cache cover/ISBN/link
// in data/books.meta.json. Runs locally; the Pages build only reads the cache, so no key is deployed.
// (Naver's book endpoints answer SE05 "존재하지 않는 검색 api" even for keys whose blog/news search works.)
// Usage: put KAKAO_REST_API_KEY=... in the repo's .env (gitignored), or set it in the shell; then node tools/fetch-books.cjs [--force]
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const CACHE = path.join(ROOT, "data/books.meta.json");
// Load KEY=value lines from .env; a variable already set in the shell wins.
const envFile = path.join(ROOT, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}
const key = process.env.KAKAO_REST_API_KEY;
if (!key) throw new Error("KAKAO_REST_API_KEY is required.");
const force = process.argv.includes("--force");

const ctx = { window: { SiteData: {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "data/books.js"), "utf8"), ctx, { filename: "books.js" });
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
const plain = (value) => String(value || "").replace(/\s+/g, "");

async function search(book) {
  const target = book.isbn ? "isbn" : "title";
  const url = "https://dapi.kakao.com/v3/search/book?size=50&target=" + target + "&query=" + encodeURIComponent(book.isbn || book.title);
  const response = await fetch(url, { headers: { Authorization: "KakaoAK " + key } });
  if (!response.ok) throw new Error(`Kakao API ${response.status} for ${book.title}: ${await response.text()}`);
  const items = (await response.json()).documents || [];
  // The same title exists in several editions; the post names one, so match ISBN or publisher, never take the first hit.
  return items.find((item) => book.isbn && String(item.isbn).includes(book.isbn)) ||
    items.find((item) => plain(item.publisher).includes(plain(book.publisher)) && (!book.year || String(item.datetime).startsWith(book.year))) ||
    items.find((item) => plain(item.publisher).includes(plain(book.publisher)));
}

(async () => {
  const missing = [];
  for (const book of ctx.window.SiteData.books) {
    if (!force && cache[book.title]?.image?.trim()) continue;
    const item = await search(book);
    if (!item) { missing.push(book.title); continue; }
    cache[book.title] = { isbn: String(item.isbn).split(" ").pop(), image: item.thumbnail, link: item.url, pubdate: String(item.datetime).slice(0, 10) };
  }
  fs.writeFileSync(CACHE, JSON.stringify(cache, null, 2) + "\n");
  console.log(`books cached: ${Object.keys(cache).length}` + (missing.length ? `; no matching edition: ${missing.join(", ")}` : ""));
})().catch((error) => { console.error(error.message); process.exit(1); });
