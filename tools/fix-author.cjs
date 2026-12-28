const fs = require("fs");
const f = "data/posts.js";
let s = fs.readFileSync(f, "utf8");
const oldS = '"authorName": "탐구가이드 편집팀"';
const newS = '"authorName": "탐구보고서 플러스 편집팀"';
const n = s.split(oldS).length - 1;
s = s.split(oldS).join(newS);
fs.writeFileSync(f, s);
console.log("replaced", n);