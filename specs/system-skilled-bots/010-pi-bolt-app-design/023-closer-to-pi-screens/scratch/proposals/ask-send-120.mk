120 40
[[subtle| ↑ 18 lines above · PgUp]]
   [[rule|│]] [[dim|  7  ]][[rule|│]] [[dim|  for (const discount of discounts) {]]
   [[rule|│]] [[removed|▌]][[removed+on-del_gutter| 7- ]][[rule|│]] [[on-del_row|    ]][[keyword+on-del_row|if]][[on-del_row| (discount.active) {]][[on-del_row|<fill>]]
   [[rule|│]] [[added|▌]][[added+on-add_gutter| 8+ ]][[rule|│]] [[on-add_row|    ]][[keyword+on-add_row|if]][[on-add_row| (discount.active]][[on-add_word| && !seen.has(discount.code)]][[on-add_row|) {]][[on-add_row|<fill>]]
   [[rule|│]] [[added|▌]][[added+on-add_gutter| 9+ ]][[rule|│]] [[on-add_row|      seen.add(discount.code);]][[on-add_row|<fill>]]
   [[rule|│]] [[dim| 10  ]][[rule|│]] [[dim|      total = total - total * discount.rate;]]
   [[rule|│]] [[dim| 11  ]][[rule|│]] [[dim|    }]]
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
%band select| [[accent+bold|❯ 1. Best code wins]]
%band select|      [[dim|Only the code that saves the customer most is applied.]]
%band select|      [[bold|Enter to send]]   [[dim|Esc to change]]
%rule accent
[[dim|~/storefront (main) · shop-helper]]
[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]
