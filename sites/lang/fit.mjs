// Крупные слова набраны во всю ширину экрана. В другом языке слова другой длины: здесь считается, во сколько раз изменить кегль.
// Результат уходит в style заголовка: --fit для телефона, --fit1 там, где на широком экране строка одна или другой ширины.
// Ширина букв в metrics.json, в долях кегля. Правила: line (по самой длинной строке), one (вся фраза в одну строку), word (самое длинное слово помещается при ширине в столько кеглей), wrap (не выше русского заголовка при ширине W кеглей).
import { readFileSync } from 'node:fs';
const M = JSON.parse(readFileSync(new URL('./metrics.json', import.meta.url), 'utf8'));
const HAN = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/, HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/, NB = '\u00a0', ZW = '\u200b';
const TOP = { zh: .96, ko: .96 };                                  // иероглиф выше буквы, поэтому его не увеличиваем

const text = h => h.replace(/<span class="(?:sr|vh)">.*?<\/span>/g, '').replace(/<wbr>/g, ZW).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, NB).replace(/&NoBreak;/g, '').replace(/&amp;/g, '&').trim();
const rows = h => { h = h.replace(/<span class="(?:sr|vh)">.*?<\/span>/g, ''); const by = /<br>/.test(h) ? h.split(/<br>/) : /<b>/.test(h) ? h.match(/<b>.*?<\/b>/g) : /<span[ >]/.test(h) ? h.match(/<span[ >].*?<\/span>(?!<\/span>)/g) : [h]; return by.map(text).filter(Boolean); };
const ruler = (lang, { font, upper, ls = 0 }) => s => [...(upper ? s.toLocaleUpperCase(lang) : s)].reduce((w, c) => c === ZW ? w : w + (M[font][c === NB ? ' ' : c] ?? (HAN.test(c) ? 1 : HANGUL.test(c) ? .92 : c === ' ' ? .25 : .62)) + ls, 0);
const pieces = (s, lang) => s.split(' ').flatMap(w => lang === 'zh' ? (w.includes(ZW) ? w.split(ZW) : w.match(/[\u2e80-\u9fff][，。！？、：；）”]*|[^\u2e80-\u9fff]+/g) || []).map((p, i) => [p, i > 0]) : [[w, false]]);
function height(list, W, size, lang) {                              // сколько строк займёт заголовок
  let n = 0;
  for (const s of list) { let x = 0; n++; for (const [p, tight] of pieces(s, lang)) { const w = size(p), gap = x && !tight ? size(' ') : 0; if (w > W) return Infinity; if (x + gap + w > W) { n++; x = w; } else x += gap + w; } }
  return n;
}

const F = { olymp: { font: 'flare', upper: true }, '40x40': { font: 'jost', ls: -.024 }, soulist: { font: 'solist', ls: -.02 }, michelle: { font: 'marmelad' } };
export const FIT = {
  olymp: [
    [/^h1\.word$/, { one: 'fit', max: 1.08 }],
    [/^p\.(past|cry|seven)$/, { line: 'fit', one: 'fit1' }],
    [/^p\.hero__cry$/, { upper: false, wrap: [7.1, 5] }],
    [/^button$/, { n: true }],
    [/^h3$/, { when: /^<span>[^<]+<\/span>$/, line: 'fit' }],
    [/^h3$/, { upper: false, wrap: [8.4] }],
    [/^h2\.title$/, { upper: false, wrap: [7.4] }],
    [/^p\.deposit__big$/, { upper: false, wrap: [11.8] }],
    [/^h2$/, { when: /class="stoa"/, line: 'fit' }],
    [/^(h2|p)\.fin__[ab]$/, { line: 'fit', one: 'fit1' }],
    [/^h1$/, { when: /^<span>/, line: 'fit', one: 'fit1' }],
    [/^h1$/, { word: [8.1] }],
  ],
  '40x40': [
    [/^h1$/, { when: /<span>/, ls: -.034, line: 'fit', one: 'fit1' }],
    [/^h1$/, { word: [7.3] }],
    [/^h2$/, { when: /^До&nbsp;вечера$/, ls: -.036, one: 'fit' }],
    [/^h2$/, { wrap: [7, 7.2] }],
    [/^p\.big$/, { wrap: [6.9], one: 'fit1' }],
    [/^p\.more$/, { wrap: [7.6, 7] }],
    [/^h3$/, { wrap: [6.7] }],
  ],
  soulist: [
    [/^h1$/, { when: /^<span>/, line: 'fit' }],
    [/^h1$/, { word: [6.6] }],
    [/^(h2|p)\.line\.l[12]$|^h2\.big\.(who|yours)$|^p\.(you|yours)$|^a\.encore$/, { line: 'fit' }],
    [/^p\.line\.l3$/, { wrap: [4.1] }],
    [/^p\.line\.l4$/, { wrap: [8.4] }],
    [/^h2\.big\.half$/, { wrap: [6.5] }],
    [/^h2$/, { when: /^Служебный вход$/, wrap: [6.6] }],
  ],
  michelle: [
    [/^h1$/, { when: /<span>/, ls: -.022, line: 'fit' }],
    [/^h1$/, { when: /^Завтраки/, wrap: [5.1] }],
    [/^h1$/, { when: /^Меню$/, wrap: [4.5] }],
    [/^h1$/, { wrap: [6.1] }],
    [/^a\.ray$/, { one: 'fit', max: 1 }],
    [/^h2$/, { when: /^Коротко$/, one: 'fit', max: 1 }],
    [/^h2$/, { when: /^Соберите сво/, wrap: [10.9, 11.7] }],
    [/^h2$/, { when: /^(Завтраки|Салаты и&nbsp;закуски|Поке|Супы|Паста|Пицца|Бургеры и&nbsp;сэндвичи|Горячее|Детское меню|Кофе|Чай|Лимонады и&nbsp;смузи)$/, wrap: [6.3, 5.1] }],
    [/^h2$/, { when: /^(Ещё|По&nbsp;дороге|Собрать|Всей|Проспали|Завтрак)/, wrap: [5.3] }],
    [/^h2$/, { wrap: [7.2] }],
  ],
};

const round = x => String(Math.round(x * 1000) / 1000).replace(/^0/, '');
// name: «h2.title», body: перевод с разметкой, raw: русский текст с разметкой. Возвращает { style, body }
export function fit(site, lang, name, body, raw) {
  const found = FIT[site].find(([re, r]) => re.test(name) && (!r.when || r.when.test(raw.trim())));
  if (!found) return { body };
  const rule = { ...F[site], ...found[1] }, ru = ruler('ru', rule), my = ruler(lang, lang === 'zh' || lang === 'ko' ? { ...rule, ls: 0 } : rule), top = (HAN.test(text(body)) || HANGUL.test(text(body)) ? TOP[lang] : 0) || rule.max || 1.12, out = {}, set = (k, v) => { if (Math.abs(v - 1) > .004) out[k] = round(v); };
  const A = rows(raw), B = rows(body), widest = (list, w) => Math.max(...list.map(w));
  if (rule.n) {                                                     // у «Олимпа» каждое слово само задаёт свой кегль: --n это его ширина
    if (!/--n:/.test(raw)) return { body };
    const cjk = lang === 'zh' || lang === 'ko', low = cjk ? 3.7 : 2.9, n = B.map(s => Math.max(low, my(s) + .02)); let i = 0;
    const one = Math.max(cjk ? 6.6 : 5.4, B.reduce((s, r) => s + my(r), 0) + (B.length > 1 ? .4 : .02));
    return { body: body.replace(/--n:[\d.]+/g, () => `--n:${round(n[i++])}`), style: `--one:${round(one)}` };
  }
  if (rule.line) set(rule.line, Math.min(top, widest(A, ru) / widest(B, my)));
  if (rule.one) set(rule.one, Math.min(top, ru(A.join(' ')) / my(B.join(lang === 'zh' ? '' : ' '))));
  if (rule.word) set('fit', Math.min(1, rule.word[0] / Math.max(...pieces(text(body.replace(/<span>.*?<\/span>/g, '')), lang).map(([p]) => my(p)))));   // самое длинное слово не рвётся
  if (rule.wrap) rule.wrap.forEach((W, i) => {
    const limit = height(A, W, ru, 'ru'); let k = Math.min(1, top);
    while (k > .5 && height(B, W / k, my, lang) * k > (limit === Infinity ? 9 : limit) + .02) k -= .01;
    set(i ? 'fit1' : 'fit', k); if (!i && rule.wrap.length === 1 && !rule.one) set('fit1', k);
  });
  return { body, style: Object.entries(out).map(([k, v]) => `--${k}:${v}`).join(';') };
}
