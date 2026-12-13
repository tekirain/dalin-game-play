// 黃昏事務所 2.0｜R1 框架單元測試（Node，無外部套件）。層級：程式自動測試。
// 用法（專案根目錄）：node game2/tests/unit.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console, Math, JSON, Object, Array, Set, Map, Number, String, Error, Date, isFinite, Infinity }); ctx.globalThis = ctx;
['js/store.js', 'js/evidence.js', 'js/research.js', 'js/state.js', 'js/gis/crs.js'].forEach(f => vm.runInContext(readFileSync(join(DIR, f), 'utf8'), ctx, { filename: f }));
const { G2Store: ST, G2Evidence: EV, G2State: GS, G2Research: RS } = ctx;
const res = []; const t = (id, name, fn) => { try { res.push([id, name, 'PASS', fn() || '']); } catch (e) { res.push([id, name, 'FAIL', e.message]); } };
const eq = (a, b, w) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${w}：${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
const ok = (c, w) => { if (!c) throw new Error(w); };

// 記憶體儲存空間（可模擬寫入失敗）
function mem(init = {}) { const d = Object.assign({}, init); let fail = null;
  return { d, failNext: e => fail = e, getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { if (fail) { const e = fail; fail = null; throw e; } d[k] = String(v); }, keys: () => Object.keys(d) }; }
const LEG = 'dalin-sealed-proto-v5_1';

// ---------- 存檔 ----------
t('S01', '鍵名與版本：dalin2-save、dalin2-backup-、schemaVersion 1', () => { eq([ST.KEY, ST.BACKUP_PREFIX, ST.SCHEMA], ['dalin2-save', 'dalin2-backup-', 1], '常數'); });
t('S02', '新進度 → 存檔 → 讀回相同內容（外層 app／schemaVersion／savedAt）', () => { const m = mem(), s = ST.makeStore(m); eq(s.load().status, 'new', '新');
  const st = GS.blank(); st.day = 2; s.save(st); const env = JSON.parse(m.d['dalin2-save']); eq([env.app, env.schemaVersion, typeof env.savedAt], ['dalin2', 1, 'number'], '外層');
  eq(ST.makeStore(m).load().state.day, 2, '讀回'); });
t('S03', '絕不讀寫 v5.1 存檔：v5.1 鍵原樣保留，也無法透過 store 存取', () => { const m = mem({ [LEG]: 'V51' }), s = ST.makeStore(m); s.load(); s.save(GS.blank()); eq(m.d[LEG], 'V51', 'v5.1');
  let threw = false; try { ST.makeStore({ getItem: k => { if (k === LEG) throw new Error('x'); return null; }, setItem() {} }).load(); } catch (e) { threw = true; } ok(!threw, '不應讀取 v5.1 鍵'); });
t('S04', '損壞存檔：原始資料保留、自動備份、唯讀（不覆蓋）', () => { const m = mem({ 'dalin2-save': '{壞' }), s = ST.makeStore(m); const r = s.load(); eq(r.status, 'corrupt', '狀態');
  s.save(GS.blank()); eq(m.d['dalin2-save'], '{壞', '未覆蓋'); ok(m.keys().some(k => k.startsWith('dalin2-backup-')), '有備份'); });
t('S05', '較新版本存檔：唯讀、不重設、不覆寫，也不能「開新進度」覆蓋', () => { const raw = JSON.stringify({ app: 'dalin2', schemaVersion: 99, savedAt: 1, state: { day: 5 } }); const m = mem({ 'dalin2-save': raw }), s = ST.makeStore(m);
  eq(s.load().status, 'newer', '狀態'); s.save(GS.blank()); eq(m.d['dalin2-save'], raw, '未覆寫'); eq(s.resolveStartNew().ok, false, '不可開新'); eq(m.d['dalin2-save'], raw, '仍未覆寫'); });
t('S06', '寫入失敗（容量不足）：回報失敗、上一次存檔仍在、之後可恢復', () => { const m = mem(), s = ST.makeStore(m); s.load(); s.save(Object.assign(GS.blank(), { day: 1 }));
  m.failNext(Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' })); const r = s.save(Object.assign(GS.blank(), { day: 2 })); eq(r.ok, false, '失敗'); eq(s.info().status, 'write-failed', '狀態');
  eq(JSON.parse(m.d['dalin2-save']).state.day, 1, '上一次仍在'); eq(s.save(Object.assign(GS.blank(), { day: 3 })).ok, true, '恢復'); });
t('S07', '原型存檔不遷移、不讀取（dalin2-exp4-save、dalin2-gisproto-save）', () => { const m = mem({ 'dalin2-exp4-save': 'P4', 'dalin2-gisproto-save': 'GP' }), s = ST.makeStore(m); eq(s.load().status, 'new', '視為新進度'); s.save(GS.blank()); eq([m.d['dalin2-exp4-save'], m.d['dalin2-gisproto-save']], ['P4', 'GP'], '原型存檔不變'); });
t('S08', '向後相容：舊存檔缺少的選填欄位由 normalize 補預設值，不升版', () => { const st = GS.normalize({ day: 3, tools: { T01: { got: { day: 0 } } } }); eq([st.day, st.tools.T01.got.day, st.tools.T02.got, typeof st.evidence.results, st.closure], [3, 0, null, 'object', null], '補齊'); });
t('S09', '版本遷移表：遷移從舊版逐版執行（目前 v1 沒有遷移，表結構可用）', () => { eq(ST.migrate({ day: 1 }, 1).day, 1, 'v1 不變'); let threw = false; try { ST.migrate({}, 0); } catch (e) { threw = true; } ok(threw, '未知舊版要明確失敗，不默默接受'); });
t('S10', '開發者測試存檔使用獨立鍵 dalin2-dev-save，不碰正式存檔', () => { const m = mem({ 'dalin2-save': 'REAL' }), s = ST.makeStore(m, { key: 'dalin2-dev-save' }); s.load(); s.save(GS.blank()); eq(m.d['dalin2-save'], 'REAL', '正式存檔'); ok('dalin2-dev-save' in m.d, '開發存檔'); });

// ---------- 證據與相依 ----------
const done = (s, k, conclusion, result = {}) => EV.put(s, k, { result, conclusion });
t('E01', 'E01～E17 共 17 項；每項相依只指向較早的證據或輸入（無循環）', () => { const ks = Object.keys(EV.NODES); eq(ks.length, 17, '數量');
  ks.forEach((k, i) => EV.NODES[k].deps.forEach(d => ok(d.startsWith('in_') || ks.indexOf(d) < i, `${k} 相依 ${d} 順序錯誤`))); });
t('E02', '未取得 → 完成後有效', () => { const s = GS.blank(); eq(EV.status(s, 'E02'), '未取得', '起始'); done(s, 'E02', { ok: true }); eq(EV.status(s, 'E02'), '有效', '完成'); });
t('E03', '上游輸入變更 → 受影響的下游過期；不相關的證據不受影響', () => { const s = GS.blank();
  done(s, 'E02', 1); done(s, 'E03', 1); done(s, 'E04', { cands: ['A', 'B', 'C'] }); done(s, 'E07', { rail: 1 }); done(s, 'E10', 1);
  EV.bump(s, 'in_pairs'); eq(['E04', 'E07', 'E10'].map(k => EV.status(s, k)), ['過期', '有效', '有效'], '只影響 E04'); });
t('E04', '過期沿相依圖傳遞到更下游（E04 過期 → E06、E08、E13 過期）', () => { const s = GS.blank();
  ['E01', 'E02', 'E03'].forEach(k => done(s, k, 1)); done(s, 'E04', 'r'); done(s, 'E06', ['A', 'B', 'C']); done(s, 'E07', 1); done(s, 'E08', ['A', 'B']); done(s, 'E09', ['A', 'B']);
  done(s, 'E10', 1); done(s, 'E11', 1); done(s, 'E12', 1); done(s, 'E13', { pick: 'A' });
  EV.bump(s, 'in_pairs'); eq(['E04', 'E06', 'E08', 'E09', 'E13', 'E12'].map(k => EV.status(s, k)), ['過期', '過期', '過期', '過期', '過期', '有效'], '傳遞'); });
t('E05', '自動重算：更新實際結果與輸入版本（不是只拿掉過期標記）；結論不變 → 恢復有效', () => { const s = GS.blank(); done(s, 'E02', 1); done(s, 'E03', 1);
  done(s, 'E04', { cands: { A: [1, 2] } }, { rmse: 12.1 }); const v0 = s.evidence.results.E04.ver, d0 = JSON.stringify(s.evidence.results.E04.deps);
  EV.bump(s, 'in_pairs');
  const rep = EV.autoRecompute(s, { E04: () => ({ conclusion: { cands: { A: [1, 2] } }, result: { rmse: 13.4 } }) });
  const r = s.evidence.results.E04;
  eq([EV.status(s, 'E04'), r.result.rmse, r.ver === v0 + 1, JSON.stringify(r.deps) !== d0, rep.recomputed], ['有效', 13.4, true, true, ['E04']], '更新'); });
t('E06', '自動重算後結論改變 → 只有該證據「待確認」，玩家確認後恢復有效；不重置日程', () => { const s = GS.blank(); s.day = 4; done(s, 'E02', 1); done(s, 'E03', 1); done(s, 'E04', { cands: 'ABC' });
  EV.bump(s, 'in_pairs'); const rep = EV.autoRecompute(s, { E04: () => ({ conclusion: { cands: 'ABD' }, result: {} }) });
  eq([EV.status(s, 'E04'), rep.needConfirm, s.day], ['待確認', ['E04'], 4], '待確認'); EV.confirm(s, 'E04'); eq(EV.status(s, 'E04'), '有效', '確認後'); });
t('E07', '有效性依各證據實際相依判斷：E13 結論相同、但上游 E12 版本變了仍算過期', () => { const s = GS.blank(); done(s, 'E10', 1); done(s, 'E11', 1); done(s, 'E12', { m: 1 }); done(s, 'E13', { pick: 'A' });
  EV.put(s, 'E12', { result: { m: 2 }, conclusion: { m: 1 } }); eq(EV.status(s, 'E13'), '過期', 'E12 重算過，E13 要重算'); });
t('E08', '無法自動重算的過期證據保持過期，回報 failed，不假裝有效', () => { const s = GS.blank(); done(s, 'E02', 1); done(s, 'E03', 1); done(s, 'E04', 1); EV.bump(s, 'in_pairs');
  const rep = EV.autoRecompute(s, {}); eq([EV.status(s, 'E04'), rep.pending], ['過期', ['E04']], '保持過期'); });
t('E09', '工具取得與首次使用不受證據過期影響', () => { const s = GS.blank(); GS.unlockTool(s, 'T03', 1); GS.markFirstUse(s, 'T03', 2); done(s, 'E02', 1); done(s, 'E03', 1); done(s, 'E04', 1);
  EV.bump(s, 'in_pairs'); eq([s.tools.T03.got.day, s.tools.T03.firstUse.day, EV.status(s, 'E04')], [1, 2, '過期'], '工具紀錄保留'); });
t('E10', '首次使用只記第一次，之後不覆寫', () => { const s = GS.blank(); GS.unlockTool(s, 'T05', 2); GS.markFirstUse(s, 'T05', 2); GS.markFirstUse(s, 'T05', 4); eq(s.tools.T05.firstUse.day, 2, '首次'); });
t('E11', '印記：三項全有效才成立；任一過期即不成立', () => { const s = GS.blank(); ['E01', 'E02', 'E03'].forEach(k => done(s, k, 1)); eq(EV.sealOk(s, 'history'), true, '歷史之印');
  EV.bump(s, 'in_crs'); eq(EV.sealOk(s, 'history'), false, '過期後'); });
t('E12', '終章檢查：所有必要證據與結案有效才可開箱', () => { const s = GS.blank(); eq(EV.finaleReady(s).ok, false, '空');
  Object.keys(EV.NODES).forEach(k => done(s, k, 1)); GS.setClosure(s, { ending: 'solved', place: 'A' }, 'closed'); eq(EV.finaleReady(s).ok, true, '全部有效');
  EV.bump(s, 'in_style'); const r = EV.finaleReady(s); eq([r.ok, r.bad.includes('E15'), r.bad.includes('E16')], [false, true, true], '過期列出'); });
t('E13', '測試資料（test）在正式存檔讀入時被排除，不會成為玩家成果', () => { const s = GS.blank(); EV.put(s, 'E02', { result: 1, conclusion: 1, test: true }); done(s, 'E03', 1);
  const n = GS.normalize(JSON.parse(JSON.stringify(s)), { allowTest: false }); eq([!!n.evidence.results.E02, !!n.evidence.results.E03], [false, true], '排除測試');
  const d = GS.normalize(JSON.parse(JSON.stringify(s)), { allowTest: true }); eq(!!d.evidence.results.E02, true, '開發存檔保留'); });

// ---------- 結案快照 ----------
t('C01', '只保留最新一次結案；來源 closed／rebuilt 保留', () => { const s = GS.blank(); done(s, 'E13', { pick: 'A' });
  GS.setClosure(s, { ending: 'solved', place: 'A' }, 'closed'); GS.setClosure(s, { ending: 'solved', place: 'B' }, 'closed'); eq([s.closure.place, s.closure.source, Array.isArray(s.closures)], ['B', 'closed', false], '最新');
  GS.setClosure(s, { ending: 'solved', place: 'A' }, 'rebuilt'); eq([s.closure.source, !!s.closure.at], ['rebuilt', false], 'rebuilt 沒有結案時間'); });
t('C02', '結案快照綁定 E13 版本：E13 重算或過期 → 結案過期（不覆寫快照）', () => { const s = GS.blank(); EV.ORDER.slice(0, 12).forEach(k => done(s, k, 1)); done(s, 'E13', { pick: 'A' });
  GS.setClosure(s, { ending: 'solved', place: 'A' }, 'closed'); eq(EV.closureStatus(s), '有效', '有效'); const k = JSON.stringify(s.closure);
  EV.bump(s, 'in_landuse'); eq([EV.closureStatus(s), JSON.stringify(s.closure) === k], ['過期', true], '過期不覆寫'); });

// ---------- 日程與工具解鎖（GDD 第 10 節） ----------
t('D01', '序章～終章 7 段；工具全部主動取得，開始一天不發工具，結算保底補發（V0.3.4 D02；R3.1 階段 3）：序章 T01、D1 T02、D2 T03／T04、D3 T05／T06／T07、D4 T08＋末 T09', () => {
  const s = GS.blank(); const got = () => Object.keys(s.tools).filter(k => s.tools[k].got).join(',');
  GS.startDay(s, 0); const a = got(); GS.endDay(s, 0); const a2 = got(); GS.startDay(s, 1); const b = got(); GS.endDay(s, 1); const c = got(); GS.startDay(s, 2); GS.endDay(s, 2); GS.startDay(s, 3); const d = got(); GS.endDay(s, 3); const e = got(); GS.startDay(s, 4); GS.endDay(s, 4); const f = got();
  eq([GS.DAYS.length, a, a2, b, c, d, e, f], [7, '', 'T01', 'T01', 'T01,T02', 'T01,T02,T03,T04', 'T01,T02,T03,T04,T05,T06,T07', 'T01,T02,T03,T04,T05,T06,T07,T08,T09'], '解鎖'); });
t('CRS01', '座標轉換（js/gis/crs.js）：EPSG GN7-2 OSGB 範例正算誤差 < 2 cm、反算回原點；大林站 4326→3826→4326 誤差 < 1 cm；誤選 TM2 119 偏離 > 150 km；公尺當經緯度會被拒絕', () => {
  const C = ctx.G2CRS, OS = { ell: { a: 6377563.396, f: 1 / 299.3249646 }, lon0: -2, lat0: 49, k0: 0.9996012717, fe: 400000, fn: -100000 };
  const lon = 0.5, lat = 50.5, xy = C.forward(OS, lon, lat), back = C.inverse(OS, xy[0], xy[1]);
  const st = [120.455844, 23.601096], tw = C.convert(st, 'EPSG:4326', 'EPSG:3826').xy, rt = C.convert(tw, 'EPSG:3826', 'EPSG:4326').xy, wrong = C.convert(tw, 'EPSG:3825', 'EPSG:4326').xy;
  eq([Math.abs(xy[0] - 577274.99) < 0.02, Math.abs(xy[1] - 69740.50) < 0.02, Math.abs(back[0] - lon) < 1e-8 && Math.abs(back[1] - lat) < 1e-8, C.dist(st, rt) < 0.01, C.dist(st, wrong) > 150000, C.convert(tw, 'EPSG:4326', 'EPSG:3826').ok, C.convert([12, 34], 'EPSG:3826', 'EPSG:4326').ok],
    [true, true, true, true, true, false, false]); });
t('D02', '每日結算資料：當日新取得工具、當日首次使用工具（只列當天）', () => { const s = GS.blank(); GS.startDay(s, 2); GS.markFirstUse(s, 'T01', 1); GS.markFirstUse(s, 'T04', 2);
  GS.unlockTool(s, 'T04', 2); const r = GS.settlement(s, 2); eq([r.newTools, r.firstUsed], [['T04'], ['T04']], '結算'); });
t('D02b', 'R3.1：開始一天不自動發工具；已取得的不重複、不覆寫取得日；結算只補發缺少的必要工具', () => { const s = GS.blank(); GS.startDay(s, 3); const a = Object.keys(s.tools).filter(k => s.tools[k].got).length;
  GS.unlockTool(s, 'T06', 3); const at = s.tools.T06.got.at; GS.unlockTool(s, 'T06', 3); GS.endDay(s, 3); eq([a, s.tools.T06.got.at === at, !!s.tools.T05.got, !!s.tools.T07.got, !!s.tools.T08.got], [0, true, true, true, false]); });

// ---------- R2 第四日：暫代前三日、雙胞胎地塊判定、證據與結案快照 ----------
ctx.window = ctx;
['js/gis/gislib.js', 'js/gis/casedata.js', 'js/stubs.js', 'js/tools.js', 'js/cards.js', 'js/hints.js', 'js/day4/logic.js', 'js/day4/day4.js'].forEach(f => vm.runInContext(readFileSync(join(DIR, f), 'utf8'), ctx, { filename: f }));
const { Day4: D, G2Stubs: SB, G2Day4: D4 } = ctx;
const toDay4 = () => { const s = GS.blank(); for (let d = 0; d < 4; d++) { GS.startDay(s, d); GS.endDay(s, d); if (d >= 1) SB.fillDay(s, d); } GS.startDay(s, 4); return s; };
const pct = an => Object.fromEntries(an.cands.map(z => [z, Math.round(an.zones[z].ratio * 1000) / 10]));
t('R01', '暫代前三日：E01～E09 標 stub；候選由 E08 雙環域 ∩ E09 1966 年路網算出（A、B），終章不承認暫代', () => { const s = toDay4();
  ok(EV.ORDER.slice(0, 9).every(k => EV.isStub(s, k) && EV.status(s, k) === '有效'), '前九項暫代且有效'); eq(SB.candidates(s), ['A', 'B'], '候選');
  const f = EV.finaleReady(s); ok(!f.ok && ['E01', 'E09'].every(k => f.bad.includes(k)), '暫代不能開箱');
  const r = s.evidence.results.E01; SB.fillDay(s, 1); eq(s.evidence.results.E01.ver, r.ver + 1, '暫代可被重產'); EV.put(s, 'E01', { result: {}, conclusion: 'player' }); SB.fillDay(s, 1); eq(s.evidence.results.E01.conclusion, 'player', '玩家成果不被暫代覆蓋'); });
t('R02', '判定黃金值（正確描圖、「？」＝空地）：standard A 80.0／B 50.0 → A；bmatch → B；both、neither；boundary 恰好 2/3 不算', () => {
  const run = sc => { const a = D.analyze(sc, { cut: D.truthCut(sc), cls: '空地' }, ['A', 'B']); return [a.verdict, a.answer, pct(a)]; };
  eq(run('standard'), ['unique', 'A', { A: 80, B: 50 }], 'standard'); eq(run('bmatch')[1], 'B', 'bmatch'); eq(run('both')[0], 'both', 'both'); eq(run('neither')[0], 'neither', 'neither');
  const b = D.analyze('boundary', { cut: D.truthCut('boundary'), cls: '空地' }, ['A', 'B']); eq(b.verdict, 'neither', 'boundary'); ok(Object.values(b.zones).some(z => z.equal && !z.pass), '恰好 2/3 標 equal 不通過'); });
t('R03', '描圖錯誤：沒修正（偏 8 m）會讓 standard 兩地都不符合；「？」未判讀不能點燈；吸附只對齊影像真的有的邊界', () => {
  eq(D.analyze('standard', { cut: D.startCut('standard'), cls: '空地' }, ['A', 'B']).verdict, 'neither', '未修正'); eq(D.analyze('standard', { cut: 40, cls: null }, ['A', 'B']).ok, false, '未判讀');
  const tc = D.truthCut('standard'); eq([D.snapCut('standard', tc + 1.5), D.snapCut('standard', tc + 3)], [tc, tc + 3], '吸附'); });
t('R04', '候選不寫死：只給 B 時只算 B；找不同的目標數由幾何算（A 3 種、B 2 種）；總量陷阱成立', () => {
  eq(D.analyze('standard', { cut: D.truthCut('standard'), cls: '空地' }, ['B']).cands, ['B'], '只算 B'); eq([D.changeKinds('standard', 'A').length, D.changeKinds('standard', 'B').length], [3, 2], '變化種類');
  ok(D.totalsEqual(D.ledger('standard', ['A', 'B']), ['A', 'B']), '總量相同'); });
t('R05', '推理：地點與理由都要被證據支持（總量、中心點理由不成立；都符合／都不符合要選對應理由）', () => { const an = sc => D.analyze(sc, { cut: D.truthCut(sc), cls: '空地' }, ['A', 'B']);
  eq([D.judge(an('standard'), 'A', 'ratio').ok, D.judge(an('standard'), 'A', 'total').ok, D.judge(an('standard'), 'B', 'ratio').ok, D.judge(an('standard'), 'both', 'bothOver').ok], [true, false, false, false], 'standard');
  eq([D.judge(an('both'), 'both', 'bothOver').ok, D.judge(an('neither'), 'neither', 'noneOver').ok, D.judge(an('neither'), 'neither', 'ratio').ok], [true, true, false], '都符合／都不符合'); });
// 第四日畫面模組的證據運算（不碰畫面）：假介面
let SS = null; D4.init({ get S() { return SS; }, save() {}, toast() {}, place() {}, toolbarCue() {} });
const play = sc => { SS = toDay4(); SS.d4 = D4.fresh(sc); D4.dev.fill('reason'); return SS; };
t('R06', '完整成果：E10～E13 有效、變遷之印成立；結案快照綁 E13 版本', () => { const s = play('standard'); const an = D.analyze('standard', { cut: s.d4.cut, cls: s.d4.cls }, SB.candidates(s));
  EV.put(s, 'E13', D4.COMP.E13(s)); GS.setClosure(s, D.snapshot(an, 'solved', s.d4), 'closed');
  ok(['E10', 'E11', 'E12', 'E13'].every(k => EV.status(s, k) === '有效'), '有效'); ok(EV.sealOk(s, 'change'), '變遷之印'); eq([EV.closureStatus(s), s.closure.place, s.closure.source], ['有效', 'A', 'closed'], '快照'); });
t('R07', '影像資料改變但結論不變 → 自動重算恢復有效，結案快照以「重建」更新（沒有結案時間）', () => { const s = play('standard'); EV.put(s, 'E13', D4.COMP.E13(s));
  GS.setClosure(s, D.snapshot(D.analyze('standard', { cut: s.d4.cut, cls: s.d4.cls }, ['A', 'B']), 'solved', s.d4), 'closed');
  const r = D4.dev.setScenario('standard'); ok(r.recomputed.includes('E13'), '重算'); eq([EV.status(s, 'E13'), EV.closureStatus(s), s.closure.source, 'at' in s.closure], ['有效', '有效', 'rebuilt', false], '重建'); });
t('R08', '影像資料改變且結論改變（standard→bmatch）→ E13 待確認、結案過期，不自動換答案', () => { const s = play('standard'); EV.put(s, 'E13', D4.COMP.E13(s));
  GS.setClosure(s, D.snapshot(D.analyze('standard', { cut: s.d4.cut, cls: s.d4.cls }, ['A', 'B']), 'solved', s.d4), 'closed');
  D4.dev.setScenario('bmatch'); eq([EV.status(s, 'E13'), EV.closureStatus(s), s.closure.place], ['待確認', '過期', 'A'], '過期'); });
t('R09', '玩家修改描圖中（editing）：E11 不自動重算（等玩家按「描好了」），下游保持過期', () => { const s = play('standard'); s.d4.editing = true; EV.bump(s, 'in_landuse');
  const r = EV.autoRecompute(s, D4.COMP); ok(r.pending.includes('E11') && !r.recomputed.includes('E12'), JSON.stringify(r)); eq(EV.status(s, 'E12'), '過期', 'E12'); });

// ---------- R3.1 共用場景（js/scene.js）：拾取物只畫未取得的；舊存檔已有的工具不再出現；抽屜遮擋 ----------
vm.runInContext(readFileSync(join(DIR, 'js/scene.js'), 'utf8'), ctx, { filename: 'js/scene.js' });
const SCN = ctx.G2Scene;
t('SC01', 'R3.1 拾取：未取得才出現；舊存檔（tools.T04.got 已有）讀檔後不出現拾取物、取得日不變', () => {
  const items = [{ tool: 'T04', x: 1, y: 1, w: 1, h: 1 }, { tool: 'T05', x: 1, y: 1, w: 1, h: 1, when: () => false }];
  const s0 = GS.blank(); ok(/pick-T04/.test(SCN.picksHtml(s0, items)) && !/pick-T05/.test(SCN.picksHtml(s0, items)), '新存檔');
  const old = GS.blank(); old.tools.T04.got = { day: 2, at: '2026-12-01T00:00:00.000Z' }; const s1 = GS.normalize(JSON.parse(JSON.stringify(old)));
  eq([SCN.picksHtml(s1, items), s1.tools.T04.got.at], ['', '2026-12-01T00:00:00.000Z'], '舊存檔'); });
t('SC02', 'R3.1 地圖室 V2：一次只開一層；開著的抽屜擋住下一層（停用、不可點）；最下層開著不擋任何層', () => {
  const h2 = SCN.drawersHtml(2, {}), h5 = SCN.drawersHtml(5, {});
  const dis = h => (h.match(/id="dr-(\d)"[^>]*disabled/g) || []).map(x => x.match(/dr-(\d)/)[1]);
  eq([dis(h2), /MR-V2-D2/.test(h2), dis(h5), dis(SCN.drawersHtml(0, {})), /mr2-open/.test(SCN.drawersHtml(0, {}))], [['3'], true, [], [], false], '遮擋'); });
t('SC03', 'R3.1 出示證據：只列有效的案件證據＋場景道具；不相關證據用人物的自然回應', () => {
  const s = GS.blank(); const items = SCN.showItems(s, [{ k: 'record', name: '紀錄' }]); eq(items.map(i => i.k), ['record'], '無證據');
  const L = SCN.showLines(items, 'record', {}, n => [['lin', '不懂' + n]]); eq(L[1], ['lin', '不懂紀錄'], '回應'); });
const N1 = res.length; res.forEach(([id, n, s, d]) => console.log(`${s === 'PASS' ? '✓' : '✗'} ${id} ${n}${d ? '\n    ' + d : ''}`));
// ---------- R2.1：推理板、印記一致性、結案後重新推理、提示、收藏卡學習文案、舊存檔 ----------
const LETTER4 = ['l0', 'l1', 'l2', 'l3', '等我，我想把這些日子交給妳。'];
D4.init({ get S() { return SS; }, save() {}, toast() {}, place() {}, toolbarCue() {}, LETTER: LETTER4 });
const anOf = sc => D.analyze(sc, { cut: D.truthCut(sc), cls: '空地' }, ['A', 'B']);
t('R10', '推理板：要釘「判斷標準＋量出來的結果」；總量、現況不能當支持證據；地點仍由運算判定（不寫死）', () => {
  const s = anOf('standard'), J = (a, p, pins) => D.judgeBoard(a, p, pins);
  eq([J(s, 'A', ['rec', 'light']).ok, J(s, 'A', ['rec', 'light']).reason], [true, 'ratio'], '正確');
  eq([J(s, 'A', ['rec']).tier, J(s, 'A', ['light']).tier, J(s, 'A', ['rec', 'light', 'total']).tier, J(s, 'A', ['rec', 'light', 'now']).tier], ['pin', 'pin', 'pin', 'pin'], '缺或錯的證據');
  eq(J(s, 'A', ['rec', 'light', 'huang', 'lens']).ok, true, '補充證據可以');
  eq([J(s, 'B', ['rec', 'light']).ok, J(s, 'both', ['rec', 'light']).ok], [false, false], '錯的地點');
  eq(J(anOf('bmatch'), 'B', ['rec', 'light']).ok, true, 'bmatch 判 B');
  eq([J(anOf('both'), 'both', ['rec', 'light']).reason, J(anOf('neither'), 'neither', ['rec', 'light']).reason], ['bothOver', 'noneOver'], '都符合／都不符合');
  eq(J({ ok: false }, 'A', ['rec', 'light']).tier, 'data', '沒有燈箱結果'); });
const closeAs = sc => { const s = play(sc), a = D.analyze(sc, { cut: s.d4.cut, cls: s.d4.cls }, SB.candidates(s)); EV.put(s, 'E13', D4.COMP.E13(s));
  GS.setClosure(s, D.snapshot(a, { unique: 'solved', both: 'insufficient', neither: 'none' }[a.verdict], s.d4), 'closed'); s.d4.step = 'closed'; return s; };
t('R11', '印記、晚報、結案、終章一致：都符合／都不符合保留分析成果，但沒有有效變遷之印、不顯影信件、不能開箱', () => {
  for (const sc of ['both', 'neither']) { const s = closeAs(sc);
    ok(['E10', 'E11', 'E12', 'E13'].every(k => EV.status(s, k) === '有效'), sc + '：分析成果保留且有效'); eq(EV.closureStatus(s), '有效', sc + '：結案快照有效');
    eq(EV.sealOk(s, 'change'), false, sc + '：沒有變遷之印'); const N = D4.news(); eq([N.seal, N.solved], [false, false], sc + '：晚報');
    const sd = D4.settleData(['T03'], []); eq([sd.seal, sd.letter, sd.clue.unsolved], [null, null, true], sc + '：結算');
    const f = EV.finaleReady(s); ok(f.bad.includes('closure') && f.bad.includes('seal:change'), sc + '：終章不開'); }
  const s = closeAs('standard'); eq(EV.sealOk(s, 'change'), true, 'standard 有印'); const sd = D4.settleData(['T03'], ['T09']);
  eq([sd.seal && sd.seal.name, sd.letter, !!sd.clue.unsolved, sd.firstUsed], ['變遷之印', LETTER4[4], false, ['T03']], 'standard 結算');
  ok(!/E1\d/.test(JSON.stringify(sd.clue)), '線索紙不出現證據編號'); });
t('R12', '結案後修改資料 → 結案過期（晚報、印記、信件一起失效）→ 重新調查 → 重新推理 → 再次結案', () => {
  const s = closeAs('standard'), q = s.d4; const tc = q.cut;
  // 1. 結案後回去改描圖（墨水暈開）
  q.editing = true; EV.bump(s, 'in_landuse'); q.cut = tc + 3;   // 同畫面上的 edited()＋移動紅線
  eq([EV.closureStatus(s), EV.sealOk(s, 'change')], ['過期', false], '結案過期、印記失效');
  let sd = D4.settleData(['T03'], []); eq([sd.stale, sd.clue, sd.letter, sd.seal, sd.firstUsed], [true, null, null, null, []], '過期結算：不給線索、印記、信件');
  // 2. 重新推理：回到第一個失效的步驟
  D4.reopen(); eq([q.step, q.room, q.pins], ['desk', 'maproom', []], '回調查桌');
  // 3. 重新描好 → 燈箱 → 推理板 → 再次結案
  q.cut = tc; q.editing = false; EV.put(s, 'E11', D4.COMP.E11(s)); EV.put(s, 'E12', D4.COMP.E12(s));
  const a = D.analyze('standard', { cut: q.cut, cls: q.cls }, SB.candidates(s)); const j = D.judgeBoard(a, 'A', ['rec', 'light']); eq(j.ok, true, '推理通過');
  EV.put(s, 'E13', D4.COMP.E13(s)); GS.setClosure(s, D.snapshot(a, 'solved', q), 'closed');
  eq([EV.closureStatus(s), EV.sealOk(s, 'change'), s.closure.source], ['有效', true, 'closed'], '再次結案');
  sd = D4.settleData([], []); eq([sd.stale, sd.letter], [false, LETTER4[4]], '晚報與信件恢復'); });
t('R13', '小蘭提示：依實際卡關原因選規則、同一原因逐級升到 3、原因改變重來；第三級不直接說出案件答案', () => {
  SS = toDay4(); SS.d4 = D4.fresh('standard'); const q = SS.d4; q.seen.intro = true; q.seen.knock = true;
  const H = ctx.G2Hints, key = () => D4.hintNow().key;
  eq(key(), 'knock', '敲門'); const lv = [1, 2, 3, 4].map(() => H.pick(D4.hintRules(), q.hints).level); eq(lv, [1, 2, 3, 3], '升級');
  q.record = true; q.seen.huang = true; eq(key(), 'record', '在事務所：紀錄'); q.room = 'maproom'; q.step = 'maproom'; eq(key(), 'films', '在地圖室：底片');
  eq(H.pick(D4.hintRules(), q.hints).level, 1, '原因改變從第一級開始');
  q.films = ['early', 'late']; eq(key(), 'lens', '透視鏡'); D4.dev.fill('desk'); q.noted = false; q.cls = null; eq(key(), 'classify', '判讀');
  q.cls = '空地'; q.editing = true; eq(key(), 'trace', '描圖'); q.editing = false; q.cut = D.truthCut('standard'); EV.put(SS, 'E11', D4.COMP.E11(SS)); eq(key(), 'light', '燈箱');
  EV.put(SS, 'E12', D4.COMP.E12(SS)); eq(key(), 'standard', '缺判斷標準'); q.noted = true; eq(key(), 'reason', '推理');
  const all = JSON.stringify(D4.hintRules().map(r => r.lv)); ok(!/[AB] ?地(符合|是|才是)|答案是/.test(all), '提示不含案件答案'); });
t('R14', '收藏卡學習文案跟著實際完成的操作：第四日透視鏡＝影像判讀、描圖筆＝修正邊界；沒做過的不冒充', () => {
  const s = play('standard'), T = id => ctx.G2_TOOLS.find(x => x.id === id), C2 = ctx.G2Cards;
  const l3 = C2.lesson(s, T('T03')), l5 = C2.lesson(s, T('T05'));
  eq([l3.ev, l5.ev], ['E10', 'E11'], '讀第四日成果'); ok(/影像判讀/.test(l3.focus) && /邊界/.test(l5.focus), '文案對應操作');
  const s2 = toDay4(); eq([C2.lesson(s2, T('T03')).ev, C2.lesson(s2, T('T03')).focus], ['E04', ''], '只有暫代時：不套用第四日文案'); });
t('R15', 'R2 舊存檔（沒有 room／pins／drawers 欄位）讀入後補齊、停在原本的步驟', () => {
  SS = toDay4(); const old = D4.fresh('standard'); ['room', 'pins', 'drawers', 'legend', 'env'].forEach(k => delete old[k]); old.step = 'desk'; old.films = ['early', 'late']; SS.d4 = old;
  const q = D4.ensure(); eq([q.room, q.step, q.pins, q.drawers, q.legend], ['maproom', 'desk', [], {}, false], '補齊'); });

// ---------- R2.3 排行程 C+（js/schedule.js 規則層；外勤為第四日試玩候選，D03-S02 為暫代） ----------
vm.runInContext(readFileSync(join(DIR, 'js/schedule.js'), 'utf8'), ctx, { filename: 'js/schedule.js' });
const K = ctx.G2Sched;
const kS = (day = 4, huang = true) => { const s = GS.normalize({}); s.day = day; s.d4 = { seen: { huang } }; return s; };
t('K01', '外勤格數：C+ 為 D1～D5 1／2／2／2／2；A 為每天 1；序章、終章 0', () => {
  eq([0, 1, 2, 3, 4, 5, 6].map(d => K.cap(d, 'C+')), [0, 1, 2, 2, 2, 2, 0], 'C+'); eq([0, 1, 2, 3, 4, 5, 6].map(d => K.cap(d, 'A')), [0, 1, 1, 1, 1, 1, 0], 'A'); });
t('K02', '新的一天：行程只有核心，核心不能移除', () => { const s = kS(); eq(K.plan(s, 4), ['core'], '預設'); eq(K.remove(s, 4, 'core').ok, false, '核心不可移除'); eq(K.plan(s, 4), ['core'], '仍在'); });
t('K03', '排入外勤：不超過格數；未解鎖（黃阿姨還沒來訪）不能排', () => { const s = kS(4, false);
  eq(K.add(s, 4, 'D04-S01').ok, false, '未解鎖'); ok(K.add(s, 4, 'D04-S02').ok && K.add(s, 4, 'D03-S02').ok, '排入兩項');
  s.d4.seen.huang = true; const r = K.add(s, 4, 'D04-S01'); eq(r.ok, false, '超過格數'); ok(/格/.test(r.why), r.why);
  eq(K.add(s, 4, 'D04-S01', 'A').ok, false, 'A 模式更少'); });
t('K12', '4E 調查桌暗格 D02-S02：第二日可排、進入占 1 格、再進入不扣格、收藏 C04 只發一次；結案後自由補查不占格', () => { const s = kS(); s.day = 2;
  ok(K.add(s, 2, 'D02-S02').ok, '第二日可排'); const e = K.enter(s, 2, 'D02-S02'); ok(e.ok && e.charged, '占格'); eq(K.used(s, 2), 1, '1 格'); ok(!K.enter(s, 2, 'D02-S02').charged, '再進不扣');
  eq(K.complete(s, 'D02-S02').newColl, 'C04', '收藏 C04'); eq(K.complete(s, 'D02-S02').newColl, null, '不重複');
  const f = kS(); f.day = 6; f.milestones.caseClosed = true; const r = K.enter(f, 6, 'D02-S02'); ok(r.ok && !r.charged && f.sched.field['D02-S02'].free, '結案後自由補查'); });
t('K04', '尚未開始的行程可以調整順序、取消；已進入的外勤不能取消', () => { const s = kS(); K.add(s, 4, 'D04-S01'); K.add(s, 4, 'D04-S02');
  ok(K.move(s, 4, 2, -1).ok, '上移'); eq(K.plan(s, 4), ['core', 'D04-S02', 'D04-S01'], '順序'); ok(K.move(s, 4, 1, -1).ok, '外勤可排到核心前'); eq(K.plan(s, 4)[0], 'D04-S02', '先外勤');
  ok(K.remove(s, 4, 'D04-S01').ok, '取消'); eq(K.plan(s, 4), ['D04-S02', 'core'], '取消後');
  ok(K.enter(s, 4, 'D04-S02').ok, '進入'); eq(K.remove(s, 4, 'D04-S02').ok, false, '已進入不可取消'); });
t('K05', '進入才占格；重新進入不重複扣格；完成只發一次收藏；不寫入調查證據', () => { const s = kS(), ev0 = JSON.stringify(s.evidence);
  K.add(s, 4, 'D04-S01'); eq(K.used(s, 4), 0, '排入不占格'); const e1 = K.enter(s, 4, 'D04-S01'); ok(e1.ok && e1.charged, '第一次進入占格'); eq(K.used(s, 4), 1, '占 1 格');
  const e2 = K.enter(s, 4, 'D04-S01'); ok(e2.ok && !e2.charged, '再進入不扣格'); eq(K.used(s, 4), 1, '仍 1 格');
  eq(K.complete(s, 'D04-S01').newColl, 'C08', '收藏 C08'); eq(K.complete(s, 'D04-S01').newColl, null, '不重複發');
  eq(Object.keys(s.collections), ['C08'], '收藏一筆'); eq(JSON.stringify(s.evidence), ev0, '證據不變'); });
t('K06', '沒排入行程的外勤不能直接進入（自由補查除外）', () => { const s = kS(); eq(K.enter(s, 4, 'D04-S02').ok, false, '未排入'); });
t('K07', '延後：第三日解鎖的車站周邊在第四日可排；第四日沒做的外勤在第五日仍可排', () => { const s = kS(4);
  ok(K.list(s, 4).some(x => x.id === 'D03-S02' && x.status === 'open' && x.late), '第三日項目延後'); s.day = 5;
  eq(K.list(s, 5).filter(x => x.status === 'open').map(x => x.id).sort(), ['D01-S01', 'D01-S02', 'D02-S01', 'D02-S02', 'D03-S02', 'D03-S03', 'D04-S01', 'D04-S02'], '第五日仍可排（R3 起第一～三日外勤也已登錄；林伯需先來訪）'); ok(K.add(s, 5, 'D04-S01').ok, '第五日排入');
  eq(K.list(kS(2), 2).map(x => x.id), ['D01-S01', 'D01-S02', 'D02-S01', 'D02-S02'], '第二日看得到第一日延後與第二日的外勤，看不到第三、四日的外勤'); });
t('K08', '正式結案後自由補查：不需排入、不占格，可補收藏；結案前沒有自由補查', () => { const s = kS(6); eq(K.free(s), false, '結案前');
  s.milestones.caseClosed = { at: 'x' }; ok(K.free(s), '結案後'); const e = K.enter(s, 6, 'D04-S02'); ok(e.ok && !e.charged, '直接進入、不占格'); eq(K.used(s, 6), 0, '0 格');
  eq(K.complete(s, 'D04-S02').newColl, 'C09', '補到收藏'); });
t('K09', '不排外勤也能結束；有排入但未進行的外勤會列出（提醒，不阻擋）', () => { const s = kS(); eq(K.pending(s, 4), [], '沒排外勤');
  K.add(s, 4, 'D04-S02'); eq(K.pending(s, 4), ['D04-S02'], '提醒'); K.enter(s, 4, 'D04-S02'); K.complete(s, 'D04-S02'); eq(K.pending(s, 4), [], '做完');
  eq(K.today(s, 4).map(x => x.id), ['D04-S02'], '當日外勤收穫'); });
t('K10', '存檔：R1／R2.1 舊存檔沒有行程欄位 → 補空白、不升版；行程與外勤進度存檔後讀回相同', () => {
  const old = GS.blank(); delete old.sched; const s = GS.normalize(old); eq(s.sched, { plan: {}, field: {} }, '補預設');
  const m = mem(), st = ST.makeStore(m); st.load(); const x = kS(); K.add(x, 4, 'D04-S01'); K.enter(x, 4, 'D04-S01'); st.save(x);
  eq(JSON.parse(m.d['dalin2-save']).schemaVersion, 1, '不升版'); const y = GS.normalize(ST.makeStore(m).load().state); eq([K.plan(y, 4), K.used(y, 4)], [['core', 'D04-S01'], 1], '讀回'); });
// ---------- R- 研究紀錄存檔格式（V0.3.3；選填欄位 research，不升版） ----------
t('RS1', '研究紀錄：舊存檔沒有 research → 補空白 {v:1,tasks:{}}；存檔 schemaVersion 仍為 1', () => { const old = GS.blank(); delete old.research; const s = GS.normalize(old);
  eq(s.research, { v: 1, tasks: {} }, '補空白'); const m = mem(), st = ST.makeStore(m); st.load(); st.save(s); eq(JSON.parse(m.d['dalin2-save']).schemaVersion, 1, '不升版'); });
t('RS2', '研究紀錄讀檔清理：不認得的任務 ID 丟棄、非法列舉值改預設、觀察文字 ≤200 字、線 ≤20 點且座標 6 位小數；不同版本的 research 整包重設', () => {
  const line = Array.from({ length: 30 }, (_, i) => [120.4 + i * 1.23456789e-4, 23.6 + i * 9.87654321e-5]);
  const n = RS.normalize({ v: 1, tasks: { 'R-X-99': { mode: 'real' }, 'R-D3-01': { mode: 'hack', status: 'done', verify: 'confirmed', judge: 'ok', obs: 'a'.repeat(300), geom: { type: 'LineString', coordinates: line } } } });
  const r = n.tasks['R-D3-01']; eq(Object.keys(n.tasks), ['R-D3-01'], '未知 ID 丟棄'); eq([r.mode, r.status, r.day], ['pending', 'done', 3], '非法 mode → pending');
  eq([r.obs.length, r.geom.coordinates.length, String(r.geom.coordinates[1][0]).split('.')[1].length <= 6], [200, 20, true], '長度與精度');
  eq(RS.normalize({ v: 2, tasks: { 'R-D2-01': {} } }), { v: 1, tasks: {} }, '版本不符'); });
t('RS3', 'R- 與 K- 分開：寫入研究紀錄、當日結束補「待補」都不改證據；全部待補也有標籤', () => { const s = GS.blank(), ev0 = JSON.stringify(s.evidence);
  RS.put(s, 'R-D2-02', { mode: 'real', status: 'done', verify: 'confirmed', judge: 'ok', geom: { type: 'Point', coordinates: [120.45, 23.6] } }); RS.closeDay(s, 2);
  eq(JSON.stringify(s.evidence), ev0, '證據不變'); eq([RS.label(RS.get(s, 'R-D2-02')).t, RS.label(RS.get(s, 'R-D2-01')).t], ['真實圖資・相符', '尚未調查'], '標籤');
  eq(RS.summary(s, 2).length, 2, '晚報兩項'); });
// ---------- 年代修正 Y-01～Y-10（報告 44）：雙年代只改文字，不改判定 ----------
['js/gis/gislib.js', 'js/gis/casedata.js'].forEach(f => vm.runInContext(readFileSync(join(DIR, f), 'utf8'), ctx, { filename: f }));
t('Y1', '雙年代常數：letter.year＝referenceYear＝1966（調查參考年代）；writtenYear＝1990（只供文字）', () => { const C = ctx.CASE;
  eq([C.letter.year, C.referenceYear, C.letter.writtenYear], [1966, 1966, 1990], '常數'); eq([C.letter.rStation, C.letter.rRail, C.letter.walkMax], [400, 100, 600], '判定值不變'); eq(C.network.years, [1966, 1985], '路網年代按鈕不加 1990'); });
t('Y2', 'writtenYear 不在判定路徑：evidence.js、gislib.js、kday.js（E08／E09／E13 計算）、stubs.js、day4.js 都不讀取', () => {
  const hit = ['js/evidence.js', 'js/gis/gislib.js', 'js/days/kday.js', 'js/stubs.js', 'js/day4/day4.js'].filter(f => /writtenYear/.test(readFileSync(join(DIR, f), 'utf8'))); eq(hit, [], '讀到 writtenYear 的檔案'); });
t('Y3', '路網實算：1966 年 A 可達 520 m、B 480 m；1985 年與 1990 年 A 不可達、B 仍 480 m', () => { const G = ctx.GIS, C = ctx.CASE, P = (y, id) => G.shortestPath(C.network, y, 'S', id), r = x => x.reachable ? Math.round(x.length) : null;
  eq([1966, 1985, 1990].map(y => [r(P(y, 'A')), r(P(y, 'B'))]), [[520, 480], [null, 480], [null, 480]], '可達'); });
t('Y4', 'E01～E17 相依表與修改前完全相同（快照）', () => { eq(Object.fromEntries(Object.entries(EV.NODES).map(([k, v]) => [k, v.deps])),
  { E01: ['in_docs'], E02: ['in_maps'], E03: ['E02', 'in_crs'], E04: ['E02', 'E03', 'in_pairs'], E05: ['E04'], E06: ['E04', 'in_pins'], E07: ['E02', 'in_rail'], E08: ['E06', 'E07', 'in_buf'], E09: ['E06', 'in_network'], E10: ['in_image'], E11: ['E10', 'in_landuse'], E12: ['E11'], E13: ['E12', 'E08', 'E09'], E14: ['E04', 'E13'], E15: ['E14', 'in_style'], E16: ['E15'], E17: ['E16', 'E04', 'in_draft'] }, '相依'); });
t('Y5', 'C-Y2 舊存檔：E01 年表 4 項 order（修正前）→ 存檔讀回仍有效、不重算；d1.seen 無 twoYears 也可讀', () => { const s = GS.blank(); s.d1 = { v: 1, seen: {}, order: ['found', 'letter', 'move', 'rename'] };
  EV.bump(s, 'in_docs'); EV.put(s, 'E01', { result: { docs: ['A', 'B'], order: ['found', 'letter', 'move', 'rename'], name: '大林糖廠' }, conclusion: { name: 'dalin' } });
  const m = mem(), st = ST.makeStore(m); st.load(); st.save(s); const r = ST.makeStore(m).load(); eq(r.status, 'ok', '讀檔');
  eq([EV.status(r.state, 'E01'), r.state.evidence.results.E01.result.order.length, JSON.parse(m.d['dalin2-save']).schemaVersion], ['有效', 4, 1], 'E01 仍有效、不升版'); });
// ---------- R3.1 鐵道錯段判定：段→參考單向 Hausdorff（容差 5 m 不變） ----------
t('H1', '單向 Hausdorff：完全重合 0；平移 6 m＝6；剛好 5 m＝5；容差內 3 m＝3（逐段判定 >5 才算錯）', () => { const G = ctx.GIS, R = [[0, 0], [100, 0]], d = a => +G.directedHausdorff(a, R).toFixed(6);
  eq([d([[0, 0], [100, 0]]), d([[10, 6], [90, 6]]), d([[10, 5], [90, 5]]), d([[0, 3], [100, 3]])], [0, 6, 5, 3], '距離');
  eq(G.segmentsOff([[0, 0], [50, 0], [60, 6], [70, 5], [80, 3]], R, 5).map(x => x.i), [1, 2], '錯段（6 m 的兩段；剛好 5 m 與 3 m 不算）'); });
t('H2', '不是只比端點：線段兩端都貼著參考線、中間離開 50 m → 50（只比端點會得 0）', () => { const G = ctx.GIS;
  eq(+G.directedHausdorff([[0, 0], [100, 0]], [[0, 0], [0, -50], [100, -50], [100, 0]]).toFixed(6), 50, '中段最大值'); });
t('H3', '正式案件鐵道三段：第 1 段 0 m 吻合；第 2、3 段 70 m 不吻合；容差 railTol 仍 5 m；幾何未改', () => { const G = ctx.GIS, C = ctx.CASE, r = G.segmentsOff(C.railStart, C.railRef, C.railTol, true);
  eq([C.railTol, JSON.stringify(C.railRef), JSON.stringify(C.railStart)], [5, '[[-100,0],[400,0]]', '[[-100,0],[120,0],[200,-70],[400,0]]'], '資料');
  eq(r.map(x => [x.i, +x.d.toFixed(3), x.off]), [[0, 0, false], [1, 70, true], [2, 70, true]], '三段'); });
// 第 130 行之後新增的測試也要逐項列出（原本只印前段，失敗項目會被藏起來）
res.slice(N1).forEach(([id, n, s, d]) => console.log(`${s === 'PASS' ? '✓' : '✗'} ${id} ${n}${d ? '\n    ' + d : ''}`));
const f = res.filter(r => r[2] === 'FAIL').length; console.log(`\n合計 ${res.length}：通過 ${res.length - f}、失敗 ${f}`); process.exit(f ? 1 : 0);
