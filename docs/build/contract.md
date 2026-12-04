## Shared contract v1 (fixed; changes only through the orchestrator)
Worker (public/js/cv-worker.js, classic) <-> page (public/js/worker-client.js, ES module):
  page -> worker : { id, op: 'pixel'|'ascii', settings, width, height, buf }   // buf = RGBA ArrayBuffer, transferred
  worker -> page : { type: 'ready', ms } | { type: 'fatal', message }
                   { id, ok: true, result } | { id, ok: false, error: string }
  pixel result: { kind: 'png', pngBlob, width, height, ms, palette: string[] /* hex, optional */ }
  ascii result: { kind: 'text', text, columns, rows, ms }
  ms = worker-side time for the whole op incl. PNG encode (performance.now()).
Pipelines (public/js/pipelines/pixel.js, ascii.js; classic scripts, no DOM, no import/export; each does
  `self.Pipelines = self.Pipelines || {}; self.Pipelines.pixel = function (cv, imageData, settings) {...}`, and also
  `if (typeof module !== 'undefined') module.exports = ...` so Node self-tests can require them):
  pixel(cv, {data,width,height}, { pixelSize: int 2..32 (default 8), colors: int 2..32 (default 16), outline: bool (default false) })
      -> { rgba: Uint8ClampedArray, width, height, palette: string[] }   // output size = input size (nearest-neighbour upscale back)
  ascii(cv, {data,width,height}, { columns: int 40..200 (default 100), invert: bool (default false) })
      -> { text: string, columns, rows }   // rows = round(columns * h/w * 0.5), ramp "@%#*+=-:. " dark->light
  Return plain data only, never a Mat. Every Mat/MatVector deleted in finally.
Worker client API (ES module export class CvWorkerClient):
  new CvWorkerClient({ url = 'js/cv-worker.js', loadTimeoutMs = 60000, jobTimeoutMs = 20000 })
  .ready : Promise<{ms}> (rejects with readable Error on fatal/timeout)
  .run(op, imageData, settings) : Promise<result>  // one job at a time; a newer run() supersedes a queued one (rejects it with error.name 'AbortError')
  .onStatus(cb)  // cb({state: 'loading'|'ready'|'busy'|'error'|'restarting', message})
  on job timeout: terminate, restart worker, reject with readable Error.
Storage (public/js/db.js, ES module): openDB, saveProject, addRender, listProjects, getProject, listRenders,
  deleteProject, getSettings, putSettings, exportAll, resetAll.
  DB 'pixel-ascii-studio' v1; stores: projects {keyPath 'id' (crypto.randomUUID), name, createdAt, updatedAt, sourceBlob, thumbBlob, width, height; index 'updatedAt'},
  renders {keyPath 'id', projectId, mode 'pixel'|'ascii', settings, blob (PNG or text/plain Blob), ms, createdAt; index 'projectId'},
  settings {keyPath 'key'} (one record key 'app'). Blobs only, never base64. onversionchange -> close(). No await inside a transaction. openDB times out after 10 s with a readable Error.
Paths: all page URLs relative (site root = public/). OpenCV: vendor/opencv-4.13.0.js.gz (fetch relative to the worker: new URL('../vendor/opencv-4.13.0.js.gz', self.location)).
Pages: public/index.html, public/how-it-works.html, public/resources.html. CSP: script-src 'self' blob: 'unsafe-eval' -> no inline <script>, no inline event handlers.

## Contract v1.1 clarifications (additive, approved by orchestrator after Wren's HANDOFF)
- Worker client errors carry error.name: 'TimeoutError' (job > 20 s, worker restarted), 'AbortError' (superseded), 'LoadError' (OpenCV load failed/timeout 60 s), 'JobError' (pipeline threw; message readable).
- onStatus states exactly: 'loading' | 'ready' | 'busy' | 'error' | 'restarting'.
- db.js errors carry error.name: 'TimeoutError' (openDB 10 s), 'BlockedError' (open/upgrade/delete blocked by another tab), 'QuotaExceededError' (storage full). Others keep the native DOMException name.

## Contract v1.2 clarification (approved by the orchestrator after Rook's review of Iris's pipelines)
- ascii: rows = min(max(1, round(columns * h/w * 0.5)), 400). Very tall or narrow images are capped at 400 rows (their aspect is squeezed), so the text never freezes the page (docs/05 H9). The result always reports the actual `rows`.
