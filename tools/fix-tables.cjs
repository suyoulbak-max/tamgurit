const fs = require("fs");
const f = "data/posts.js";
let s = fs.readFileSync(f, "utf8");
const start = s.indexOf("\"id\": 97");
const end = s.indexOf("\"id\": 98");
const seg = end > start ? s.slice(start, end) : s.slice(start);
const q = String.fromCharCode(92, 34); // backslash + quote, as needed inside the JS string
const before = (seg.match(/<table>/g) || []).length;
const fixed = seg.replace(/<table>/g, "<table class=" + q + "guide-table" + q + ">");
s = s.slice(0, start) + fixed + (end > start ? s.slice(end) : "");
fs.writeFileSync(f, s);
console.log("post 97 tables:", before, "->", (fixed.match(new RegExp("class=" + q + "guide-table" + q, "g")) || []).length);