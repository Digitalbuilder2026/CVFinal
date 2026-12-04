import * as db from '../../../public/js/db.js';

const raw = (name, version) => new Promise((res, rej) => {
  const r = indexedDB.open(name, version); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const text = (b) => new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsText(b); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const png = () => new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3])], { type: 'image/png' });
const bytes = async (b) => [...new Uint8Array(await b.arrayBuffer())].join(',');

window.tests = {
  async reset() { await db.resetAll(); return true; },

  async createListGet() {
    const a = await db.saveProject({ name: 'A', sourceBlob: png(), thumbBlob: png(), width: 10, height: 20 });
    await sleep(5);
    const b = await db.saveProject({ name: 'B', sourceBlob: png(), thumbBlob: png(), width: 1, height: 2 },
      { mode: 'pixel', settings: { pixelSize: 8 }, blob: png(), ms: 12 });
    await sleep(5);
    // update A: keeps createdAt, becomes newest
    const a2 = await db.saveProject({ id: a.project.id, name: 'A2' });
    const list = await db.listProjects();
    const got = await db.getProject(a.project.id);
    return {
      order: list.map((p) => p.name), noSource: list.every((p) => !('sourceBlob' in p)), hasThumb: list.every((p) => p.thumbBlob instanceof Blob),
      createdKept: a2.project.createdAt === a.project.createdAt && a2.project.updatedAt > a.project.updatedAt,
      uuid: /^[0-9a-f-]{36}$/.test(a.project.id), got: { name: got.name, w: got.width, src: got.sourceBlob instanceof Blob },
      missing: await db.getProject('nope'), firstRender: (await db.listRenders(b.project.id)).length, bId: b.project.id,
    };
  },

  async blobRoundTrip() {
    const p = await db.saveProject({ name: 'blobs' });
    const src = png();
    await db.addRender({ projectId: p.project.id, mode: 'pixel', settings: { colors: 16 }, blob: src, ms: 5 });
    await sleep(3);
    await db.addRender({ projectId: p.project.id, mode: 'ascii', settings: { columns: 80 }, blob: new Blob(['@@##\n..'], { type: 'text/plain' }), ms: 3 });
    const rs = await db.listRenders(p.project.id);
    const [t, i] = [rs[0], rs[1]];
    let missing = null;
    try { await db.addRender({ projectId: 'ghost', mode: 'pixel', settings: {}, blob: png() }); } catch (e) { missing = e.message; }
    let base64 = null;
    try { await db.addRender({ projectId: p.project.id, blob: 'data:image/png;base64,xx' }); } catch (e) { base64 = e.message; }
    return {
      modes: rs.map((r) => r.mode), textType: t.blob.type, text: await text(t.blob),
      pngIsBlob: i.blob instanceof Blob, pngType: i.blob.type, same: (await bytes(i.blob)) === (await bytes(src)), settings: i.settings, missing, base64, id: p.project.id,
    };
  },

  async count() { return (await db.listProjects()).length; },

  async cascade() {
    const p = await db.saveProject({ name: 'doomed' }, { mode: 'pixel', settings: {}, blob: png() });
    await db.addRender({ projectId: p.project.id, mode: 'pixel', settings: {}, blob: png() });
    const keep = await db.saveProject({ name: 'keeper' }, { mode: 'pixel', settings: {}, blob: png() });
    const before = (await db.listRenders(p.project.id)).length;
    await db.deleteProject(p.project.id);
    return { before, after: (await db.listRenders(p.project.id)).length, gone: (await db.getProject(p.project.id)) === null,
      keeperRenders: (await db.listRenders(keep.project.id)).length };
  },

  async settings() {
    const empty = await db.getSettings();
    await db.putSettings({ mode: 'ascii', pixelSize: 8, nested: { a: [1, 2] } });
    await db.putSettings({ mode: 'pixel', pixelSize: 12 });
    return { empty, after: await db.getSettings() };
  },

  async exportAll() {
    const x = await db.exportAll();
    return { json: JSON.stringify(x.manifest).length > 10, blobCount: x.blobCount, files: x.files.length,
      allBlobs: x.files.every((f) => f.blob instanceof Blob), projects: x.manifest.projects.length, renders: x.manifest.renders.length };
  },

  async estimate() { const e = await db.storageEstimate(); return { usage: typeof e.usage, quota: typeof e.quota, persisted: typeof e.persisted }; },

  // Another "tab" (raw connection, v1, WITHOUT handler) is open while a v2 open comes in: must time out readably, then clean up.
  async openTimeout() {
    const name = 'timeout-demo';
    await db.resetAll({ name });
    const old = await raw(name, 1); // no onversionchange on purpose
    let msg = null, ename = null, blocked = false; const t0 = performance.now();
    try { await db.openDB({ name, version: 2, timeoutMs: 400, onBlocked: () => { blocked = true; } }); } catch (e) { msg = e.message; ename = e.name; }
    const ms = performance.now() - t0;
    old.close();
    await sleep(100);
    await db.resetAll({ name });
    // no blocker: plain timeout name (timeoutMs 1 cannot finish)
    let plain = null; try { await db.openDB({ name: 'tiny', version: 1, timeoutMs: 0 }); } catch (e) { plain = e.name; }
    await db.resetAll({ name: 'tiny' });
    return { msg, ename, plain, blocked, ms: Math.round(ms) };
  },

  // Second tab upgrade: our connection (from openDB) must close itself so the v2 open succeeds, then a later call reopens.
  async versionChange() {
    const name = 'vc-demo';
    await db.resetAll({ name });
    const conn = await db.openDB({ name, version: 1 });
    let notified = false; db.onDbVersionChange(() => { notified = true; });
    const t0 = performance.now();
    const up = await raw(name, 2); // the "newer tab"
    up.close();
    const ms = performance.now() - t0;
    let closedErr = null;
    try { conn.transaction('settings'); } catch (e) { closedErr = e.name; }
    await db.resetAll({ name });
    return { upgradedQuickly: ms < 2000, closedErr, notifiedOnlyForCached: notified === false };
  },

  // Default connection: second-tab upgrade closes it, and the next API call transparently reopens... at v1 it fails with VersionError (readable).
  async cachedReopenAfterClose() {
    await db.putSettings({ k: 1 });
    const up = await raw('pixel-ascii-studio', 2); up.close(); // newer tab bumps version, our cached conn closes
    let msg = null;
    try { await db.getSettings(); } catch (e) { msg = e.message; }
    await db.resetAll();
    const again = await db.getSettings(); // fresh DB at v1
    return { msg, again };
  },

  async reset2() {
    await db.saveProject({ name: 'x' });
    await db.resetAll();
    return { projects: (await db.listProjects()).length, settings: await db.getSettings() };
  },

  async quotaMessage() {
    // Simulate: a failing put surfaces readable error name. We can't fill the disk; check mapping through a DataCloneError path instead.
    let name = null, msg = null;
    try { await db.saveProject({ name: 'bad', sourceBlob: () => 1 }); } catch (e) { name = e.name; msg = e.message; }
    return { name, hasMsg: !!msg };
  },
};
