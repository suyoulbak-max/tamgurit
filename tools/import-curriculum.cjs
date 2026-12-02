#!/usr/bin/env node
// Turn the 2022 revised curriculum achievement standards (verbatim extract of 교육부 고시 제2022-33호, high school only)
// into data/curriculum-2022-hs.json, which tools/build-static.cjs reads for the 선택과목 바로보기 page.
// Source extract: https://github.com/neohum/k12-curriculum-taxonomy (data/kr-2022/standards.json, sources.json).
// Usage: node tools/import-curriculum.cjs <standards.json> <sources.json> <source commit sha>
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const [standardsFile, sourcesFile, commit] = process.argv.slice(2);
if (!standardsFile || !sourcesFile || !/^[0-9a-f]{40}$/.test(commit || "")) throw new Error("usage: node tools/import-curriculum.cjs <standards.json> <sources.json> <40-char commit sha>");

const ctx = { window: { SiteData: {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "data/curriculum-course-types.js"), "utf8"), ctx);
const table = ctx.window.SiteData.curriculumCourseTypes;
// Spacing and middle dots differ between the 총론 table and the standards files (e.g. "시창 · 청음" / "시창·청음").
const norm = (name) => name.replace(/[\s⋅·]/g, "");
// 음악·미술·연극 form one 교과(군), 예술, in 총론 표 5.
const GROUP_LABEL = { "음악": "예술", "미술": "예술", "연극": "예술" };
const typeOf = new Map();
for (const [group, types] of Object.entries(table)) for (const [type, names] of Object.entries(types)) for (const name of names) {
  if (typeOf.has(norm(name))) throw new Error("course listed twice in curriculum-course-types.js: " + name);
  typeOf.set(norm(name), { group: GROUP_LABEL[group] || group, type });
}

// 한컴 수식 script left in 17 standards: show a plain reading form instead of the raw script.
function plainEquation(text) {
  // The closing "}}" may follow the script's own "}" ("{cx+d}}}"), so end at the last brace of the run.
  return text.replace(/\{\{EQ:(.*?)\}\}(?!\})/g, (match, script) => {
    let out = script.replace(/`/g, " ").replace(/\b(SMALLSUM|SUM|sum)\b/g, "Σ").replace(/\b(TIMES|times)\b/g, "×");
    for (let i = 0; i < 3; i++) out = out.replace(/sqrt\s*\{([^{}]*)\}/g, "√($1)").replace(/\{([^{}]*)\}\s*over\s*\{([^{}]*)\}/g, "($1)/($2)");
    return out.replace(/\b(LEFT|RIGHT)\b/g, "").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
  });
}

const raw = JSON.parse(fs.readFileSync(standardsFile, "utf8"));
const sources = JSON.parse(fs.readFileSync(sourcesFile, "utf8"));
const pdfOf = {};
for (const book of sources.books) {
  const pdf = book.files.find((file) => file.format === "pdf");
  if (pdf) pdfOf[book.book] = pdf.url;
}

const courses = new Map();
for (const item of raw.standards) {
  if (item.schoolLevel !== "HS") continue;
  const info = typeOf.get(norm(item.course));
  if (!info) throw new Error("course missing from data/curriculum-course-types.js: " + item.course + " (" + item.subject + ")");
  if (!courses.has(item.course)) courses.set(item.course, { name: item.course, group: info.group, type: info.type, book: item.source.book, domains: [] });
  const course = courses.get(item.course);
  const domainName = item.domain || "성취기준";
  let domain = course.domains.find((entry) => entry.name === domainName);
  if (!domain) course.domains.push(domain = { name: domainName, standards: [] });
  domain.standards.push({ code: item.code, text: plainEquation(item.text), page: item.source.page });
}

const missing = [...typeOf.keys()].filter((key) => ![...courses.keys()].some((name) => norm(name) === key));
const out = {
  source: {
    notice: raw.source.notice + " 「초·중등학교 교육과정」",
    noticeDate: raw.source.noticeDate,
    extract: "https://github.com/neohum/k12-curriculum-taxonomy/tree/" + commit + "/data/kr-2022",
    extractNote: "고시 원문(HWP)에서 성취기준 코드와 문장을 그대로 뽑은 공개 데이터. 쪽 번호는 별책 PDF 파일의 실제 쪽 순서이며 인쇄 쪽과 다를 수 있음.",
    courseTypes: "국가교육위원회 고시 제2026-1호 일부개정 포함 총론 표 5(PDF 38~39쪽)·표 6(PDF 40쪽)",
    bookPdf: pdfOf,
    importedAt: new Date().toISOString().slice(0, 10)
  },
  courses: [...courses.values()]
};
fs.writeFileSync(path.join(ROOT, "data/curriculum-2022-hs.json"), JSON.stringify(out) + "\n");
const count = out.courses.reduce((sum, course) => sum + course.domains.reduce((n, domain) => n + domain.standards.length, 0), 0);
console.log(`courses ${out.courses.length}, standards ${count}` + (missing.length ? `; in type table but no standards: ${missing.join(", ")}` : ""));
