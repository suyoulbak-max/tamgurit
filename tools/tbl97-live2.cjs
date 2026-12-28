const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [n, vp] of [["desktop", { width: 1280, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    await p.setViewportSize(vp);
    await p.goto("http://plus-literacy.co.kr/posts/inquiry-report-student-record-allocation-plan.html?v=1798444483", { waitUntil: "networkidle" });
    console.log(n, await p.evaluate(() => [...document.querySelectorAll("table.guide-table")].map((t) => {
      const th = t.querySelector("th"), td = t.querySelector("td");
      const cs = th ? getComputedStyle(th) : null, cd = td ? getComputedStyle(td) : null;
      return { rows: t.rows.length, cols: t.rows[0]?.cells.length, thBorder: cs?.borderTopWidth, tdBorder: cd?.borderTopWidth, thPad: cs?.padding, scrollW: t.scrollWidth, clientW: t.clientWidth };
    })));
  }
  await b.close();
})();