#!/usr/bin/env node
// Deterministic frame renderer: node render.js [--fps 30] [--from 0] [--to END] [--workers 4] [--out build/frames] [--stills 1.0,2.5,...]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(__dirname, '..');
const fps = Number(opt('fps', '30'));
const workers = Number(opt('workers', '4'));
const out = path.resolve(ROOT, opt('out', 'build/frames'));
const stills = opt('stills', '');
const quality = Number(opt('q', '93'));
fs.mkdirSync(out, { recursive: true });

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('pageerror', String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console', m.text().slice(0, 300)); });
  await page.goto('file://' + path.join(ROOT, 'video', 'index.html'));
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  return page;
}
(async () => {
  const browser = await chromium.launch({ args: ['--disable-web-security', '--allow-file-access-from-files', '--force-color-profile=srgb'] });
  const probe = await openPage(browser);
  const END = await probe.evaluate(() => window.DATA.duration);
  if (stills) {
    for (const s of stills.split(',').map(Number)) {
      await probe.evaluate((t) => window.seek(t), s);
      const f = path.join(out, `still_${s.toFixed(2)}.jpg`);
      await probe.screenshot({ path: f, type: 'jpeg', quality });
      console.log(f);
    }
    await browser.close();
    return;
  }
  await probe.close();
  const from = Number(opt('from', '0')), to = Number(opt('to', String(END)));
  const f0 = Math.round(from * fps), f1 = Math.round(to * fps);
  const total = f1 - f0;
  const per = Math.ceil(total / workers);
  const t0 = Date.now();
  let done = 0;
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const page = await openPage(browser);
    const a = f0 + w * per, b = Math.min(f1, a + per);
    for (let f = a; f < b; f++) {
      await page.evaluate((t) => window.seek(t), f / fps);
      await page.screenshot({ path: path.join(out, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality });
      done++;
      if (done % 100 === 0) console.log(`${done}/${total} frames, ${((Date.now() - t0) / done).toFixed(0)} ms/frame`);
    }
    await page.close();
  }));
  await browser.close();
  console.log(`rendered ${total} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
})().catch((e) => { console.error(e); process.exit(1); });
