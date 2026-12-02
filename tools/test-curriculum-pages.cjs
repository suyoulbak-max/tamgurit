#!/usr/bin/env node
// Checks the curriculum data, the 선택과목 바로보기 page, and the 2026 기준 block on the 세특으로 연결하기 course page.
// Run after tools/build-static.cjs.
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const data = JSON.parse(read("data/curriculum-2022-hs.json"));
const ctx = { window: { SiteData: {} } };
vm.createContext(ctx);
vm.runInContext(read("data/curriculum-course-types.js"), ctx);
const norm = (name) => name.replace(/[\s⋅·]/g, "");
const listed = new Set();
for (const types of Object.values(ctx.window.SiteData.curriculumCourseTypes)) for (const names of Object.values(types)) for (const name of names) listed.add(norm(name));

const TYPES = ["공통과목", "일반선택", "진로선택", "융합선택"];
let standards = 0;
for (const course of data.courses) {
  assert(TYPES.includes(course.type), "unknown type for " + course.name);
  assert(listed.has(norm(course.name)), "course not in type table: " + course.name);
  assert(course.domains.length > 0, "no units: " + course.name);
  for (const domain of course.domains) {
    assert(domain.standards.length > 0, "empty unit " + domain.name + " in " + course.name);
    for (const item of domain.standards) {
      standards++;
      assert(/^\[1[02][^\]]+\]$/.test(item.code), "bad code " + item.code);
      assert(!/\{\{EQ|\bover\b|\bsqrt\b|[{}]/.test(item.text), "equation markup left in " + item.code);
      assert(Number.isInteger(item.page) && item.page > 0, "bad page for " + item.code);
    }
  }
}
assert.strictEqual(listed.size, data.courses.length, "type table and data disagree on course count");

const files = fs.readdirSync(path.join(ROOT, "assets/curriculum")).filter((name) => name.endsWith(".js"));
assert.strictEqual(files.length, data.courses.length, "one script file per course expected");
for (const name of files) assert(/^window\.SUBJECT_PICKER_LOADED\(\d+,\{/.test(read("assets/curriculum/" + name)), "bad course script " + name);
const picker = read("subjects/index.html");
for (const course of data.courses) assert(picker.includes(">" + course.name.replace(/&/g, "&amp;") + "<"), "course missing from static list: " + course.name);

const course = read("classes/student-record-connection.html");
assert(course.includes('id="record-guide"'), "merged 2026 기준 block missing from the course page");
assert.strictEqual((course.match(/class="record-guide-item"/g) || []).length, 8, "eight 기준 items expected");
for (const [, n] of course.matchAll(/href="#ref-(\d+)"/g)) assert(course.includes('id="ref-' + n + '"'), "citation target missing: ref-" + n);
assert(!fs.existsSync(path.join(ROOT, "guide")), "the separate guide page was merged and should not be generated");
// String-building slips (a stray "+ +", a missing field) surface as NaN/undefined text or a broken footer on every page.
const pages = ["index.html", "subjects/index.html", "classes/student-record-connection.html", "posts/research-report-first-time-writing-guide.html"];
for (const rel of pages) {
  const html = read(rel);
  assert(!/>[^<]*\b(NaN|undefined)\b[^<]*</.test(html), "NaN/undefined text in " + rel);
  assert.strictEqual((html.match(/<nav class="footer-column"/g) || []).length, 3, "footer should have three columns in " + rel);
  assert.strictEqual((html.match(/<nav[\s>]/g) || []).length, (html.match(/<\/nav>/g) || []).length, "unclosed nav in " + rel);
}
console.log(`Curriculum pages PASS: ${data.courses.length} courses, ${standards} standards, merged 기준 block on the course page`);
