/**
 * Example 02: WebAssembly.Memory basics (runs in Node or a browser console).
 *
 * Facts from MDN WebAssembly.Memory
 * (https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory):
 *  - Memory is a resizable ArrayBuffer of raw bytes; grow() adds 64 KiB pages and
 *    "Detaches the previous buffer".
 *  - Wasm memory is always little-endian, so use DataView for multi-byte values.
 * Why it matters for OpenCV.js: cv.Mat pixels live in the Emscripten heap (cv.HEAPU8). A typed-array
 * view such as mat.data can become stale when the heap grows, so copy the data out right away.
 *
 * Run:  node 02-memory-grow.js
 */
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };

const memory = new WebAssembly.Memory({ initial: 1, maximum: 4 }); // 1 page = 64 KiB
const view = new Uint8Array(memory.buffer);
view[0] = 42;
assert(memory.buffer.byteLength === 65536, 'one page is 64 KiB');

const oldBuffer = memory.buffer;
const previousPages = memory.grow(1); // returns the previous size in pages
assert(previousPages === 1, 'grow returns the old page count');
assert(memory.buffer.byteLength === 2 * 65536, 'two pages after grow');
assert(oldBuffer.byteLength === 0, 'the old ArrayBuffer is detached (length 0)');
assert(view.length === 0, 'typed arrays on the old buffer are now empty: re-create views after growth');
assert(new Uint8Array(memory.buffer)[0] === 42, 'the data itself is preserved');

const dv = new DataView(memory.buffer);
dv.setUint32(8, 0x11223344, true); // little-endian
assert(new Uint8Array(memory.buffer)[8] === 0x44, 'Wasm memory is little-endian');

let threw = false;
try { memory.grow(10); } catch (e) { threw = e instanceof RangeError; }
assert(threw, 'growing past `maximum` throws RangeError (the OpenCV.js heap max is 1024 MB)');
console.log('PASS 02-memory-grow');
