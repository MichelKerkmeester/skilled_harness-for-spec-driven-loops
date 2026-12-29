120 40
[[subtle| ↑ 39 lines above · PgUp]]
 [[error|●]] [[bold|Run]] [[accent|./scripts/test.sh]] >> [[dim|2s]] 
   [[rule|└]] [[error|Exit 1]] [[dim|(8 lines) (Ctrl+O to toggle)]]
     [[dim|> storefront@2.4.0 test]]
     [[dim|> vitest run]]
     [[dim| ✓ tests/cart.test.ts (12 tests) 38ms]]
     [[error| ✗ tests/discount.test.ts (9 tests)]]
     [[error|   × counts one code once]]
     [[dim| Test Files  ]][[error|1 failed]][[dim| | 5 passed (6)]]
     [[dim|      Tests  ]][[error|1 failed]][[dim| | 65 passed (66)]]
     [[dim|Took 1.5s]]

 [[done|●]] [[bold|Edit]] [[accent|src/cart/discount.ts]]
   [[rule|└]] [[added|+3]] [[removed|-1]] [[dim|at line 6 (Ctrl+O to toggle)]]

 [[done|●]] [[bold|Run]] [[accent|./scripts/test.sh]] >> [[dim|2s]] 
   [[rule|└]] [[dim|Done (8 lines) (Ctrl+O to toggle)]]
     [[dim|> storefront@2.4.0 test]]
     [[dim|> vitest run]]
     [[dim| ✓ tests/cart.test.ts (12 tests) 38ms]]
     [[dim| ✓ tests/discount.test.ts (9 tests) 21ms]]
     [[dim|]]
     [[dim| Test Files  6 passed (6)]]
     [[dim|      Tests  66 passed (66)]]
     [[dim|Took 1.9s]]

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
