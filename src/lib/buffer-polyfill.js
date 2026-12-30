import { Buffer } from 'buffer';

// @xwordly/xword-parser's browser build references Node's global `Buffer`
// as a free variable (it never imports it), which does not exist in the
// browser. Expose the `buffer` polyfill as the global so the parser's
// `Buffer.from(...)` calls and `instanceof Buffer` checks resolve to this
// same class.
//
// This module must be imported before anything that loads the parser
// (see main.jsx), so the global is in place before any parse runs.
if (typeof window !== 'undefined') {
  window.Buffer = Buffer;
}
