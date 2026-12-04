/* ui.js: small DOM helpers and the user-facing copy (Wren's ux-spec, section 4).
 * No app state lives here. Raw error messages never reach the screen: callers log them with
 * console.error and show one of the COPY strings through friendlyError().
 */

/** Exact microcopy from docs/design/ux-spec.md. */
export const COPY = {
  engineLoading: 'Preparing image engine…',
  engineWaiting: 'Waiting for the image engine…',
  engineRestarting: 'Restarting image engine…',
  engineFailed: "The image engine couldn't load. Check your connection and try again.",
  engineOffline: "You're offline and the image engine hasn't been saved yet. Connect once, then it works offline.",
  jobTimeout: 'This photo took too long to process, so we restarted the image engine. Try a smaller photo or fewer colours.',
  jobError: 'Something went wrong while processing. Try again, or try a smaller photo.',
  unsupported: "That file isn't a photo we can open. Choose a JPG, PNG or WebP photo.",
  decodeFail: "We couldn't read that photo. It may be damaged or too large. Try a smaller copy.",
  dbOpening: 'Opening your library…',
  dbLoading: 'Loading your projects…',
  dbTimeout: "Your library didn't open in time. Close other tabs of this app and try again.",
  dbBlocked: 'The studio is open in another tab. Close the other tab to continue.',
  dbChanged: 'The studio was updated in another tab. Reload this page to continue.',
  dbFailed: "Your library couldn't be opened. Reload the page, or use Reset app data in Settings.",
  saveFailed: "Couldn't save. Try again.",
  quota: 'Storage is full. Delete projects or export your art to make room.',
  deleteFailed: "Couldn't delete. Try again.",
  resetFailed: "Couldn't reset. Close other tabs and try again.",
  copyFailed: "Couldn't copy. Select the text and copy it yourself.",
  downloadFailed: 'Your browser blocked the download. Allow downloads for this site and try again.',
  offline: 'Offline. Everything still works.',
  newVersion: 'A new version is ready.',
};

/** @param {string} sel @param {ParentNode} [root] */
export const $ = (sel, root = document) => root.querySelector(sel);

/**
 * Reject if `promise` takes longer than `ms`. The error is named so callers can map it to copy.
 * @template T
 * @param {Promise<T>} promise @param {number} ms @param {string} label used in the log message
 * @returns {Promise<T>}
 */
export function withTimeout(promise, ms, label = 'operation') {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error(`${label} timed out after ${ms} ms`);
      e.name = 'TimeoutError';
      reject(e);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Map any error to one of Wren's short messages. The raw message is logged, never shown.
 * @param {Error} err @param {'job'|'db'|'save'|'decode'|'reset'|'delete'} where
 * @returns {string}
 */
export function friendlyError(err, where) {
  console.error(`[studio] ${where} error:`, err);
  const name = err?.name;
  if (name === 'QuotaExceededError') return COPY.quota;
  if (where === 'job') return name === 'TimeoutError' ? COPY.jobTimeout : COPY.jobError;
  if (where === 'decode') return COPY.decodeFail;
  if (where === 'save') return COPY.saveFailed;
  if (where === 'reset') return COPY.resetFailed;
  if (where === 'delete') return COPY.deleteFailed;
  if (name === 'BlockedError') return COPY.dbBlocked;
  if (name === 'TimeoutError') return COPY.dbTimeout;
  return COPY.dbFailed;
}

/** @param {number|null|undefined} n bytes @returns {string} e.g. "12.3 MB" */
export function formatBytes(n) {
  if (typeof n !== 'number' || !isFinite(n)) return 'unknown';
  return `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
}

/** @param {number} ts epoch ms @returns {string} e.g. "4 Dec 2026" */
export function formatDate(ts) {
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** File-name safe base name. @param {string} name @returns {string} */
export function safeName(name) {
  const s = String(name || 'photo').replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-');
  return s || 'photo';
}

const pill = () => document.getElementById('status');

/**
 * Set the one status-pill message (the only aria-live region).
 * @param {string} text @param {'idle'|'busy'|'ok'|'error'} [state]
 */
export function setPill(text, state = 'idle') {
  const p = pill();
  if (!p) return;
  p.dataset.state = state;
  const t = document.getElementById('status-text');
  if (t.textContent !== text) t.textContent = text;
}

/** Build a button. @param {string} label @param {string} cls @param {() => void} onClick */
export function button(label, cls, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${cls}`;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

/**
 * Fill an alert/banner slot (an element with role="alert" or "status") with an icon, a message and buttons.
 * Alerts never auto-dismiss: call hideAlert() when the problem is solved.
 * @param {HTMLElement} slot @param {string} message
 * @param {{label:string, onClick:() => void}[]} [actions]
 * @param {'alert'|'banner'} [kind]
 */
export function showAlert(slot, message, actions = [], kind = 'alert') {
  slot.replaceChildren();
  const box = document.createElement('div');
  box.className = kind === 'banner' ? 'alert banner' : 'alert';
  const icon = document.createElement('span');
  icon.className = 'alert-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '!';
  const body = document.createElement('div');
  body.className = 'alert-body';
  const text = document.createElement('p');
  text.className = 'alert-text';
  text.textContent = message;
  body.append(text);
  if (actions.length) {
    const row = document.createElement('div');
    row.className = 'alert-actions';
    for (const a of actions) row.append(button(a.label, 'btn-secondary', a.onClick));
    body.append(row);
  }
  box.append(icon, body);
  slot.append(box);
}

/** @param {HTMLElement} slot */
export function hideAlert(slot) { slot.replaceChildren(); }

/**
 * Open a modal dialog and remember what had focus, so Escape/Close can give it back.
 * @param {HTMLDialogElement} dlg @param {HTMLElement} [returnTo]
 */
export function openDialog(dlg, returnTo = document.activeElement) {
  dlg._returnTo = returnTo;
  if (!dlg.open) dlg.showModal();
}

/** Close a dialog and return focus. @param {HTMLDialogElement} dlg @param {HTMLElement} [to] */
export function closeDialog(dlg, to) {
  if (dlg.open) dlg.close();
  (to || dlg._returnTo)?.focus?.();
}

/** Keep a range input's visible fill in step with its value (CSSOM, so CSP-safe). @param {HTMLInputElement} input */
export function updateRangeFill(input) {
  const min = Number(input.min), max = Number(input.max);
  input.style.setProperty('--range-pct', `${((Number(input.value) - min) / (max - min)) * 100}%`);
}

/**
 * Trigger a file download from a Blob.
 * @param {Blob} blob @param {string} filename
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Encode a canvas (Offscreen or DOM) to a Blob. @returns {Promise<Blob>} */
export function canvasToBlob(canvas, type = 'image/png', quality) {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality });
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode the image'))), type, quality));
}

/** @returns {OffscreenCanvas|HTMLCanvasElement} */
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
