// Проверочная страница сцены. Живой режим: scene.html?live=1
// Состояние из адреса: ?pic=friday&prev=logo&at=.4&stand=0&from=195,800&name=Анна&touch=1&text=1&open=1&dpr=2
import { createCrowd } from '../js/crowd.js';
import { picture, nameplate, PICTURES } from '../js/pictures.js';
const $ = s => document.querySelector(s), c = $('#c');
window.crowd = createCrowd(c);
let W, H, box;
function fit(dpr = Math.min(2, devicePixelRatio)) {
  W = innerWidth; H = innerHeight;
  box = W < 700 ? { x: 0, y: 44, s: W } : { x: W - H, y: 0, s: H };
  crowd.size(W, H, dpr, box);
}
fit(); addEventListener('resize', () => fit());
const DT = 1 / 60;
const get = q => q.name ? nameplate(q.name) : q.pic && q.pic !== 'none' ? picture(q.pic) : null;
window.go = q => {
  fit(+q.dpr || undefined);
  crowd.life = q.life === '1';
  const pic = get(q), opts = { ground: q.ground || pic?.ground || 'ultra', from: q.from ? q.from.split(',').map(Number) : undefined, speed: +q.speed || 1 };
  let t = 0;
  if (q.open) crowd.open(pic, opts);
  else { const a = q.prev && q.prev !== 'none' ? picture(q.prev) : null; if (q.at || q.prev) crowd.set(a, { ground: q.pground || a?.ground || 'ultra' }); }
  if (!q.at && !q.open) crowd.set(pic, opts); else if (!q.open) crowd.show(pic, { ...opts, crest: q.crest?.split(',') });
  const at = +q.at || 0, stand = q.stand === undefined ? 0 : +q.stand, n = Math.round(at / DT);
  const move = i => { if (!q.touch) return; const k = i / n; if (k > .15 && k < .95) crowd.touch(W * (.15 + .7 * k), box.y + box.s * (.55 + .28 * Math.sin(k * 7))); };
  if (q.tap) { const [x, y] = q.tap.split(',').map(Number); crowd.tap(x, y); }
  const gl = c.getContext('webgl2'), de = gl.drawElementsInstanced; gl.drawElementsInstanced = () => {};   // промежуточные кадры только считаем
  for (let i = 0; i < n; i++) { move(i); t += DT; crowd.draw({ t, dt: DT, stand: q.open ? undefined : stand }); }
  delete gl.drawElementsInstanced; crowd.redraw().draw({ t, dt: 0, stand: q.open ? undefined : stand });
  const text = q.text;
  $('#t').textContent = text ? 'Едем петь' : ''; $('#p').textContent = text ? 'Караоке на Сухэ-Батора, 3/3. Живой зал, 16 кабинок, с 2017 года.' : '';
  if (text) { const m = W < 700; $('#t').style.cssText += `;font-size:${m ? W * .43 : W * .16}px;left:${m ? box.s / 40 : 40}px;top:${m ? box.y + box.s + 8 : H * .3}px;width:${m ? W : 700}px`; $('#p').style.cssText += `;left:${m ? box.s / 40 * 2 : 44}px;right:20px;bottom:${m ? 84 : 60}px;max-width:420px`; const ink = ['sun', 'paper', 'pink', 'sky'].includes(opts.ground); $('#t').style.color = $('#p').style.color = ink ? '#0A0C2B' : '#FFFDF6'; }
  return true;
};
const q = Object.fromEntries(new URLSearchParams(location.search));
if (q.live) {
  let last = 0, start = 0, k = 0;
  crowd.open(picture('logo'), { ground: 'ultra' });
  const grounds = {}; let next = 5000;
  const tick = n => {
    start ||= n; const dt = last ? (n - last) / 1000 : .016; last = n;
    if (n - start > next) { next += 3500; const p = picture(PICTURES[++k % PICTURES.length]); crowd.show(p, { ground: p.ground, from: [Math.random() * W, H * Math.random()] }); }
    crowd.draw({ t: n / 1000, dt }); requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener('pointermove', e => crowd.touch(e.clientX, e.clientY)); addEventListener('pointerdown', e => crowd.tap(e.clientX, e.clientY));
} else if (Object.keys(q).length) go(q);
window.ready = true;
