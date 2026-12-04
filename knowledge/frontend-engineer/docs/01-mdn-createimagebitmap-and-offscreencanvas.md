# Getting pixels in and out: createImageBitmap and OffscreenCanvas.convertToBlob (MDN)

**Sources:**
- MDN, `createImageBitmap()`: https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap
- MDN, `OffscreenCanvas.convertToBlob()`: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob

## createImageBitmap
- "creates a bitmap from a given source, optionally cropped to contain only a portion of that source. It accepts a variety of different image sources, and returns a Promise which resolves to an ImageBitmap."
- Forms: `createImageBitmap(image)`, `(image, options)`, `(image, sx, sy, sw, sh)`, `(image, sx, sy, sw, sh, options)`. A `File` or `Blob` from `<input type=file>` is a valid source.
- Call `bitmap.close()` when you're done, to free the decoded pixels.

## OffscreenCanvas.convertToBlob
- "creates a Blob object representing the image contained in the canvas."
- "If the file format is not specified, or if the given format is not supported, then the data will be exported as `image/png`. Browsers are required to support `image/png`; many will support additional formats including `image/jpeg` and `image/webp`."
- It works inside workers, which is how the worker returns finished PNGs.

## Our upload pipeline (`../examples/01-upload-downscale-transfer`)
1. `createImageBitmap(file)`
2. Scale so the long side is ≤ 2048 px.
3. `OffscreenCanvas.drawImage` → `getImageData`
4. Transfer `imageData.data.buffer` to the worker.

The worker returns a PNG Blob, shown with `URL.createObjectURL` (revoke the old URL first).
Verified: a 3000×1500 upload became 2048×1024, the buffer was detached after sending, and the result came back as an `image/png` Blob.
