120 40
[[subtle| ↑ 26 lines above · PgUp]]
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

 [[needs|●]] [[bold|Ask]] 3 questions

 [[needs|✻ Waiting for your answer (asked 22:44)]]

%rule accent
 [[accent+bold|shop-helper asks 3 questions]] >> [[dim|Expires in 23h]] 
 [[dim|←]]  [[done| ■ Question 1 ]] [[text+on-select| □ Question 2 ]] [[dim| □ Question 3 ]] [[dim| Send ]] [[dim|→]]

 [[bold|Where should the discount show first?]]
   1. Cart page
      [[dim|Under the item list.]]
   2. Checkout
      [[dim|Above the total.]]
   3. Receipt mail
      [[dim|As its own line.]]
   4. Something else
%rule accent
 [[dim|1 of 3 answered · nothing is sent yet · 1-4 or ↑/↓ to choose · Tab for the next question · Esc for later]]

[[dim|~/storefront (main) · shop-helper]]
[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]
