// ───────────────────────────────────────────────────────────────────
// MODULE: Board Button
// ───────────────────────────────────────────────────────────────────
'use strict';

// Every press target that is not a link. The type keeps a browser from reading it as a submit.
const button = (cls, onclick, ...kids) => h('button', { class: cls, type: 'button', onclick }, ...kids);
