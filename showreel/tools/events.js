#!/usr/bin/env node
// Dump scene cuts and sound-effect events from the video page into build/events.json
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const ROOT = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.join(ROOT, 'video', 'index.html'));
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  const ev = await p.evaluate(() => ({ cuts: window.CUTS, sfx: window.SFX, end: window.DATA.duration }));
  fs.writeFileSync(path.join(ROOT, 'build', 'events.json'), JSON.stringify(ev, null, 1));
  console.log('cuts', JSON.stringify(ev.cuts)); console.log('sfx events', ev.sfx.length, 'errors', errs.length ? errs : 'none');
  await b.close();
})();
