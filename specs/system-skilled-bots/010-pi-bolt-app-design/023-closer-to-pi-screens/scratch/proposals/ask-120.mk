120 40
[[subtle| ↑ 24 lines above · PgUp]]
   [[rule|│]] [[dim| 12  ]][[rule|│]] [[dim|  }]]
   [[rule|│ ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────]]
   [[rule|└]] [[added|+3]] [[removed|-1]] [[dim|· 1 place]]

 [[done|●]] [[bold|Run]] [[accent|./scripts/test.sh]] >> [[dim|2s]] 
   [[rule|└]] [[dim|Done (8 lines) (Ctrl+O to toggle)]]

 ● A code now counts once, even when it is entered twice.

   [[accent|◉]] [[bold|Changed:]] [[accent|src/cart/discount.ts]] keeps a set of the codes it has used.
   [[accent|◉]] [[bold|Checked:]] all 66 tests pass.

   The checkout still calculates the total two times. That is slow, not wrong, so I left it alone.

 [[dim|✻ Turn took 21s (8 steps · 22:42)]]

%band band| [[dim|❯]] Ask me how two codes should combine.

 ● Two codes on one cart can be handled in more than one way, so I need your choice.

 [[needs|●]] [[bold|Ask]] 1 question

 [[needs|✻ Waiting for your answer (asked 22:44)]]

%rule accent
 [[accent+bold|shop-helper asks]] >> [[dim|Expires in 23h]] 
 [[bold|How should two codes on one cart combine?]]
   1. Best code wins
      [[dim|Only the code that saves the customer most is applied.]]
   2. Add them up
      [[dim|Every code counts once, on the full price.]]
   3. Refuse the second
      [[dim|The cart keeps the first code and says why.]]
   4. Something else
%rule accent
 [[dim|Nothing is chosen yet · 1-4 or ↑/↓ to choose · Esc for later]]

[[dim|~/storefront (main) · shop-helper]]
[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]
