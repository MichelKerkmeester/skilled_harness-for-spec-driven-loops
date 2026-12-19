// Extracts the converter from the browser-first program and runs it on a markdown sample.
const fs = require("fs");
const [, , mdFile, srcFile] = process.argv;
const doc = fs.readFileSync(srcFile, "utf8");
const start = doc.indexOf("### Browser-first page write");
const block = doc.slice(doc.indexOf("```javascript", start) + 13, doc.indexOf("\n```", doc.indexOf("```javascript", start) + 13));
const body = block.slice(block.indexOf("  const esc ="), block.indexOf("  const html = toHtml(MD);"));
const MD = fs.readFileSync(mdFile, "utf8");
const STYLE = { grayNumbers: true, grayMarkAsDone: true };
const fn = new Function("MD", "STYLE", body + "\n  return toHtml(MD);");
console.log(fn(MD, STYLE));
