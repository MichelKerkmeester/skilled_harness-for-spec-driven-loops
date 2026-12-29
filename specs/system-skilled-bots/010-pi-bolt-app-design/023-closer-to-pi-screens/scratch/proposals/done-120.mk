120 40
[[subtle| ↑ 6 lines above · PgUp]]
   [[dim|applied before I touch the checkout.]]

 [[done|●]] Read 2 files, ran 1 shell command [[dim|(Ctrl+O to toggle)]]

 [[dim|∴ Thinking: applyDiscounts walks the whole list and never asks whether a code was already used.]]

 ● The loop applies every entry in the list, so the same code counts twice. I will count each code once.

 [[done|●]] [[bold|Edit]] [[accent|src/cart/discount.ts]]
   [[rule|├]] [[added|+3]] [[removed|-1]] [[dim|at line 6]]
   [[rule|│ ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────]]
   [[rule|│]] [[added|▌]][[added+on-add_gutter| 6+ ]][[rule|│]] [[on-add_row|  ]][[keyword+on-add_row|const]][[on-add_row| seen = ]][[keyword+on-add_row|new]][[on-add_row| Set<string>();]][[on-add_row|<fill>]]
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

%fill
%rule accent
 [[dim|❯]] [[on-text| ]]
%rule accent
[[dim|~/storefront (main) · shop-helper]]
[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]
