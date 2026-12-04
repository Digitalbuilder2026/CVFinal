/**
 * Example 02: find a 4-corner page/poster and straighten it with a perspective warp
 * (the app's optional "auto-crop" step).
 *
 * Pipeline: gray → blur → Otsu threshold → largest external contour → approxPolyDP → 4 corners
 *           → order corners (TL, TR, BR, BL) → getPerspectiveTransform → warpPerspective.
 * Degrades gracefully: if no 4-corner contour is found, it returns { found: false } and the caller
 * keeps the original image ("edges are clues, not understanding").
 *
 * Official references:
 *  - Geometric transformations (getPerspectiveTransform / warpPerspective):
 *    https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html
 *  - Thresholding (Otsu): https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html
 *  - Contour features (approxPolyDP, arcLength, contourArea):
 *    https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html
 *
 * Run the self-test:  OPENCV_JS=/path/to/opencv.js node 02-perspective-warp.js
 */
function orderCorners(pts) {
  // TL has the smallest x+y, BR the largest; TR has the smallest y-x, BL the largest.
  const bySum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const byDiff = [...pts].sort((a, b) => a.y - a.x - (b.y - b.x));
  return [bySum[0], byDiff[0], bySum[3], byDiff[3]];
}

function straightenPage(cv, imageData, outW = 400, outH = 300) {
  const src = cv.matFromImageData(imageData);
  const gray = new cv.Mat(), bin = new cv.Mat(), dst = new cv.Mat();
  const contours = new cv.MatVector(), hierarchy = new cv.Mat();
  let best = null, srcTri = null, dstTri = null, M = null;
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    cv.threshold(gray, bin, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU); // Otsu needs single-channel input
    cv.findContours(bin, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

    let bestArea = 0.1 * src.rows * src.cols; // ignore tiny regions
    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      const approx = new cv.Mat();
      try {
        cv.approxPolyDP(cnt, approx, 0.02 * cv.arcLength(cnt, true), true);
        const area = cv.contourArea(approx);
        if (approx.rows === 4 && area > bestArea) {
          bestArea = area;
          const d = approx.data32S; // CV_32SC2: x0,y0,x1,y1,...
          best = [0, 1, 2, 3].map((k) => ({ x: d[2 * k], y: d[2 * k + 1] }));
        }
      } finally { cnt.delete(); approx.delete(); }
    }
    if (!best) return { found: false };

    const [tl, tr, br, bl] = orderCorners(best);
    srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
    dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, outW - 1, 0, outW - 1, outH - 1, 0, outH - 1]);
    M = cv.getPerspectiveTransform(srcTri, dstTri); // 3x3 CV_64F: also a Mat, delete it
    cv.warpPerspective(src, dst, M, new cv.Size(outW, outH), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());
    return {
      found: true,
      corners: { tl, tr, br, bl },
      width: dst.cols, height: dst.rows,
      rgba: new Uint8ClampedArray(dst.data), // copy out of the Wasm heap before deleting dst
    };
  } finally {
    [src, gray, bin, dst, contours, hierarchy, srcTri, dstTri, M].forEach((m) => m && !m.isDeleted() && m.delete());
  }
}

if (typeof module !== 'undefined') module.exports = { straightenPage, orderCorners };

if (typeof require !== 'undefined' && require.main === module) {
  const { loadCv, syntheticImage, assert } = require('./_node-helpers.js');
  loadCv().then(({ cv }) => {
    // a white tilted quadrilateral ("a photographed page") on a dark background
    const quad = [{ x: 90, y: 40 }, { x: 330, y: 70 }, { x: 300, y: 260 }, { x: 60, y: 220 }];
    const inside = (x, y) => quad.every((p, i) => {
      const q = quad[(i + 1) % 4];
      return (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x) >= 0;
    });
    const img = syntheticImage(400, 300, (x, y) => (inside(x, y) ? 235 : 30));
    const before = cv.HEAPU8.length;
    const r = straightenPage(cv, img, 200, 150);
    console.log(JSON.stringify({ found: r.found, corners: r.corners, size: [r.width, r.height] }));
    assert(r.found, 'page should be found');
    assert(r.width === 200 && r.height === 150, 'output size must equal dsize');
    let sum = 0; for (let i = 0; i < r.rgba.length; i += 4) sum += r.rgba[i];
    const mean = sum / (r.rgba.length / 4);
    console.log('mean brightness of straightened page:', mean.toFixed(1));
    assert(mean > 200, 'warped output should be almost all page (bright)');
    const none = straightenPage(cv, syntheticImage(100, 100, () => 0));
    assert(none.found === false, 'blank image must degrade gracefully');
    assert(cv.HEAPU8.length === before, 'Wasm heap must not grow');
    console.log('PASS 02-perspective-warp');
  });
}
