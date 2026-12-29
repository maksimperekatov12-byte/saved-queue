// Главный файл: один холст на весь сайт, а прокрутка говорит ему, что сейчас на сцене.
import { clamp, lerp, seg, smooth, outCubic, damp, onFrame, onResize, reduce, view, wake } from './core.js';
import { venue } from './venue.js';
import { status } from './night.js';
import { tr } from './tr.js';
import { copy } from './request.js';
import { Lit } from './lit.js';
import { createCabins } from './cabins.js';
import { createBooking } from './booking.js';
import { createRooms } from './rooms.js';

document.documentElement.classList.add('js');       // если встроенный скрипт страницы запрещён или уже сдался
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const VELVET = [.64, .063, .247], BEAM = [1, .9, .77];
const style = (el, k, v) => { if (el['$' + k] !== v) { el['$' + k] = v; el.style[k] = v; } };
const live = $('.say-live');
const speak = text => { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 60); };

/* ---------- сведения из venue.js ---------- */
$$('[data-v]').forEach(e => { if (typeof venue[e.dataset.v] === 'string') e.textContent = tr(venue[e.dataset.v]); });
$$('[data-phone]').forEach(a => { const p = venue.phones[a.dataset.phone]; if (p) { a.textContent = p.label.replace(/ /g, '\u00a0'); a.href = 'tel:' + p.tel; } else a.remove(); });
$('[data-ring]').href = 'tel:' + venue.phones[0].tel; $('[data-ring] span').textContent = venue.phones[0].label.replace(/ /g, '\u00a0');
$$('[data-insta]').forEach(a => { a.textContent = venue.instagram.label; a.href = venue.instagram.url; });
$$('[data-map]').forEach(a => { if (venue.map) a.href = venue.map; else a.remove(); });
function clock() {
  const text = status(Date.now());
  $$('[data-status]').forEach(e => { if (e.textContent !== text) e.textContent = text; });
}
clock(); setInterval(clock, 20000); addEventListener('visibilitychange', clock);

$$('[data-copy]').forEach(b => {
  const was = b.textContent;
  b.addEventListener('click', () => {
    copy(venue[b.dataset.copy].replace(/\u00a0/g, ' ')).then(ok => {
      b.textContent = ok ? tr('Адрес скопирован') : tr('Выделите адрес и\u00a0скопируйте');
      speak(b.textContent);
    });
    clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = was; }, 2600);
  });
});

/* ---------- бронь ---------- */
const booking = createBooking($('#book'), { speak });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-book]');
  if (b) booking.open({ place: b.dataset.place, occasion: b.dataset.occasion, pick: b.dataset.pick }, b);
});
// Прямая ссылка на бронь: адрес сайта и #bron на конце. Годится для Instagram и карточек на картах. #bron-c1 открывает её сразу с кабинкой: так ведут двери со страницы меню
const byLink = () => { const to = location.hash.match(/^#bron(?:-(c\d+))?$/); if (to) { history.replaceState(history.state, '', location.pathname + location.search); booking.open({ place: to[1] }, null); } };
byLink(); addEventListener('hashchange', byLink);

/* ---------- слова и свет ---------- */
const wordEl = $('#word'), ink = $('.ink', wordEl);
ink.replaceChildren(...[...ink.textContent].map(c => { const l = document.createElement('span'); l.className = 'lt'; l.textContent = c; return l; }));
const word = new Lit(ink, { r: .44 });
const letters = $$('.lit-base .lt', ink).map(el => {
  const hot = document.createElement('span');
  const text = el.textContent; hot.className = 'hot'; hot.dataset.c = text; el.append(hot);
  return { el, hot, text, warm: 0 };
});
const HOT = 8, hot = new Float32Array(HOT);          // насколько буквы вдоль слова ещё тёплые после луча
const you = $('.you'), about = $('.about'), under = $('.under'), hero = $('.hero'), topline = $('.top'), mark = $('.mark'), corner = [$('.sign .plain'), $('.tongues')];
const lines = $$('.line').map(el => ({ el, lit: new Lit(el, { r: .5, min: 150 }) }));
const sweeps = $$('[data-lit]').map(el => ({ el, lit: new Lit(el, { r: .55 }) }));
const half = new Lit($('#half'), { r: .6 }), yours = new Lit($('#yours'), { r: .55 });
const fifty = new Lit($('.fifty .num'), { r: .5 }), ten = new Lit($('.ten .num'), { r: .5 });
const act = $('.act'), cabEl = $('#cabins'), party = $('.party'), door = $('.door'), notice = $('.notice'), exit = $('.exit'), foot = $('.foot'), grand = $('.grand'), ticket = $('.ticket'), wants = $('.party .when'), rest = $('.rest'), bills = $('.gallery'), price = $('.price');

/* ---------- размеры ---------- */
const scene = $('#scene'), veil = $('#veil'), canvas = $('#cloth');
const G = {};
const box = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };
const flat = (el, root) => { let x = 0, y = 0, e = el; while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
let stage = null, woven = false;
onResize(() => {
  hero.$visibility = '';                           // после поворота первый экран рисуем ещё раз, даже если он уже позади: у «Меню» на широком экране другое место
  G.W = scene.clientWidth; G.H = scene.clientHeight;
  G.wide = G.W >= 900 || view.wide; G.low = !G.wide && G.H / G.W < 1.95 ? .82 : 1;
  word.sy = parseFloat(getComputedStyle(wordEl).getPropertyValue('--sy')) || 1;
  fifty.sy = parseFloat(getComputedStyle(fifty.el).getPropertyValue('--sy')) || 1;
  fifty.r = G.wide ? .3 : .46;
  Lit.fit([word, half, yours, fifty, ten, ...lines.map(l => l.lit), ...sweeps.map(l => l.lit)]);
  for (const [k, el] of Object.entries({ act, cab: cabEl, party, door, exit, foot })) G[k] = box(el);
  for (const k of ['act', 'party', 'exit']) G[k].stage = { act, party, exit }[k].querySelector('.stage').offsetHeight;
  G.word = flat(ink, $('.act .stage')); G.word.sy = word.sy;
  letters.forEach(l => { l.c = l.el.offsetLeft + l.el.offsetWidth / 2; });
  sweeps.forEach(s => { s.box = box(s.el); });
  G.fifty = flat(fifty.el, party); G.grand = flat(grand, $('.exit .stage')); G.yours = flat($('#yours'), $('.exit .stage'));
  G.ten = box(ten.el); G.notice = flat(notice, door);
  G.docH = document.documentElement.scrollHeight;
  aside();
  stage?.size(G.W, G.H, view.dpr);
  weave(); carve();
});

for (const l of [half, yours, ten, ...lines.map(l => l.lit), ...sweeps.map(l => l.lit)]) l.warm(.4);

// Слово вышито на самой ткани: рисуем его один раз на прозрачном листе, дальше оно живёт в шейдере занавеса.
// Обычные буквы под ним остаются для чтения вслух и на случай, если WebGL нет.
let wovenAs = '', cutSheet = null, cutAs = '';       // для какого размера слово и цифры уже нарисованы: второй раз не рисуем
function weave() {
  if (!stage?.word || !document.fonts.check('italic 900 40px "Solist Display"')) return;
  const cs = getComputedStyle(wordEl), fs = parseFloat(cs.fontSize), at = flat(wordEl, $('.act .stage')).y + parseFloat(cs.transformOrigin.split(' ')[1]);
  const pad = fs * .16, q = Math.min(3, view.dpr * 1.25), sy = word.sy, w = G.word.w + pad * 2, h = (G.word.h + pad * 2) * sy;
  const box = { x: G.word.x - pad, y: at + (G.word.y - pad - at) * sy, w, h }, as = [q, fs, box.x, box.y, w, h].join();
  if (as !== wovenAs) {
    const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
    sheet.width = Math.round(w * q); sheet.height = Math.round(h * q);
    c.scale(q, q * sy); c.font = `italic 900 ${fs}px "Solist Display"`; c.fillStyle = '#fff';
    const m = c.measureText('S'), up = m.fontBoundingBoxAscent, base = (G.word.h - up - m.fontBoundingBoxDescent) / 2 + up;
    for (const l of letters) c.fillText(l.text, pad + l.el.offsetLeft, pad + base);
    stage.word(sheet, box); wovenAs = as; pose = '';       // в спокойном режиме картину со словом надо нарисовать заново
  }
  if (!woven) { woven = true; ink.classList.add('woven'); style(ink, 'opacity', ''); }
}

// «−50%» прорезано в темноте, и в прорези видно освещённый бархат. Форма букв снимается с обычной вёрстки.
let carved = false;
function carve() {
  if (reduce || !stage?.cut || !woven) return;
  const root = $('.lit-base', fifty.el), o = root.getBoundingClientRect(), pad = 8, q = Math.min(2, view.dpr), w = o.width + pad * 2, over = o.width * .06, h = o.height + pad * 2 + over * 2, as = [q, o.left, o.width, o.height].join();
  if (as !== cutAs) {
    const sheet = cutSheet = document.createElement('canvas'), c = sheet.getContext('2d'), range = document.createRange();
    sheet.width = Math.round(w * q); sheet.height = Math.round(h * q);
    c.scale(q, q); c.translate(pad - o.left, pad + over - o.top); c.fillStyle = '#fff';
    for (const line of root.children) {
      const fs = parseFloat(getComputedStyle(line).fontSize); c.font = `italic 900 ${fs}px "Solist Display"`;
      const m = c.measureText('5'), up = m.fontBoundingBoxAscent, share = up / (up + m.fontBoundingBoxDescent);
      for (const n of line.childNodes) {
        if (n.nodeType === 1) { const b = n.getBoundingClientRect(), k = b.height * .213; c.beginPath(); c.moveTo(b.left + k, b.top); c.lineTo(b.right, b.top); c.lineTo(b.right - k, b.bottom); c.lineTo(b.left, b.bottom); c.fill(); continue; }
        for (let i = 0; i < n.length; i++) { range.setStart(n, i); range.setEnd(n, i + 1); const b = range.getBoundingClientRect(); c.fillText(n.data[i], b.left, b.top + b.height * share); }
      }
    }
    cutAs = as;
  }
  G.cut = { x: o.left - pad, y: o.top + scrollY - pad - over, w, h };
  stage.cut(cutSheet, G.cut);
  if (!carved) { carved = true; fifty.el.classList.add('carved'); }
}

/* ---------- палец и курсор ---------- */
const hand = { x: 0, y: 0, until: 0, px: 0, py: 0 };
const move = (x, y, hold) => {
  const dx = x - hand.px, dy = y - hand.py, fresh = performance.now() > hand.until;
  hand.x = hand.px = x; hand.y = hand.py = y; hand.until = performance.now() + hold;
  if (!fresh && S.open < .9 && dark < .98) stage?.touch(x, y, dx, dy);
};
if (!reduce) {
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) move(e.clientX, e.clientY, 4000); }, { passive: true });
  for (const n of ['touchstart', 'touchmove']) addEventListener(n, e => { const p = e.touches[0]; if (p) move(p.clientX, p.clientY, 2200); }, { passive: true });
}

/* ---------- состояние сцены ---------- */
const S = { t: 0, dt: 0, open: 0, spot: { x: 0, y: 0, r: 200, k: 0 }, tint: [...VELVET], gel: [...BEAM], beam: 0, side: 1, ray: .024, mic: { x: 0, y: 0, h: 0, k: 1 }, house: .1, word: { k: 1, hot }, cut: { k: 0, y: 0 }, hem: 0 };
const rooms = createRooms($('#rooms')), cabins = createCabins(cabEl, rooms.open);
let start = 0, Y = view.y, dark = 0, black = 0, blackTo = 0;
const spot = { x: 0, y: 0, k: 0, iris: 1 };
const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
const DUR = 2.1;                                   // сколько секунд луч ищет слово
const DIM = .6;                                    // слова, до которых луч ещё не дошёл

function heroSpot(t, dt) {
  const { W, H } = G, w = G.word, cy = w.y + w.h * .52, age = start ? t - start : 0;
  const e = smooth(clamp((age + .15) / (DUR + .15)));
  if (age > DUR) {
    const a = age - DUR, m = smooth(clamp(a / 3));
    let tx = W * (.56 + .3 * Math.sin(a * .42) * m), ty = cy - w.h * (.1 + .32 * Math.sin(a * .29) * m);
    if (performance.now() < hand.until) { tx = hand.x; ty = hand.y; }
    const f = clamp(a / 1.2);
    spot.x = damp(spot.x, tx, 1.9 * f, dt); spot.y = damp(spot.y, ty, 1.9 * f, dt);
    // за занавесом кто-то проходит: по ткани бежит мягкая волна
    const u = ((a + 7.6) % 9) / 1.7;
    if (u < 1 && S.open < .02) wake(1000), stage?.touch(W * lerp(.12, .9, u), H * (.44 + .1 * Math.sin(a * .7)), 7 * dt * 60 * Math.sin(u * Math.PI), 0);
  } else { spot.x = bez(W * .86, W * .5, -W * .3, W * .56, e); spot.y = bez(H * .2, H * .42, cy + H * .02, cy - w.h * .1, e); }
  spot.k = lerp(.55, 1, smooth(clamp(age / .45)));
  spot.iris = lerp(1.25, 1, smooth(clamp((age - .4) / DUR)));
}

function drawHero(p, dt) {
  const { W, H } = G, w = G.word, o = S.open, age = S.t - start, cy = w.y + w.h / 2;
  // Луч прошёл, а буквы за ним остаются тёплыми
  const heat = x => p > .02 ? 1 : smooth(clamp(1 - Math.abs(x - spot.x) / (w.w * .3)) * clamp(1.25 - Math.abs(spot.y - cy) / (H * .3)) * spot.k);
  S.word.k = 1 - smooth(seg(p, .2, .36));
  if (woven) for (let i = 0; i < HOT; i++) { const v = heat(w.x + w.w * i / (HOT - 1)); hot[i] = p > .02 ? damp(hot[i], 1, 4, dt) : Math.max(hot[i], v, age > DUR - .5 ? damp(hot[i], .85, 1.3, dt) : 0); }
  else {
    const side = G.wide ? .16 : .12, gather = lerp(1, side * 2, o), lx = spot.x - w.x;
    word.light(lx, (spot.y - cy) / w.sy + w.h / 2, spot.k * (1 - smooth(seg(p, .015, .075))));
    for (const l of letters) {
      l.warm = p > .02 ? damp(l.warm, 1, 4, dt) : Math.max(l.warm, heat(w.x + l.c));
      style(l.hot, 'opacity', (l.warm * lerp(.8, 1, seg(p, .015, .075))).toFixed(3));
      const X = w.x + l.c, nx = X < W / 2 ? X * gather : W - (W - X) * gather;
      style(l.el, 'transform', o > 0 ? `translate3d(${(nx - X).toFixed(1)}px,0,0) scaleX(${lerp(1, gather, .8).toFixed(4)})` : 'none');
    }
    style(ink, 'opacity', S.word.k.toFixed(3));
  }
  const go = smooth(seg(p, .015, .09));
  style(under, 'opacity', (1 - go).toFixed(3)); style(under, 'transform', `translate3d(0,${(-go * 40).toFixed(1)}px,0)`);
  style(you, 'opacity', lerp(DIM, 1, smooth(clamp((age - .75) / .8))).toFixed(3));
  style(about, 'opacity', lerp(DIM, 1, smooth(clamp((age - 1.05) / .8))).toFixed(3));
  style(hero, 'visibility', p > .45 ? 'hidden' : 'visible');
  style(mark, 'opacity', smooth(seg(p, .2, .34)).toFixed(3));
  // На телефоне «Меню» и языки занимают место, где потом появится Soulist: уходят вместе с текстом первого экрана
  const gone = view.wide ? 0 : go;
  for (const el of corner) { style(el, 'opacity', (1 - gone).toFixed(3)); style(el, 'visibility', gone < 1 ? 'visible' : 'hidden'); }
  style(topline, 'opacity', lerp(DIM, 1, smooth(clamp(age / .9))).toFixed(3));
}

// Когда какая строка в луче: появилась, ушла. Следующая выходит, только когда предыдущая уже ушла
const CUES = [[.36, .455], [.6, .69], [.865, 2], [.91, 2]];
function drawLines(p) {
  lines.forEach((l, i) => {
    const [a, b] = CUES[i], q = seg(p, a, a + .11), inn = smooth(seg(p, a - .01, a + .07)), out = smooth(seg(p, b, b + .065));
    const o = inn * (1 - out);
    style(l.el, 'opacity', o.toFixed(3)); style(l.el, 'visibility', o > 0 ? 'visible' : 'hidden');
    if (!o) return;
    style(l.el, 'transform', `translate3d(0,${((1 - outCubic(inn)) * 34 - out * 26).toFixed(1)}px,0)`);
    l.lit.warm(lerp(.4, .92, q));
    l.lit.light(lerp(-.25, .72, outCubic(q)) * l.lit.w + Math.sin(S.t * .5 + i) * l.lit.w * .06, l.lit.h * .5, 1);
  });
}

// Микрофон задан головой: где она на экране и какой высоты вся фигура
const HEAD = .902;
function setMic(x, headY, h) { S.mic.x = x; S.mic.h = h; S.mic.y = headY + HEAD * h; }
// Три плана: общий, крупный, снова общий. Наезд идёт с постоянной скоростью, как у камеры
const SHOTS = { phone: [[.5, .385, .46], [.64, .42, .46], [.4, .56, 2], [.68, .44, .34]], wide: [[.5, .3, .62], [.7, .3, .62], [.34, .47, 1.9], [.72, .3, .6]] };
function camera(p) {
  const { W, H } = G, s = SHOTS[G.wide ? 'wide' : 'phone'], low = G.low;
  const a = smooth(seg(p, .26, .42)), b = smooth(seg(p, .465, .65)), c = smooth(seg(p, .73, .92));
  // вбок фигура уходит раньше, чем кончается наезд: строка выходит уже на свободное место
  const bx = smooth(seg(p, .465, .61)), cx = smooth(seg(p, .73, .86));
  const at = i => lerp(lerp(lerp(s[0][i], s[1][i], a), s[2][i], i ? b : bx), s[3][i], i ? c : cx), zoom = Math.exp(lerp(lerp(Math.log(s[0][2] * low), Math.log(s[2][2]), b), Math.log(s[3][2] * low), c));
  setMic(W * at(0), H * (at(1) + (low < 1 ? c * .055 : 0)), H * zoom);
}

// Микрофон в финале: правее кнопки на широком экране, под словами на узком
function finale(near) {
  const { W, H, grand: b, yours: y } = G, h = H * (G.wide ? .6 : .42 * G.low) * near;
  return [G.wide ? Math.max(W * .3, b.x + b.w + H * .1) : W * .3, G.wide ? H * .3 : Math.max(H * .4, y.y + y.h + h * .13), h];
}

function frame(t, dt) {
  const { W, H } = G, lag = view.y - Y;
  // Сцена мягко догоняет прокрутку, но не отстаёт больше чем на экран
  Y = Math.abs(lag) < .05 ? view.y : damp(view.y - clamp(lag, -H, H), view.y, 8, dt);
  S.t = t; S.dt = dt;
  black = damp(black, blackTo, 5, dt);
  const run = Math.max(1, G.act.h - G.act.stage), p = clamp((Y - G.act.y) / run);
  const cab = smooth(seg(Y, G.cab.y - H * .85, G.cab.y - H * .1)), away = smooth(seg(Y, G.party.y - H * (carved ? 1.05 : .8), G.party.y - H * (carved ? .64 : .15)));
  const back = smooth(seg(Y, G.exit.y - H * .95, G.exit.y - H * .25)), pin = seg(Y, G.exit.y - H * .25, G.docH - H), shut = seg(Y, G.exit.y + (G.exit.h - G.exit.stage) * .06, Math.min(G.docH - H * 1.05, G.foot.y - H * .3)), close = lerp(shut, smooth(shut), .5);

  const inside = carved && Y >= G.party.y - H * .64 && Y < G.exit.y - H;
  S.cut.k = 0; S.hem = 0;
  if (inside) {
    // Прорезь с цифрами едет вместе со страницей, луч за ней медленно гуляет по бархату
    const z = seg(Y, G.party.y - H * .6, G.party.y + H * .9), a = z * 4.4 + t * .3;
    S.cut.k = smooth(seg(Y, G.party.y - H * .6, G.party.y - H * .4)); S.cut.y = -view.y;
    S.open = 0; S.hem = H * 1.5; S.house = .75; S.beam = 0; S.ray = 0; S.word.k = 0;
    spot.x = G.cut.x + G.cut.w * (.56 + .3 * Math.sin(a)); spot.y = G.cut.y - view.y + G.cut.h * (.5 - .32 * Math.cos(a * .8)); spot.k = 1;
    S.spot.x = spot.x; S.spot.y = spot.y; S.spot.r = G.cut.w * (G.wide ? .24 : .42); S.spot.k = 1.4;
    for (let i = 0; i < 3; i++) { S.tint[i] = VELVET[i]; S.gel[i] = BEAM[i]; }
  } else if (Y < G.exit.y - H) {
    heroSpot(t, dt);
    S.open = smooth(seg(p, .06, .46));
    if (p < .62 || hero.$visibility !== 'hidden' || t - start < 1.2) drawHero(p, dt);      // первую секунду всегда: страницу могли открыть сразу ниже, а верхняя строка ещё разгорается
    if (Y < G.act.y + G.act.h) drawLines(p);
    const wake = smooth(clamp((t - start + .5) / 2.2)), stageLight = smooth(seg(p, .2, .5));
    S.side = 1; S.ray = lerp(.05, .024, smooth(clamp((t - start - 1) / 3)));
    S.beam = smooth(seg(p, .03, .13)) * lerp(1, .9, cab);
    S.house = lerp(lerp(.1, .3, wake), .2, stageLight);
    camera(p);
    // Микрофон остаётся на месте и гаснет: луч уходит от него к афише
    const gone = seg(Y, G.act.y + run + H * .03, G.act.y + run + H * .42);
    S.mic.lit = 1 - .7 * smooth(gone); S.mic.k = 1 - smooth(seg(gone, .08, .85)); S.mic.dx = 0;
    if (cab) { const x = lerp(S.mic.x, cabins.cx, cab); S.mic.dx = S.mic.x - x; S.mic.x = x; }
    S.spot.x = spot.x; S.spot.y = spot.y; S.spot.r = Math.max(W * (G.wide ? .27 : .52), H * .24) * spot.iris;
    S.spot.k = spot.k * (1 - smooth(seg(p, .08, .3))) * 1.15;
    for (let i = 0; i < 3; i++) { S.tint[i] = lerp(VELVET[i], cabins.tint[i], cab); S.gel[i] = lerp(BEAM[i], cabins.gel[i], cab); }
  } else {
    // Ваш выход: тот же луч, но с другой стороны
    S.side = -1; S.ray = .024; S.word.k = 0;
    S.open = 1 - close; S.beam = back * (1 - smooth(seg(close, .1, .75))); S.house = lerp(.2, .28, close);
    // камера всё время понемногу идёт к микрофону
    setMic(...finale(lerp(.96, 1.3, pin))); S.mic.dx = 0;
    // на телефоне слова поднимаются мимо микрофона, поэтому он выходит из темноты после них
    S.mic.lit = S.mic.k = G.wide ? 1 : smooth(seg(Y, G.exit.y - H * .24, G.exit.y - H * .03));
    const gx = G.grand.x + G.grand.w / 2, gy = G.grand.y + G.grand.h / 2 + Math.min(0, G.exit.y + G.exit.h - G.exit.stage - Y);
    const f = smooth(seg(close, .25, .9)), free = f > .7 && performance.now() < hand.until, sx = lerp(gx, W * .5 + Math.sin(t * .4) * W * .2, f), sy = lerp(gy, H * .42 + Math.sin(t * .3) * H * .1, f);
    spot.x = damp(spot.x, free ? hand.x : sx, 2.4, dt); spot.y = damp(spot.y, free ? hand.y : sy, 2.4 + 5 * (1 - f), dt); spot.k = back;
    S.spot.x = spot.x; S.spot.y = spot.y; S.spot.r = Math.max(W * (G.wide ? .2 : .42), H * .2); S.spot.k = back * lerp(.85, 1.05, f);
    for (let i = 0; i < 3; i++) { S.tint[i] = VELVET[i]; S.gel[i] = BEAM[i]; }
    const q = smooth(seg(Y, G.exit.y - H * .75, G.exit.y - H * .1));
    yours.warm(lerp(.4, .92, q)); yours.light(lerp(-.3, .6, q) * yours.w + Math.sin(t * .4) * yours.w * .08, yours.h * .5, 1);
  }
  dark = clamp(Math.max(inside ? 1 - smooth(seg(Y, G.party.y - H * .64, G.party.y - H * .59)) : away * (1 - back), black));
  S.spot.k *= 1 - black; S.beam *= 1 - black;
  style(veil, 'opacity', dark.toFixed(3));
  const shown = dark < .995 && !(inside && (view.y > G.cut.y + G.cut.h || view.y + H < G.cut.y));
  style(scene, 'visibility', shown ? 'visible' : 'hidden');
  S.rest = view.rest || view.capped;
  if (shown && !booking.covers && !rooms.covers) stage?.draw(S);

  // Заголовки, которые зажигаются, пока едут вверх
  for (const s of sweeps) {
    if (view.y + view.h < s.box.y || view.y > s.box.y + s.box.h) continue;
    const q = seg(Y + H, s.box.y + H * .08, s.box.y + H * .62);
    s.lit.warm(lerp(.4, .92, q)); s.lit.light(lerp(-.35, .62, outCubic(q)) * s.lit.w + Math.sin(t * .4) * s.lit.w * .07, s.lit.h * .5, 1);
  }
  // Минус пятьдесят: свет живёт только внутри цифр
  if (view.y + view.h > G.party.y && view.y < G.party.y + G.party.h) {
    const q = seg(Y + H, G.party.y + H * .25, G.party.y + H * 1.0), z = seg(Y, G.party.y - H * .5, G.party.y + H * .9);
    half.warm(lerp(.4, .92, q)); half.light(lerp(-.4, .6, outCubic(q)) * half.w, half.h * .5, 1);
    const a = z * 4.6 + t * .32;
    if (!carved) fifty.light(fifty.w * (.56 + .3 * Math.sin(a)), fifty.h * (.5 - .3 * Math.cos(a * .8)), clamp(q * 1.6));
    const q2 = seg(Y + H, G.ten.y + H * .1, G.ten.y + H * .6);
    ten.light(ten.w * lerp(-.4, .7, outCubic(q2)), ten.h * .5, 1); ten.warm(lerp(.4, .92, q2));
  }
  // Объявление у служебного входа: лист чуть покачивается, пока вы мимо него идёте
  if (view.y + view.h > G.door.y && view.y < G.door.y + G.door.h) {
    const q = outCubic(seg(Y + H, G.door.y, G.door.y + H * 1.1));
    style(notice, 'transform', `translate3d(0,${((1 - q) * 90).toFixed(1)}px,0) rotate(${lerp(G.wide ? 3.5 : 5, G.wide ? -2.2 : -1.6, q).toFixed(3)}deg)`);
  }
  tickets(t);
}

/* ---------- билет внизу ---------- */
// Билет не ложится на слова, которые читают, и не спорит с большими кнопками: он отходит чуть раньше,
// чем они до него доедут. Здесь считаются отрезки страницы, над которыми его нет.
function aside() {
  const x = ticket.offsetLeft, w = ticket.offsetWidth, h = ticket.offsetHeight, low = innerHeight - ticket.offsetTop - h, list = [];
  const keep = (b, early, always) => { if (always || (b.x < x + w + 20 && b.x + b.w > x - 20)) list.push([b.y - early, b.y + b.h + 20]); };
  keep(box($('.cap', bills)), G.wide ? 60 : 110, true); keep(box(price), 40); keep(box(wants), 30); keep(box(rest), 40);
  keep({ ...G.notice, y: G.door.y + G.notice.y }, 90, true);
  if (G.wide) { keep(box($('#yours')), 40); keep(box($('.fifty')), 60); }
  list.push([G.exit.y + G.grand.y - 220, 1e9]);
  list.sort((a, b) => a[0] - b[0]);
  G.words = list.reduce((all, z) => { const p = all.at(-1); if (p && z[0] - p[1] < h + 120) p[1] = Math.max(p[1], z[1]); else all.push(z); return all; }, []);
  G.tick = { h, low };
}
let came = false, was = view.y, then = 0, rush = 0;
function tickets(t) {
  came ||= view.y > 40 || (start && t - start > (reduce ? 0 : 2.2));
  // чем быстрее листают, тем раньше билет отходит
  const dt = Math.max(.004, t - then); then = t;
  rush = damp(rush, clamp((view.y - was) / dt, -2400, 2400), 14, Math.min(dt, .05)); was = view.y;
  const low = view.y + view.h - G.tick.low, b = low + Math.max(0, rush) * .15, a = low - G.tick.h + Math.min(0, rush) * .15;
  const on = came && !booking.isOpen && !G.words.some(z => z[0] < b && z[1] > a);
  if (on !== tickets.on) { tickets.on = on; ticket.classList.toggle('in', on); ticket.inert = !on; }
}

/* ---------- спокойный режим: готовые неподвижные картины ---------- */
// Картина стоит на своём месте страницы и едет вместе с ней, поэтому слова не наезжают на микрофон.
let pose = '', posing = 0;
function still(t) {
  const { W, H } = G, mid = view.y + H * .55;
  const at = mid < G.act.y + H ? 'hero' : mid < G.cab.y ? 'stage' : mid < G.party.y ? 'cabins' + Math.round(cabins.index) : mid < G.exit.y ? 'dark' : mid < G.foot.y ? 'exit' : 'foot';
  const key = at + W + 'x' + H;
  tickets(t);
  if (key === pose) return;
  pose = key;
  veil.style.opacity = 1;
  clearTimeout(posing);
  if (at === 'dark') return;
  posing = setTimeout(() => {
    const hall = at !== 'hero' && at !== 'foot', cab = at.startsWith('cabins'), top = { hero: 0, exit: G.exit.y, foot: G.docH - H }[at];
    scene.style.position = top == null ? 'fixed' : 'absolute'; scene.style.top = (top || 0) + 'px';
    S.t = 4; S.dt = 0; S.open = hall ? 1 : 0; S.beam = hall ? 1 : 0; S.house = .3; S.word.k = at === 'hero' ? 1 : 0; S.side = at === 'exit' ? -1 : 1;
    S.mic.k = hall && !cab ? 1 : 0;
    if (at === 'exit') setMic(...finale(1));
    else setMic(cab ? cabins.cx : W * (G.wide ? .78 : .8), H * (G.wide ? .3 : .42), H * (G.wide ? .6 : .42 * G.low));
    S.spot = { x: W * .56, y: at === 'hero' ? G.word.y + G.word.h * .45 : H * .4, r: Math.max(W * (G.wide ? .3 : .55), H * .24), k: hall ? 0 : 1.1 };
    S.tint = cab ? [...cabins.tint] : [...VELVET]; S.gel = cab ? [...cabins.gel] : [...BEAM];
    stage?.draw(S);
    veil.style.opacity = 0;
  }, 260);
}
function calm() {
  for (const l of [half, yours, ten, ...lines.map(l => l.lit), ...sweeps.map(l => l.lit)]) { l.light(l.w * .5, l.h * .5, 1); l.warm(.92); }
  hot.fill(1); word.light(word.w * .56, word.h * .5, 1); letters.forEach(l => { l.hot.style.opacity = .8; });
  fifty.light(fifty.w * .45, fifty.h * .45, 1);
}

/* ---------- на бис: свет гаснет, занавес уже закрыт, вечер начинается сначала ---------- */
$('.encore').addEventListener('click', e => {
  e.preventDefault();
  const again = () => { scrollTo({ top: 0, behavior: 'instant' }); Y = 0; letters.forEach(l => { l.warm = 0; }); hot.fill(0); start = performance.now() / 1000 + .15; wake(5000); spot.k = 0; blackTo = 0; wordEl.tabIndex = -1; setTimeout(() => wordEl.focus({ preventScroll: true }), 120); };
  if (reduce) return again();
  blackTo = 1; setTimeout(again, 800);
});

/* ---------- подъём ---------- */
const wait = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]);
// Буквы возвращаются в обычную вёрстку: холст пока пуст
function unweave() {
  woven = carved = false;
  ink.classList.remove('woven'); fifty.el.classList.remove('carved');
}
async function plain() {
  const { createFallback } = await import('./fallback.js');
  canvas.remove(); stage = createFallback(scene); stage.size(G.W, G.H, view.dpr); pose = '';
}
async function raise() {
  let made = null, gone = false, left = 0;
  const drop = () => { gone = true; return plain(); };
  // Телефон отобрал видеопамять: ждём её две секунды на глазах у гостя, потом ставим простой занавес
  const later = () => { left = setTimeout(() => document.hidden ? later() : drop(), 2000); };
  try {
    const { createStage } = await import('./stage.js');
    made = createStage(canvas);
    if (made) {
      made.size(G.W, G.H, view.dpr);
      canvas.addEventListener('webglcontextlost', () => { unweave(); canvas.style.visibility = 'hidden'; clearTimeout(left); later(); });
      canvas.addEventListener('webglcontextrestored', async () => {
        clearTimeout(left);
        const ok = await made.ready;
        if (gone || made.lost) return;
        if (!ok) return drop();
        canvas.style.visibility = ''; weave(); carve(); pose = '';
      });
      if (!await made.ready) made = null;
    }
  } catch { made = null; }
  if (gone) return;
  if (!made) return drop();
  stage = made;
  stage.size(G.W, G.H, view.dpr);
  weave(); carve();
}
await wait(Promise.all([raise(), document.fonts.ready]), 2500);
weave(); carve();
document.documentElement.classList.add('lit-up');
start = performance.now() / 1000; wake(5000);
if (reduce) { onResize(calm); onFrame(still); } else onFrame(frame);
