const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(), p = await (await b.newContext(devices['iPhone 13'])).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('https://elshadguliyev1.github.io/H-yat/index.html'); await p.waitForTimeout(1500);
  await p.click('text=Yeni həyat başlat'); await p.waitForTimeout(800); await p.fill('#nm', 'Test'); await p.click('#dr button'); await p.click('text=Həyata başla'); await p.waitForTimeout(1500);
  for (let i = 0; i < 60; i++) { const btn = await p.$('.sheet button:not(.close), .choices button'); if (btn) { await btn.click().catch(() => {}); await p.waitForTimeout(150); continue; }
    const c = await p.$('button.close, button:text-is("Yaxşı"), button:text-is("Davam")'); if (c) { await c.click().catch(() => {}); await p.waitForTimeout(150); continue; }
    const n = await p.$('button:text-is("Keç"), [data-act="next"], #nextBtn'); if (n) { await n.click().catch(() => {}); await p.waitForTimeout(300); } }
  const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, age: typeof P !== 'undefined' && P ? P.age : null, svg: document.querySelectorAll('svg').length }));
  await p.screenshot({ path: '/tmp/claude-0/s/516722316490/scratchpad/g_smoke.png' });
  console.log(JSON.stringify(o), errs.slice(0, 5)); await b.close(); })();
