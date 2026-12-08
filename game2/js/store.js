/* 黃昏事務所 2.0｜正式版本化存檔（沿用 prototypes/gis/store.js 已驗證的保護機制）
   - 鍵 dalin2-save、備份前綴 dalin2-backup-、schemaVersion（2026-12-05 使用者核准）。
   - 絕不讀寫 v5.1 的 'dalin-sealed-proto-v5_1'；不讀取、不遷移原型存檔（dalin2-exp4-*、dalin2-gisproto-*）。
   - 損壞、未知格式、容量不足、寫入失敗、無法存取：保留原始資料、明確提示，不靜默清空。
   - 較新版本：唯讀，不重設、不覆寫，也不允許「開新進度」覆蓋。
   - 向後相容的選填欄位不升版（由 G2State.normalize 補預設）；不相容變更須升 SCHEMA 並在 MIGRATIONS 加遷移與測試。 */
(function (root) {
  'use strict';
  const APP = 'dalin2', SCHEMA = 1;
  const KEY = 'dalin2-save', DEV_KEY = 'dalin2-dev-save', BACKUP_PREFIX = 'dalin2-backup-';
  const FORBIDDEN = ['dalin-sealed-proto-v5_1'];   // v5.1：永遠不存取

  /** MIGRATIONS[n]：把第 n 版的 state 轉成第 n+1 版。目前只有第 1 版。 */
  const MIGRATIONS = {};
  function migrate(state, from) {
    if (from === SCHEMA) return state;
    if (!(from >= 1 && from < SCHEMA)) throw new Error(`無法辨識的舊存檔版本：${from}`);
    let s = state; for (let v = from; v < SCHEMA; v++) { if (!MIGRATIONS[v]) throw new Error(`缺少第 ${v} 版的遷移`); s = MIGRATIONS[v](s); }
    return s;
  }

  function makeStore(storage, opts = {}) {
    const key = opts.key || KEY;
    const st = { status: 'ok', message: '', raw: null, readOnly: false, lastError: null };
    const guard = k => { if (FORBIDDEN.includes(k)) throw new Error('禁止存取 v5.1 存檔鍵'); return k; };
    const S = { get: k => storage.getItem(guard(k)), set: (k, v) => storage.setItem(guard(k), v) };
    const now = () => (opts.now ? opts.now() : Date.now());
    function backupRaw(raw, why) {
      const k = BACKUP_PREFIX + now();
      try { S.set(k, raw); return { ok: true, key: k }; } catch (e) { return { ok: false, error: e.message, why }; }
    }
    function load() {
      let raw;
      try { raw = S.get(key); }
      catch (e) { Object.assign(st, { status: 'unavailable', readOnly: true, lastError: e.message, message: '無法存取瀏覽器儲存空間（可能是隱私模式或被封鎖）。可以遊玩，但進度不會保存。' }); return { state: null, status: st.status }; }
      if (raw == null) { Object.assign(st, { status: 'new', message: '' }); return { state: null, status: st.status }; }
      st.raw = raw;
      let env;
      try { env = JSON.parse(raw); }
      catch (e) {
        const b = backupRaw(raw, 'corrupt');
        Object.assign(st, { status: 'corrupt', readOnly: true, lastError: e.message,
          message: `筆記本受潮了，無法讀取舊進度。原始資料沒有被刪除${b.ok ? '，已另存備份' : '；自動備份失敗'}。目前是暫時的新進度，不會覆蓋原檔；確認後可選「備份後開新進度」。` });
        return { state: null, status: st.status, backup: b };
      }
      if (!env || env.app !== APP || typeof env.schemaVersion !== 'number' || !env.state) {
        const b = backupRaw(raw, 'unknown');
        Object.assign(st, { status: 'unknown', readOnly: true, message: '存檔格式無法辨識。原始資料保留，目前不會覆蓋。' });
        return { state: null, status: st.status, backup: b };
      }
      if (env.schemaVersion > SCHEMA) {
        Object.assign(st, { status: 'newer', readOnly: true, message: `這份存檔來自較新的版本（第 ${env.schemaVersion} 版，目前支援第 ${SCHEMA} 版）。為避免損壞，只讀不寫，也不會重設。` });
        return { state: null, status: st.status };
      }
      let state;
      try { state = migrate(env.state, env.schemaVersion); }
      catch (e) { const b = backupRaw(raw, 'migrate'); Object.assign(st, { status: 'unknown', readOnly: true, lastError: e.message, message: `舊存檔無法轉換（${e.message}）。原始資料保留${b.ok ? '並已備份' : ''}，目前不會覆蓋。` }); return { state: null, status: st.status }; }
      Object.assign(st, { status: 'ok', message: '', readOnly: false });
      return { state, status: 'ok', savedAt: env.savedAt };
    }
    function save(state) {
      if (st.readOnly) return { ok: false, skipped: true, status: st.status };
      const env = { app: APP, schemaVersion: SCHEMA, savedAt: now(), state };
      let txt; try { txt = JSON.stringify(env); } catch (e) { return fail(e, '資料無法序列化'); }
      try { S.set(key, txt); if (st.status === 'write-failed') Object.assign(st, { status: 'ok', message: '已恢復正常保存。' }); else if (st.status === 'new') st.status = 'ok'; return { ok: true, bytes: txt.length }; }
      catch (e) { return fail(e, /quota/i.test(e.name + e.message) ? '儲存空間不足' : '寫入失敗'); }
    }
    function fail(e, what) {
      Object.assign(st, { status: 'write-failed', lastError: e.message, message: `${what}：這次進度沒有存進瀏覽器（上一次成功的存檔仍保留）。畫面上的進度還在。` });
      return { ok: false, error: e.message };
    }
    /** 玩家明確選擇：損壞／無法辨識的原始資料先備份，才改用新進度；較新版本一律不允許 */
    function resolveStartNew() {
      if (st.status === 'newer') return { ok: false, error: '較新版本的存檔不允許在此覆蓋' };
      if (st.status === 'unavailable') return { ok: false, error: '無法存取儲存空間' };
      if (st.raw != null && (st.status === 'corrupt' || st.status === 'unknown')) { const b = backupRaw(st.raw, 'start-new'); if (!b.ok) return { ok: false, error: '備份失敗，未覆蓋原始資料：' + b.error }; }
      Object.assign(st, { status: 'ok', readOnly: false, message: '' }); return { ok: true };
    }
    return { load, save, resolveStartNew, info: () => Object.assign({}, st), key };
  }
  root.G2Store = { makeStore, migrate, APP, SCHEMA, KEY, DEV_KEY, BACKUP_PREFIX };
})(typeof window !== 'undefined' ? window : globalThis);
