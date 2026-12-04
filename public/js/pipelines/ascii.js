/**
 * ASCII-art pipeline (classic script; loaded by the worker with importScripts('pipelines/ascii.js')).
 * No DOM, no import/export. Attaches to self.Pipelines.ascii, and to module.exports in Node.
 *
 * Steps (what happens to the pixels):
 *  1. Transparent pixels are composited onto white, so they read as "light" (a space) instead of as
 *     the black that canvas usually stores under alpha 0.
 *  2. RGBA -> gray (luma).
 *  3. Shrink to columns x rows with INTER_AREA (block averages, so each character sees its whole cell).
 *     rows = min(max(1, round(columns * h/w * 0.5)), 400) because a monospace character is about twice
 *     as tall as wide; the 400-row cap (contract v1.2) keeps extreme aspect ratios from freezing the page.
 *  4. Brightness -> ramp "@%#*+=-:. " (dark -> light): ramp[floor(v / 256 * ramp.length)].
 *     `invert` reverses the ramp for light text on a dark background.
 *
 * Contract v1: ascii(cv, {data,width,height}, {columns 40..200 = 100, invert = false})
 *   -> { text, columns, rows }
 * Every Mat is deleted in `finally`; only plain data is returned.
 */
(function () {
  'use strict';

  const RAMP = '@%#*+=-:. '; // dark -> light
  const MAX_ROWS = 400; // contract v1.2

  function clampInt(v, lo, hi, dflt) {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
  }

  /** OpenCV.js throws plain numbers (pointers); turn them into readable Errors. */
  function toError(cv, e) {
    if (typeof e === 'number' && cv && typeof cv.exceptionFromPtr === 'function') {
      try { return new Error('OpenCV: ' + cv.exceptionFromPtr(e).msg); } catch (_) { /* fall through */ }
    }
    return e instanceof Error ? e : new Error(String(e));
  }

  /**
   * Turn a photo into ASCII text art.
   * @param {object} cv  Initialised OpenCV.js runtime.
   * @param {{data: Uint8ClampedArray|Uint8Array, width: number, height: number}} imageData RGBA input.
   * @param {{columns?: number, invert?: boolean}} [settings]
   * @returns {{text: string, columns: number, rows: number}} text has `rows` lines of `columns` chars, joined by '\n'.
   * @throws {Error} on invalid input or an OpenCV failure (numeric errors are decoded).
   */
  function ascii(cv, imageData, settings) {
    const s = settings || {};
    const columns = clampInt(s.columns, 40, 200, 100);
    const ramp = s.invert ? RAMP.split('').reverse().join('') : RAMP;
    const W = (imageData && imageData.width) | 0, H = (imageData && imageData.height) | 0;
    if (!(W > 0 && H > 0) || !imageData.data || imageData.data.length !== W * H * 4) {
      throw new Error('ascii: expected RGBA image data of width*height*4 bytes');
    }
    // Contract v1.2: cap at MAX_ROWS so a very tall/narrow image (e.g. 1x2048) cannot build a huge string
    // that freezes the page (docs/05 H9). Capped images are squeezed vertically; `rows` reports the real count.
    const rows = Math.min(Math.max(1, Math.round(columns * (H / W) * 0.5)), MAX_ROWS);

    // Composite onto white only when needed (most photos are opaque).
    const d0 = imageData.data;
    let input = imageData;
    for (let i = 3; i < d0.length; i += 4) {
      if (d0[i] !== 255) {
        const c = new Uint8ClampedArray(d0.length);
        for (let j = 0; j < d0.length; j += 4) {
          const a = d0[j + 3], ia = 255 - a;
          c[j] = (d0[j] * a + 255 * ia + 127) / 255;
          c[j + 1] = (d0[j + 1] * a + 255 * ia + 127) / 255;
          c[j + 2] = (d0[j + 2] * a + 255 * ia + 127) / 255;
          c[j + 3] = 255;
        }
        input = { data: c, width: W, height: H };
        break;
      }
    }

    let src = null, gray = null, small = null;
    try {
      src = cv.matFromImageData(input);
      gray = new cv.Mat(); small = new cv.Mat();
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
      cv.resize(gray, small, new cv.Size(columns, rows), 0, 0, cv.INTER_AREA);
      const d = small.data; // view into the Wasm heap: read it now, before anything can grow the heap
      const L = ramp.length, lines = new Array(rows);
      for (let y = 0; y < rows; y++) {
        let line = '';
        for (let x = 0; x < columns; x++) line += ramp[Math.min(L - 1, ((d[y * columns + x] * L) / 256) | 0)];
        lines[y] = line;
      }
      return { text: lines.join('\n'), columns, rows };
    } catch (e) {
      throw toError(cv, e);
    } finally {
      for (const m of [src, gray, small]) if (m && !m.isDeleted()) m.delete();
    }
  }

  const g = typeof self !== 'undefined' ? self : globalThis;
  g.Pipelines = g.Pipelines || {};
  g.Pipelines.ascii = ascii;
  if (typeof module !== 'undefined' && module.exports) module.exports = { ascii, RAMP, MAX_ROWS };
})();
