---
name: canvas-image-data
description: "Moving pixels between files, canvas, ImageData, the worker and Blobs (createImageBitmap, OffscreenCanvas, convertToBlob, downscaling uploads). Use when handling image input or output."
metadata:
  roster-id: "S10"
  owner: "frontend-engineer"
  used-by: "opencv-js-expert, wasm-expert, indexeddb-expert, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Canvas & image data

**Upload → worker:**
```js
const bmp = await createImageBitmap(file);                       // decode off the main thread
const scale = Math.min(1, 2048 / Math.max(bmp.width, bmp.height)); // cap long side at 2048 px
const c = new OffscreenCanvas(Math.round(bmp.width * scale), Math.round(bmp.height * scale));
c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
const imageData = c.getContext('2d').getImageData(0, 0, c.width, c.height);
worker.postMessage({ ..., buf: imageData.data.buffer }, [imageData.data.buffer]); // transfer, no copy
```

**Worker → result:** write RGBA into an `OffscreenCanvas` with `putImageData`, then `await canvas.convertToBlob({ type: 'image/png' })`. Post the Blob back. (`OffscreenCanvas` is available in workers; verified.)

Rules:
- After transferring an `ArrayBuffer`, the sender's copy is empty. Never reuse it.
- Store and display **Blobs** (`URL.createObjectURL`), and revoke object URLs when an image is replaced.
- For pixel art, set `image-rendering: pixelated` on displayed `<img>`/`<canvas>` so the browser doesn't blur scaled pixels.
- Thumbnails: 256 px long side, `image/webp` or `image/png`.
