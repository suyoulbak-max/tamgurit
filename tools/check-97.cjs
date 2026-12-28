const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const base = "http://127.0.0.1:8124/posts/inquiry-report-student-record-allocation-plan.html";
  const results = {};
  for (const [name, vp] of [["desktop", { width: 1280, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    await page.setViewportSize(vp);
    await page.goto(base, { waitUntil: "networkidle" });
    results[name] = await page.evaluate(() => {
      const img = document.querySelector("article .article-figure img, article img");
      const r = img ? img.getBoundingClientRect() : null;
      return {
        title: document.title,
        h1: document.querySelector("h1")?.textContent?.slice(0, 40),
        h2: document.querySelectorAll("h2").length,
        tables: document.querySelectorAll("table").length,
        img: img ? { natural: [img.naturalWidth, img.naturalHeight], rect: r ? [Math.round(r.width), Math.round(r.height)] : null } : null,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ads: document.querySelectorAll(".adsense, [class*='ads']").length,
        related: [...document.querySelectorAll("article a[href*='.html']")].length
      };
    });
  }
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})();