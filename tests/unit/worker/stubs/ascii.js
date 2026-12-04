/* Stub ASCII pipeline for worker tests. */
self.Pipelines = self.Pipelines || {};
self.Pipelines.ascii = function (cv, img, settings) {
  const columns = settings.columns || 40;
  const rows = Math.max(1, Math.round(columns * (img.height / img.width) * 0.5));
  const src = cv.matFromImageData(img);
  const gray = new cv.Mat();
  const small = new cv.Mat();
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.resize(gray, small, new cv.Size(columns, rows), 0, 0, cv.INTER_AREA);
    const ramp = '@%#*+=-:. ';
    let text = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) text += ramp[Math.floor(small.ucharAt(y, x) / 256 * ramp.length)];
      text += '\n';
    }
    return { text, columns, rows };
  } finally { src.delete(); gray.delete(); small.delete(); }
};
