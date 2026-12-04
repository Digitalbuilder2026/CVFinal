/* Page side of example 03: one long-lived worker, job ids, per-job timeout, restart on hang/crash.
 * Reference: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
 *
 * This is the SMALL teaching version (it adds a load timeout, but no supersede of queued jobs, no error names,
 * no debounce). The shipped client is public/js/worker-client.js (contract v1.1): error names TimeoutError /
 * AbortError / LoadError / JobError, onStatus states loading|ready|busy|error|restarting, a newer run()
 * superseding a queued one, restart(), dispose(). Copy that file, not this one, for real work. */
export class CvWorkerClient {
  constructor(workerUrl, { jobTimeoutMs = 20000, loadTimeoutMs = 60000, onStatus = () => {} } = {}) {
    Object.assign(this, { workerUrl, jobTimeoutMs, loadTimeoutMs, onStatus, nextId: 1, pending: new Map() });
    this.start();
  }
  start() {
    this.onStatus('loading');
    this.ready = new Promise((resolve, reject) => { this._ready = { resolve, reject }; });
    // every wait has a timeout: reject .ready if OpenCV never reports ready
    this._loadTimer = setTimeout(() => this._ready.reject(new Error(`OpenCV did not load within ${this.loadTimeoutMs} ms`)), this.loadTimeoutMs);
    this.worker = new Worker(this.workerUrl); // classic worker (needs importScripts)
    this.worker.onmessage = (e) => this.handle(e.data);
    this.worker.onerror = (e) => { this.failAll(`Worker error: ${e.message}`); this._ready.reject(new Error(e.message)); };
    this.worker.onmessageerror = () => this.failAll('Worker message could not be deserialized');
  }
  handle(msg) {
    if (msg.type === 'ready') { clearTimeout(this._loadTimer); this.onStatus('ready'); return this._ready.resolve(true); }
    if (msg.type === 'fatal') { clearTimeout(this._loadTimer); this.onStatus('failed'); return this._ready.reject(new Error(msg.message)); }
    const job = this.pending.get(msg.id);
    if (!job) return;
    clearTimeout(job.timer); this.pending.delete(msg.id);
    msg.ok ? job.resolve(msg.result) : job.reject(new Error(msg.error));
  }
  failAll(reason) {
    for (const [, job] of this.pending) { clearTimeout(job.timer); job.reject(new Error(reason)); }
    this.pending.clear();
  }
  restart(reason) {
    clearTimeout(this._loadTimer);
    this.worker.terminate(); // kills the thread and frees its Wasm heap
    this.failAll(reason);
    this.start();
  }
  run(op, imageData = null, settings = {}) {
    const id = this.nextId++;
    const msg = { id, op, settings };
    const transfer = [];
    if (imageData) {
      Object.assign(msg, { width: imageData.width, height: imageData.height, buf: imageData.data.buffer });
      transfer.push(imageData.data.buffer); // zero-copy; the page's copy becomes unusable
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.restart(`Processing timed out after ${this.jobTimeoutMs} ms`), this.jobTimeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.worker.postMessage(msg, transfer);
    });
  }
}
