// Собирает menu/index.html из art/menu.txt: node sites/michelle/art/menu.mjs, потом node sites/lang/build.mjs для других языков.
//   node sites/michelle/art/menu.mjs --check   сверить цены с электронным меню кофейни (только читает)
// Папка art на сайт не попадает. Снимки лежат в img/menu: <номер>.avif и .webp для карточки, <номер>-l.avif во весь рост.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const HOME = new URL('../', import.meta.url), SITE = 'https://michelle.kg/', NB = '\u00a0';
const read = p => readFileSync(new URL(p, HOME), 'utf8'), has = p => existsSync(new URL(p, HOME));

/* ---------- разбор ---------- */
const parts = []; let month = '';
for (const raw of read('art/menu.txt').split('\n')) {
  const line = raw.trim(); if (!line || line.startsWith('#')) continue;
  const cut = s => s.split('|').map(x => x.trim());
  if (line.startsWith('month:')) { month = line.slice(6).trim(); continue; }
  if (line.startsWith('== ')) { const [id, name, short, note] = cut(line.slice(3)); parts.push({ id, name, short, note, subs: [], more: '' }); continue; }
  const part = parts.at(-1);
  if (line.startsWith('-- ')) { const [name, note = '', how = ''] = cut(line.slice(3)), [list, photo] = how.split(' '); part.subs.push({ name, note, list: list === 'list', photo, items: [] }); continue; }
  if (line.startsWith('+ ')) { part.more = line.slice(2); continue; }
  if (!part.subs.length) part.subs.push({ name: '', note: '', list: false, items: [] });
  const [id, name, price, size = '', ...rest] = cut(line);
  if (id === 'puzzle') { part.puzzle = { name, price: price.split('/'), size, base: rest[0], add: rest[1] }; continue; }
  part.subs.at(-1).items.push({ id, name, price: price.split('/'), size, what: rest[0] ? rest[0][0].toUpperCase() + rest[0].slice(1) : '' });
}
const all = parts.flatMap(p => p.subs.flatMap(s => s.items));

/* ---------- сверка с меню кофейни ---------- */
if (process.argv.includes('--check')) {
  const r = await fetch('https://michelle.kkode.site/dishes/').catch(() => null), live = new Map((r?.ok ? await r.json() : []).map(d => [String(d.id), d]));
  if (!live.size) { console.log('Меню кофейни не ответило: https://michelle.kkode.site/dishes/'); process.exit(1); }
  let n = 0; for (const i of all) { const d = live.get(i.id); if (/^\d+$/.test(i.id) && d && +d.price !== +i.price[0]) { n++; console.log(`${i.id} ${i.name}: на сайте ${i.price[0]}, у них ${+d.price}`); } }
  console.log(n ? `Разошлось цен: ${n}` : 'Все цены совпадают'); process.exit(0);
}

/* ---------- буквы ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const tie = s => esc(s).replace(/(^|[\s(«])(\p{L}{1,2}|\d[\d,]*)\s+(?=\S)/gu, '$1$2&nbsp;').replace(/\u00a0/g, '&nbsp;');
const som = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '&nbsp;');
const prices = p => p.map(som).join('<i>/</i>');

/* ---------- кусочки ---------- */
const pic = (i, big) => {
  const base = `../img/menu/${i.id}`, img = `<img src="${base}.webp" width="560" height="560" alt="${esc(i.name)}"${big ? '' : ' loading="lazy"'} decoding="async">`;
  return `<a class="pic" href="${base}-l.avif"><picture>${big ? `<source type="image/avif" srcset="${base}.avif 560w, ${base}-l.avif 800w" sizes="(min-width: 900px) 44vw, 92vw">` : `<source type="image/avif" srcset="${base}.avif">`}${img}</picture></a>`;
};
const card = (i, big) => `<li class="dish${big ? ' big' : ''}" id="d${i.id}">${pic(i, big)}<h4>${tie(i.name)}</h4>${i.what ? `<p>${tie(i.what)}</p>` : ''}<div class="cost"><b>${prices(i.price)}</b>${i.size ? `<span>${tie(i.size)}</span>` : ''}</div></li>`;
const row = i => `<li${/^\d/.test(i.id) ? ` id="d${i.id}"` : ''}><span class="n">${tie(i.name)}</span>${i.size ? `<span class="w">${tie(i.size)}</span>` : ''}<b>${prices(i.price)}</b></li>`;
const oval = (name, w, h) => has(`img/${name}.avif`) ? `<div class="oval"><picture><source type="image/avif" srcset="../img/${name}.avif"><img src="../img/${name}.webp" width="${w}" height="${h}" alt="" loading="lazy" decoding="async"></picture></div>` : '';
const PHOTO = { kofe: 'coffee', chay: 'chay', napitki: 'napitki', garnir: 'garnir' };

const block = (s, first) => {
  const head = s.name ? `<div class="sub-head"><h3>${tie(s.name)}</h3>${s.note ? `<p>${tie(s.note)}</p>` : ''}</div>` : '';
  if (s.list) { const photo = s.photo === 'garnir' ? oval(PHOTO.garnir, 900, 1196) : ''; return `${head}<div class="rows${photo ? ' with' : ''}"><ul>${s.items.map(row).join('')}</ul>${photo}</div>`; }
  return `${head}<ul class="grid">${s.items.map((i, n) => card(i, first && n === 0)).join('\n')}</ul>`;
};
const puzzle = p => `<div class="puzzle"><h3>${tie(p.name)}</h3><p>Выберите основу и&nbsp;добавьте, что любите. На&nbsp;воде ${som(p.price[0])}&nbsp;сом, на&nbsp;любой другой основе ${som(p.price[1])}. Стакан ${tie(p.size)}.</p><dl><div><dt>Основа</dt><dd>${tie(p.base)}</dd></div><div><dt>Добавить</dt><dd>${tie(p.add)}</dd></div></dl></div>`;
const section = p => {
  const cards = p.subs.some(s => !s.list), photo = !cards && p.subs[0].photo ? oval(PHOTO[p.subs[0].photo], 900, 1196) : '';
  const extra = p.id === 'zavtraki' ? `<p class="build-link"><b>Соберите завтрак сами</b> <span>С&nbsp;06:00 до&nbsp;12:00: яйца, рыба, овощи, сыр и&nbsp;хлеб на&nbsp;ваш выбор.</span> <a href="../#konstruktor">Открыть конструктор</a></p>` : p.id === 'kofe' ? '' : '';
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
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Michelle', item: SITE }, { '@type': 'ListItem', position: 2, name: 'Меню', item: SITE + 'menu/' }] },
  { '@type': 'Menu', '@id': SITE + 'menu/#menu', name: 'Меню Michelle', url: SITE + 'menu/', inLanguage: 'ru', hasMenuSection: parts.map(p => ({ '@type': 'MenuSection', name: p.name, url: `${SITE}menu/#${p.id}`, ...(p.subs.length > 1 ? { hasMenuSection: p.subs.map(s => ({ '@type': 'MenuSection', name: s.name, hasMenuItem: s.items.map(item) })) } : { hasMenuItem: p.subs[0].items.map(item) }) })) },
] };

/* ---------- страница ---------- */
const home = read('index.html'), word = home.match(/<symbol id="word".*?<\/symbol>/s)[0], TITLE = 'Меню Michelle в Бишкеке: завтраки от 240 сом, поке, паста, кофе', ABOUT = `Меню кофейни Michelle (Мишель) в Бишкеке с фото и ценами: завтраки весь день, салаты, поке, супы, паста, пицца, стейки, детское меню, кофе. Цены на ${month}.`;
const SUN = { zavtraki: 't10', salaty: 't334', poke: 't97', pasta: 't94', goryachee: 't351' }, plate = p => SUN[p.id] ? `../img/${SUN[p.id]}` : `../img/menu/sun-${p.id}`;
const LANG = [['ky', 'KG', 'Кыргызча', 'ky'], ['', 'RU', 'Русский', 'ru'], ['en', 'EN', 'English', 'en'], ['zh', '中文', '中文', 'zh-Hans'], ['tr', 'TR', 'Türkçe', 'tr'], ['ko', 'KO', '한국어', 'ko']];
const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${ABOUT}">
<meta name="robots" content="max-image-preview:large">
<meta name="theme-color" content="#E4E6DE">
<meta name="format-detection" content="telephone=no">
<meta property="og:type" content="website">
<meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="Michelle">
<meta property="og:title" content="Меню Michelle с фото и ценами">
<meta property="og:description" content="Завтраки весь день, поке, паста, пицца, стейки и кофе. Бишкек, Токомбаева, 21/1 и сквер «Санжыра».">
<meta property="og:url" content="${SITE}menu/">
<meta property="og:image" content="${SITE}img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}menu/">
<!-- Страница собрана из art/menu.txt: node sites/michelle/art/menu.mjs. Цены и блюда правьте там -->
<script type="application/ld+json">
${JSON.stringify(ld)}
</script>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../img/touch.png">
<link rel="preload" href="../fonts/marmelad.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../fonts/text.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../css/base.css">
<link rel="stylesheet" href="../css/inner.css">
<link rel="stylesheet" href="../css/menu.css">
<script>document.documentElement.classList.add('js')</script>
<script type="module" src="../js/menu.js"></script>
</head>
<body class="inner">
<svg width="0" height="0" class="sr" aria-hidden="true" focusable="false"><defs>${word}</defs></svg>
<a class="skip" href="#zavtraki">К&nbsp;меню</a>

<header class="head" id="top">
  <a class="brand" href="../" aria-label="Michelle, на главную"><svg viewBox="0 0 446 68" aria-hidden="true"><use href="#word"/></svg></a>
  <nav class="sections" aria-label="Страницы сайта"><a href="../">Главная</a><a href="./" aria-current="page">Меню</a><a href="../#torty">Торты</a><a href="../#detyam">Детям</a><a href="../#adresa">Адреса</a></nav>
  <div class="tag"><nav class="tongues" aria-label="Язык">${LANG.map(([d, label, name, code]) => `<a href="${d ? `../${d}/menu/` : './'}" lang="${code}" hreflang="${code}" aria-label="${name}"${d ? '' : ' aria-current="page"'}>${label}</a>`).join('')}</nav><a class="head-call" href="tel:+996999999924">0999 99 99 24</a></div>
  <a class="btn head-book" href="../#stol">Забронировать</a>
</header>

<main>
<section class="hero wrap">
  <div class="hero-text">
    <h1>Меню</h1>
    <p class="lead">Завтраки весь день, на&nbsp;Токомбаева круглосуточно. Нажмите на&nbsp;раздел, а&nbsp;потом на&nbsp;фото, чтобы рассмотреть блюдо.</p>
    <p class="fine">Цены на&nbsp;${month}, в&nbsp;сомах.</p>
    <p class="hero-go"><a class="btn" href="../#stol">Забронировать стол</a> <a class="btn line" href="../#konstruktor">Собрать завтрак</a></p>
  </div>
  <nav class="sun" aria-label="Разделы меню по&nbsp;кругу">
    <canvas aria-hidden="true"></canvas>
    <div class="sun-plates" aria-hidden="true">${parts.map((p, n) => `<picture${n ? '' : ' class="on"'}><source type="image/avif" srcset="${plate(p)}.avif"><img src="${plate(p)}.webp" width="560" height="560" alt=""${n ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async"></picture>`).join('')}</div>
    <ol>${parts.map((p, n) => `<li style="--n:${n}" class="h${n}"><a href="#${p.id}">${tie(p.short)}</a></li>`).join('')}</ol>
  </nav>
</section>

<nav class="rail" aria-label="Разделы меню"><a class="rail-sun" href="#top" aria-label="К&nbsp;солнцу с&nbsp;разделами"><svg viewBox="-24 -24 48 48" aria-hidden="true">${parts.map((_, n) => `<path d="M0-13V-21" transform="rotate(${n * 30})"/>`).join('')}<circle r="8.5"/></svg></a><div class="rail-list">${parts.map(p => `<a href="#${p.id}">${tie(p.short)}</a>`).join('')}</div></nav>

${parts.map(section).join('\n\n')}

<section class="part last"><div class="wrap">
  <p class="lead">Есть аллергия? Скажите до&nbsp;заказа, уточним состав на&nbsp;кухне.</p>
  <p class="fine">Цены на&nbsp;${month}, уточняйте при заказе. Торты делаем под заказ, <a href="../#torty">вкусы и&nbsp;цена здесь</a>.</p>
</div></section>
</main>

<footer class="foot">
  <div class="wrap">
    <svg class="foot-word" role="img" aria-label="Michelle" viewBox="0 0 446 68"><use href="#word"/></svg>
    <nav class="foot-links" aria-label="Страницы сайта"><a href="../">Главная</a><a href="../voprosy/">Вопросы и&nbsp;ответы</a><a href="../zavtraki-v-bishkeke/">Завтраки в&nbsp;Бишкеке</a><a href="../gde-poest-nochyu/">Где поесть ночью</a><a href="../kuda-poyti-do-i-posle/">Куда пойти до&nbsp;и&nbsp;после</a></nav>
    <p>Kitchen &amp; Coffee. Бишкек, Токомбаева, 21/1 и&nbsp;сквер «Санжыра».</p>
  </div>
</footer>

<nav class="bar" aria-label="Быстрые действия"><a href="tel:+996999999924">Позвонить</a><a class="btn" href="../#stol">Забронировать</a></nav>

<dialog class="look" aria-labelledby="look-name">
  <figure><img alt="" width="800" height="1200"></figure>
  <div class="look-text"><h2 id="look-name"></h2><p></p><div class="cost"></div><a class="btn" href="../#stol">Забронировать стол</a></div>
  <button type="button" class="look-close" aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19"/></svg></button>
  <div class="look-go"><button type="button" data-go="-1" aria-label="Предыдущее блюдо"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg></button><button type="button" data-go="1" aria-label="Следующее блюдо"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg></button></div>
</dialog>
</body>
</html>
`;
mkdirSync(new URL('menu/', HOME), { recursive: true });
writeFileSync(new URL('menu/index.html', HOME), html);
const bare = parts.flatMap(p => p.subs.filter(s => !s.list).flatMap(s => s.items)).filter(i => !has(`img/menu/${i.id}.avif`));
console.log(`Меню: ${parts.length} разделов, ${all.length} позиций, ${Math.round(html.length / 1024)} КБ${bare.length ? `. Нет снимка: ${bare.map(i => i.id + ' ' + i.name).join(', ')}` : ''}`);
