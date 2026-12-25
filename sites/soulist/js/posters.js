// Афиши кабинок. Только цвет и форма: ни лиц, ни логотипов, ни надписей.
// tint: цвет бархата, пока афиша в луче; gel: цвет луча; ink: цвет текста поверх афиши.

const T = 2 * Math.PI, f = n => +n.toFixed(1);
const wrap = (bg, body) => `<svg viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><rect width="300" height="420" fill="${bg}"/>${body}</svg>`;
const dot = (x, y, r, c, more = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}" ${more}/>`;
const path = (d, c, more = '') => `<path d="${d}" fill="${c}" ${more}/>`;
const line = (d, c, w, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${more}/>`;
const poly = pts => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
const ring = (cx, cy, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a0 + i / n * T), cy + r * Math.sin(a0 + i / n * T)]);

const LIGHT = '#FFF3DC';

/* Хьюстон: шпилька на самой верхней линейке нотного стана */
function houston() {
  let s = dot(158, 168, 128, '#EC5C7E') + dot(158, 168, 128, 'url(#hu)');
  for (let i = 0; i < 5; i++) s += path(`M0 ${318 + i * 21}H300V${321.4 + i * 21}H0Z`, '#7A0A2C');
  s += `<ellipse cx="96" cy="320" rx="84" ry="7" fill="#7A0A2C" opacity=".55"/><ellipse cx="252" cy="319" rx="20" ry="4" fill="#7A0A2C" opacity=".55"/>`
    // изнанка, каблук, подмётка, верх
    + path('M96 246C112 208 178 148 240 72C214 160 150 232 96 246Z', '#5C0620')
    + path('M226 190C240 188 252 180 257 164C262 214 259 266 256 318H248C246 268 240 226 226 190Z', '#F1C4B4') + path('M249 178L257 164C262 214 259 266 256 318H252.5C254 268 254 220 249 178Z', '#C98C84')
    + path('M20 317C40 321 78 322 104 317C146 308 176 262 206 226C216 214 226 200 236 194L228 184L96 300L18 308Z', '#A3103F')
    + path('M17 309C22 286 62 274 96 246C150 232 214 160 240 72C262 104 268 150 254 184C246 196 226 200 212 212C180 240 150 296 104 309C78 316 36 317 20 314C17 313 16 312 17 309Z', LIGHT)
    + path('M254 184C246 196 226 200 212 212C180 240 150 296 104 309C78 316 36 317 20 314C60 310 92 304 118 286C160 256 184 206 218 182C240 168 254 140 252 98C266 126 266 156 254 184Z', '#F3C3B2')
    + path('M38 298C58 284 84 278 104 264C100 280 72 290 38 298Z', '#fff') + path('M233 110C228 140 212 168 190 192C216 176 236 146 233 110Z', '#fff');
  return wrap('#D32B54', `<defs><linearGradient id="hu" x1=".8" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#FFC9C4"/><stop offset="1" stop-color="#DB3258" stop-opacity="0"/></linearGradient></defs>` + s);
}

/* Тиффани: лента и бант */
function tiffany() {
  const a = '#FFD3DF', b = '#F2A7BD', c = '#D97F9C';
  return wrap('#0B5247',
    path('M128 0H172V420H128Z', a) + path('M160 0H172V420H160Z', b) + path('M0 238H300V282H0Z', a) + path('M0 270H300V282H0Z', b)
    + path('M146 262C120 300 96 340 62 378L98 372L112 402C140 360 156 320 160 268Z', b) + path('M154 262C176 300 204 336 240 366L206 368L198 400C168 362 148 320 142 268Z', a)
    + path('M150 258C122 214 74 172 40 186C8 200 14 262 44 282C78 302 122 282 150 262Z', a) + path('M150 258C120 236 84 214 62 222C44 230 48 254 66 260C92 268 124 264 150 260Z', c)
    + path('M150 258C178 214 226 172 260 186C292 200 286 262 256 282C222 302 178 282 150 262Z', b) + path('M150 258C180 236 216 214 238 222C256 230 252 254 234 260C208 268 176 264 150 260Z', c)
    + dot(150, 260, 25, LIGHT));
}

/* Монро: белое платье и ветер снизу */
function monroe() {
  const cx = 138, cy = 118, n = 15; let s = dot(214, 104, 66, '#FFD5DF');
  const end = i => { const u = i / n, a = .1 + u * 2.86; return [cx + Math.cos(a) * (218 + 34 * Math.sin(u * 9)), cy + 40 + Math.sin(a) * (176 + 26 * Math.sin(u * 13 + 1))]; };
  for (let i = 0; i < n; i++) {
    const [x1, y1] = end(i), [x2, y2] = end(i + 1), w = 13, k = i / n, sx = cx + w * (1 - 2 * k), mx = (x1 + x2) / 2 + 8, my = (y1 + y2) / 2 + 18;
    s += path(`M${f(sx)} ${cy}Q${f((sx + x1) / 2 + 16)} ${f((cy + y1) / 2 - 26)} ${f(x1)} ${f(y1)}Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)}Q${f((sx + x2) / 2 + 16)} ${f((cy + y2) / 2 - 26)} ${f(sx - 2)} ${cy}Z`, i % 2 ? '#FFFFFF' : i % 4 ? '#F6C3D1' : '#FBDCE4');
  }
  s += path(`M${cx - 15} ${cy + 4}C${cx - 19} 90 ${cx - 34} 66 ${cx - 31} 44C${cx - 14} 58 ${cx + 10} 58 ${cx + 30} 42C${cx + 34} 66 ${cx + 18} 90 ${cx + 14} ${cy + 4}Z`, '#fff') + path(`M${cx - 17} 105H${cx + 16}V121H${cx - 17}Z`, '#F6C3D1');
  for (let i = 0; i < 4; i++) s += path(`M${30 + i * 3} ${382 + i * 11}H${270 - i * 3}V${386.5 + i * 11}H${30 + i * 3}Z`, '#B93A64');
  return wrap('#EE7FA2', s);
}

/* Шанель: нити жемчуга на чёрном */
function chanel() {
  let s = '';
  const strand = (x0, x1, y0, sag, r, lit = -1) => {
    const pts = [], N = 400; let len = 0, prev = null, next = 0, k = 0;
    for (let i = 0; i <= N; i++) { const u = i / N, x = x0 + (x1 - x0) * u, y = y0 + sag * (1 - (2 * u - 1) ** 2) ** .82; if (prev) len += Math.hypot(x - prev[0], y - prev[1]); prev = [x, y]; if (len >= next) { pts.push([x, y]); next += r * 2.04; } }
    for (const [x, y] of pts) { const on = k++ === lit; s += dot(x, y, on ? r * 1.0 : r, on ? '#FFFDF6' : '#D9CDC2') + dot(x - r * .1, y - r * .12, r * .8, on ? '#fff' : '#F3EAE0') + dot(x - r * .34, y - r * .38, r * .24, '#fff'); }
  };
  strand(38, 262, -36, 236, 9.5); strand(14, 286, -40, 318, 11.5); strand(-14, 314, -50, 418, 14, 17);
  return wrap('#0E0C0E', s);
}

/* Синатра: шляпа и луна */
function sinatra() {
  return wrap('#132453', dot(176, 168, 108, '#F5E4C3')
    + `<g transform="rotate(-9 150 250)">` + path('M74 246C74 204 82 158 104 140C122 128 138 146 156 146C176 146 192 130 208 142C226 160 230 208 230 246Z', '#0A1330') + path('M104 140C122 128 138 146 156 146C150 168 150 196 156 224C130 206 110 176 104 140Z', '#1D2F66')
    + path('M71 246C71 236 72 226 74 216C120 230 184 230 228 214C230 226 230 236 230 246Z', '#C8305E') + path('M22 250C54 232 104 242 152 242C204 242 246 226 284 222C276 252 214 274 150 276C86 278 38 270 22 250Z', '#0A1330') + path('M22 250C54 232 104 242 152 242C204 242 246 226 284 222C262 240 206 254 150 255C96 256 48 256 22 250Z', '#1D2F66') + `</g>`
    + path('M0 372C80 362 220 362 300 372V420H0Z', '#0A1330'));
}

/* Джексон: на носках */
function jackson() {
  const foot = (x, y, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)">`
    + path('M-32 -262H34L27 -70H-21Z', '#171316') + path('M-20 -72H26C24 -42 25 -16 24 10H-22C-23 -18 -22 -46 -20 -72Z', '#fff') + line('M-13 -64V4M-5 -64V4M3 -64V4M11 -64V4M18 -64V4', '#D8CFC4', 2)
    + path('M-26 -10C-12 4 12 4 27 -10C31 16 33 44 28 72C24 96 12 108 2 100C-14 84 -27 50 -30 18C-31 6 -29 -4 -26 -10Z', '#171316')
    + path('M-29 22C-10 34 14 34 31 22L31 40C14 52 -8 52 -25 40Z', '#3A3238') + path('M-6 34H9V46H-6Z', '#171316') + path('M-26 -10C-12 4 12 4 27 -10L28 -2C12 12 -12 12 -28 0Z', '#3A3238')
    + line('M19 54C19 70 15 84 9 92', '#7A6D75', 4, 'stroke-linecap="round"') + `</g>`;
  return wrap('#E8DFD0', path('M0 332H300V420H0Z', '#CDBFAB') + `<ellipse cx="150" cy="356" rx="122" ry="30" fill="${LIGHT}"/><ellipse cx="116" cy="357" rx="26" ry="6" fill="#CDBFAB"/><ellipse cx="184" cy="357" rx="26" ry="6" fill="#CDBFAB"/>` + foot(112, 256, false) + foot(188, 256, true));
}

/* Тупак: роза, выросшая сквозь бетон */
function tupac() {
  const petal = (r, w, h, a, c) => `<g transform="rotate(${f(a)} 156 148)">` + path(`M156 ${148 - r + h * .35}C${156 - w} ${148 - r + h * .3} ${156 - w * 1.05} ${148 - r - h * .55} ${156 - w * .35} ${148 - r - h * .78}Q156 ${148 - r - h * .95} ${156 + w * .35} ${148 - r - h * .78}C${156 + w * 1.05} ${148 - r - h * .55} ${156 + w} ${148 - r + h * .3} 156 ${148 - r + h * .35}Z`, c) + `</g>`;
  const ringOf = (n, r, w, h, a0, cs) => Array.from({ length: n }, (_, i) => petal(r, w, h, a0 + i * 360 / n, cs[i % cs.length])).join('');
  return wrap('#B4ADA3', dot(156, 148, 124, '#DAD3C7') + path('M0 292H300V420H0Z', '#8F887E') + line('M0 292H300M96 292L60 420M226 292L262 420', '#6F695F', 3)
    + path('M150 292L166 294L161 312L171 326L163 345L174 366L166 384L181 402L178 420H150L156 402L146 386L154 364L145 346L153 328L146 310Z', '#1C1A18') + line('M170 326L196 334L208 350M146 346L122 356L112 376M174 366L200 374L214 392L236 398', '#1C1A18', 3.4, 'stroke-linejoin="miter"') + line('M112 376L96 384M208 350L222 354', '#1C1A18', 1.8)
    + path('M151 200C158 240 146 280 154 326L163 326C156 282 168 240 161 200Z', '#1F4D35') + path('M157 262C178 232 208 232 226 240C214 264 186 276 158 272Z', '#2B6A48') + path('M155 290C134 262 106 262 88 272C100 294 128 304 154 300Z', '#1F4D35') + line('M160 268C182 256 202 246 222 241M152 296C132 284 110 276 92 273', '#163B28', 2)
    + ringOf(5, 44, 40, 46, 20, ['#7F0D30', '#9A1239']) + ringOf(5, 34, 35, 40, 56, ['#C01A4B', '#AE1543']) + ringOf(4, 22, 29, 32, 10, ['#DB2F62', '#C81F51']) + ringOf(3, 12, 22, 24, 40, ['#EE5A84', '#E23F6E']) + dot(156, 146, 13, '#8E0D37') + dot(158, 143, 7.5, '#F0799A') + dot(159, 141, 3.4, LIGHT));
}

/* Битлз: четыре ноты на одном ребре */
function beatles() {
  const k = '#1A1511'; let s = path('M60 98L268 58V94L60 134Z', k) + path('M60 152L268 112V138L60 178Z', k);
  [60, 126, 192, 258].forEach((x, i) => { const y = 98 - i * 12.6; s += path(`M${x} ${f(y)}H${x + 10}V${f(322 - i * 13)}H${x}Z`, k) + `<ellipse cx="${x - 14}" cy="${f(324 - i * 13)}" rx="30" ry="22" transform="rotate(-20 ${x - 14} ${f(324 - i * 13)})" fill="${i === 2 ? LIGHT : k}" ${i === 2 ? `stroke="${k}" stroke-width="9"` : ''}/>`; });
  return wrap('#F3BE3A', s);
}

/* Боб Марли: солнце садится в море */
function marley() {
  let s = [[168, '#1C7A48'], [134, '#F3C02F'], [100, '#D5352F'], [66, '#F3C02F']].map(([r, c]) => dot(150, 206, r, c)).join('') + dot(150, 206, 34, LIGHT);
  ['#0C4A2E', '#12613B', '#0A3D27', '#0F5534', '#083322'].forEach((c, i) => { const y = 236 + i * 38, a = 13, o = i % 2 ? 37 : 0; let d = `M${-75 + o} ${y}`; for (let x = -75 + o; x < 330; x += 75) d += `q18.75 ${-a} 37.5 0t37.5 0`; s += path(d + 'V430H-80Z', c); });
  return wrap('#0E5B38', s);
}

/* Цой: окна ночного дома и звезда */
function tsoi() {
  const lit = new Set(['1,2', '4,1', '2,5', '0,7', '3,4', '5,6']); let s = dot(226, 84, 38, LIGHT) + line('M-10 58C90 106 200 122 310 104M-10 84C90 130 200 146 310 132', '#0B1022', 2.5);
  s += path('M0 246H62V420H0Z', '#141B33') + path('M236 212H300V420H236Z', '#141B33') + path('M46 150H252V420H46Z', '#0B1022');
  for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) { const on = lit.has(`${c},${r}`); s += path(`M${62 + c * 31} ${168 + r * 32}h19v20h-19Z`, on ? '#FFD37A' : '#222C4D') + (on ? path(`M${70.5 + c * 31} ${168 + r * 32}h2v20h-2Z`, '#0B1022') : ''); }
  s += line('M84 150V112M72 122H96M76 132H92', '#0B1022', 3);
  return wrap('#33467E', s);
}

/* Каллас: ярусы оперы со сцены */
function callas() {
  let s = path('M150 -20L-60 420H360Z', '#7A1B39', 'opacity=".55"');
  for (let i = 0; i < 6; i++) {
    const r = 420 - i * 58, cy = 470, n = 15; s += line(`M${150 - r} ${cy}A${r} ${r} 0 0 1 ${150 + r} ${cy}`, i % 2 ? '#8E2345' : '#A83257', 30);
    s += line(`M${150 - r + 17} ${cy}A${r - 17} ${r - 17} 0 0 1 ${150 + r - 17} ${cy}`, '#2A0613', 4);
    for (let k = 1; k < n; k++) { const a = Math.PI + k / n * Math.PI, x = 150 + r * Math.cos(a), y = cy + r * Math.sin(a); if (x > -10 && x < 310 && y < 430) s += dot(x, y, 5.4, k % 4 === i % 4 ? '#FFF3DC' : '#F2B7A8'); }
  }
  return wrap('#3B0718', s + path('M0 392Q150 340 300 392V420H0Z', '#1C030B') + dot(150, 60, 27, LIGHT) + ring(150, 60, 44, 16).map(([x, y]) => dot(x, y, 3.4, LIGHT)).join(''));
}

/* Хайям: звёздный узор */
function khayyam() {
  const cx = 150, cy = 196, N = 10, a = -Math.PI / 2; let s = '';
  const star = (r1, r2, n, a0, c, more) => path(poly(Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? r2 : r1, t = a0 + i / (2 * n) * T; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; })), c, more);
  for (let i = 0; i < N; i++) { const t = a + i / N * T, u = t + T / N / 2, P = (r, q) => [cx + r * Math.cos(q), cy + r * Math.sin(q)];
    s += path(poly([P(330, t - .16), P(330, t + .16), P(212, t)]), '#1FA3A3') + path(poly([P(212, t), P(262, u), P(150, u), P(150, t - 0)]), i % 2 ? '#1C4EA3' : '#2660BD') + path(poly([P(212, t), P(262, t - T / N / 2), P(150, t - T / N / 2), P(150, t)]), i % 2 ? '#2660BD' : '#1C4EA3'); }
  s += star(196, 126, N, a, '#F3E7CF') + star(182, 119, N, a, '#0F2C66') + star(150, 98, N, a + T / N / 2, '#23B0AC') + star(138, 92, N, a + T / N / 2, '#143B85') + star(108, 66, N, a, '#F3E7CF') + star(97, 61, N, a, '#1FA3A3') + star(66, 42, N, a + T / N / 2, LIGHT);
  return wrap('#0F2C66', s);
}

/* Токтогул: комуз и вечерние горы */
function toktogul() {
  return wrap('#F2AF72', dot(214, 128, 50, LIGHT)
    + path('M0 236L46 186L78 214L128 148L176 208L214 176L300 250V420H0Z', '#C96A5B') + path('M128 148L150 175L134 188L120 176L108 192L98 186Z', '#FBE3C8') + path('M214 176L238 197L222 206L210 196L200 202Z', '#FBE3C8')
    + path('M0 292L70 246L132 290L196 244L300 304V420H0Z', '#7D3B4C') + path('M0 352C80 322 210 330 300 356V420H0Z', '#3A1E35')
    + `<g transform="rotate(24 150 250)">` + path('M143 40H157L160 214H140Z', '#54240F') + path('M141 26C145 18 155 18 159 26L162 62H138Z', '#3B170A') + [34, 45, 56].map((y, i) => path(`M${i % 2 ? 160 : 118} ${y}h22v5h-22Z`, '#3B170A')).join('')
    + path('M140 206C134 226 108 246 98 286C88 330 112 372 150 374C188 372 212 330 202 286C192 246 166 226 160 206Z', '#A44A1E') + path('M150 206H160C166 226 192 246 202 286C212 330 188 372 150 374Z', '#8A3A17') + dot(150, 292, 8, '#3B170A') + path('M132 338H168V344H132Z', '#3B170A')
    + line('M146 30V340M150 30V340M154 30V340', '#FBE3C8', 1.3) + `</g>`);
}

/* VIP Lounge: дверь без имени */
function lounge() {
  return wrap('#0A3440', path('M0 336H300V420H0Z', '#07252E') + path('M68 58H214V336H68Z', '#051A21') + path('M78 68H204V336H78Z', LIGHT) + path('M78 336H204L292 420H40Z', '#E9D8B4')
    + path('M78 68L156 46V360L78 336Z', '#14606E') + path('M90 92L144 78V190L90 194Z', '#0F4D59') + path('M90 214L144 212V322L90 312Z', '#0F4D59') + path('M146 206h6v26h-6Z', LIGHT)
    + path(poly(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 6.6 : 16, t = -Math.PI / 2 + i / 10 * T; return [117 + r * Math.cos(t) * .86, 118 + r * Math.sin(t)]; })), LIGHT) + path('M99 150L135 146V162L99 165Z', '#F6D9A0'));
}

/* Ещё три: свет в щелях занавеса */
function more() {
  let s = ''; const N = 20;
  for (let i = 0; i < N; i++) { const x = i * 15, c = ['#7E0A30', '#A3103F', '#C21E52', '#8E0D37'][i % 4]; s += path(`M${x - 1} 0H${x + 16}C${x + 13} 140 ${x + 19} 300 ${x + 16} 420H${x - 1}C${x + 3} 300 ${x - 4} 140 ${x - 1} 0Z`, c); }
  [[62, 9], [150, 15], [238, 9]].forEach(([x, w]) => { s += path(`M${x} -4C${x + w * .5} 120 ${x + w} 270 ${x + w * 1.9} 424H${x - w * 1.9}C${x - w} 270 ${x - w * .5} 120 ${x} -4Z`, '#4A051C') + path(`M${x} 10C${x + w * .3} 130 ${x + w * .6} 280 ${x + w * 1.3} 424H${x - w * 1.3}C${x - w * .6} 280 ${x - w * .3} 130 ${x} 10Z`, LIGHT); });
  return wrap('#8E0D37', s);
}

export const POSTERS = [
  { id: 'c1', name: 'Монро', tint: '#D9537F', gel: '#FFDCE6', ink: '#5E0B2C', svg: monroe },
  { id: 'c2', name: 'Тиффани', tint: '#0E7A68', gel: '#D9FFF0', ink: '#FFF3DC', svg: tiffany },
  { id: 'c3', name: 'Хьюстон', tint: '#A3103F', gel: '#FFE9D6', ink: '#FFF3DC', svg: houston },
  { id: 'c4', name: 'Шанель', tint: '#3A3437', gel: '#FFF6EA', ink: '#FFF3DC', svg: chanel },
  { id: 'c5', name: 'Синатра', tint: '#23408F', gel: '#DCE6FF', ink: '#FFF3DC', svg: sinatra },
  { id: 'c6', name: 'Джексон', tint: '#8C7F70', gel: '#FFF8EC', ink: '#171316', svg: jackson },
  { id: 'c7', name: 'Тупак', tint: '#5C5650', gel: '#FFF1E2', ink: '#1C1A18', svg: tupac },
  { id: 'c8', name: 'Битлз', tint: '#C08A12', gel: '#FFF0BE', ink: '#1A1511', svg: beatles },
  { id: 'c9', name: 'Боб Марли', tint: '#12713F', gel: '#FFF0B0', ink: '#FFF3DC', svg: marley },
  { id: 'c10', name: 'Цой', tint: '#36498C', gel: '#FFE9BE', ink: '#FFF3DC', svg: tsoi },
  { id: 'c11', name: 'Каллас', tint: '#8C1739', gel: '#FFD9CC', ink: '#FFF3DC', svg: callas },
  { id: 'c12', name: 'Хайям', tint: '#13738F', gel: '#D6FBFF', ink: '#FFF3DC', svg: khayyam },
  { id: 'c13', name: 'Токтогул', tint: '#A84D3A', gel: '#FFDDB8', ink: '#3A1E35', svg: toktogul },
  { id: 'c14', name: 'VIP Lounge', tint: '#11606F', gel: '#FFF0D2', ink: '#FFF3DC', svg: lounge },
  { id: 'more', name: 'Ещё три', tint: '#A3103F', gel: '#FFF1D6', ink: '#FFF3DC', svg: more },
];
