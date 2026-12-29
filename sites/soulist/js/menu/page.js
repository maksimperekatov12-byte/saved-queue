// Страница «Меню» целиком. Чистая функция: разобранное меню → готовая разметка.
// Её вызывают и сборщик (art/menu.mjs), и браузер, когда на menu.soulist.kg сменились цены, поэтому здесь нет ни Node, ни document.
// Порядок сцен: занавес со словом «Меню» → буфет (кухня) → бар → касса (Crazy Menu) → коридор кабинок и гардероб (услуги).
// Один закон на всю страницу: кремовая бумага значит цена. На полке это ценник, в баре бирка, в кассе билет, на двери кабинки табличка на ручке.
import { venue } from '../venue.js';
import { HOME, group as spaced } from './source.js';
import { UI, day } from './ui.js';
export { day };

const NB = '\u00a0', SITE = 'https://soulist.kg';
const LANGS = [['ru', 'Рус', 'Русский', ''], ['ky', 'Кыр', 'Кыргызча', 'ky/'], ['en', 'Eng', 'English', 'en/']];

/* ---------- буквы ---------- */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Предлог и число не остаются в конце строки, дефис в начале, а «Moët & Chandon» не рвётся. Перед длинным словом не держим: в узкой колонке оно и так уходит вниз
const tie = s => esc(s).replace(/(^|[\s(«])(\p{L}{1,2}|and|with)\s+(?=\S{1,12}(\s|$))/gu, `$1$2${NB}`).replace(/(\d)\s(?=\p{L}|\d{3}(?!\d))/gu, `$1${NB}`).replace(/ ([-–]) /g, `${NB}$1 `).replace(/ &amp; /g, `${NB}&amp;${NB}`);
// Имя блюда по дефису не рвётся: «Нью-Йорк», «по-домашнему»
const call = s => tie(s).replace(/\p{L}+-\p{L}+/gu, w => w.length < 15 ? `<span class="nb">${w}</span>` : w);
const plain = s => String(s || '').replace(/\s+/g, ' ').trim();
const print = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
// У каждого куска страницы своё имя и отпечаток: при обновлении цен меняются только те, что стали другими (js/menu.js)
const piece = (key, html) => html.replace(/^\s*<[a-z]+/, m => `${m} data-k="${key}" data-h="${print(html)}"`);

/* ---------- кабинки: как зовут в меню, как на главной, снимки в img/cabins, цвет двери как у афиши ---------- */
const ROOMS = [
  [/houston|хьюстон/i, 'Хьюстон', 'houston', '#8E0D37'], [/presley|пресли/i, 'Пресли', 'presley', '#7A2413'], [/monroe|монро/i, 'Монро', 'monroe', '#A02C58'], [/queen/i, 'Queen', 'queen', '#5B2A66'],
  [/khayyam|хайям/i, 'Хайям', 'khayyam', '#0F4F6B'], [/tiffany|тиффани/i, 'Тиффани', 'tiffany', '#0B5247'], [/jackson|джексон/i, 'Джексон', 'jackson', '#3B3138'], [/2pac|тупак/i, 'Тупак', 'tupac', '#4A443F'],
  [/callas|каллас/i, 'Каллас', 'callas', '#5E0B2C'], [/sinatra|синатра/i, 'Синатра', 'sinatra', '#1D2F66'], [/armstrong|армстронг/i, 'Армстронг', 'armstrong', '#6B4410'], [/chanel|шанель/i, 'Шанель', 'chanel', '#17131A'],
  [/beatles|битлз/i, 'Битлз', 'beatles', '#7E5206'], [/кино|kino/i, 'Кино', 'tsoi', '#27356B'], [/toktogul|токтогул/i, 'Токтогул', 'toktogul', '#7D3B2C'], [/marley|марли/i, 'Боб Марли', 'marley', '#0E5B38'],
];
const room = name => { const r = ROOMS.find(r => r[0].test(name)); return r && { file: r[2], paint: r[3], ...venue.places.find(p => p.name === r[1]) }; };

// Плакат текилы напечатан картинкой, поэтому рядом всё то же словами. Сменят плакат, слова исчезнут сами
const POSTER = { '/uploads/dd3873b28d29146c.png': {
  at: 'tequila', name: 'Tequila Show', of: /1942|clase azul/i,
  ru: 'Подача с\u00a0музыкой и\u00a0огнём, от\u00a0двух порций.', ky: 'Музыка жана от менен берилет, эки порциядан баштап.', en: 'Served with music and fire, from two servings.',
} };
// Реквизит первого экрана
const PROPS = ['/assets/kitchen/desserts-blinnyy-brauni.webp', '/assets/crazy/soul-special-piramida-iz-shampanskogo.webp', '/assets/kitchen/salads-teplyy-salat-s-utinoy-grudkoy-i-yagodnym-sousom.webp', '/assets/kitchen/josper-khosper-gril.webp'];

export function page(parts, PICS, { lang, date, v, root = lang === 'ru' ? '../' : '../../' }) {
  const t = UI[lang], home = root + (lang === 'ru' ? '' : lang + '/'), at = id => parts.find(p => p.id === id), id = (g, i) => esc(`${g.id}/${i.id}`);
  // Форма брони на сайте русская. С кыргызской и английской страницы бронь идёт прямо в WhatsApp: письмо уже начато, гость вписывает день и сколько вас
  const book = (name = '', spot = '') => t.hello ? `https://wa.me/${venue.whatsapp}?text=${encodeURIComponent(t.hello(name))}` : `${root}#bron${spot && '-' + spot}`;
  const cta = (href, text) => `<a class="cta" href="${esc(href)}"${/^https/.test(href) ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;

  /* ---------- снимок ---------- */
  const ratio = src => { const p = PICS[src]; return p ? p[1] / p[2] : 4 / 3; };
  // Снимка нет в списке сжатых: заведение добавило новый, показываем прямо с menu.soulist.kg
  const file = (src, ext) => PICS[src] ? `${root}img/menu/${PICS[src][0]}${ext}` : esc(HOME + src);
  const picture = (src, alt, sizes, eager) => {
    const load = eager ? 'fetchpriority="high"' : 'loading="lazy"', p = PICS[src];
    if (!p) return `<img src="${file(src)}" alt="${esc(alt)}" ${load} decoding="async">`;
    const [, w, h, s] = p, set = s < w ? `${file(src, '-s.avif')} ${s}w, ${file(src, '.avif')} ${w}w` : `${file(src, '.avif')} ${w}w`;
    return `<picture><source type="image/avif" srcset="${set}" sizes="${sizes}"><img src="${file(src, '.webp')}" width="${w}" height="${h}" alt="${esc(alt)}" ${load} decoding="async"></picture>`;
  };
  // Без скриптов ссылка просто открывает снимок. У новой позиции снимка может ещё не быть: место остаётся пустым
  const plate = (src, name, sizes) => !src ? '<span class="plate"></span>' : `<a class="plate" href="${file(src, '.webp')}">${picture(src, name, sizes)}</a>`;

  /* ---------- цена ---------- */
  const sum = (n, [before, after] = ['', '']) => `<b>${before && before + NB}${spaced(n, lang)}</b>${NB}<i>${t.som}${after}</i>`;
  const price = (i, around) => !i.cost.length ? `<b class="sum">${esc(i.other)}</b>`
    : i.cost.map(c => `<span class="sum">${c.size ? `<small class="size">${esc(c.size)}</small> ` : ''}${sum(c.n, around || (i.from ? t.from : undefined))}${i.per ? ` <small class="per">${t[i.per]}</small>` : ''}</span>`).join(' ');
  const same = (list, of) => list.every(i => of(i) === of(list[0]));
  const even = list => list.length > 2 && list[0].cost.length && same(list, i => JSON.stringify([i.cost, i.from, i.per])); // у всех одна цена
  const sized = list => list.length > 1 && list[0].size && same(list, i => i.size) ? list[0].size : '';                  // у всех один объём

  /* ---------- кухня: тарелки на полках ---------- */
  // Сколько места на полке занимает тарелка: длинная доска стоит за двоих. Пустых мест на полке не бывает: ряд делится поровну
  const wide = i => ratio(i.pic) > 2.4 ? 2 : 1, all = list => list.reduce((a, b) => a + b, 0);
  function row(units, cap) {
    const out = []; out.first = new Set(); let left = all(units), rows = Math.ceil(left / cap);
    for (let k = 0; k < units.length; rows--) {
      const goal = Math.max(1, rows > 1 ? Math.floor(left / rows) : left), line = []; let has = 0;
      while (k < units.length && (!line.length || has + units[k] <= goal)) has += units[k], line.push(units[k++]);
      left -= has; out.first.add(out.length); out.push(...line.map(u => Math.round(60 * u / has)));
    }
    return out;
  }
  function places(dishes) {
    const solo = dishes.map(wide), one = solo.every(u => u === solo[0]) ? solo.map(() => 1) : solo, two = [...solo];
    // На телефоне по две на полке. Если число нечётное, одна тарелка стоит на полке одна: та, что шире и снята крупнее
    if (all(two) % 2) {
      let best = -1, has = 0;
      two.forEach((u, k) => { if (u === 1 && has % 2 === 0 && (PICS[dishes[k].pic]?.[1] ?? 0) > 540 && (best < 0 || ratio(dishes[k].pic) > ratio(dishes[best].pic))) best = k; has += u; });
      two[best < 0 ? 0 : best] = 2;
    }
    // Длинный ряд одинаковых пар сбивают две крупные тарелки: одна в начале, другая ближе к концу
    else if (two.length > 5 && two.every(u => u === 1)) {
      const big = k => (PICS[dishes[k].pic]?.[1] ?? 0) > 540, first = dishes.findIndex((_, k) => k % 2 === 0 && big(k)), next = dishes.findIndex((_, k) => k > first + two.length / 3 && (k - first) % 2 && big(k));
      if (first >= 0 && next > 0) two[first] = two[next] = 2;
    }
    const a = two.map(u => u === 2 ? 60 : 30), b = row(one, 3), c = row(one, 5);
    return dishes.map((_, k) => ({ a: a[k], b: b[k], c: c[k], edge: (b.first.has(k) ? ' eb' : '') + (c.first.has(k) ? ' ec' : '') }));
  }
  const words = text => text ? `<div class="about">${text.split(/\n+/).filter(p => p.trim()).map(p => `<p>${tie(p)}</p>`).join('')}</div>` : '';
  const tag = i => `<p class="tag">${price(i)}${i.size ? ` <small class="size">${esc(i.size)}</small>` : ''}</p>`;
  const mark = i => i.fresh ? `<p class="fresh"><span class="caps">${t.fresh}</span></p>` : '';
  // В sizes на телефоне 38vw, хотя тарелка занимает 46: так берётся малый снимок, глазом разницы нет, а страница легче в полтора раза
  const dish = (g, i, p, r) => `<li class="dish${p.a > 30 ? ' solo' : ''}${p.edge}" data-id="${id(g, i)}" style="--a:${p.a};--b:${p.b};--c:${p.c}${p.a > 30 || wide(i) > 1 ? `;--rs:${Math.max(ratio(i.pic), r).toFixed(2)}` : ''}">
${plate(i.pic, i.name, `(min-width: 1100px) ${Math.round(p.c * 1.5)}vw, (min-width: 700px) ${Math.round(p.b * 1.6)}vw, ${p.a > 30 ? 92 : 38}vw`)}
<div class="text"><h4>${call(i.name)}</h4>
${tag(i)}${mark(i)}${words(i.text)}</div>
</li>`;
  // Рост полки: чтобы между тарелкой и ценником не было пустоты
  const tall = (g, spots = places(g.items.filter(i => i.pic))) => { const shot = g.items.filter(i => i.pic), low = shot.filter((_, k) => spots[k].a < 60 && wide(shot[k]) < 2); return Math.max(1, Math.min(...(low.length ? low : shot).map(i => ratio(i.pic)))); };
  function shelf(g, span = 60, side = '', next = null) {
    const shot = g.items.filter(i => i.pic), rest = g.items.filter(i => !i.pic), spots = places(shot), r = tall(g, spots);
    return `<section class="group stand${side}" id="${esc(g.id)}" style="--span:${span}">
${head(g)}
<ul class="shelf" style="--r:${r.toFixed(2)}${next ? `;--rc:${Math.min(r, tall(next)).toFixed(2)}` : ''}">
${shot.map((i, k) => dish(g, i, spots[k], r)).join('\n')}
</ul>${rest.length ? `
<div class="extra">${lines(g, rest)}</div>` : ''}
</section>`;
  }

  /* ---------- строки: карта бара, гарниры, штрафы ---------- */
  const head = (g, more = '') => `<h3>${tie(g.title || t.untitled)}${more ? ` <small>${more}</small>` : ''}</h3>`;
  // Объём, одинаковый у всего раздела, вынесен в его шапку. Для чтения вслух он остаётся у каждой строки
  const small = (i, size) => `${i.sort ? ` <small>${esc(i.sort)}</small>` : ''}${i.size ? ` <small class="size${size ? ' sr' : ''}">${esc(i.size)}</small>` : ''}`;
  const line = (g, i, size) => `<li class="line" data-id="${id(g, i)}"><span class="what">${tie(i.name)}${small(i, size)}${i.fresh ? ` <span class="caps">${t.fresh}</span>` : ''}</span> <span class="cost">${price(i)}</span>${i.text ? `<span class="also">${tie(i.text)}</span>` : ''}</li>`;
  const lines = (g, items, size) => `<ul class="lines">${items.map(i => line(g, i, size)).join('\n')}</ul>`;
  const name = (g, i, size) => `<li class="name" data-id="${id(g, i)}">${call(i.name)}${small(i, size)} <span class="sr">${price(i)}</span></li>`;
  function list(g, more = '') {
    const size = sized(g.items), kinds = [...new Set(g.items.map(i => i.kind || ''))], flat = even(g.items) && g.items.every(i => !i.text), [before, after] = g.items[0].cost.length > 1 ? ['', ''] : t.every;
    const body = flat
      ? `<p class="flat">${before ? `<span>${before}</span> ` : ''}${price(g.items[0], ['', after])}</p>
<ul class="names">${g.items.map(i => name(g, i, size)).join('\n')}</ul>`
      : kinds.map(k => (k ? `<h4>${tie(k)}</h4>\n` : '') + lines(g, g.items.filter(i => (i.kind || '') === k), size)).join('\n');
    return `<section class="group list${flat ? ' even' : ''}" id="${esc(g.id)}">
${head(g, size ? esc(size) : '')}
${more}${body}
</section>`;
  }

  /* ---------- торты Michelle: список и цена из вводного текста ---------- */
  function cakes(g) {
    const dot = /^[•*-]\s*/, out = [];
    for (const b of g.intro.split(/\n\s*\n/).map(b => b.split('\n').map(s => s.trim()).filter(Boolean))) {
      const dots = b.filter(s => dot.test(s)).map(s => s.replace(dot, '')), text = b.filter(s => !dot.test(s)).join(' '), cost = text.match(/(\d+)\s*(кг|kg)\D+(\d[\d\s,.]*)\s*(сом|som)/i), last = out[out.length - 1];
      if (cost) out.push({ cost: `<span class="sum">${sum(+cost[3].replace(/\D/g, ''))}</span> <small class="size">${cost[1]}${NB}${cost[2]}</small>` });
      else if (dots.length) out.push({ text: text || (last && !last.dots && !last.cost ? out.pop().text : ''), dots });
      else if (text) out.push({ text });
    }
    const made = b => `<div class="made">${b.text ? `<h4>${tie(b.text)}</h4>` : ''}<ul>${b.dots.map(d => `<li>${tie(d)}</li>`).join('')}</ul></div>`, first = out.findIndex(b => b.dots) + 1, cost = out.find(b => b.cost), said = out.slice(first).filter(b => b !== cost);
    return `<section class="group michelle" id="${esc(g.id)}">
${head(g)}
<div class="cake">
${g.pic ? plate(g.pic, g.title, '(min-width: 1100px) 30vw, 80vw') : ''}
<div class="recipe">${out.slice(0, first).map(b => b.dots ? made(b) : `<p>${tie(b.text)}</p>`).join('')}</div>
<div class="order">${said.map((b, k) => b.dots ? made(b) : `<p class="${k ? 'say' : 'big'}">${tie(b.text)}</p>${!k && cost ? `<p class="tag">${cost.cost}</p>` : ''}`).join('\n')}</div>
${g.note ? `<p class="sign">${g.note.split('\n').map(tie).join('<br>')}</p>` : ''}
</div>
</section>`;
  }

  /* ---------- бар: бутылки на свету, карта на листах ---------- */
  // Бутылки на одной полке одного роста: ширина места зависит от снимка, всего на полке 120 долей
  function grow(items, cap) {
    const rows = Math.ceil(items.length / cap), out = [];
    for (let r = 0, k = 0; r < rows; r++) {
      const line = items.slice(k, k += Math.floor((items.length - k) / (rows - r))).map(i => ratio(i.pic)), free = line.map(w => Math.max(108 / line.length, 120 * w / all(line))); let left = 120;
      free.forEach((w, j) => { const s = j === line.length - 1 ? left : Math.round(120 * w / all(free)); left -= s; out.push(s); });
    }
    return out;
  }
  const bottles = (g, a = grow(g.items, 2), b = grow(g.items, 4), c = grow(g.items, 5)) => `<section class="group back" id="${esc(g.id)}">
${head(g)}
<ul class="bottles">
${g.items.map((i, k) => `<li class="bottle" data-id="${id(g, i)}" style="--w:${ratio(i.pic).toFixed(3)};--a:${a[k]};--b:${b[k]};--c:${c[k]}">
${plate(i.pic, i.name, '(min-width: 1100px) 20vw, (min-width: 700px) 30vw, 38vw')}
<h4>${call(i.name)}</h4>
${tag(i)}${words(i.text)}
</li>`).join('\n')}
</ul>
</section>`;
  function poster(g) {
    const src = at('bar')?.hero?.pic, known = POSTER[src]; if (!src || g.id !== (known?.at || at('bar').groups[1]?.id)) return '';
    if (!known) return `<div class="cans">${plate(src, at('bar').title, '(min-width: 700px) 280px, 80vw')}</div>\n`;
    return `<div class="bill">${plate(src, known.name, '(min-width: 700px) 280px, 46vw')}
<div class="bill-say"><p class="big">${known.name}</p><p>${known[lang]}</p>${g.items.filter(i => known.of.test(i.name)).map(i => `<p>${tie(i.name)}<br><span class="tag">${price(i)} <small class="size">${esc(i.size)}</small></span></p>`).join('')}</div></div>
`;
  }
  const cans = g => g.items.filter(i => i.pic).map(i => `<div class="cans">${plate(i.pic, i.name, '(min-width: 700px) 400px, 80vw')}</div>\n`).join('');
  function card(groups) {
    const leaves = []; for (const g of groups) { if (!leaves.length || t.leaves[g.id]) leaves.push([]); leaves[leaves.length - 1].push(g); }
    return leaves.map(l => piece('leaf-' + esc(l[0].id), `<div class="folio">${t.leaves[l[0].id] ? `<p class="valance" aria-hidden="true">${t.leaves[l[0].id]}</p>` : ''}<div class="leaf" data-leaf="${esc(l[0].id)}">
${l.map(g => list(g, poster(g) + cans(g))).join('\n')}
</div></div>`)).join('\n');
  }

  /* ---------- касса: билеты на желания ---------- */
  function tickets(g) {
    const top = Math.max(...g.items.map(i => i.cost[0]?.n || 0));
    return `<section class="group till" id="${esc(g.id)}">
<h3${g.title ? '' : ' class="sr"'}>${tie(g.title || t.untitled)}</h3>
<ol class="tickets">
${g.items.map(i => { const n = i.cost[0]?.n || 0; return `<li class="ticket${n === top ? ' grand' : ''}" data-id="${id(g, i)}" style="--n:${(Math.log10(Math.max(n, 1000)) - 3).toFixed(2)}">
<div class="wish"><h4>${tie(i.name)}</h4>${words(i.text)}</div>
<p class="stub"><span class="control" aria-hidden="true">${t.stub}</span>${price(i)}</p>
</li>`; }).join('\n')}
</ol>
</section>`;
  }
  const shows = g => piece(esc(g.id), `<section class="group shows${g.items.length < 2 ? ' one' : ''}" id="${esc(g.id)}">
${head(g)}
<ul class="stage">
${g.items.map(i => `<li class="show" data-id="${id(g, i)}" style="--r:${ratio(i.pic).toFixed(3)}">
${plate(i.pic, i.name, '(min-width: 1100px) 30vw, 84vw')}
<h4>${tie(i.name)}</h4>
${tag(i)}${words(i.text)}
</li>`).join('\n')}
</ul>
</section>`);

  /* ---------- коридор: двери с именами, за дверью снимок кабинки ---------- */
  function door(g, i, double) {
    const r = room(i.name), hall = i.per === 'song', inside = `<h4>${tie(i.name)}${i.sort ? ` <small>${esc(i.sort)}</small>` : ''}</h4>${r ? `<p class="fits">${t.people(r.min, r.max)}</p>` : ''}<p class="hang">${price(i)}</p>`;
    return `<li class="door${double ? ' double' : ''}${hall ? ' hall' : ''}" data-id="${id(g, i)}"${r ? ` style="--paint:${r.paint}"` : ''}>${r ? `<a href="${root}img/cabins/${r.file}-1.webp" data-room="${r.file}" data-book="${esc(book(i.name, r.id))}">${inside}</a>` : inside}</li>`;
  }
  function doors(g) {
    const rooms = g.items.filter(i => i.per !== 'song'), hall = g.items.filter(i => i.per === 'song'), most = Math.max(...rooms.map(i => i.cost[0]?.n || 0)), alone = rooms.filter(i => i.cost[0]?.n === most).length === 1;
    return piece(esc(g.id), `<section class="group hallway" id="${esc(g.id)}">
${head(g)}
<p class="peek">${t.peek}</p>
<ul class="doors">
${[...rooms, ...hall].map(i => door(g, i, alone && i.cost[0]?.n === most)).join('\n')}
</ul>
<div class="choose">${g.outro.split(/\n+/).map(plain).filter(Boolean).map(s => `<p>${tie(s)}</p>`).join('')}${t.pick ? cta(`${root}#cabins`, t.pick) : cta(book(), t.book)}</div>
</section>`);
  }

  /* ---------- сцены ---------- */
  const link = g => `<li><a href="#${esc(g.id)}">${tie(g.title || t.untitled)}</a></li>`;
  function index(p) {
    let html = '', open = false;
    if (p.id === 'bar') p.groups.forEach((g, k) => { const leaf = k ? t.leaves[g.id] : t.leaves['']; if (leaf || !open) { html += `${open ? '</ul></div>' : ''}<div class="knot"><p>${leaf || ''}</p><ul>`; open = true; } html += link(g); });
    else html = `<div class="knot"><ul>${p.groups.map(link).join('')}`;
    return `<nav class="index" id="${p.id}-index" aria-label="${t.all}: ${esc(t.tabs[p.id])}"><a class="whole" href="#${p.id}">${tie(t.signs[p.id] || p.title)}</a>${html}</ul></div></nav>`;
  }
  const sign = p => `<h2>${tie(t.signs[p.id] || p.title)}</h2>`;
  const top = (p, more = '') => piece(p.id + '-top', `<div class="top">${sign(p)}${more}${index(p)}</div>`);
  const shot = g => g.items.filter(i => i.pic).length, isList = g => g.items.length > 0 && (g.look === 'list' || !shot(g));

  const scene = {
    kitchen(p) {
      const out = [top(p)];
      for (let k = 0; k < p.groups.length; k++) {
        const g = p.groups[k], h = p.groups[k + 1];
        if (!g.items.length) out.push(piece(esc(g.id), cakes(g)));
        else if (isList(g)) {
          const both = [g]; while (p.groups[k + 1] && isList(p.groups[k + 1])) both.push(p.groups[++k]);
          out.push(piece(both.map(x => esc(x.id)).join('+'), `<div class="cards">${both.map(x => list(x, x.pic ? `<div class="basket">${plate(x.pic, x.title, '(min-width: 700px) 340px, 70vw')}</div>\n` : '')).join('\n')}</div>`));
        }
        // Два коротких раздела подряд на широком экране делят одну полку
        else if (h && h.items.length && !isList(h) && shot(g) + shot(h) <= 5) {
          const n = shot(g) + shot(h); k++;
          out.push(piece(`${esc(g.id)}+${esc(h.id)}`, `<div class="share">${shelf(g, 60 * shot(g) / n, ' first', h)}\n${shelf(h, 60 * shot(h) / n, ' second', g)}</div>`));
        }
        else out.push(piece(esc(g.id), shelf(g)));
      }
      return out.join('\n');
    },
    bar: p => `${top(p)}
${p.groups.filter(g => g.look === 'grid').map(g => piece(esc(g.id), bottles(g))).join('\n')}
<div class="card">${card(p.groups.filter(g => g.look !== 'grid'))}</div>`,
    crazy(p) {
      const n = 25, bulbs = Array.from({ length: n }, (_, i) => { const a = Math.PI * (1 + i / (n - 1)); return `<circle cx="${(200 + 188 * Math.cos(a)).toFixed(1)}" cy="${(200 + 188 * Math.sin(a)).toFixed(1)}" r="5"/>`; });
      return `${piece('crazy-office', `<div class="office"><div class="booth">
<div class="window">${p.hero?.pic ? picture(p.hero.pic, '', '(min-width: 1100px) 40vw, 90vw') : ''}<svg viewBox="0 0 400 200" aria-hidden="true"><g>${bulbs.filter((_, i) => i % 2).join('')}</g><g>${bulbs.filter((_, i) => !(i % 2)).join('')}</g></svg></div>
<p class="sill" aria-hidden="true">${t.cash}</p>${sign(p)}
${p.hero?.text ? `<p class="lead">${tie(p.hero.text)}</p>` : ''}${index(p)}</div>
${p.groups.filter(g => !shot(g)).map(tickets).join('\n')}</div>`)}
${p.groups.filter(shot).map(shows).join('\n')}`;
    },
    services: p => `${top(p, `<p class="whose">${t.whose} <span>${[p.hero?.head, p.hero?.tag].filter(Boolean).map(s => tie(/[.!?]$/.test(s) ? s : s + '.')).join(' ')}</span></p>`)}
${p.groups.map(g => g.items.some(i => i.per) ? doors(g) : piece(esc(g.id), list(g))).join('\n')}
${p.note ? piece('note', `<p class="note">${tie(p.note)}</p>`) : ''}`,
  };

  const here = LANGS.find(l => l[0] === lang)[3], url = `${SITE}/menu/${here}`;
  const part = p => ({ '@type': 'MenuSection', name: plain(p.title), url: `${url}#${p.id}`, hasMenuSection: p.groups.filter(g => g.title).map(g => ({ '@type': 'MenuSection', name: plain(g.title), url: `${url}#${g.id}` })) });
  const menu = { '@context': 'https://schema.org', '@type': 'Menu', name: t.share, inLanguage: lang, url, provider: { '@id': SITE + '/#place' }, hasMenuSection: parts.filter(p => p.id !== 'services').map(part) };
  return `<!doctype html>
<html lang="${lang}" data-v="${v}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${t.title}</title>
  <meta name="description" content="${t.about}">
  <meta name="robots" content="max-image-preview:large">
  <meta name="theme-color" content="#12030A">
  <meta name="color-scheme" content="dark">
  <meta name="format-detection" content="telephone=no">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${{ ru: 'ru_RU', ky: 'ky_KG', en: 'en_US' }[lang]}">
  <meta property="og:site_name" content="Soulist">
  <meta property="og:title" content="${t.share}">
  <meta property="og:description" content="${t.about}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/img/share-menu-${lang}.jpg?v=2">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="${url}">
${LANGS.map(l => `  <link rel="alternate" hreflang="${l[0]}" href="${SITE}/menu/${l[3]}">`).join('\n')}
  <link rel="alternate" hreflang="x-default" href="${SITE}/menu/">
  <link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="${root}img/touch.png">
  <link rel="preload" href="${root}fonts/display.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${root}fonts/text.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}css/menu.css">
  <script>document.documentElement.classList.add('js')</script>
  <script type="module" src="${root}js/menu.js" onerror="document.documentElement.classList.remove('js')"></script>
  <script type="application/ld+json">${JSON.stringify(menu).replace(/</g, '\\u003c')}</script>
</head>
<body>
  <a class="skip" href="#${parts[0].id}">${t.skip}</a>

  <header class="foyer" id="top">
    <div class="bar-top">
      <a class="mark" href="${home}" aria-label="${t.home}">Soulist</a>
      <nav class="tongues" aria-label="${t.langs}">${LANGS.map(([code, short, full, to]) => `<a href="${root}menu/${to}" lang="${code}" hreflang="${code}" aria-label="${full}"${code === lang ? ' aria-current="page"' : ''}>${short}</a>`).join(' ')}</nav>
    </div>
    <h1><span class="word">${t.word}</span> <span class="plain">${t.plain}</span></h1>
    <div class="props" aria-hidden="true">${PROPS.filter(s => PICS[s]).map((s, k) => `<span class="prop p${k + 1}">${picture(s, '', ['(min-aspect-ratio: 11/10) 18vw, 40vw', '(min-aspect-ratio: 11/10) 28vw, 70vw', '(min-aspect-ratio: 11/10) 20vw, 40vw', '28vw'][k], k < 3)}</span>`).join('')}</div>
  </header>

  <div class="counter"><nav aria-label="${t.nav}">${parts.map(p => `<a href="#${p.id}" data-index="${p.id}-index">${esc(t.tabs[p.id] || p.title)}</a>`).join('')}</nav>${cta(book(), t.book)}</div>

  <main>
${parts.map(p => `<section class="part ${p.id}" id="${p.id}">
${scene[p.id](p)}
</section>`).join('\n\n')}
  </main>

  <footer class="last">
    <p class="yours">${t.last}</p>
    <a class="phone" href="tel:+996990998998">0990${NB}998${NB}998</a>
    <a class="phone" href="tel:+996702998998">0702${NB}998${NB}998</a>
    ${cta(book(), t.book)}
    <p class="links"><a href="https://wa.me/996702998998" target="_blank" rel="noopener">WhatsApp</a> <a href="https://www.instagram.com/soulist_bishkek/" target="_blank" rel="noopener">@soulist_bishkek</a> <a class="home" href="${home}">${t.back}</a> <a href="#top">${t.top}</a> <a href="https://franshiza.soulist.kg/" target="_blank" rel="noopener">${t.firm}</a></p>
    <p class="small" id="date">${t.asOf(`<time datetime="${date}">${day(date, lang)}</time>`)}</p>
  </footer>

  <dialog id="look" aria-label="${t.look}" data-close="${t.close}" data-prev="${t.prev}" data-next="${t.next}" data-book="${esc(t.bookOne('*'))}"></dialog>
</body>
</html>
`;
}
