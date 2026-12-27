// Saxta API ilə giriş və əsas bölmələrin açılması (regressiya üçün kiçik yoxlama)
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8793/index.html?api=http://localhost:8795/';
(async () => { const b = await chromium.launch(), p = await (await b.newContext(devices['iPhone 13'])).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL); await p.waitForTimeout(1200);
  if (await p.isVisible('#luSel')) await p.selectOption('#luSel', 'admin'); else await p.fill('#lu', 'admin');
  await p.fill('#lp', 'test'); await p.press('#lp', 'Enter'); await p.waitForTimeout(2500);
  const out = { app: await p.isVisible('#app'), title: await p.textContent('#pgTitle') };
  for (const v of ['cand', 'med', 'dash']) { await p.evaluate(v => document.querySelector('.nav a[data-view="' + v + '"]').click(), v); await p.waitForTimeout(800); out[v] = await p.evaluate(() => document.querySelectorAll('.mrow, .card, .row, tr').length); }
  console.log(JSON.stringify(out), errs.slice(0, 5)); await b.close(); })();
