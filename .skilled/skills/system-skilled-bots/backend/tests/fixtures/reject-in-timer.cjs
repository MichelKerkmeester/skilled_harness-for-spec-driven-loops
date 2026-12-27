'use strict';
// Preloaded into a bots CLI process by a test: rejects a promise nobody awaits, outside main's promise.
setTimeout(() => {
  Promise.reject(new Error('rejected in a timer'));
}, 0);
