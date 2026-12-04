# Storing Blobs (MDN)

**Sources:**
- MDN, *IndexedDB key characteristics and basic terminology*: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology
- MDN, *Using IndexedDB*: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB

- IndexedDB stores values with the structured clone algorithm, and per MDN's terminology page "Blobs and files can be stored."
- **Verified** (`../examples/test-page.html`): a `Blob` of type `image/png` reads back as `instanceof Blob` with the same `size` and `type`.

## Rules for this app
- Store PNG output as a **Blob** (`OffscreenCanvas.convertToBlob`), not base64. Base64 is about 33% bigger and costs CPU to encode and decode.
- **Never store a `cv.Mat`.** It's a handle into the worker's Wasm heap, can't be cloned, and dies with the worker.
- Settings are plain JSON objects.
- To display: `URL.createObjectURL(blob)`, and call `URL.revokeObjectURL` when the image is replaced.
- Read Blob bytes (`await blob.arrayBuffer()`) **before or after** a transaction, never inside it.
