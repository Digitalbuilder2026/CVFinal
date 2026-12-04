# Talking to the worker: postMessage and transfer (MDN)

**Sources:**
- MDN, `Worker.postMessage()`: https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage
- MDN, *Transferable objects*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- MDN, *Using Web Workers*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers

- `postMessage` "sends a message to the worker. The first parameter is the data to send … any JavaScript object that can be handled by the structured clone algorithm."
- Forms: `postMessage(message)`, `postMessage(message, transfer)`, `postMessage(message, options)`.
- Transfer: "Following a transfer, the original object is no longer usable." An `ArrayBuffer` is "literally moved between contexts in a fast and efficient zero-copy operation."
- Workers can't touch the DOM. The page owns all UI; the worker owns all `cv.*`.

## Rules for the page side
- Use only `worker-client.js` (owned by wasm-expert): `client.run(op, imageData, settings)` returns a Promise with a 20 s timeout and auto-restart.
- Never reuse an `ImageData` after sending it; its buffer is detached.
- Handle both outcomes of every job: success → show the result and timing; error → readable message plus a next step.
- Reference implementation: `knowledge/wasm-expert/examples/03-opencv-worker/worker-client.js`.
