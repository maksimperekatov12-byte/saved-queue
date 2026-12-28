// Дом в живом городе с точки снимка: с огнями, без огней и белым силуэтом. Из них still_town.py собирает готовые картинки. Запуск: node shot.js (нужен playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '../../..'), out = path.join(__dirname, 'out'), TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', webp: 'image/webp', avif: 'image/avif' }, BEFORE = fs.readFileSync(path.join(__dirname, 'before'), 'utf8').trim();      // before: запись в истории, где снимки ещё без дома
// Для съёмки меняем в js/city.js вот эти места: дымки нет, низ дома не закрыт деревьями снимка, небо снимка подходит к дому ближе, а сам дом умеет стать белым силуэтом на пустом месте
const CHANGE = [
  ['[lamp, win, gain, dawn, side, star, thick] = v.slice(11)', '[lamp, win, gain, dawn, side, star, fog] = v.slice(11), thick = 1e-5'],
  ['uniform float u_home,u_on,u_big;', 'uniform float u_home,u_on,u_big,u_mask;'],
  ['o=vec4(done(c,v_w,max(em,.9*u_k.y)),al);', 'o=vec4(u_mask>.5?vec3(1.):done(c,v_w,.62),al);'],
  ['if(u_k.y>.01&&v_m!=4&&v_m!=5){', 'if(u_k.y>2.){'],
  ['vec2(1212.,484.),vec2(1234.,506.),p)*(1.-smoothstep(vec2(1510.,722.),vec2(1532.,742.),p))', 'vec2(1242.,520.),vec2(1262.,534.),p)*(1.-smoothstep(vec2(1496.,720.),vec2(1516.,740.),p))'],
  ['gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT);', 'gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);'],
  ['gl.uniform1f(home.u.u_big, big); nest.draw();', 'gl.uniform1f(home.u.u_big, big); gl.uniform1f(home.u.u_mask, window.MASK ? 1 : 0); nest.draw(); if (window.MASK) gl.colorMask(false, false, false, true);'],
];
const city = () => CHANGE.reduce((t, [a, b]) => { if (t.split(a).length !== 2) throw new Error('в js/city.js не нашлось место: ' + a); return t.split(a).join(b); }, fs.readFileSync(path.join(root, 'js/city.js'), 'utf8'));
const page = `<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#000}canvas{display:block}</style><canvas id=c></canvas><script type=module>
import { createCity } from './js/city.js'; const c = document.getElementById('c'), city = createCity(c, { winter: 1, fest: 1 }); c.style.cssText = 'width:800px;height:800px'; city.size(800, 800, 2); await city.ready; await city.whole;
window.shot = (on, mask) => { window.MASK = mask; city.draw({ eye: [0, 5.6, 4], at: [0, 5.6, 3], fov: 19.8696, time: 0, t: 10, wave: 999, sign: on, home: on, cars: 1, fall: 0, go: null, friends: [0, 0, 0, 0, 0, 0], photo: 1, grow: 1.16, flow: 1 }); return c.toDataURL('image/png'); }; window.ok = 1;
</script>`;
(async () => {
  const js = city(), srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, path.normalize(u)), send = (type, body) => { r.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); r.end(body); };
    if (u.startsWith('/img/town-')) return send(TYPE[f.split('.').pop()], execFileSync('git', ['-C', root, 'show', BEFORE + ':.' + u], { maxBuffer: 1e8 }));      // снимок без нового дома
    if (u === '/') return send(TYPE.html, page); if (u === '/js/city.js') return send(TYPE.js, js);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else send(TYPE[f.split('.').pop()] || 'application/octet-stream', b); });
  });
  await new Promise(go => srv.listen(0, '127.0.0.1', go)); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 900, height: 900 } });
  p.on('pageerror', e => console.log('ошибка', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 400)));
  await p.addInitScript(() => { const g = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 7937 || k === 37446 ? 'Apple GPU' : g.call(this, k); }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ok', null, { timeout: 60000 });
  for (const [name, on, mask] of [['q_on', 1, 0], ['q_off', 0, 0], ['q_mask', 1, 1]]) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from((await p.evaluate(([on, mask]) => window.shot(on, mask), [on, mask])).split(',')[1], 'base64'));
  await b.close(); srv.close(); console.log('снято: q_on, q_off, q_mask');
})();
