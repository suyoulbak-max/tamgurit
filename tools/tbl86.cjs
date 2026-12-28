const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  const r = await p.goto("https://plus-literacy.co.kr/posts/grade-1-osmosis-nursing-blood-electrolytes.html?v=" + Date.now(), { waitUntil: "networkidle" });
  console.log("status", r.status());
  console.log(await p.evaluate(() => ({ tables: document.querySelectorAll("table").length, guide: document.querySelectorAll("table.guide-table").length, first: document.querySelector("table")?.outerHTML.slice(0, 120) })));
  await b.close();
})();
