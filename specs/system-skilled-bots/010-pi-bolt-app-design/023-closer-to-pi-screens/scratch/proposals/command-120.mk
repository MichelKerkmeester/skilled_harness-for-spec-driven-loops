120 40

%band band| [[dim|❯]] The cart total is wrong when a code is entered twice. Find out why and fix it.

 [[dim|∴ Thinking: The total is wrong only when a code is entered twice. I will read how the discounts are applied.]]

 [[done|●]] [[bold|Read]] [[accent|src/cart/discount.ts]]
   [[rule|└]] [[dim|Done (6 lines) (Ctrl+O to toggle)]]

 [[done|●]] [[bold|Edit]] [[accent|src/cart/discount.ts]]
   [[rule|└]] [[added|+3]] [[removed|-1]] [[dim|at line 6 (Ctrl+O to toggle)]]

 [[done|●]] [[bold|Run]] [[accent|./scripts/test.sh]] >> [[dim|2s]] 
   [[rule|└]] [[dim|Done (8 lines) (Ctrl+O to toggle)]]

 [[text|●]] A code now counts once, even when it is entered twice.

   [[accent|◉]] [[bold|Changed:]] [[accent|src/cart/discount.ts]] keeps a set of the codes it has used.
   [[accent|◉]] [[bold|Checked:]] all 66 tests pass.

   The checkout still calculates the total two times. That is slow, not wrong, so I left it alone.

 [[dim|✻ Turn took 1m (5 steps · 22:27)]]

%band band| [[dim|❯]] Run the whole suite again.

 [[dim|∴ Thinking: The change touches every price, so the whole suite has to run.]]

 [[working|●]] [[bold|Run]] [[accent|./scripts/test.sh 3]] >> [[dim|5 lines · 15s]] 





 [[working|✶ Running ./scripts/test.sh 3…]] [[dim|(36s · ↓ 52 tokens · 2 steps · Ctrl+T shows them)]]

%rule accent
 [[dim|❯]] [[on-text| ]]
%rule accent
[[dim|~/storefront (main) · shop-helper]]
[[dim|↑18k ↓52 · $0.01]] >> [[dim|deepseek-v4.1-flash · high]]
