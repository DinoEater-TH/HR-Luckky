const fs = require("fs");
const p = "D:\\github\\random luckky\\src\\app\\page.tsx";
const lines = fs.readFileSync(p, "utf8").split("\n");
const start = lines.findIndex((l) => l.includes("{me.devLogin ? ("));
if (start < 0) throw new Error("start not found");
let end = -1;
for (let i = start; i < lines.length; i++) {
  if (lines[i].trim().endsWith(") : null}")) { end = i; break; }
}
if (end < 0) throw new Error("end not found");
console.log("start=" + start + " end=" + end);
console.log(JSON.stringify(lines.slice(start, end + 1).slice(0, 3)));
console.log(JSON.stringify(lines.slice(end - 2, end + 1)));
lines.splice(start, end - start + 1);
fs.writeFileSync(p, lines.join("\n"));
console.log("REMOVED OK");
