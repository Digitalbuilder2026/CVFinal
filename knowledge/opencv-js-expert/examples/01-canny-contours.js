/**
 * Example 01: Canny edges → findContours → count and describe shapes.
 *
 * Shows what good looks like:
 *  - input is RGBA (what cv.matFromImageData / cv.imread give you in OpenCV.js);
 *  - every Mat and MatVector, and every Mat returned by MatVector.get(i), is deleted in `finally`;
 *  - the function returns plain JS data, never a Mat.
 *
 * Official references:
 *  - Canny: https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html
 *  - Contours: https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html
 *  - Contour features: https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html
 *
 * Works in a classic Web Worker (after importScripts) and in Node (for the self-test).
 * Run the self-test:  OPENCV_JS=/path/to/opencv.js node 01-canny-contours.js
 */
function findShapes(cv, imageData, { t1 = 50, t2 = 150, minArea = 100 } = {}) {
  const src = cv.matFromImageData(imageData); // CV_8UC4, RGBA order
  const gray = new cv.Mat();
  const blurred = new cv.Mat();
  const edges = new cv.Mat();
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT); // Canny step 1 is noise reduction
    cv.Canny(blurred, edges, t1, t2); // 8-bit single-channel in, binary edge map out
    // Contours = white objects on a black background; RETR_EXTERNAL keeps only the outer boundaries.
    cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    const shapes = [];
    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i); // a NEW Mat: must be deleted
      const approx = new cv.Mat();
      try {
        const area = cv.contourArea(cnt);
        if (area < minArea) continue;
        const peri = cv.arcLength(cnt, true);
        cv.approxPolyDP(cnt, approx, 0.02 * peri, true);
        const r = cv.boundingRect(cnt);
        shapes.push({ area: Math.round(area), vertices: approx.rows, box: { x: r.x, y: r.y, w: r.width, h: r.height } });
      } finally {
        cnt.delete();
        approx.delete();
      }
    }
    shapes.sort((a, b) => b.area - a.area);
    return shapes;
  } finally {
    src.delete(); gray.delete(); blurred.delete(); edges.delete(); contours.delete(); hierarchy.delete();
  }
}

if (typeof module !== 'undefined') module.exports = { findShapes };

// ---- self-test (Node) ----
if (typeof require !== 'undefined' && require.main === module) {
  const { loadCv, syntheticImage, assert } = require('./_node-helpers.js');
  loadCv().then(({ cv }) => {
    // black 320x240 canvas with a white 120x80 rectangle and a white filled circle (r=40)
    const img = syntheticImage(320, 240, (x, y) => {
      const inRect = x >= 20 && x < 140 && y >= 40 && y < 120;
      const inCircle = (x - 230) ** 2 + (y - 150) ** 2 <= 40 ** 2;
      return inRect || inCircle ? 255 : 0;
    });
    const before = cv.HEAPU8.length;
    let shapes;
    for (let i = 0; i < 30; i++) shapes = findShapes(cv, img); // repeat to show no leak
    console.log(JSON.stringify(shapes));
    assert(shapes.length === 2, 'expected 2 shapes');
    assert(shapes.some((s) => s.vertices === 4), 'rectangle should approximate to 4 vertices');
    assert(shapes.some((s) => s.vertices > 4), 'circle should approximate to many vertices');
    assert(cv.HEAPU8.length === before, 'Wasm heap must not grow across 30 runs');
    console.log('PASS 01-canny-contours');
  });
}
