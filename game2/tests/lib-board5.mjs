// 共用：第五日最終推理板 C＋，依卡上的數字實際點擊完成（E17 正式寫入，不代填）。b5／fin 有完整檢查；這裡只給需要「走過第五日」的測試使用。
export async function solveBoard5(page, wait = ms => new Promise(r => setTimeout(r, ms))) {
  const d = page.locator('#dk-board'); if (await d.isVisible().catch(() => false)) await d.click(); else await page.locator('#hot-board').click();
  await page.waitForSelector('.b5 [data-q]');
  const F = await page.evaluate(() => { const f = G2Board5.facts(window.__g2.S); return { fail: Object.fromEntries(Object.keys(f.COND).map(q => [q, f.ids.filter(id => f.COND[q].measured(id) && f.COND[q].fail(id))])), sur: f.survivors }; });
  for (const [ev, q] of [['E08', 'dist'], ['E09', 'walk'], ['E13', 'change']]) { await page.locator(`.b5-tray [data-ev=${ev}]`).click(); await page.locator(`[data-q=${q}]`).click(); for (const id of F.fail[q]) await page.locator(`[data-cand=${id}]`).click(); await page.locator(`[data-q=${q}]`).click(); }
  await page.locator(`[data-cand=${F.sur[0]}]`).click(); await page.locator('[data-pa=circle]').click(); await page.locator('#b5-go').click(); await wait(300);
  await wait(1200);
}
