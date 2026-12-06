#!/usr/bin/env node
// Capture a locally saved artifact (folder with index.html) as full-page screenshots.
// Usage: node capture.js <siteDir> <outDir> [--desktop 1440x900] [--mobile 390x844] [--dpr 2] [--wait 1500]
//                        [--entry index.html] [--only desktop|mobile] [--clicks "sel1;;sel2"]
// - serves <siteDir> under https://artifact.local/
// - resolves CDN scripts (jsdelivr / unpkg / cdnjs / skypack-like npm paths) from the npm registry via `npm pack`
// - scrolls the page through once to trigger lazy loading / reveal animations, then takes full-page shots
// - writes <outDir>/desktop.png, desktop-fold.png, mobile.png, mobile-fold.png, and report.json
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const args = process.argv.slice(2);
const siteDir = path.resolve(args[0]);
const outDir = path.resolve(args[1]);
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : dflt; };
const [dw, dh] = opt('desktop', '1440x900').split('x').map(Number);
const [mw, mh] = opt('mobile', '390x844').split('x').map(Number);
const dpr = Number(opt('dpr', '2'));
const waitMs = Number(opt('wait', '1500'));
const entry = opt('entry', 'index.html');
const only = opt('only', '');
const clicks = (opt('clicks', '') || '').split(';;').filter(Boolean);
const maxH = Number(opt('maxh', '9000'));
fs.mkdirSync(outDir, { recursive: true });

const CACHE = path.join(__dirname, '..', '.npmcache');
fs.mkdirSync(CACHE, { recursive: true });
const report = { site: siteDir, cdn: [], failed: [], console: [] };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain', '.jsx': 'text/javascript' };
const mime = (f) => MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';

function ensurePkg(spec) { // spec like "react@18.2.0" or "@babel/standalone@7" -> extracted dir
  const safe = spec.replace(/[\/@]/g, '_');
  const dir = path.join(CACHE, safe);
  if (fs.existsSync(path.join(dir, 'package', 'package.json'))) return path.join(dir, 'package');
  fs.mkdirSync(dir, { recursive: true });
  const outName = execFileSync('npm', ['pack', spec, '--pack-destination', dir, '--silent'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 120000 }).trim().split('\n').pop();
  execFileSync('tar', ['xzf', path.join(dir, outName), '-C', dir]);
  return path.join(dir, 'package');
}
function findByBasename(root, base) {
  const stack = [root];
  let best = null;
  while (stack.length) {
    const d = stack.pop();
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') stack.push(p); }
      else if (e.name === base) { if (!best || p.length < best.length) best = p; }
    }
  }
  return best;
}
function resolveNpmFile(pkgDir, file) {
  if (file && file !== '/') {
    const p = path.join(pkgDir, file);
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
    for (const ext of ['.js', '.min.js', '/index.js']) if (fs.existsSync(p + ext)) return p + ext;
    const byBase = findByBasename(pkgDir, path.basename(file));
    if (byBase) return byBase;
    return null;
  }
  const pj = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
  for (const k of ['jsdelivr', 'unpkg', 'browser', 'main']) {
    const v = typeof pj[k] === 'string' ? pj[k] : null;
    if (v) { const r = resolveNpmFile(pkgDir, v); if (r) return r; }
  }
  return resolveNpmFile(pkgDir, 'index.js');
}
const CDNJS_MAP = { 'Chart.js': 'chart.js', 'three.js': 'three', 'lodash.js': 'lodash', 'gsap': 'gsap', 'react': 'react', 'react-dom': 'react-dom',
  'babel-standalone': '@babel/standalone', 'font-awesome': '@fortawesome/fontawesome-free', 'animate.css': 'animate.css', 'd3': 'd3',
  'marked': 'marked', 'moment.js': 'moment', 'axios': 'axios', 'jquery': 'jquery', 'tailwindcss': 'tailwindcss', 'lucide': 'lucide',
  'echarts': 'echarts', 'apexcharts': 'apexcharts', 'Swiper': 'swiper', 'mermaid': 'mermaid', 'dayjs': 'dayjs', 'papaparse': 'papaparse',
  'xlsx': 'xlsx', 'html2canvas': 'html2canvas', 'jspdf': 'jspdf', 'leaflet': 'leaflet', 'framer-motion': 'framer-motion', 'recharts': 'recharts' };
function parseCdn(url) {
  const u = new URL(url);
  let m;
  if (u.hostname === 'cdn.jsdelivr.net' && (m = u.pathname.match(/^\/npm\/((?:@[^/]+\/)?[^/@]+)(?:@([^/]+))?(\/.*)?$/))) return { pkg: m[1], ver: m[2] || 'latest', file: m[3] || '' };
  if (u.hostname === 'unpkg.com' && (m = u.pathname.match(/^\/((?:@[^/]+\/)?[^/@]+)(?:@([^/]+))?(\/.*)?$/))) return { pkg: m[1], ver: m[2] || 'latest', file: m[3] || '' };
  if (u.hostname === 'cdnjs.cloudflare.com' && (m = u.pathname.match(/^\/ajax\/libs\/([^/]+)\/([^/]+)\/(.*)$/))) return { pkg: CDNJS_MAP[m[1]] || m[1].toLowerCase(), ver: m[2], file: '/' + m[3], basenameSearch: true };
  if (u.hostname === 'cdn.tailwindcss.com') return { pkg: '@tailwindcss/browser', ver: '4', file: '/dist/index.global.js', tailwindPlay: true };
  return null;
}

(async () => {
  const browser = await chromium.launch();
  const base = 'https://artifact.local/';
  async function makePage(vw, vh, isMobile) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, isMobile, hasTouch: isMobile,
      locale: 'ru-RU', colorScheme: 'light', ignoreHTTPSErrors: true });
    await ctx.route('**/*', async (route) => {
      const url = route.request().url();
      try {
        if (url.startsWith(base)) {
          let rel = decodeURIComponent(new URL(url).pathname.slice(1)) || entry;
          let f = path.join(siteDir, rel);
          if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
          if (!fs.existsSync(f)) { report.failed.push('missing local: ' + rel); return route.fulfill({ status: 404, body: '' }); }
          return route.fulfill({ status: 200, contentType: mime(f), body: fs.readFileSync(f) });
        }
        const cdn = parseCdn(url);
        if (cdn) {
          try {
            const dir = ensurePkg(`${cdn.pkg}@${cdn.ver}`);
            let f = cdn.basenameSearch ? (resolveNpmFile(dir, cdn.file) || findByBasename(dir, path.basename(cdn.file))) : resolveNpmFile(dir, cdn.file);
            if (!f) throw new Error('file not found in package');
            report.cdn.push(`${url} -> ${path.relative(CACHE, f)}`);
            return route.fulfill({ status: 200, contentType: mime(f), body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } });
          } catch (e) { report.failed.push(`cdn ${url}: ${e.message.slice(0, 120)}`); return route.fulfill({ status: 404, body: '' }); }
        }
        return route.continue();
      } catch (e) { report.failed.push(`${url}: ${e.message.slice(0, 120)}`); return route.abort(); }
    });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && report.console.length < 30) report.console.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => { if (report.console.length < 30) report.console.push('pageerror: ' + String(e).slice(0, 300)); });
    return { ctx, page };
  }
  async function shoot(kind, vw, vh, isMobile) {
    const { ctx, page } = await makePage(vw, vh, isMobile);
    await page.goto(base + entry, { waitUntil: 'load', timeout: 60000 }).catch((e) => report.failed.push('goto: ' + e.message.slice(0, 200)));
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(waitMs);
    for (const sel of clicks) { await page.locator(sel).first().click({ timeout: 4000 }).catch(() => report.failed.push('click ' + sel)); await page.waitForTimeout(700); }
    await page.screenshot({ path: path.join(outDir, `${kind}-fold.png`) });
    // scroll through to trigger reveals / lazy images
    const total = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0));
    for (let y = 0; y < Math.min(total, maxH); y += Math.round(vh * 0.6)) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(120); }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0));
    report[kind] = { width: vw, height: h, dpr };
    await page.screenshot({ path: path.join(outDir, `${kind}.png`), fullPage: true, clip: { x: 0, y: 0, width: vw, height: Math.min(h, maxH) } }).catch(async () => {
      await page.screenshot({ path: path.join(outDir, `${kind}.png`), fullPage: true });
    });
    await ctx.close();
  }
  if (only !== 'mobile') await shoot('desktop', dw, dh, false);
  if (only !== 'desktop') await shoot('mobile', mw, mh, true);
  await browser.close();
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ out: outDir, desktop: report.desktop, mobile: report.mobile, cdn: report.cdn.length, failed: report.failed.slice(0, 8), console: report.console.slice(0, 5) }));
})().catch((e) => { console.error(e); process.exit(1); });
