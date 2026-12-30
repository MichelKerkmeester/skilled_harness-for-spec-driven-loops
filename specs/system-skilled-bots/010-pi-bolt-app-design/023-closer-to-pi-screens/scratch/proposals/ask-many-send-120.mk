120 40
[[subtle| ↑ 29 lines above · PgUp]]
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
 [[dim|←]]  [[done| ■ Question 1 ]] [[done| ■ Question 2 ]] [[done| ■ Question 3 ]] [[text+on-select| ✓ Send ]] [[dim|→]]

 [[bold|How should two codes on one cart combine?]]
   [[accent+bold|1. Best code wins]]
      [[dim|Only the code that saves the customer most is applied.]]

 [[bold|Where should the discount show first?]]
   [[accent+bold|2. Checkout]]
      [[dim|Above the total.]]

 [[bold|Which line should the customer read?]]
   [[accent+bold|1. Short]]
      [[dim|One line, no code.]]

%band select|   [[bold|Enter to send]]   [[dim|Esc to change]]
%rule accent
[[dim|~/storefront (main) · shop-helper]]
[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]
