const C=".skilled/skills/sk-code/sk-code-review/scripts/";
const report=(x,n)=>{x=x.trimEnd()+"\n";for(const c of ["check-review-final-line.js","check-review-findings.js"]){const r=run(["node",C+c],x);must(r.s===0,n+" "+c+" "+r.o)}const q=(x.split(/^## Findings$/m)[1]||"").split(/^## /m)[0];must(/^(\d+\. \S|### \d+ \[P[012]\] \S)/m.test(q)&&/^ *- Case: \S/m.test(q),n+" has no finding")};
