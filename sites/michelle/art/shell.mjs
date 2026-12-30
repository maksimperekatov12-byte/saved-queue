// Общее для внутренних страниц: шапка, подвал, буквы, сборка файла. Его берут menu.mjs и pages.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export const HOME = new URL('../', import.meta.url), SITE = 'https://michelle.kg/';
// Картинка для ссылок в мессенджерах берётся со служебного адреса: он открывается всегда, и до переезда домена, и после
const CARD = 'https://michelle-coffee.pages.dev/';
export const read = p => readFileSync(new URL(p, HOME), 'utf8'), has = p => existsSync(new URL(p, HOME));

/* ---------- буквы ---------- */
export const esc = s => String(s).replace(/&(?!\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// короткие слова и числа держатся за следующее слово
const glue = s => s.replace(/(?<=^|[\s(«\u00a0]|&nbsp;)(\p{L}{1,2}|\d[\d,]*)\s+(?=\S)/gu, '$1&nbsp;').replace(/\u00a0/g, '&nbsp;');
export const tie = s => glue(esc(s));
// то же для текста с разметкой: теги не трогаем
export const prose = html => html.split(/(<[^>]+>)/).map((s, i) => i % 2 ? s : glue(s)).join('');
export const som = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '&nbsp;');

export const oval = (name, w = 900, h = 1196, alt = '') => `<div class="oval"><picture><source type="image/avif" srcset="../img/${name}.avif"><img src="../img/${name.replace(/-l$/, '')}.webp" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"></picture></div>`;

/* ---------- страница ---------- */
const word = read('index.html').match(/<symbol id="word".*?<\/symbol>/s)[0];
const LANG = [['ky', 'KG', 'Кыргызча', 'ky'], ['', 'RU', 'Русский', 'ru'], ['en', 'EN', 'English', 'en'], ['zh', '中文', '中文', 'zh-Hans'], ['tr', 'TR', 'Türkçe', 'tr'], ['ko', 'KO', '한국어', 'ko']];
export const crumbs = (name, path) => ({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Michelle', item: SITE }, { '@type': 'ListItem', position: 2, name, item: SITE + path }] });
export const PAGES = [['voprosy/', 'Вопросы и ответы'], ['zavtraki-v-bishkeke/', 'Завтраки в Бишкеке'], ['gde-poest-nochyu/', 'Где поесть ночью'], ['kuda-poyti-do-i-posle/', 'Куда пойти до и после']];

export function page({ path, title, about, og = {}, css = [], js = [], ld = [], main, after = '', cls = '', skip = ['main', 'К тексту'], theme = '#E4E6DE', from = 'art/pages.mjs', type = 'article' }) {
  const here = p => p === path ? ' aria-current="page"' : '', menu = path === 'menu/';
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${esc(about)}">
<meta name="robots" content="max-image-preview:large">
<meta name="theme-color" content="${theme}">
<meta name="format-detection" content="telephone=no">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="Michelle">
<meta property="og:title" content="${esc(og.title || title)}">
<meta property="og:description" content="${esc(og.text || about)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${CARD}img/${og.image || 'og.jpg'}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}${path}">
<!-- Страница собрана: node sites/michelle/${from.replace('.txt', '.mjs')}. Правьте ${from} -->
<script type="application/ld+json">
${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld })}
</script>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../img/touch.png">
<link rel="preload" href="../fonts/marmelad.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../fonts/text.woff2" as="font" type="font/woff2" crossorigin>
${['base', 'inner', ...css].map(c => `<link rel="stylesheet" href="../css/${c}.css">`).join('\n')}
<script>document.documentElement.classList.add('js')</script>
${js.map(j => `<script type="module" src="../js/${j}.js"></script>`).join('\n')}
</head>
<body class="inner${cls ? ' ' + cls : ''}">
<svg width="0" height="0" class="sr" aria-hidden="true" focusable="false"><defs>${word}</defs></svg>
<a class="skip" href="#${skip[0]}">${tie(skip[1])}</a>

<header class="head" id="top">
  <a class="brand" href="../" aria-label="Michelle, на главную"><svg viewBox="0 0 446 68" aria-hidden="true"><use href="#word"/></svg></a>
  <nav class="sections" aria-label="Страницы сайта"><a href="../">Главная</a><a href="${menu ? './' : '../menu/'}"${here('menu/')}>Меню</a><a href="../#torty">Торты</a><a href="../#detyam">Детям</a><a href="../#adresa">Адреса</a></nav>
  <div class="tag"><nav class="tongues" aria-label="Язык">${LANG.map(([d, label, name, code]) => `<a href="${d ? `../${d}/${path}` : './'}" lang="${code}" hreflang="${code}" aria-label="${name}"${d ? '' : ' aria-current="page"'}>${label}</a>`).join('')}</nav><a class="head-call" href="tel:+996999999924">0999 99 99 24</a></div>
  <a class="btn head-book" href="../#stol">Забронировать</a>
</header>

<main id="main">
${main}
</main>

<footer class="foot">
  <div class="wrap">
    <svg class="foot-word" role="img" aria-label="Michelle" viewBox="0 0 446 68"><use href="#word"/></svg>
    <nav class="foot-links" aria-label="Страницы сайта"><a href="../">Главная</a>${[['menu/', 'Меню'], ...PAGES].filter(([p]) => p !== path).map(([p, n]) => `<a href="../${p}">${tie(n)}</a>`).join('')}</nav>
    <p>Kitchen &amp; Coffee. Бишкек, Токомбаева, 21/1 и&nbsp;сквер «Санжыра».</p>
  </div>
</footer>

<nav class="bar" aria-label="Быстрые действия"><a href="tel:+996999999924">Позвонить</a><a class="btn" href="../#stol">Забронировать</a></nav>
${after}</body>
</html>
`;
  mkdirSync(new URL(path, HOME), { recursive: true });
  writeFileSync(new URL(path + 'index.html', HOME), html);
  return html;
}
// Жилки листа: на карточках соседей и на блюде без своего снимка
export const veins = '<svg class="veins" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 300C120 230 250 130 400 0M96 240C100 190 110 130 92 70M170 185C180 130 196 80 184 24M250 122C262 86 272 56 268 10M96 240C150 238 210 250 262 276M170 185C230 186 290 200 346 232M250 122C300 124 344 136 384 160"/></svg>';
