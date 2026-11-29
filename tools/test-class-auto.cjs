#!/usr/bin/env node
// Checks tools/class-auto.cjs against the hand-made course assignment in data/classes.js:
// every rule must return an existing course, and agreement with the manual choice must stay high.
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const assert = require("assert");
const { autoClassFor } = require("./class-auto.cjs");

const ROOT = path.resolve(__dirname, "..");
const ctx = { window: { SiteData: {} } };
vm.createContext(ctx);
for (const file of ["posts.js", "classes.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "data", file), "utf8"), ctx, { filename: file });
const { posts, classes } = ctx.window.SiteData;
const courseSlugs = new Set(classes.map((course) => course.slug));
const listed = posts.filter((post) => post.status === "published" && classes.some((course) => course.lessons.includes(post.slug)));

let agree = 0;
for (const post of listed) {
  const auto = autoClassFor(post);
  assert(courseSlugs.has(auto), `${post.slug}: auto class ${auto} is not a course`);
  if (classes.find((course) => course.lessons.includes(post.slug)).slug === auto) agree++;
}
const rate = agree / listed.length;
assert(rate >= 0.9, `auto class agreement dropped to ${agree}/${listed.length}`);

// Fixed cases for each rule.
const cases = [
  [{ title: "고2 화학 독서 탐구: 추천 도서 3선", categorySlugs: ["subject-guide"] }, "reading-inquiry"],
  [{ title: "2029 대입 대학별 반영과목 확인", categorySlugs: ["credit-system"] }, "credit-system-course-selection"],
  [{ title: "면접에서 탐구 동기 설명하기", categorySlugs: ["grade-guide"] }, "record-based-interview"],
  [{ title: "세특 기록 사실 메모 정리법", categorySlugs: ["student-record"] }, "student-record-connection"],
  [{ title: "효소 반응 속도 탐구", subject: "생명과학", categorySlugs: ["subject-guide"] }, "bio-health-inquiry"],
  [{ title: "머신러닝 분류 모델 비교", subject: "정보", categorySlugs: ["track-guide"] }, "engineering-ai-data-inquiry"],
  [{ title: "지역 경제 정책 비교 탐구", subject: "사회", categorySlugs: ["topic-examples"] }, "humanities-social-inquiry"],
  [{ title: "진자 주기 측정 탐구", subject: "물리학", categorySlugs: ["subject-guide"] }, "science-math-inquiry"],
  [{ title: "탐구보고서 시작하기", subject: "전 과목", categorySlugs: ["grade-guide"] }, "first-research-report"]
];
for (const [post, expected] of cases) assert.strictEqual(autoClassFor(post), expected, post.title);

console.log(`Class auto-assignment PASS: ${agree}/${listed.length} agree with manual courses, ${cases.length} rule cases`);
