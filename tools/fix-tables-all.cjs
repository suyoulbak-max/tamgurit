const fs = require("fs");
const f = "data/posts.js";
let s = fs.readFileSync(f, "utf8");
const q = String.fromCharCode(92, 34); // \" inside the JS string
const before = (s.match(/<table>/g) || []).length;
s = s.replace(/<table>/g, "<table class=" + q + "guide-table" + q + ">");
fs.writeFileSync(f, s);
console.log("bare tables:", before, "->", (s.match(new RegExp("class=" + q + "guide-table" + q, "g")) || []).length);