/* main.js: wires the page together. One `app` object holds all state.
 * Never calls cv.* (worker-client.js does) and never touches indexedDB (db.js does).
 * Every wait has a timeout and a visible message; raw error text is logged, never shown.
 */
import { CvWorkerClient } from './worker-client.js';
import * as db from './db.js';
import {
  $, COPY, withTimeout, friendlyError, formatBytes, formatDate, safeName, setPill, showAlert, hideAlert,
  openDialog, closeDialog, updateRangeFill, downloadBlob, canvasToBlob, makeCanvas,
} from './ui.js';

const MAX_SIDE = 2048;          // long side cap for the engine and for the stored source
const DECODE_TIMEOUT_MS = 10000;
// Page-side waits on db.js stay above db.js's own 10 s limit, so its TimeoutError/BlockedError picks the copy.
const DB_TIMEOUT_MS = 15000;
const SAVE_TIMEOUT_MS = 15000;
const THUMB_TIMEOUT_MS = 10000;
const DROP_TITLE = 'Drop a photo or choose a file';
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const app = {
  client: null,
  engine: 'loading',                    // loading | ready | busy | error | restarting
  mode: 'pixel',
  settings: { pixel: { pixelSize: 8, colors: 16, outline: false }, ascii: { columns: 100, invert: false } },
  photo: null,                          // { name, imageData, sourceBlob, origW, origH, resized }
  loadSeq: 0,                           // newest photo load wins
  req: 0,                               // newest render request wins (stale results are ignored)
  result: null,                         // { mode, settings, ms, totalMs, width, height, blob, text, columns, rows }
  resultUrl: null,
  sourceUrl: null,
  projectId: null,
  renderCount: 0,
  saving: false,
  dbReady: false,
  persistAsked: false,
  thumbUrls: [],
  pendingDelete: null,
  saveTimer: 0,
  swReg: null,
  reloadRequested: false,
  jobFailed: false,                     // a job error/timeout alert is showing
};

const els = new Proxy({}, { get: (t, id) => (t[id] ??= document.getElementById(id.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()))) });

/* ---------- status pill ---------- */
function idlePill() {
  if (!navigator.onLine && app.engine === 'ready') return setPill(COPY.offline, 'idle');
  setPill('Ready', 'ok');
}

/* ---------- engine ---------- */
function initEngine() {
  try {
    app.client = new CvWorkerClient({ url: 'js/cv-worker.js', debounceMs: 150 });
  } catch (err) {
    console.error('[studio] could not start the worker', err);
    engineFailed();
    return;
  }
  app.client.onStatus(({ state, message }) => {
    const prev = app.engine;
    app.engine = state;
    if (state === 'loading') setPill(COPY.engineLoading, 'busy');
    else if (state === 'restarting') setPill(COPY.engineRestarting, 'busy');
    else if (state === 'busy') setPill('Processing…', 'busy');
    else if (state === 'ready') {
      hideAlert(els.engineAlert);
      if (prev === 'loading' || prev === 'restarting' || prev === 'error') {
        if (app.jobFailed) setPill('Needs attention', 'error');
        else if (app.photo && !app.result) setPill('Processing…', 'busy'); else idlePill();
        els.resultPlaceholder.textContent = 'Processing…';
      }
    } else if (state === 'error') { console.error('[studio] engine:', message); engineFailed(); }
  });
}

function engineFailed() {
  app.engine = 'error';
  setPill('Needs attention', 'error');
  els.resultPlaceholder.textContent = COPY.engineWaiting;   // full copy lives in the banner only
  showAlert(els.engineAlert, navigator.onLine ? COPY.engineFailed : COPY.engineOffline,
    [{ label: 'Retry', onClick: retryEngine }], 'banner');
}

function retryEngine() {
  hideAlert(els.engineAlert);
  els.resultPlaceholder.textContent = COPY.engineWaiting;
  if (app.client) app.client.restart(); else initEngine();
  scheduleRender();
}

/* ---------- photo input ---------- */
function decodeBitmap(blob) {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(blob).catch(() => decodeWithImg(blob));
  }
  return decodeWithImg(blob);
}

/** Fallback for browsers where createImageBitmap rejects a format. */
async function decodeWithImg(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight, source: img, close() {} };
  } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

/** Decode, downscale to <= 2048 px on the long side and read the pixels. */
async function decodePhoto(blob) {
  const bmp = await withTimeout(decodeBitmap(blob), DECODE_TIMEOUT_MS, 'decode');
  try {
    if (!bmp.width || !bmp.height) throw new Error('empty image');
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp.source || bmp, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    return { imageData, canvas, origW: bmp.width, origH: bmp.height, resized: scale < 1 };
  } finally { bmp.close?.(); }
}

/**
 * Load a photo (a File from the picker, or a stored source Blob) and start rendering.
 * @param {Blob} blob @param {string} name
 * @param {{sourceBlob?:Blob, projectId?:string, renderCount?:number}} [from] set when opened from the gallery
 */
async function loadPhoto(blob, name, from = {}) {
  const seq = ++app.loadSeq;
  hideAlert(els.dropAlert);
  hideAlert(els.stageAlert);
  setPill('Opening photo…', 'busy');
  let d;
  try {
    d = await decodePhoto(blob);
    if (seq !== app.loadSeq) return;
    const sourceBlob = from.sourceBlob || await canvasToBlob(d.canvas, 'image/webp', 0.92);
    if (seq !== app.loadSeq) return;
    app.photo = { name, imageData: d.imageData, sourceBlob, origW: d.origW, origH: d.origH, resized: d.resized };
  } catch (err) {
    if (seq !== app.loadSeq) return;
    showPhotoAlert(friendlyError(err, 'decode'));
    setPill('Needs attention', 'error');
    return;
  }
  app.projectId = from.projectId || null;
  app.renderCount = from.renderCount || 0;
  clearResult();

  if (app.sourceUrl) URL.revokeObjectURL(app.sourceUrl);
  app.sourceUrl = URL.createObjectURL(app.photo.sourceBlob);
  els.originalImg.src = app.sourceUrl;
  els.originalImg.alt = 'Original photo';
  const { width, height } = d.imageData;
  els.resultFrame.style.setProperty('--frame-ratio', `${width} / ${height}`);
  const count = app.projectId ? ` · ${app.renderCount} ${app.renderCount === 1 ? 'render' : 'renders'}` : '';
  els.photoInfo.textContent = `Photo: ${d.origW} × ${d.origH} px${count}`;
  els.resizeNote.textContent = d.resized ? 'Resized to 2048 px on the long side to keep things fast.' : '';
  const hadFocus = els.dropZone.contains(document.activeElement);
  els.dropZone.hidden = true;
  els.stage.hidden = false;
  if (hadFocus) els.chooseAnotherBtn.focus();
  document.body.dataset.hasPhoto = 'true';
  markCurrent();
  scheduleRender();
}

function clearResult() {
  app.req++;                            // ignore any job still in flight
  app.jobFailed = false;
  app.result = null;
  if (app.resultUrl) { URL.revokeObjectURL(app.resultUrl); app.resultUrl = null; }
  els.resultImg.hidden = true;
  els.resultImg.removeAttribute('src');
  els.asciiWrap.hidden = true;
  els.resultPlaceholder.hidden = false;
  els.resultPlaceholder.textContent = app.engine === 'ready' || app.engine === 'busy' ? 'Processing…' : COPY.engineWaiting;
  hideAlert(els.resultAlert);
  hideAlert(els.saveAlert);
  hideAlert(els.exportAlert);
  els.timing.hidden = true;
  updateButtons();
}

function validFile(file) {
  return file && OK_TYPES.includes(file.type);
}

function handleFiles(files) {
  const file = files && files[0];
  if (!file) return;
  if (!validFile(file)) {
    console.error('[studio] unsupported file type:', file.type || '(none)', file.name);
    showPhotoAlert(COPY.unsupported);
    return;
  }
  hideAlert(els.stageAlert);
  loadPhoto(file, file.name.replace(/\.[^.]+$/, '') || 'photo');
}

function chooseFile() { els.fileInput.click(); }

/** Show a photo-input error where the user can see it: under the stage once a photo is open, else under the drop zone. */
function showPhotoAlert(message) {
  const slot = app.photo ? els.stageAlert : els.dropAlert;
  hideAlert(els.dropAlert);
  hideAlert(els.stageAlert);
  showAlert(slot, message, [{ label: 'Choose photo', onClick: chooseFile }]);
}

/* ---------- rendering ---------- */
function scheduleRender() {
  if (!app.photo || !app.client) return;
  const req = ++app.req;
  app.jobFailed = false;
  const mode = app.mode;
  const settings = { ...app.settings[mode] };
  hideAlert(els.resultAlert);
  if (app.engine === 'loading' || app.engine === 'restarting' || app.engine === 'error') {
    if (!app.result) els.resultPlaceholder.textContent = COPY.engineWaiting;
  } else setPill('Processing…', 'busy');
  if (!app.result) els.resultPlaceholder.hidden = false;
  app.client.run(mode, app.photo.imageData, settings).then((r) => {
    if (req !== app.req) return;        // a newer request exists: drop this stale result
    showResult(mode, settings, r);
  }).catch((err) => {
    if (err.name === 'AbortError' || req !== app.req) return;
    if (err.name === 'LoadError') { console.error('[studio] engine load failed:', err); engineFailed(); return; }
    app.jobFailed = true;
    setPill('Needs attention', 'error');
    showAlert(els.resultAlert, friendlyError(err, 'job'), [{ label: 'Try again', onClick: scheduleRender }]);
  });
}

function showResult(mode, settings, r) {
  if (app.resultUrl) { URL.revokeObjectURL(app.resultUrl); app.resultUrl = null; }
  const ms = Math.round(r.ms);
  const total = Math.round(r.totalMs);
  let detail;
  els.resultPlaceholder.hidden = true;
  if (r.kind === 'png') {
    app.resultUrl = URL.createObjectURL(r.pngBlob);
    const blocks = `${Math.round(r.width / settings.pixelSize)} by ${Math.round(r.height / settings.pixelSize)} blocks`;
    els.resultImg.src = app.resultUrl;
    els.resultImg.alt = `Pixel art version, ${blocks}, ${settings.colors} colours`;
    els.resultImg.hidden = false;
    els.asciiWrap.hidden = true;
    detail = `${r.width} × ${r.height} px · ${settings.colors} colours`;
    app.result = { mode, settings, ms, totalMs: total, width: r.width, height: r.height, blob: r.pngBlob };
  } else {
    els.asciiPre.textContent = r.text;
    els.asciiPre.style.setProperty('--ascii-cols', String(r.columns));
    els.asciiPre.setAttribute('aria-label', `ASCII art, ${r.columns} columns by ${r.rows} rows`);
    els.asciiWrap.hidden = false;
    els.resultImg.hidden = true;
    detail = `${r.columns} × ${r.rows} characters`;
    app.result = { mode, settings, ms, totalMs: total, columns: r.columns, rows: r.rows, text: r.text,
      blob: new Blob([r.text], { type: 'text/plain' }) };
  }
  els.timing.textContent = `Processed in ${ms} ms · ${detail} · total ${total} ms`;
  els.timing.hidden = false;
  setPill(`Done in ${ms} ms`, 'ok');
  updateButtons();
}

function updateButtons() {
  const has = !!app.result && app.result.mode === app.mode;
  els.saveBtn.disabled = !app.result || app.saving;
  els.exportPng.disabled = !has;
  els.exportTxt.disabled = !has;
  els.copyBtn.disabled = !has;
}

/* ---------- controls ---------- */
function bindRange(id, mode, key) {
  const input = els[id];
  const out = document.getElementById(`${input.id}-out`);
  updateRangeFill(input);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    app.settings[mode][key] = v;
    out.textContent = String(v);
    updateRangeFill(input);
    scheduleRender();                   // worker-client debounces (150 ms) and keeps one pending job
    persistSoon();
  });
}

function bindSwitch(id, mode, key) {
  const input = els[id];
  const label = document.getElementById(`${id}-state`);
  input.addEventListener('change', () => {
    app.settings[mode][key] = input.checked;
    label.textContent = input.checked ? 'On' : 'Off';
    scheduleRender();
    persistSoon();
  });
}

function setMode(mode, { render = true } = {}) {
  app.mode = mode;
  document.querySelector(`input[name="mode"][value="${mode}"]`).checked = true;
  els.pixelControls.hidden = mode !== 'pixel';
  els.asciiControls.hidden = mode !== 'ascii';
  els.exportPixel.hidden = mode !== 'pixel';
  els.exportAscii.hidden = mode !== 'ascii';
  if (render && app.photo) { clearResult(); scheduleRender(); }
  updateButtons();
}

function applySettingsToControls() {
  const p = app.settings.pixel, a = app.settings.ascii;
  els.pixelSize.value = p.pixelSize; els.pixelSizeOut.textContent = p.pixelSize;
  els.colors.value = p.colors; els.colorsOut.textContent = p.colors;
  els.outline.checked = p.outline; els.outlineState.textContent = p.outline ? 'On' : 'Off';
  els.columns.value = a.columns; els.columnsOut.textContent = a.columns;
  els.invert.checked = a.invert; els.invertState.textContent = a.invert ? 'On' : 'Off';
  for (const id of ['pixelSize', 'colors', 'columns']) updateRangeFill(els[id]);
}

function clampInt(v, lo, hi, dflt) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
}

function normalizeSettings(s = {}) {
  const p = s.pixel || {}, a = s.ascii || {};
  return {
    pixelSize: clampInt(p.pixelSize, 2, 32, 8), colors: clampInt(p.colors, 2, 32, 16), outline: !!p.outline,
    columns: clampInt(a.columns, 40, 200, 100), invert: !!a.invert,
  };
}

function persistSoon() {
  if (!app.dbReady) return;
  clearTimeout(app.saveTimer);
  app.saveTimer = setTimeout(() => {
    db.putSettings({ mode: app.mode, pixel: app.settings.pixel, ascii: app.settings.ascii })
      .catch((err) => console.error('[studio] could not store settings', err));
  }, 400);
}

/* ---------- save ---------- */
async function makeThumb(sourceBlob) {
  const bmp = await createImageBitmap(sourceBlob);
  try {
    const s = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
    const c = makeCanvas(Math.max(1, Math.round(bmp.width * s)), Math.max(1, Math.round(bmp.height * s)));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await canvasToBlob(c, 'image/webp', 0.85);
  } finally { bmp.close(); }
}

async function save() {
  const r = app.result;
  if (!r || app.saving) return;
  app.saving = true;
  hideAlert(els.saveAlert);
  els.saveBtn.disabled = true;
  els.saveBtn.setAttribute('aria-busy', 'true');
  els.saveBtn.classList.add('is-loading');
  els.saveBtn.textContent = 'Saving…';
  try {
    const render = { mode: r.mode, settings: r.settings, blob: r.blob, ms: r.ms };
    let project;
    if (app.projectId && !(await withTimeout(db.getProject(app.projectId), DB_TIMEOUT_MS, 'check project'))) {
      app.projectId = null;             // deleted in another tab: save as a new project
      app.renderCount = 0;
    }
    if (app.projectId) project = { id: app.projectId };
    else {
      const thumbBlob = await withTimeout(makeThumb(app.photo.sourceBlob), THUMB_TIMEOUT_MS, 'thumbnail');
      project = { name: app.photo.name, sourceBlob: app.photo.sourceBlob, thumbBlob,
        width: app.photo.imageData.width, height: app.photo.imageData.height };
    }
    const saved = await withTimeout(db.saveProject(project, render), SAVE_TIMEOUT_MS, 'save');
    app.projectId = saved.project.id;
    app.renderCount += 1;
    setPill('Saved to gallery', 'ok');
    const count = ` · ${app.renderCount} ${app.renderCount === 1 ? 'render' : 'renders'}`;
    els.photoInfo.textContent = `Photo: ${app.photo.origW} × ${app.photo.origH} px${count}`;
    if (!app.persistAsked) { app.persistAsked = true; db.requestPersist(); }
    await refreshGallery();
  } catch (err) {
    const msg = friendlyError(err, 'save');
    const actions = err.name === 'QuotaExceededError'
      ? [{ label: 'Export this render', onClick: exportFile }, { label: 'Open gallery', onClick: () => els.galleryTitle.focus() }]
      : [{ label: 'Retry', onClick: save }];
    showAlert(els.saveAlert, msg, actions);
    setPill('Needs attention', 'error');
  } finally {
    app.saving = false;
    els.saveBtn.removeAttribute('aria-busy');
    els.saveBtn.classList.remove('is-loading');
    els.saveBtn.textContent = 'Save';
    updateButtons();
  }
}

/* ---------- export ---------- */
function exportFile() {
  const r = app.result;
  if (!r) return;
  const name = safeName(app.photo.name) + (r.mode === 'pixel' ? '-pixel.png' : '-ascii.txt');
  hideAlert(els.exportAlert);
  try {
    downloadBlob(r.blob, name);
    setPill(`Exported ${name}`, 'ok');
  } catch (err) {
    console.error('[studio] download failed', err);
    showAlert(els.exportAlert, COPY.downloadFailed);
  }
}

async function copyText() {
  const r = app.result;
  if (!r || r.mode !== 'ascii') return;
  hideAlert(els.exportAlert);
  try {
    await navigator.clipboard.writeText(r.text);
    setPill('Copied to clipboard', 'ok');
  } catch (err) {
    console.error('[studio] clipboard failed', err);
    showAlert(els.exportAlert, COPY.copyFailed);
    els.asciiPre.focus();
  }
}

/* ---------- gallery ---------- */
function setGalleryState({ msg = '', empty = false } = {}) {
  els.galleryMsg.textContent = msg;
  els.galleryMsg.hidden = !msg;
  els.galleryEmpty.hidden = !empty;
}

async function initDb() {
  setGalleryState({ msg: COPY.dbOpening });
  hideAlert(els.galleryAlert);
  hideAlert(els.dbBanner);
  try {
    await db.openDB();   // no options: the shared cached connection; db.js times out after 10 s
    app.dbReady = true;
    hideAlert(els.dbBanner);
    const s = await withTimeout(db.getSettings(), DB_TIMEOUT_MS, 'settings');
    if (s && Object.keys(s).length) {
      const n = normalizeSettings(s);
      app.settings.pixel = { pixelSize: n.pixelSize, colors: n.colors, outline: n.outline };
      app.settings.ascii = { columns: n.columns, invert: n.invert };
      applySettingsToControls();
      if (s.mode === 'ascii' || s.mode === 'pixel') setMode(s.mode, { render: false });
    }
    await refreshGallery();
  } catch (err) {
    setGalleryState();
    const blocked = err.name === 'BlockedError';
    const msg = friendlyError(err, 'db');
    if (blocked) showAlert(els.dbBanner, msg, [{ label: 'Retry', onClick: initDb }], 'banner');
    else showAlert(els.galleryAlert, msg, [{ label: 'Retry', onClick: initDb }]);
  }
}

async function refreshGallery() {
  setGalleryState({ msg: COPY.dbLoading });
  const projects = await withTimeout(db.listProjects({ limit: 50 }), DB_TIMEOUT_MS, 'list projects');
  const counts = await withTimeout(Promise.all(projects.map((p) => db.listRenders(p.id).then((r) => r.length))), DB_TIMEOUT_MS, 'count renders');
  app.thumbUrls.forEach((u) => URL.revokeObjectURL(u));
  app.thumbUrls = [];
  els.galleryList.replaceChildren();
  projects.forEach((p, i) => els.galleryList.append(projectCard(p, counts[i])));
  setGalleryState({ empty: projects.length === 0 });
  markCurrent();
}

function projectCard(p, count) {
  const li = document.createElement('li');
  li.className = 'card';
  li.dataset.id = p.id;
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'card-open';
  const img = document.createElement('img');
  img.className = 'card-thumb';
  img.width = 72; img.height = 72;
  img.alt = `${p.name}, saved ${formatDate(p.createdAt)}`;
  if (p.thumbBlob) { const u = URL.createObjectURL(p.thumbBlob); app.thumbUrls.push(u); img.src = u; }
  const text = document.createElement('span');
  text.className = 'card-text';
  const name = document.createElement('span');
  name.className = 'card-name';
  name.textContent = p.name;
  name.title = p.name;
  const meta = document.createElement('span');
  meta.className = 'card-meta';
  meta.textContent = `${formatDate(p.createdAt)} · ${count} ${count === 1 ? 'render' : 'renders'}`;
  const now = document.createElement('span');
  now.className = 'card-now';
  now.textContent = 'Open now';
  now.hidden = true;
  text.append(name, meta, now);
  open.append(img, text);
  open.setAttribute('aria-label', `Open ${p.name}`);
  open.addEventListener('click', () => openProject(p.id));
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'btn btn-text-danger';
  del.textContent = 'Delete';
  del.setAttribute('aria-label', `Delete ${p.name}`);
  del.addEventListener('click', () => askDelete(p, count, del));
  li.append(open, del);
  return li;
}

function markCurrent() {
  for (const li of els.galleryList.children) {
    const cur = li.dataset.id === app.projectId;
    li.classList.toggle('is-current', cur);
    li.querySelector('.card-now').hidden = !cur;
  }
}

async function openProject(id) {
  setPill('Opening project…', 'busy');
  try {
    const [project, renders] = await withTimeout(Promise.all([db.getProject(id), db.listRenders(id)]), DB_TIMEOUT_MS, 'open project');
    if (!project || !project.sourceBlob) throw new Error('project has no source photo');
    const last = renders[0];
    if (last?.settings) {
      const n = normalizeSettings({ [last.mode]: last.settings });
      if (last.mode === 'pixel') app.settings.pixel = { pixelSize: n.pixelSize, colors: n.colors, outline: n.outline };
      if (last.mode === 'ascii') app.settings.ascii = { columns: n.columns, invert: n.invert };
      applySettingsToControls();
      setMode(last.mode, { render: false });
    }
    await loadPhoto(project.sourceBlob, project.name, { sourceBlob: project.sourceBlob, projectId: id, renderCount: renders.length });
    els.stage.scrollIntoView?.({ block: 'start' });
  } catch (err) {
    showAlert(els.galleryAlert, friendlyError(err, 'db'), [{ label: 'Retry', onClick: () => openProject(id) }]);
    setPill('Needs attention', 'error');
  }
}

/* ---------- delete ---------- */
function askDelete(p, count, opener) {
  app.pendingDelete = { id: p.id, opener };
  $('#delete-title').textContent = `Delete “${p.name}”?`;
  $('#delete-body').textContent = count > 0
    ? `This also deletes its ${count} ${count === 1 ? 'render' : 'renders'}. This can't be undone.`
    : "This can't be undone.";
  hideAlert(els.deleteAlert);
  openDialog(els.deleteDialog, opener);
  els.deleteCancel.focus();
}

async function confirmDelete() {
  const { id, opener } = app.pendingDelete || {};
  if (!id) return;
  els.deleteConfirm.disabled = true;
  els.deleteConfirm.textContent = 'Deleting…';
  try {
    const li = opener.closest('li');
    const next = li.nextElementSibling || li.previousElementSibling;
    const nextId = next?.dataset.id;
    await withTimeout(db.deleteProject(id), DB_TIMEOUT_MS, 'delete');
    if (app.projectId === id) { app.projectId = null; app.renderCount = 0; els.photoInfo.textContent = app.photo ? `Photo: ${app.photo.origW} × ${app.photo.origH} px` : ''; }
    closeDialog(els.deleteDialog, document.body);
    await refreshGallery();
    setPill('Project deleted', 'ok');
    const target = nextId && els.galleryList.querySelector(`li[data-id="${CSS.escape(nextId)}"] .card-open`);
    (target || els.chooseBtn.offsetParent && els.chooseBtn || els.emptyChooseBtn).focus();
  } catch (err) {
    showAlert(els.deleteAlert, friendlyError(err, 'delete'), [{ label: 'Retry', onClick: confirmDelete }]);
  } finally {
    els.deleteConfirm.disabled = false;
    els.deleteConfirm.textContent = 'Delete';
  }
}

/* ---------- settings and reset ---------- */
async function openSettings() {
  els.setProjects.textContent = '…';
  els.setStorage.textContent = '…';
  els.setPersist.textContent = '';
  openDialog(els.settingsDialog, els.settingsBtn);
  els.settingsClose.focus();
  try {
    const [list, est] = await withTimeout(Promise.all([
      app.dbReady ? db.listProjects({ limit: 1000 }) : Promise.resolve([]), db.storageEstimate()]), DB_TIMEOUT_MS, 'settings');
    els.setProjects.textContent = String(list.length);
    els.setStorage.textContent = est.quota ? `${formatBytes(est.usage)} of ${formatBytes(est.quota)}` : formatBytes(est.usage);
    if (est.persisted === false) els.setPersist.textContent = 'Your browser may clear saved projects if the device is low on space. Export what you want to keep.';
  } catch (err) {
    console.error('[studio] settings info failed', err);
    els.setProjects.textContent = 'unknown';
    els.setStorage.textContent = 'unknown';
  }
}

async function doReset() {
  clearTimeout(app.saveTimer);          // a pending settings write must not recreate the DB mid-reset
  app.dbReady = false;
  const btns = [els.resetExport, els.resetCancel, els.resetConfirm];
  btns.forEach((b) => { b.disabled = true; });
  els.resetProgress.hidden = false;
  hideAlert(els.resetAlert);
  setPill('Resetting…', 'busy');
  try {
    await withTimeout((async () => {
      await db.resetAll();
      if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k);
      if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    })(), DB_TIMEOUT_MS + 2000, 'reset');
    location.reload();
  } catch (err) {
    app.dbReady = true;
    els.resetProgress.hidden = true;
    btns.forEach((b) => { b.disabled = false; });
    showAlert(els.resetAlert, friendlyError(err, 'reset'));
    setPill('Needs attention', 'error');
  }
}

/* ---------- service worker, offline ---------- */
function showUpdate(worker) {
  showAlert(els.updateBanner, COPY.newVersion, [{ label: 'Reload', onClick: () => {
    app.reloadRequested = true;
    worker.postMessage({ type: 'skipWaiting' });
  } }], 'banner');
}

function initServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (app.reloadRequested) location.reload();
  });
  Promise.resolve().then(() => navigator.serviceWorker.register('sw.js')).then((reg) => {
    if (!reg) return;
    app.swReg = reg;
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener?.('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(nw);
      });
    });
  }).catch((err) => console.error('[studio] service worker not registered (no offline copy):', err));
}

function onConnectivity() {
  if (app.engine === 'ready' && !/busy|error/.test(els.status.dataset.state)) idlePill();
}

/* ---------- wiring ---------- */
function wire() {
  els.chooseBtn.addEventListener('click', chooseFile);
  els.chooseAnotherBtn.addEventListener('click', chooseFile);
  els.emptyChooseBtn.addEventListener('click', chooseFile);
  els.fileInput.addEventListener('change', () => { handleFiles(els.fileInput.files); els.fileInput.value = ''; });

  // Drag and drop on the zone and on the whole stage (the picker button is the keyboard route).
  for (const zone of [els.dropZone, els.stage]) {
    const dragEnd = () => { zone.classList.remove('is-dragover'); els.dropTitle.textContent = DROP_TITLE; };
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('is-dragover');
      if (zone === els.dropZone) els.dropTitle.textContent = 'Drop to open';   // text, not colour alone
    });
    zone.addEventListener('dragleave', (e) => { if (!zone.contains(e.relatedTarget)) dragEnd(); });
    zone.addEventListener('drop', (e) => { e.preventDefault(); dragEnd(); handleFiles(e.dataTransfer?.files); });
  }
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());

  document.querySelectorAll('input[name="mode"]').forEach((r) =>
    r.addEventListener('change', () => { if (r.checked) { setMode(r.value); persistSoon(); } }));
  bindRange('pixelSize', 'pixel', 'pixelSize');
  bindRange('colors', 'pixel', 'colors');
  bindSwitch('outline', 'pixel', 'outline');
  bindRange('columns', 'ascii', 'columns');
  bindSwitch('invert', 'ascii', 'invert');

  els.saveBtn.addEventListener('click', save);
  els.exportPng.addEventListener('click', exportFile);
  els.exportTxt.addEventListener('click', exportFile);
  els.copyBtn.addEventListener('click', copyText);

  els.deleteCancel.addEventListener('click', () => closeDialog(els.deleteDialog));
  els.deleteConfirm.addEventListener('click', confirmDelete);

  els.settingsBtn.addEventListener('click', openSettings);
  els.settingsClose.addEventListener('click', () => closeDialog(els.settingsDialog, els.settingsBtn));
  els.settingsReset.addEventListener('click', () => {
    els.settingsDialog.close();
    hideAlert(els.resetAlert);
    openDialog(els.resetDialog, els.settingsBtn);
    els.resetCancel.focus();
  });
  els.resetCancel.addEventListener('click', () => closeDialog(els.resetDialog, els.settingsBtn));
  els.resetExport.addEventListener('click', () => {
    closeDialog(els.resetDialog, els.galleryTitle);
    els.galleryTitle.focus();
    setPill('Export your art from the gallery, then reset.', 'idle');
  });
  els.resetConfirm.addEventListener('click', doReset);
  // Escape closes natively; give focus back to the opener (Settings gear for both settings and reset).
  els.settingsDialog.addEventListener('close', () => { if (!els.resetDialog.open) els.settingsBtn.focus(); });
  els.resetDialog.addEventListener('close', () => { if (document.activeElement === document.body) els.settingsBtn.focus(); });

  window.addEventListener('online', onConnectivity);
  window.addEventListener('offline', onConnectivity);
  db.onDbBlocked(() => showAlert(els.dbBanner, COPY.dbBlocked, [{ label: 'Retry', onClick: initDb }], 'banner'));
  db.onDbVersionChange(() => {
    app.dbReady = false;
    showAlert(els.dbBanner, COPY.dbChanged, [{ label: 'Reload', onClick: () => location.reload() }], 'banner');
  });
}

wire();
applySettingsToControls();
setMode('pixel', { render: false });
initEngine();
initDb();
window.addEventListener('load', initServiceWorker);
