# What WebAssembly is (webassembly.org)

**Source:** WebAssembly home page: https://webassembly.org/ (text from the site's source, https://github.com/WebAssembly/website/blob/main/index.md)

- "WebAssembly (abbreviated *Wasm*) is a binary instruction format for a stack-based virtual machine. Wasm is designed as a portable compilation target for programming languages, enabling deployment on the web for client and server applications."
- **Efficient and fast:** "The Wasm stack machine is designed to be encoded in a size- and load-time-efficient binary format. WebAssembly aims to execute at native speed by taking advantage of common hardware capabilities."
- **Safe:** "WebAssembly describes a memory-safe, sandboxed execution environment … When embedded in the web, WebAssembly will enforce the same-origin and permissions security policies of the browser."
- **Open and debuggable:** it has a textual format (`.wat`) "for debugging, testing, experimenting, optimizing, learning, teaching, and writing programs by hand." Our `../examples/01-instantiate-streaming/sum.wat` is written in it.
- **Part of the open web platform:** "WebAssembly modules will be able to call into and out of the JavaScript context and access browser functionality through the same Web APIs accessible from JavaScript."
- The site points developers to MDN: "Developer reference documentation for Wasm can be found on MDN's WebAssembly pages."

## Why it matters here
OpenCV is C++. Emscripten compiles it to Wasm, and `opencv.js` is the JS glue plus that Wasm (base64-embedded in 4.13.0). Pixel operations run at near-native speed inside the sandbox, with no server. Course deck: "WebAssembly is the muscle."
