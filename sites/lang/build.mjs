// Страницы на других языках. Русская страница главная: её правят руками, остальные пять собираются из неё и из словарей рядом.
//   node sites/lang/build.mjs            собрать всё, что изменилось
//   node sites/lang/build.mjs --units    показать все строки для перевода (JSON)
//   node sites/lang/cjk.mjs              обновить шрифты китайских и корейских заголовков, если сборка просит
// Словарь: ky.json, en.json, zh.json, tr.json, ko.json, вид {"русская строка": "перевод"}. Перевод только для одного сайта: "soulist:русская строка".
// Дни недели, месяцы и порядок слов в датах: night.json. Подробности в README.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fit } from './fit.mjs';
import { split } from './phrase.mjs';

const HERE = fileURLToPath(new URL('./', import.meta.url)), SITES = fileURLToPath(new URL('../', import.meta.url));
export const LANGS = ['ky', 'en', 'zh', 'tr', 'ko'];
const ALL = [['ky', 'KG', 'Кыргызча'], ['ru', 'RU', 'Русский'], ['en', 'EN', 'English'], ['zh', '中文', '中文'], ['tr', 'TR', 'Türkçe'], ['ko', 'KO', '한국어']];
const CODE = { zh: 'zh-Hans' }, code = l => CODE[l] || l;
const LOCALE = { ru: 'ru_RU', ky: 'ky_KG', en: 'en_GB', zh: 'zh_CN', tr: 'tr_TR', ko: 'ko_KR' };
const PICK = { ru: 'Язык', ky: 'Тил', en: 'Language', zh: '语言', tr: 'Dil', ko: '언어' };
const HOME = { olymp: 'https://olympkaraoke.kg/', '40x40': 'https://40x40.kg/', soulist: 'https://soulist.kg/', michelle: 'https://michelle.kg/' };
const NEAR = ['https://pivnica.kg/'];                              // у соседа те же шесть языков, но только на главной
const MENU = { ky: 'menu/ky/', en: 'menu/en/', zh: 'menu/en/', tr: 'menu/en/', ko: 'menu/en/' };
const CYR = /[А-Яа-яЁёҢңӨөҮү]/, today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10);

const read = p => readFileSync(p, 'utf8');
const put = (p, text) => { if (existsSync(p) && read(p) === text) return false; mkdirSync(p.replace(/[^/]+$/, ''), { recursive: true }); writeFileSync(p, text); return true; };
const night = JSON.parse(read(HERE + 'night.json'));
const cjk = existsSync(HERE + 'cjk.json') ? JSON.parse(read(HERE + 'cjk.json')) : {};
const words = Object.fromEntries(LANGS.map(l => [l, existsSync(`${HERE}${l}.json`) ? JSON.parse(read(`${HERE}${l}.json`)) : {}]));

/* ---------- страницы сайта ---------- */
const pagesOf = site => ['', ...readdirSync(SITES + site, { withFileTypes: true }).filter(d => d.isDirectory() && !(site === 'soulist' && d.name === 'menu') && !LANGS.includes(d.name) && existsSync(`${SITES}${site}/${d.name}/index.html`)).map(d => d.name + '/').sort()];
const PAGES = Object.fromEntries(Object.keys(HOME).map(s => [s, pagesOf(s)]));

/* ---------- разбор HTML: ничего не теряет, собранное обратно совпадает до знака ---------- */
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
function parse(html) {
  const root = { tag: '', open: '', kids: [], close: '' }, stack = [root]; let i = 0;
  const end = from => { let q = ''; for (let k = from; k < html.length; k++) { const c = html[k]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '>') return k + 1; } throw Error('тег не закрыт: ' + html.slice(from, from + 80)); };
  while (i < html.length) {
    const top = stack.at(-1);
    if (html.startsWith('<!--', i)) { const e = html.indexOf('-->', i) + 3; top.kids.push({ note: html.slice(i, e) }); i = e; continue; }
    if (html[i] === '<' && /[a-z!/]/i.test(html[i + 1] || '')) {
      const e = end(i), raw = html.slice(i, e); i = e;
      if (raw[1] === '!') { top.kids.push({ note: raw, keep: true }); continue; }
      if (raw[1] === '/') {
        const t = raw.slice(2, -1).trim().toLowerCase();
        if (top.tag !== t) throw Error(`ждали </${top.tag}>, встретили ${raw}: ${html.slice(Math.max(0, i - 160), i)}`);
        top.close = raw; stack.pop(); continue;
      }
      const tag = raw.match(/^<([^\s/>]+)/)[1].toLowerCase(), node = { tag, open: raw, kids: [], close: '' };
      top.kids.push(node);
      if (VOID.has(tag) || raw.endsWith('/>')) continue;
      if (tag === 'script' || tag === 'style') { const a = html.indexOf(`</${tag}`, i), b = html.indexOf('>', a) + 1; node.kids.push({ raw: html.slice(i, a) }); node.close = html.slice(a, b); i = b; continue; }
      stack.push(node); continue;
    }
    let e = html.indexOf('<', i + 1); while (e > 0 && !/[a-z!/]/i.test(html[e + 1] || '')) e = html.indexOf('<', e + 1);
    if (e < 0) e = html.length;
    top.kids.push({ text: html.slice(i, e) }); i = e;
  }
  if (stack.length > 1) throw Error('не закрыт ' + stack.at(-1).open);
  return root;
}
const show = n => n.text ?? n.note ?? n.raw ?? n.open + n.kids.map(show).join('') + n.close;

/* ---------- что переводить ---------- */
const INLINE = new Set('a abbr b bdi br cite code em g i img mark path picture q s small source span strong sub sup svg time use wbr'.split(' '));
const flat = n => n.tag === undefined || (INLINE.has(n.tag) && n.kids.every(flat));
const textOf = n => n.text ?? (n.kids ? n.kids.map(textOf).join('') : '');
const SOLID = /^(h[1-6]|p|button|dt|dd|legend|figcaption|summary)$/;      // такие переводим целиком, даже если слова разложены по span
const isUnit = n => n.tag && n.kids.length && n.kids.every(flat) && CYR.test(textOf(n)) && (SOLID.test(n.tag) || n.kids.some(k => k.text !== undefined && /\p{L}/u.test(k.text)));
const ENT = { nbsp: '\u00a0', amp: '&', lt: '<', gt: '>', quot: '"', laquo: '«', raquo: '»', ndash: '–', minus: '−', times: '×', middot: '·', NoBreak: '' };
const decode = s => s.replace(/&(\w+);/g, (m, k) => ENT[k] ?? m);
const plain = s => decode(s).replace(/[\s\u00a0]+/g, ' ').trim();
const WORDY = new Set(['alt', 'title', 'aria-label', 'aria-description', 'placeholder', 'content', 'label', 'data-label', 'data-say']);
const ATTR = /\s+([^\s=>"'/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g;
const attrs = open => [...open.replace(/^<[^\s/>]+/, '').matchAll(ATTR)].map(m => ({ all: m[0], name: m[1].toLowerCase(), value: m[2] === undefined ? null : m[2].replace(/^["']|["']$/g, '') }));

// Дату <time datetime="2026-12-29"> не переводят, её пишет по-своему каждый язык
const isDate = n => n.tag === 'time' && /datetime="\d{4}-\d\d-\d\d"/.test(n.open);
const stamp = (lang, open) => { const [y, m, d] = open.match(/(\d{4})-(\d\d)-(\d\d)/).slice(1).map(Number), P = night[lang]; return P.stamp.replace('{d}', d).replace('{mon}', P.mon[m - 1]).replace('{y}', y); };

// Строка для перевода: теги с атрибутами спрятаны в номера <1>…</1>, простые <b>, <span> и <br> остаются как есть
function inner(n) {
  const tags = []; let s = '';
  const go = k => {
    if (k.text !== undefined) { s += k.text; return; }
    if (k.note !== undefined) return;
    const bare = /^<[a-z0-9]+>$/i.test(k.open), solo = !k.close, dull = k.tag === 'svg' || isDate(k);
    if (bare && solo) { s += k.open; return; }
    if (bare) { s += k.open; k.kids.forEach(go); s += k.close; return; }
    const no = tags.push(k);
    if (solo || dull) { s += `<${no}/>`; return; }
    s += `<${no}>`; k.kids.forEach(go); s += `</${no}>`;
  };
  n.kids.forEach(go);
  return { key: plain(s), tags };
}

/* ---------- китайские и корейские заголовки ---------- */
// Чем набраны крупные слова сайта. В его шрифтах нет иероглифов и хангыля, поэтому нужные знаки лежат отдельным маленьким файлом (cjk.mjs)
const SHOW = {
  olymp: { face: 'font-family:Flare;font-weight:900', tags: 'h1 h2 h3 h4 dt td legend button b', names: 'home btn title word hero__cry past seven cry deposit__big dates__nojs fin__a fin__b shard__till' },
  soulist: { face: 'font-family:"Solist Display";font-weight:900;font-style:italic', tags: 'h1 h2 h3 h4 dt th legend b', names: 'mark yours phone big word line name you num encore lead dress tick__big btn' },
  michelle: { face: 'font-family:Marmelad;font-weight:400', tags: 'h1 h2 h3', names: 'ray shot-name bk-name bk-kilo sum fame rules price build-link plans clock', heard: /^(Стол в|Торт на|Детский праздник|Сколько|кг$|.*сом$)/ },
};
for (const s of Object.values(SHOW)) { s.tags = new Set(s.tags.split(' ')); s.names = new Set(s.names.split(' ')); }
export const GLYPH = { zh: /[\u2e80-\u9fff\uff00-\uffef]/, ko: /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/ }, RANGE = { zh: 'U+2E80-9FFF,U+FF00-FFEF', ko: 'U+1100-11FF,U+3130-318F,U+AC00-D7AF' };
const isShow = (site, n) => SHOW[site].tags.has(n.tag) || (/class="([^"]+)"/.exec(n.open)?.[1].split(' ') ?? []).some(c => SHOW[site].names.has(c));
const shown = {};
const note = (site, lang, s) => { if (!SHOW[site] || !GLYPH[lang]) return; const set = (shown[`${site}/${lang}`] ??= new Set()); for (const c of s) if (GLYPH[lang].test(c)) set.add(c); };

/* ---------- строки в скриптах ---------- */
const SKIP = { olymp: ['tr.js'], '40x40': ['tr.js'], soulist: ['tr.js', 'menu.js', 'posters.js'], michelle: ['tr.js'] };
const TABLES = /^\s*(?:export )?const (WD|ACC|NOM|GEN|MON|TOGETHER) = .*$/gm;       // русские падежи: у других языков свои таблицы в night.json
const OWN = new Set(['{n} сом', 'в', 'во']);
function literals(js, file) {
  const out = [], src = js.replace(TABLES, ''); let i = 0, before = '';
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && d === '*') { i = src.indexOf('*/', i) + 2; continue; }
    if (c === '/' && /[(,=:[!&|?{};\n]|^$/.test(before)) { let k = i + 1, set = false; for (; k < src.length; k++) { if (src[k] === '\\') k++; else if (src[k] === '[') set = true; else if (src[k] === ']') set = false; else if (src[k] === '/' && !set) break; } i = k + 1; before = ')'; continue; }
    if (c === "'" || c === '"') { let k = i + 1; while (src[k] !== c) k += src[k] === '\\' ? 2 : 1; const s = Function('return ' + src.slice(i, k + 1))(); if (CYR.test(s)) out.push(plain(s.replace(/[<>&]/g, m => m))); i = k + 1; before = ')'; continue; }
    if (c === '`') { i = template(i); before = ')'; continue; }
    if (/\S/.test(c)) before = c; i++;
  }
  // внутри шаблонной строки русских слов быть не должно: только ${tr('…')}
  function template(at) {
    let k = at + 1, text = '';
    while (src[k] !== '`') {
      if (src[k] === '\\') { k += 2; continue; }
      if (src[k] === '$' && src[k + 1] === '{') { let depth = 1, a = k + 2, b = a; while (depth) { const ch = src[b]; if (ch === "'" || ch === '"') { let q = b + 1; while (src[q] !== ch) q += src[q] === '\\' ? 2 : 1; b = q + 1; continue; } if (ch === '`') { b = skip(b); continue; } if (ch === '{') depth++; if (ch === '}') depth--; b++; } out.push(...literals(src.slice(a, b - 1), file)); k = b; continue; }
      text += src[k++];
    }
    if (CYR.test(text) && /from '\.\/tr\.js'/.test(js) && !/(night|hours)\.js$/.test(file)) throw Error(`${file}: русский текст в шаблоне мимо tr(): ${text.match(/[^<>]*[А-Яа-яЁё][^<>]*/)[0].trim().slice(0, 80)}`);
    return k + 1;
  }
  function skip(at) { let k = at + 1; while (src[k] !== '`') { if (src[k] === '\\') { k += 2; continue; } if (src[k] === '$' && src[k + 1] === '{') { let depth = 1; k += 2; while (depth) { const ch = src[k]; if (ch === '`') { k = skip(k); continue; } if (ch === "'" || ch === '"') { let q = k + 1; while (src[q] !== ch) q += src[q] === '\\' ? 2 : 1; k = q + 1; continue; } if (ch === '{') depth++; if (ch === '}') depth--; k++; } continue; } k++; } return k + 1; }
  return out.filter(s => !OWN.has(s));
}
// У Michelle свои скрипты и на внутренних страницах: каждая получает слова только тех файлов, которые загружает
const spokenBy = (site, entry) => { const seen = new Set(), out = []; const go = f => { if (seen.has(f)) return; seen.add(f); const js = read(`${SITES}${site}/js/${f}`); if (!SKIP[site].includes(f)) out.push(...literals(js, `${site}/js/${f}`)); for (const m of js.matchAll(/(?:from|import)\s*\(?\s*'\.\/([\w-]+\.js)'/g)) go(m[1]); }; go(entry + '.js'); return [...new Set(out)]; };
const spoken = site => [...new Set(readdirSync(`${SITES}${site}/js`).filter(f => f.endsWith('.js') && !SKIP[site].includes(f)).sort().flatMap(f => literals(read(`${SITES}${site}/js/${f}`), `${site}/js/${f}`)))];

// Вес, объём и цена без других слов: «510 г», «200/400 мл», «400 мл/чайник», «390 сом». Их в словарь не пишем
const UNIT = { ky: { г: ' г', мл: ' мл', л: ' л', см: ' см', чайник: 'чайнек' }, en: { г: ' g', мл: ' ml', л: ' L', см: ' cm', чайник: 'teapot' }, zh: { г: '克', мл: '毫升', л: '升', см: '厘米', чайник: '一壶' }, tr: { г: ' g', мл: ' ml', л: ' L', см: ' cm', чайник: 'demlik' }, ko: { г: 'g', мл: 'ml', л: 'L', см: 'cm', чайник: '티포트' } };
const MEASURE = /^\d[\d ]*(?: ?(?:г|мл|л|см|сом))?(?:\/(?:чайник|\d[\d ]*(?: ?(?:г|мл|л|см|сом))?))*$/;
const measure = (lang, key) => !MEASURE.test(key) ? undefined : key.replace(/(\d[\d ]*?)(?: ?(г|мл|л|см|сом))?(?=\/|$)/g, (_, n, u) => { const x = n.trim().replace(/ (?=\d{3})/g, night[lang].sep.replace('\u00a0', ' ')); return u === 'сом' ? night[lang].som.replace('{n}', x) : x + (u ? UNIT[lang][u] : ''); }).replace('чайник', UNIT[lang].чайник);

/* ---------- перевод ---------- */
const units = new Map(), missing = new Map();
function translate(site, lang, key, where) {
  if (MEASURE.test(key) && LANGS.every(l => words[l][key] === undefined)) return lang === 'ru' ? key : tidy(lang, measure(lang, key));
  if (!units.has(key)) units.set(key, { site: new Set(), where: new Set() });
  units.get(key).site.add(site); units.get(key).where.add(where);
  if (lang === 'ru') return key;
  const t = words[lang][`${site}:${key}`] ?? words[lang][key];
  if (t === undefined || t === '') { if (!missing.has(lang)) missing.set(lang, new Map()); missing.get(lang).set(key, where); return key; }
  return tidy(lang, t);
}
// Неразрывные пробелы: число не отрывается от слова, разряды друг от друга, короткое слово от следующего
function tidy(lang, s) {
  s = s.replace(/(?<!\d)0\d{3}(?: \d{2,3}){2,3}(?!\d)/g, n => n.replace(/ /g, '\u00a0'));      // телефон не рвётся
  if (lang === 'zh' || lang === 'ko') return s.replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0');
  let t = s.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(\d) (?=\p{Ll})/gu, '$1\u00a0');
  if (lang === 'en') t = t.replace(/(^|[\s(“>])(a|an|the|of|to|in|on|at) (?=[^\s])/gi, '$1$2\u00a0');
  if (lang === 'tr') t = t.replace(/ (için|ile|gibi|da|de)(?![\p{L}’])/gu, '\u00a0$1').replace(/(^|[\s(“>])(ve|bir|bu|en|o|ne|ya|saat) (?=[^\s])/gi, '$1$2\u00a0').replace(/(\d) (?=(?:Ocak|Aralık)(?!\p{L}))/gu, '$1\u00a0');
  return t;
}
const esc = s => s.replace(/&(?!\w+;)/g, '&amp;').replace(/\u00a0/g, '&nbsp;');
// Диапазон «600–700», название улицы и корейская частица после скобки не рвутся на две строки
const glue = s => s.replace(/(\d)–(?=\d)/g, '$1–&NoBreak;').replace(/(Sukhe|Сухэ)-(?=Bator|Батор)/g, '$1-&NoBreak;').replace(/(gluten|lactose)-(?=free)/gi, '$1-&NoBreak;').replace(/(\d)-(?=\p{Ll})/gu, '$1-&NoBreak;').replace(/(?<=[가-힣])\(노래방\)/g, '&NoBreak;(노래방)').replace(/([)’”%])(?=[가-힣])/g, '$1&NoBreak;').replace(/(?<=Cad\.) (?=\d)/g, '&nbsp;').replace(/(\d)(?=[岁号])/g, '$1&NoBreak;').replace(/(\d)索姆/g, '$1&NoBreak;索&NoBreak;姆');
const escAttr = s => esc(s).replace(/"/g, '&quot;');
// Числа без слов: 4,9 и 1 535 в разных странах пишут по-разному
const DOT = new Set(['en', 'zh', 'ko']);
function digits(lang, s) {
  if (lang === 'ru' || lang === 'ky' || !/\d/.test(s) || !/^[\s\u00a0\d,.%−–+×]*$/.test(decode(s)) || /^\s*0\d/.test(decode(s))) return s;
  const t = decode(s).replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, '$1' + (lang === 'tr' ? '.' : ','));
  if (lang === 'tr') return esc(t.replace(/([−+]?)(\d+)\s*%/g, '$1%$2'));
  return esc(DOT.has(lang) ? t.replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.') : t);
}

/* ---------- ссылки ---------- */
const URLS = new Set(['href', 'src', 'poster', 'data-src', 'xlink:href', 'action']), SETS = new Set(['srcset', 'imagesrcset']);
const relative = (from, to) => { const a = from.split('/').slice(0, -1), b = to.split('/'); while (a.length && b.length > 1 && a[0] === b[0]) { a.shift(); b.shift(); } return '../'.repeat(a.length) + b.join('/') || './'; };
// Адрес на странице на другом языке: свои страницы ведут на свой язык, картинки и стили лежат там же, где лежали
function move(site, lang, page, url) {
  if (lang === 'ru' || !url || /^(#|data:|tel:|mailto:|javascript:)/.test(url)) return url;
  for (const [s, home] of Object.entries(HOME)) if (url.startsWith(home)) { const [, path, tail] = url.slice(home.length).match(/^([^?#]*)(.*)$/); return PAGES[s].includes(path) ? `${home}${lang}/${path}${tail}` : s === 'soulist' && path === 'menu/' ? home + MENU[lang] + tail : url; }
  for (const home of NEAR) if (url === home) return `${home}${lang}/`;
  if (/^[a-z]+:|^\/\//i.test(url)) return url;
  const [, path, tail] = url.match(/^([^?#]*)(.*)$/), root = path.startsWith('/');
  const full = root ? path.slice(1) : new URL(path, 'http://x/' + page).pathname.slice(1);
  const to = PAGES[site].includes(full) ? `${lang}/${full}` : site === 'soulist' && full === 'menu/' ? MENU[lang] : full;
  return (root ? '/' + to : relative(`${lang}/${page}`, to)) + tail;
}

/* ---------- одна страница ---------- */
function render(site, lang, page, html) {
  const root = parse(html); if (show(root) !== html) throw Error('разбор испортил страницу ' + site + '/' + page);
  const file = page.endsWith('.html'), here = file ? '' : page, own = HOME[site] + here, where = `${site}/${page || 'index'}`;
  const say = (key, at) => translate(site, lang, key, `${where} ${at}`);
  const open = n => {
    if (!n.open) return '';
    if (n.tag === 'html') return n.open.replace(/lang="[^"]*"/, `lang="${code(lang)}"`);
    let out = n.open; const has = attrs(n.open), get = k => has.find(a => a.name === k)?.value;
    for (const a of has) {
      if (a.value === null) continue;
      let v = a.value;
      if (URLS.has(a.name)) v = move(site, lang, here, v);
      else if (SETS.has(a.name)) v = v.split(/,\s+/).map(x => x.replace(/^\S+/, u => move(site, lang, here, u))).join(', ');
      else if (a.name === 'style' && /url\(/.test(v)) v = v.replace(/url\((['"]?)([^'")]+)\1\)/g, (_, q, u) => `url(${q}${move(site, lang, here, u)}${q})`);
      else if (n.tag === 'meta' && a.name === 'content' && get('property') === 'og:locale') v = LOCALE[lang];
      else if (n.tag === 'meta' && a.name === 'content' && get('property') === 'og:url') v = move(site, lang, here, v);
      else if (WORDY.has(a.name) && CYR.test(v)) v = escAttr(say(plain(v), a.name));
      if (v !== a.value) out = out.replace(a.all, () => a.all.replace(a.value, () => v));
    }
    return out;
  };
  let big = 0;                                                      // внутри крупных слов
  const go = n => {
    const up = SHOW[site] && GLYPH[lang] && n.open && isShow(site, n);
    if (up) big++;
    const out = walk(n);
    if (big) note(site, lang, n.tag === 'script' ? '' : out.replace(/<[^>]+>/g, ''));
    if (up) big--;
    return out;
  };
  const walk = n => {
    if (n.raw !== undefined) return n.raw;
    if (n.text !== undefined) return digits(lang, n.text);
    if (n.note !== undefined) return n.keep || lang === 'ru' ? n.note : '';
    if (n.tag === 'nav' && /class="tongues/.test(n.open)) return tongues(lang, file ? null : here, n);
    if (n.tag === 'link' && /rel="alternate" hreflang=/.test(n.open)) return '';
    if (n.tag === 'script') return script(n);
    let me = open(n);
    if (lang !== 'ru' && isDate(n)) return me + esc(stamp(lang, n.open)) + n.close;
    if (lang !== 'ru' && isUnit(n)) {
      const { key, tags } = inner(n), t = (n.tag === 'title' ? s => s : glue)(esc(say(key, `<${n.tag}${/class="([^"]+)"/.exec(n.open)?.[1].replace(/^/, '.').replace(/ /g, '.') || ''}>`))), raw = n.kids.map(show).join('');
      const seen = new Set();
      const body = t.replace(/<(\/?)(\d+)(\/?)>/g, (_, shut, no, solo) => { const k = tags[no - 1]; if (!k) throw Error(`${lang}: лишний номер ${no} в «${key}»`); if (!shut) seen.add(+no); return shut ? k.close : solo && k.close ? go(k) : open(k); });
      if (seen.size !== tags.length) throw Error(`${lang}: в переводе не хватает номеров <…>: «${key}» → «${t}»`);
      const whole = lang === 'zh' && site === 'michelle' && (/^h[1-4]$/.test(n.tag) || /class="shot-name/.test(n.open)) ? split(body) : body;   // китайский заголовок переносится только между словами
      const sized = fit(site, lang, n.tag + (/class="([^"]+)"/.exec(n.open)?.[1].replace(/^| /g, '.') ?? ''), whole, raw);
      if (sized.style) me = /\sstyle="/.test(me) ? me.replace(/(\sstyle="[^"]*?);?"/, (_, a) => `${a.replace(/--one:[^;"]*;?/, '')}${/="$/.test(a.replace(/--one:[^;"]*;?/, '')) ? '' : ';'}${sized.style}"`) : me.replace(/^<[^\s/>]+/, m => `${m} style="${sized.style}"`);
      return me + raw.match(/^\s*/)[0] + sized.body + raw.match(/\s*$/)[0] + n.close;
    }
    if (isUnit(n)) { const { key, tags } = inner(n); say(key, `<${n.tag}>`); tags.forEach(open); return show(n); }
    return me + n.kids.map(go).join('') + n.close;
  };
  const script = n => {
    const body = n.kids[0]?.raw ?? '', me = open(n);
    if (/application\/ld\+json/.test(n.open)) {
      if (lang === 'ru') { data(JSON.parse(body)); return show(n); }
      return `${me}\n${JSON.stringify(data(JSON.parse(body)))}\n${n.close}`;
    }
    if (lang === 'ru') return show(n);
    const code = body.replace(/^\s*\/\/.*\n/gm, '').replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+)\2/g, (_, a, q, u) => `${a}${q}${(m => m.startsWith('.') ? m : './' + m)(move(site, lang, here, u))}${q}`);
    // словарь для скриптов кладём перед первым модулем, который ими говорит
    const entry = /type="module"/.test(n.open) && n.open.match(/src="[^"]*js\/([\w-]+)\.js"/)?.[1], heard = site === 'michelle' ? entry && spokenBy(site, entry) : entry === 'app' && spoken(site);
    const talk = heard ? `<script>WORDS=${JSON.stringify({ lang, night: night[lang], s: { ', ': night[lang].comma, '«{name}»': night[lang].quote, ...Object.fromEntries(heard.map(k => [k, translate(site, lang, k, `${site}/js`).replace(/([)’”%])(?=[가-힣])/g, '$1\u2060')])) } }).replace(/</g, '\\u003c')}</script>\n` : '';
    return talk + me + code + n.close;
  };
  // Данные для поисковиков: переводим слова, адреса страниц ведём на свой язык. Само заведение (@id и url) одно на все языки
  const data = (o, key = '', place = false) => {
    if (Array.isArray(o)) return o.map(x => data(x, key, place));
    if (o && typeof o === 'object') { const site_ = [].concat(o['@type'] || []).some(t => /WebSite|Business|BarOrPub|Cafe|LocalBusiness/.test(t)); const also = v => { const name = say(plain(o.name), 'json-ld name'); return [...new Set([...[].concat(v), o.name])].filter(x => x !== name); };   // прежнее имя остаётся рядом с переводом
      return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'alternateName' && typeof o.name === 'string' && CYR.test(o.name) ? also(v) : k === 'inLanguage' ? (o['@type'] === 'WebSite' ? ALL.map(l => code(l[0])) : code(lang)) : data(v, k, site_)])); }
    if (typeof o !== 'string' || key === 'alternateName') return o;
    if (/^https?:/.test(o)) return key === '@id' || place ? o : move(site, lang, here, o);
    return CYR.test(o) ? say(plain(o), 'json-ld ' + key).replace(/\u00a0/g, ' ') : o;
  };
  let out = go(root);
  if (!file) {
    const link = l => `<link rel="alternate" hreflang="${l === 'x' ? 'x-default' : code(l)}" href="${HOME[site]}${l === 'ru' || l === 'x' ? '' : l + '/'}${page}">`, gap = out.match(/\n?([ \t]*)<link rel="canonical"/)[1];
    out = out.replace(/(<link rel="canonical"[^>]*>)(?:\s*(?=\n))?/, (_, a) => `${a}\n${gap}${[...ALL.map(l => l[0]), 'x'].map(link).join('')}`);
  }
  const extra = cjk[site]?.[lang];
  if (extra) {
    const url = file ? `/fonts/${extra.file}` : `${'../'.repeat(1 + here.split('/').length - 1)}fonts/${extra.file}`;
    out = out.replace(/\n?<\/head>/, () => `\n<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>\n<style>@font-face{${SHOW[site].face};src:url(${url}) format("woff2");font-display:swap;unicode-range:${RANGE[lang]}}</style>\n</head>`);
  }
  if (lang !== 'ru') out = out.replace(/(<html[^>]*>)/, `$1\n<!-- Собрано из русской страницы: node sites/lang/build.mjs. Правьте ${'../'.repeat(1 + (page.match(/\//g) || []).length)}${file ? page : page + 'index.html'} и словарь sites/lang/${lang}.json -->`).replace(/\n[ \t]*(?=\n)/g, '');
  return out;
}

// Переключатель языков: в русской странице стоит пустой <nav class="tongues">, ссылки ставятся здесь. На каждой странице он ведёт на неё же
// Со страницы «не найдено», у которой адрес любой, на главные
function tongues(lang, page, n) {
  const from = lang === 'ru' ? page : `${lang}/${page}`;
  const links = ALL.map(([l, short, name]) => `<a href="${page === null ? (l === 'ru' ? '/' : `/${l}/`) : relative(from, l === 'ru' ? page : `${l}/${page}`)}" lang="${code(l)}" hreflang="${code(l)}" aria-label="${name}"${l === lang ? ` aria-current="${page === null ? 'true' : 'page'}"` : ''}>${short}</a>`).join('');
  return n.open.replace(/ aria-label="[^"]*"/, '').replace(/>$/, ` aria-label="${PICK[lang]}">`) + links + n.close;
}

/* ---------- карта сайта ---------- */
function sitemap(site, fresh) {
  const path = `${SITES}${site}/sitemap.xml`, old = read(path), was = new Map([...old.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>.*?<\/url>/g)].map(m => [m[1], m]));
  const url = (l, p) => `${HOME[site]}${l === 'ru' ? '' : l + '/'}${p}`, mine = new Set();
  const rows = PAGES[site].flatMap(p => {
    const alt = ALL.map(([l]) => `<xhtml:link rel="alternate" hreflang="${code(l)}" href="${url(l, p)}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${url('ru', p)}"/>`;
    return ['ru', ...LANGS].map(l => { const u = url(l, p); mine.add(u); return `  <url><loc>${u}</loc><lastmod>${fresh.has(`${l}/${p}`) || !was.has(u) ? today : was.get(u)[2]}</lastmod>${alt}</url>`; });
  });
  const rest = [...was.values()].filter(m => !mine.has(m[1])).map(m => '  ' + m[0]);
  put(path, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...rows, ...rest].join('\n')}\n</urlset>\n`);
}

/* ---------- llms.txt для ассистентов: раздел о других языках пишется здесь, всё над ним правят руками ---------- */
const TONGUES = '\n## На других языках';
function assistants(site) {
  const path = `${SITES}${site}/llms.txt`, clean = s => decode(s).replace(/\u2060/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
  const line = (l, p) => { const h = read(`${SITES}${site}/${l}/${p}index.html`); return `- [${clean(h.match(/<title>(.*?)<\/title>/s)[1])}](${HOME[site]}${l}/${p}): ${clean(h.match(/<meta name="description" content="([^"]*)"/)[1])}`; };
  put(path, `${read(path).split(TONGUES)[0].trimEnd()}\n${TONGUES}\n\n${ALL.filter(([l]) => l !== 'ru').map(([l, , name]) => `### ${name}\n\n${PAGES[site].map(p => line(l, p)).join('\n')}`).join('\n\n')}\n`);
}

/* ---------- запуск ---------- */
const listing = process.argv.includes('--units'), looking = process.argv.includes('--show');
let count = 0;
for (const site of Object.keys(HOME)) {
  const fresh = new Set();
  for (const page of [...PAGES[site], '404.html']) {
    const path = `${SITES}${site}/${page.endsWith('.html') ? page : page + 'index.html'}`, source = read(path);
    const ru = render(site, 'ru', page, source);
    if (!listing && !looking && put(path, ru)) { count++; fresh.add('ru/' + page); }
    if (listing) continue;
    if (looking) { for (const lang of Object.keys(GLYPH)) render(site, lang, page, ru); continue; }
    for (const lang of LANGS) if (put(`${SITES}${site}/${lang}/${page.endsWith('.html') ? page : page + 'index.html'}`, render(site, lang, page, ru))) { count++; fresh.add(`${lang}/${page}`); }
  }
  for (const k of spoken(site)) translate(site, 'ru', k, `${site}/js`);
  if (SHOW[site] && !listing) for (const lang of Object.keys(GLYPH)) for (const k of spoken(site)) { const s = translate(site, lang, k, `${site}/js`).replace(/<[^>]+>/g, ''); if (SHOW[site].heard?.test(k) ?? s.length <= 22) note(site, lang, s); }     // крупные слова в форме брони короткие, у Michelle они перечислены в heard
  if (!listing && !looking) { sitemap(site, fresh); assistants(site); }
}
if (looking) console.log(JSON.stringify(Object.fromEntries(Object.entries(shown).map(([k, v]) => [k, [...v].sort().join('')]))));
else if (listing) console.log(JSON.stringify([...units].map(([ru, u]) => ({ ru, sites: [...u.site], where: [...u.where].slice(0, 4) })), null, 1));
else {
  console.log(`Записано страниц: ${count}. Строк для перевода: ${units.size}.`);
  for (const [lang, list] of missing) console.log(`${lang}: без перевода ${list.size}, например: ${[...list.keys()].slice(0, 3).map(s => `«${s.slice(0, 60)}»`).join(', ')}`);
  for (const l of LANGS) { const extra = Object.keys(words[l]).filter(k => !units.has(k.replace(/^(olymp|40x40|soulist|michelle):/, ''))); if (extra.length) console.log(`${l}: лишние строки в словаре ${extra.length}, например: ${extra.slice(0, 3).map(s => `«${s.slice(0, 60)}»`).join(', ')}`); }
  for (const [k, set] of Object.entries(shown)) { const [site, lang] = k.split('/'), have = new Set(cjk[site]?.[lang]?.chars ?? ''), no = [...set].filter(c => !have.has(c)); if (no.length) console.log(`${lang}: в шрифте заголовков ${site} нет ${no.length} знаков (${no.slice(0, 12).join('')}…), запустите node sites/lang/cjk.mjs и соберите ещё раз`); }
  if (missing.size) process.exitCode = 1;
}
