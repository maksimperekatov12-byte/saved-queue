// Собирает menu/index.html из art/menu.txt: node sites/michelle/art/menu.mjs, потом node sites/lang/build.mjs для других языков.
//   node sites/michelle/art/menu.mjs --check   сверить цены с электронным меню кофейни (только читает)
// Папка art на сайт не попадает. Снимки лежат в img/menu: <номер>.avif и .webp для карточки, <номер>-l.avif во весь рост.
import { all, month, parts } from './data.mjs';
import { SITE, crumbs, esc, has, oval, page, som, tie, veins } from './shell.mjs';

/* ---------- сверка с меню кофейни ---------- */
if (process.argv.includes('--check')) {
  const r = await fetch('https://michelle.kkode.site/dishes/').catch(() => null), live = new Map((r?.ok ? await r.json() : []).map(d => [String(d.id), d]));
  if (!live.size) { console.log('Меню кофейни не ответило: https://michelle.kkode.site/dishes/'); process.exit(1); }
  let n = 0; for (const i of all) { const d = live.get(i.id); if (/^\d+$/.test(i.id) && d && +d.price !== +i.price[0]) { n++; console.log(`${i.id} ${i.name}: на сайте ${i.price[0]}, у них ${+d.price}`); } }
  console.log(n ? `Разошлось цен: ${n}` : 'Все цены совпадают'); process.exit(0);
}

const prices = p => p.map(som).join('<i>/</i>');

/* ---------- кусочки ---------- */
const pic = (i, big) => {
  const base = `../img/menu/${i.id}`, img = `<img src="${base}.webp" width="560" height="560" alt="${esc(i.name)}"${big ? '' : ' loading="lazy"'} decoding="async">`;
  return `<a class="pic" href="${base}-l.avif"><picture>${big ? `<source type="image/avif" srcset="${base}.avif 560w, ${base}-l.avif 800w" sizes="(min-width: 900px) 44vw, 92vw">` : `<source type="image/avif" srcset="${base}.avif">`}${img}</picture></a>`;
};
const card = (i, big, up) => `<li class="dish${big ? ' big' : ''}" id="d${i.id}">${i.bare ? `<div class="leaf">${veins}` : pic(i, big)}<h4${up ? ' aria-level="3"' : ''}>${tie(i.name)}</h4>${i.bare ? '</div>' : ''}${i.what ? `<p>${tie(i.what)}</p>` : ''}<div class="cost"><b>${prices(i.price)}</b>${i.size ? `<span>${tie(i.size)}</span>` : ''}</div></li>`;
const row = i => `<li${/^\d/.test(i.id) ? ` id="d${i.id}"` : ''}><span class="n">${tie(i.name)}</span>${i.size ? `<span class="w">${tie(i.size)}</span>` : ''}<b>${prices(i.price)}</b></li>`;
const PHOTO = { kofe: 'coffee', chay: 'chay', napitki: 'napitki', garnir: 'garnir' };

const block = (s, first) => {
  const head = s.name ? `<div class="sub-head"><h3>${tie(s.name)}</h3>${s.note ? `<p>${tie(s.note)}</p>` : ''}</div>` : '';
  if (s.list) { const photo = s.photo === 'garnir' ? oval(PHOTO.garnir) : ''; return `${head}<div class="rows${photo ? ' with' : ''}"><ul>${s.items.map(row).join('')}</ul>${photo}</div>`; }
  return `${head}<ul class="grid">${s.items.map((i, n) => card(i, first && n === 0, !s.name)).join('\n')}</ul>`;
};
const puzzle = p => `<div class="puzzle"><h3>${tie(p.name)}</h3><p>Выберите основу и&nbsp;добавьте, что любите. На&nbsp;воде ${som(p.price[0])}&nbsp;сом, на&nbsp;любой другой основе ${som(p.price[1])}. Стакан ${tie(p.size)}.</p><dl><div><dt>Основа</dt><dd>${tie(p.base)}</dd></div><div><dt>Добавить</dt><dd>${tie(p.add)}</dd></div></dl></div>`;
const section = p => {
  const cards = p.subs.some(s => !s.list), photo = !cards && p.subs[0].photo ? oval(PHOTO[p.subs[0].photo]) : '';
  const extra = p.id === 'zavtraki' ? `<p class="build-link"><b>Соберите завтрак сами</b> <span>С&nbsp;06:00 до&nbsp;12:00: яйца, рыба, овощи, сыр и&nbsp;хлеб на&nbsp;ваш выбор.</span> <a href="../#konstruktor">Открыть конструктор</a></p>` : '';
  return `<section class="part" id="${p.id}" aria-labelledby="h-${p.id}">
<div class="wrap part-in">
<div class="part-head"><h2 id="h-${p.id}">${tie(p.name)}</h2><p>${tie(p.note)}</p>${extra}${photo}</div>
<div class="part-body">
${p.subs.map((s, n) => block(s, n === 0 && cards)).join('\n')}${p.puzzle ? '\n' + puzzle(p.puzzle) : ''}${p.more ? `\n<p class="fine more">${tie(p.more)}</p>` : ''}
</div>
</div>
</section>`;
};

/* ---------- данные для поисковиков ---------- */
const offer = i => i.price.map(p => ({ '@type': 'Offer', price: p, priceCurrency: 'KGS' }));
const item = i => ({ '@type': 'MenuItem', name: i.name, ...(i.what && { description: i.what }), offers: i.price.length > 1 ? offer(i) : offer(i)[0] });
const ld = [
  crumbs('Меню', 'menu/'),
  { '@type': 'Menu', '@id': SITE + 'menu/#menu', name: 'Меню Michelle', url: SITE + 'menu/', inLanguage: 'ru', hasMenuSection: parts.map(p => ({ '@type': 'MenuSection', name: p.name, url: `${SITE}menu/#${p.id}`, ...(p.subs.length > 1 ? { hasMenuSection: p.subs.map(s => ({ '@type': 'MenuSection', name: s.name, hasMenuItem: s.items.map(item) })) } : { hasMenuItem: p.subs[0].items.map(item) }) })) },
];

/* ---------- страница ---------- */
const SUN = { zavtraki: 't10', salaty: 't334', poke: 't97', pasta: 't94', goryachee: 't351' }, plate = p => SUN[p.id] ? `../img/${SUN[p.id]}` : `../img/menu/sun-${p.id}`;
const main = `<section class="hero wrap">
  <div class="hero-text">
    <h1>Меню</h1>
    <p class="lead">Завтраки весь день, на&nbsp;Токомбаева круглосуточно. Нажмите на&nbsp;раздел, а&nbsp;потом на&nbsp;фото, чтобы рассмотреть блюдо.</p>
    <p class="fine">Цены на&nbsp;${month}, в&nbsp;сомах.</p>
    <p class="hero-go"><a class="btn" href="../#stol">Забронировать стол</a> <a class="btn line" href="../#konstruktor">Собрать завтрак</a></p>
  </div>
  <nav class="sun" aria-label="Разделы меню по&nbsp;кругу">
    <canvas aria-hidden="true"></canvas>
    <div class="sun-plates" aria-hidden="true">${parts.map((p, n) => `<picture${n ? '' : ' class="on"'}><source type="image/avif" srcset="${plate(p)}.avif"><img src="${plate(p)}.webp" width="560" height="560" alt=""${n ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async"></picture>`).join('')}</div>
    <ol>${parts.map((p, n) => `<li style="--n:${n}" class="h${n}"><a class="ray" href="#${p.id}">${tie(p.short)}</a></li>`).join('')}</ol>
  </nav>
</section>

<nav class="rail" aria-label="Разделы меню"><a class="rail-sun" href="#top" aria-label="К&nbsp;солнцу с&nbsp;разделами"><svg viewBox="-24 -24 48 48" aria-hidden="true">${parts.map((_, n) => `<path d="M0-13V-21" transform="rotate(${n * 30})"/>`).join('')}<circle r="8.5"/></svg></a><div class="rail-list">${parts.map(p => `<a href="#${p.id}">${tie(p.short)}</a>`).join('')}</div></nav>

${parts.map(section).join('\n\n')}

<section class="part last"><div class="wrap">
  <p class="lead">Есть аллергия? Скажите до&nbsp;заказа, уточним состав на&nbsp;кухне.</p>
  <p class="fine">Цены на&nbsp;${month}, уточняйте при заказе. Торты делаем под заказ, <a href="../#torty">вкусы и&nbsp;цена здесь</a>.</p>
</div></section>`;
const look = `
<dialog class="look" aria-labelledby="look-name">
  <figure><img alt="" width="800" height="1200"></figure>
  <div class="look-text"><h2 id="look-name"></h2><p></p><div class="cost"></div><a class="btn" href="../#stol">Забронировать стол</a></div>
  <button type="button" class="look-close" aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19"/></svg></button>
  <div class="look-go"><button type="button" data-go="-1" aria-label="Предыдущее блюдо"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg></button><button type="button" data-go="1" aria-label="Следующее блюдо"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg></button></div>
</dialog>
`;
const html = page({
  path: 'menu/', type: 'website', from: 'art/menu.txt', css: ['menu'], js: ['menu'], ld, main, after: look, skip: ['zavtraki', 'К меню'],
  title: 'Меню Michelle в Бишкеке: завтраки от 240 сом, поке, паста, кофе',
  about: `Меню кофейни Michelle (Мишель) в Бишкеке с фото и ценами: завтраки весь день, салаты, поке, супы, паста, пицца, стейки, детское меню, кофе. Цены на ${month}.`,
  og: { title: 'Меню Michelle с фото и ценами', text: 'Завтраки весь день, поке, паста, пицца, стейки и кофе. Бишкек, Токомбаева, 21/1 и сквер «Санжыра».' },
});
const bare = parts.flatMap(p => p.subs.filter(s => !s.list).flatMap(s => s.items)).filter(i => !has(`img/menu/${i.id}.avif`));
console.log(`Меню: ${parts.length} разделов, ${all.length} позиций, ${Math.round(html.length / 1024)} КБ${bare.length ? `. Нет снимка: ${bare.map(i => i.id + ' ' + i.name).join(', ')}` : ''}`);
