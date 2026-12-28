const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const v = Date.now();
  for (const slug of ["grade-1-osmosis-nursing-blood-electrolytes", "grade-1-culture-global-influence-scope", "inquiry-report-student-record-allocation-plan"]) {
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("https://plus-literacy.co.kr/posts/" + slug + ".html?v=" + v, { waitUntil: "networkidle" });
    console.log(slug, await p.evaluate(() => [...document.querySelectorAll("table.guide-table")].map((t) => {
      const th = t.querySelector("th"), td = t.querySelector("td");
      return { rows: t.rows.length, thBorder: getComputedStyle(th).borderTopWidth, tdBorder: getComputedStyle(td).borderTopWidth };
    })));
  }
  await b.close();
})();