120 40

%band band| [[dim|❯]] The cart total is wrong when a code is entered twice. Find out why and fix it.

 [[dim|∴ Thinking: Four lookups first, then the suite, so the answer rests on what the code really does.]]

 [[error|●]] Read 2 files, searched for 2 patterns, ran 1 shell command · [[error|1 failed]] [[dim|(Ctrl+O to toggle)]]

 [[done|●]] [[bold|Edit]] [[accent|src/cart/discount.ts]]
   [[rule|└]] [[added|+3]] [[removed|-1]] [[dim|at line 6 (Ctrl+O to toggle)]]

 [[done|●]] [[bold|Run]] [[accent|./scripts/test.sh]] >> [[dim|2s]] 
   [[rule|└]] [[dim|Done (8 lines) (Ctrl+O to toggle)]]

 [[text|●]] A code now counts once, even when it is entered twice.

   [[accent|◉]] [[bold|Changed:]] [[accent|src/cart/discount.ts]] keeps a set of the codes it has used.
   [[accent|◉]] [[bold|Checked:]] all 66 tests pass.

   The checkout still calculates the total two times. That is slow, not wrong, so I left it alone.

 [[dim|✻ Turn took 21s (9 steps · 22:42)]]














%rule accent
 [[dim|❯]] [[on-text| ]]
%rule accent
[[dim|~/storefront (main) · shop-helper]]
[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]
