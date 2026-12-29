80 24
[[subtle| ↑ 20 lines above · PgUp]]
   [[rule|│]] [[added|▌]][[added+on-add_gutter| 6+ ]][[rule|│]] [[on-add_row|  ]][[keyword+on-add_row|const]][[on-add_row| seen = ]][[keyword+on-add_row|new]][[on-add_row| Set<string>();]][[on-add_row|<fill>]]
   [[rule|│]] [[dim|  7  ]][[rule|│]] [[dim|  for (const discount of discounts) {]]
   [[rule|│]] [[removed|▌]][[removed+on-del_gutter| 7- ]][[rule|│]] [[on-del_row|    ]][[keyword+on-del_row|if]][[on-del_row| (discount.active) {]][[on-del_row|<fill>]]
   [[rule|│]] [[added|▌]][[added+on-add_gutter| 8+ ]][[rule|│]] [[on-add_row|    ]][[keyword+on-add_row|if]][[on-add_row| (discount.active]][[on-add_word| && !seen.has(discount.code)]][[on-add_row|) {]][[on-add_row|<fill>]]
   [[rule|│]] [[added|▌]][[added+on-add_gutter| 9+ ]][[rule|│]] [[on-add_row|      seen.add(discount.code);]][[on-add_row|<fill>]]
   [[rule|│]] [[dim| 10  ]][[rule|│]] [[dim|      total = total - total * discount.rate;]]
   [[rule|│]] [[dim| 11  ]][[rule|│]] [[dim|    }]]
   [[rule|│]] [[dim| 12  ]][[rule|│]] [[dim|  }]]
   [[rule|│ ──────────────────────────────────────────────────────────────────────────]]
   [[rule|└]] [[added|+3]] [[removed|-1]] [[dim|· 1 place]]

 [[error|●]] [[bold|Run]] [[accent|npm run lint]] >> [[dim|4s]] 
   [[rule|└]] [[error|Exit 1]] [[dim|(2 lines) (Ctrl+O to toggle)]]
     [[dim|src/cart/checkout.ts]]
     [[dim|  5:9  error  'retries' is assigned but never used]]

 [[error|✻ Turn failed after 21s]] [[dim|(8 steps · 22:42) · /ask why for the reason]]

%rule accent
 [[dim|❯]] [[on-text| ]]
%rule accent
[[dim|~/storefront (main) · shop-helper]]
[[dim|↑55k ↓102 · $0.02]] >> [[dim|deepseek-v4.1-flash · high]]
