'use strict';
// Preloaded into a bots CLI process by a test: throws from a timer callback, outside main's promise.
setTimeout(() => {
  throw new Error('thrown in a timer\nsecond line');
}, 0);
