# Scripts

detect.js, record.js and dom-probe.js are vendored from unslop-anything.
The code is that of version 4.1.0 at commit cb36b17. Only issue numbers in
comments were removed. scan.cjs wraps the detector.

## Vendored files

Version 4.1.0, commit cb36b17. The MIT license text is in
THIRD-PARTY-NOTICES.md at the mode root. To update a vendored file, replace
the whole file with a full new release and remove the issue numbers from its
comments again.

## scan.cjs

Runs detect.js on the paths and flags you pass. It adds --json, carries
stdout and stderr through and exits with the detector's code. Each path
is resolved to its real path first.

Usage: node scan.cjs [--platform web|mobile|universal] <path...>
Exit codes: 0 no findings, 1 error or refused path, 2 findings.

It exits 1 with a message and runs nothing when no path is given. It
refuses the same way when a path lies inside a folder named
sk-design-chart, sk-design-diagram or sk-design-loop-artifact, because
those folders follow their own guides.

## detect.js

The detector. It reads web, React Native, Swift, Kotlin and Android XML
source and reports generic design signs. Run it through scan.cjs.

Usage: node detect.js [--json] [--platform <name>] <path...>
Exit codes: 0 clean, 1 error, 2 findings.

## record.js

Writes down what a project is wired to before an edit: links, form
fields, event handlers, test ids, ids, routes and files. The record
lands in .unslop-anything/wiring.json, or where --file <path> points.

Usage: node record.js <path...> to record. Add --check <path...> to check.
Exit codes: 0 recorded or all kept, 1 error, 2 something missing.

## dom-probe.js

Measures a rendered page in one pass and returns one JSON object with
control names, pointer targets, contrast, clipped text and horizontal
overflow. It only reads and never alters the page. It has no exit codes.

Run it through Playwright in a Linux container. Install the browser
first, then load a page and add the probe as a script tag:

    npm install playwright
    npx playwright install --with-deps chromium

```js
const { chromium } = require("playwright")
async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto("http://localhost:3000")
  await page.addScriptTag({ path: "scripts/dom-probe.js" })
  const result = await page.evaluate(() => window.unslopProbe({ vocab: [] }))
  console.log(JSON.stringify(result, null, 2))
  await browser.close()
}
main()
```
Wait for entrance animations to finish before you measure. Without a browser the report says "not checked".
