120 40
[[subtle| ↑ 22 lines above · PgUp]]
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
[[bold|Bots]] [[dim|(3)]] >> [[needs|? 1 needs you]] 
[[dim|type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question]]

> [[on-text| ]]

%band select|[[accent+bold|›]] [[needs|?]] [[accent+bold|shop-helper    ]][[needs|Needs you]][[dim| · How should two codes on one cart combine?]] >> [[dim|2m ago ]]
  [[working|●]] release-notes  [[working|Working]][[dim| · Run ./scripts/test.sh]] >> [[dim|for 41s ]]
  [[error|×]] price-watch    [[error|Run failed]][[dim| · Postcheck failed]] >> [[dim|4m ago ]]

%rule accent
[[dim|~/storefront (main) · shop-helper]]
[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]
