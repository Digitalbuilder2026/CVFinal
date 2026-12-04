/* worker-client.js: page-side wrapper around the one OpenCV worker (public/js/cv-worker.js).
 *
 * Contract v1 + v1.1 (changes only through the orchestrator):
 *   new CvWorkerClient({ url = 'js/cv-worker.js', loadTimeoutMs = 60000, jobTimeoutMs = 20000 })
 *   .ready            Promise<{ ms }>; rejects with error.name 'LoadError'
 *   .run(op, imageData, settings) -> Promise<result>; rejects with error.name
 *                     'AbortError' (superseded) | 'TimeoutError' (worker restarted) | 'LoadError' | 'JobError'
 *   .onStatus(cb)     cb({ state: 'loading'|'ready'|'busy'|'error'|'restarting', message })
 * Scheduling: one job in the worker at a time; at most one queued job; a newer run() replaces the queued one
 * (latest wins), so a slider drag never stacks work.
 *
 * Reference: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
 */

/** Build an Error with a contract error name (v1.1). */
function namedError(name, message) {
  const err = new Error(message);
  err.name = name;
  return err;
}

export class CvWorkerClient {
  #url; #loadTimeoutMs; #jobTimeoutMs; #debounceMs;
  #worker = null;
  #ready = null;          // { promise, resolve, reject, settled, timer, error }
  #active = null;         // job running in the worker: { id, resolve, reject, timer, t0 }
  #queued = null;         // next job (latest wins): { op, imageData, settings, resolve, reject, notBefore }
  #queueTimer = null;
  #nextId = 1;
  #listeners = new Set();
  #status = { state: 'loading', message: 'Loading OpenCV…' };
  #disposed = false;

  /**
   * Start the worker and begin loading OpenCV.
   * @param {object} [opts]
   * @param {string} [opts.url='js/cv-worker.js'] worker script URL, relative to the page
   * @param {number} [opts.loadTimeoutMs=60000] max wait for the worker's `ready`
   * @param {number} [opts.jobTimeoutMs=20000] max time one job may run before the worker is restarted
   * @param {number} [opts.debounceMs=0] optional minimum delay before a queued job is sent (sliders: ~150)
   */
  constructor({ url = 'js/cv-worker.js', loadTimeoutMs = 60000, jobTimeoutMs = 20000, debounceMs = 0 } = {}) {
    this.#url = url;
    this.#loadTimeoutMs = loadTimeoutMs;
    this.#jobTimeoutMs = jobTimeoutMs;
    this.#debounceMs = debounceMs;
    this.#start('loading', 'Loading OpenCV…');
  }

  /** @returns {Promise<{ms:number}>} resolves when OpenCV is ready; rejects with a 'LoadError'. */
  get ready() { return this.#ready.promise; }

  /**
   * Subscribe to status changes. The callback is called at once with the current status.
   * @param {(s:{state:string,message:string}) => void} cb
   * @returns {() => void} unsubscribe
   */
  onStatus(cb) {
    this.#listeners.add(cb);
    try { cb({ ...this.#status }); } catch (err) { console.error('[worker-client] onStatus callback threw', err); }
    return () => this.#listeners.delete(cb);
  }

  /**
   * Run one job. A copy of the pixels is transferred, so the caller's ImageData stays usable.
   * If a job is already queued, it is rejected with an 'AbortError' and replaced by this one.
   * @param {'pixel'|'ascii'} op
   * @param {{data:Uint8ClampedArray,width:number,height:number}} imageData RGBA, long side <= 2048 px
   * @param {object} [settings]
   * @returns {Promise<object>} the contract result; also has `totalMs` (page round trip, ms)
   */
  run(op, imageData, settings = {}) {
    return new Promise((resolve, reject) => {
      if (this.#disposed) return reject(namedError('AbortError', 'The image engine was shut down'));
      if (this.#ready.error) return reject(this.#ready.error);
      if (this.#queued) this.#queued.reject(namedError('AbortError', 'Replaced by a newer request'));
      this.#queued = { op, imageData, settings, resolve, reject, notBefore: performance.now() + this.#debounceMs };
      this.#pump();
    });
  }

  /** Terminate and start a fresh worker (e.g. for a "Retry" button after a LoadError). */
  restart() {
    if (this.#disposed) return;
    const old = this.#ready;
    const wasPending = !old.settled;
    this.#teardown(namedError('AbortError', 'The image engine was restarted'), false);
    this.#start('restarting', 'Restarting the image engine…');
    // Anyone still awaiting the old `ready` follows the new worker instead of waiting forever.
    if (wasPending) this.#ready.promise.then(old.resolve, old.reject);
  }

  /** Stop the worker for good and reject anything pending with an 'AbortError'. */
  dispose() {
    this.#disposed = true;
    this.#teardown(namedError('AbortError', 'The image engine was shut down'), true);
  }

  // ---- internals ----

  #setStatus(state, message) {
    this.#status = { state, message };
    for (const cb of this.#listeners) {
      try { cb({ state, message }); } catch (err) { console.error('[worker-client] onStatus callback threw', err); }
    }
  }

  #start(state, message) {
    this.#setStatus(state, message);
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    promise.catch(() => {}); // callers see the rejection; avoid an "unhandled rejection" when nobody awaits it
    const ready = { promise, resolve, reject, settled: false, error: null, timer: 0 };
    this.#ready = ready;
    ready.timer = setTimeout(() => this.#loadFailed(ready,
      `OpenCV did not load within ${Math.round(this.#loadTimeoutMs / 1000)} s. Reload the page.`), this.#loadTimeoutMs);

    const worker = new Worker(this.#url); // classic worker: it needs importScripts
    this.#worker = worker;
    worker.onmessage = (e) => { if (worker === this.#worker) this.#onMessage(e.data); };
    worker.onerror = (e) => {
      if (worker !== this.#worker) return;
      const detail = e.message || 'the worker script could not be loaded';
      console.error('[worker-client] worker error', e);
      if (!ready.settled) { this.#loadFailed(ready, `OpenCV failed to load (${detail}). Reload the page.`); return; }
      if (this.#active) { // a crash mid-job: start clean so the next job runs on a fresh heap
        this.#failActive(namedError('JobError', `Processing failed: ${detail}`));
        this.#replaceWorker();
      }
    };
    worker.onmessageerror = () => {
      if (worker !== this.#worker) return;
      this.#failActive(namedError('JobError', 'The result could not be read. Try again.'));
      this.#idleOrPump();
    };
  }

  #onMessage(msg) {
    if (!msg) return;
    if (msg.type === 'ready') {
      const ready = this.#ready;
      if (ready.settled) return;
      ready.settled = true;
      clearTimeout(ready.timer);
      ready.resolve({ ms: msg.ms });
      this.#setStatus('ready', `OpenCV ready in ${msg.ms} ms`);
      this.#pump();
      return;
    }
    if (msg.type === 'fatal') {
      this.#loadFailed(this.#ready, `${msg.message}. Reload the page.`);
      return;
    }
    const job = this.#active;
    if (!job || msg.id !== job.id) return; // late reply from a job we already gave up on
    clearTimeout(job.timer);
    this.#active = null;
    if (msg.ok) job.resolve({ ...msg.result, totalMs: performance.now() - job.t0 });
    else job.reject(namedError('JobError', msg.error || 'Processing failed'));
    this.#idleOrPump();
  }

  #loadFailed(ready, message) {
    if (ready.settled || ready !== this.#ready) return;
    ready.settled = true;
    clearTimeout(ready.timer);
    ready.error = namedError('LoadError', message);
    ready.reject(ready.error);
    this.#worker?.terminate(); // stop a half-loaded worker; restart() starts a new one
    this.#worker = null;
    this.#failActive(ready.error);
    if (this.#queued) { this.#queued.reject(ready.error); this.#queued = null; }
    clearTimeout(this.#queueTimer);
    this.#setStatus('error', message);
  }

  /** Send the queued job if the worker is ready and idle (respecting the optional debounce). */
  #pump() {
    clearTimeout(this.#queueTimer);
    const ready = this.#ready;
    if (!this.#queued || this.#active || !ready.settled || ready.error || !this.#worker) return;
    const wait = this.#queued.notBefore - performance.now();
    if (wait > 0) { this.#queueTimer = setTimeout(() => this.#pump(), wait); return; }

    const { op, imageData, settings, resolve, reject } = this.#queued;
    this.#queued = null;
    const id = this.#nextId++;
    let msg, transfer;
    try {
      const buf = imageData.data.slice().buffer; // copy, so the caller can re-run with new settings
      msg = { id, op, settings, width: imageData.width, height: imageData.height, buf };
      transfer = [buf];
    } catch (err) {
      reject(namedError('JobError', `Invalid image: ${err.message}`));
      this.#pump();
      return;
    }
    const job = { id, resolve, reject, t0: performance.now(), timer: 0 };
    job.timer = setTimeout(() => this.#onJobTimeout(job), this.#jobTimeoutMs);
    this.#active = job;
    this.#setStatus('busy', 'Processing…');
    try {
      this.#worker.postMessage(msg, transfer);
    } catch (err) { // e.g. settings that cannot be cloned
      clearTimeout(job.timer);
      this.#active = null;
      reject(namedError('JobError', `Could not send the job: ${err.message}`));
      this.#idleOrPump();
    }
  }

  #idleOrPump() {
    if (!this.#active && this.#ready.settled && !this.#ready.error) this.#setStatus('ready', 'Ready');
    this.#pump();
  }

  #onJobTimeout(job) {
    if (this.#active !== job) return;
    const secs = Math.round(this.#jobTimeoutMs / 1000);
    this.#failActive(namedError('TimeoutError', `Processing timed out after ${secs} s. The image engine was restarted; try again.`));
    this.#replaceWorker();
  }

  /** Kill the current worker (frees its Wasm heap) and start a new one; a queued job runs once it is ready. */
  #replaceWorker() {
    this.#worker?.terminate();
    this.#worker = null;
    clearTimeout(this.#ready.timer);
    this.#start('restarting', 'Restarting the image engine…');
  }

  #failActive(err) {
    const job = this.#active;
    if (!job) return;
    clearTimeout(job.timer);
    this.#active = null;
    job.reject(err);
  }

  #teardown(err, final) {
    clearTimeout(this.#queueTimer);
    clearTimeout(this.#ready.timer);
    this.#ready.settled = true;
    if (final && !this.#ready.error) { this.#ready.error = err; this.#ready.reject(err); }
    this.#worker?.terminate();
    this.#worker = null;
    this.#failActive(err);
    if (final && this.#queued) { this.#queued.reject(err); this.#queued = null; }
  }
}
