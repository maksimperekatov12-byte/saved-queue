// Действующее меню живёт на menu.soulist.kg: там его правит заведение. Здесь оно читается и приводится к виду этой страницы.
import { FIX, KEEP, NAMES } from './words.js';

export const HOME = 'https://menu.soulist.kg';
export const PARTS = ['kitchen', 'bar', 'crazy', 'services'];
const KEYS = { ru: 'ru', ky: 'kg', en: 'en' };

// Из ответа каждой части нужен только раздел с блюдами: тогда отпечаток меняется вместе с меню, а не вместе с кодом того сайта
export const pack = texts => PARTS.map((id, n) => {
  const t = texts[n], a = t.indexOf(`"section":{"id":"${id}"`), b = t.indexOf(',"navSections":', a);
  if (a < 0) throw new Error('нет раздела ' + id);
  return t.slice(a, b < 0 ? undefined : b);
}).join('\n');
export const stamp = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

// Next.js отдаёт данные строкой с разметкой React. Нужен один объект: "section":{…}
export function readSection(flight, id) {
  const at = flight.indexOf(`"section":{"id":"${id}"`); if (at < 0) throw new Error('нет раздела ' + id);
  const from = at + 10; let i = from, depth = 0;
  for (; i < flight.length; i++) {
    const c = flight.charCodeAt(i);
    if (c === 34) { for (i++; flight.charCodeAt(i) !== 34; i++) if (flight.charCodeAt(i) === 92) i++; }
    else if (c === 123 || c === 91) depth++;
    else if ((c === 125 || c === 93) && !--depth) break;
  }
  const s = JSON.parse(flight.slice(from, i + 1));
  if (!Array.isArray(s.categories) || !s.categories.length) throw new Error('пустой раздел ' + id);
  return s;
}

/* ---------- буквы: в источнике половина текста заглавными ---------- */
const up = s => s.charAt(0).toUpperCase() + s.slice(1);
const cyr = /[а-яёңөү]/i;
const caps = w => (w.match(/\p{Lu}/gu) || []).length;
const title = w => w.split(/([-/])/).map(p => up(p.toLowerCase())).join('');
const SMALL = /^(a|an|the|and|or|of|in|on|with|to|for|by|from|at|de|du|la|le)$/i;

function calm(text, latin) {
  const letters = (text.match(/\p{L}/gu) || []).length, loud = caps(text) > letters * .55;
  const out = text.replace(/[\p{L}][\p{L}\p{M}’'&.-]*/gu, (w, at) => {
    const low = w.toLowerCase(), bare = low.replace(/[.,]+$/, '');
    if (KEEP[bare]) return KEEP[bare] + w.slice(bare.length);
    if (latin && at && SMALL.test(w)) return low;
    if (!cyr.test(w)) return latin === 'title' || (caps(w) > 1 && caps(w) >= w.length * .6) || (latin === 'names' && w === low) ? title(w) : w;
    return loud || caps(w) > 1 ? low : w;
  });
  return out.replace(/(^|[.!?]\s+|\n\s*)([«"“(]*)(\p{Ll})/gu, (m, a, q, c) => a + q + c.toUpperCase())
    .replace(/[а-яёңөү]+/giu, w => NAMES[w.toLowerCase()] && w === w.toLowerCase() ? up(w) : w);
}

const spaces = s => String(s ?? '').replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
export function say(text, lang, latin) {
  const raw = spaces(text); if (!raw) return '';
  return FIX[lang][raw] ?? FIX.all[raw] ?? calm(raw, latin).replace(/(\d)\.(\d)/g, lang === 'en' ? '$1.$2' : '$1,$2').replace(/\s+([,.;:!?])/g, '$1');
}
// У одной фразы точка в конце не нужна, у нескольких нужна
const line = s => { const t = s.replace(/[.\s]+$/, ''); return !t ? '' : /[!?]$/.test(t) ? t : /[.!?]\s/.test(t) ? t + '.' : t; };

/* ---------- вес и цена ---------- */
const UNIT = { г: 'g', гр: 'g', л: 'L', мл: 'ml', кг: 'kg' };
function size(raw, lang) {
  const m = spaces(raw).replace(/\.$/, '').match(/^([\d.,]+)\s*(\p{L}+)$/u); if (!m) return spaces(raw);
  const u = m[2].toLowerCase(); if (u === 'мл' && +m[1] >= 1000 && +m[1] % 1000 === 0) return size(m[1] / 1000 + ' л', lang); // 1000 мл рядом с ценой читается как вторая цена
  const n = m[1].replace(/[.,]/, lang === 'en' ? '.' : ',').replace(/^(\d{4,})$/, x => group(+x, lang));
  return `${n}\u00a0${lang === 'en' ? UNIT[u] || u : u === 'гр' ? 'г' : u}`;
}
// 1 020 сом, 1,020 som
export const group = (n, lang) => String(n).replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : '\u00a0');
const number = s => +s.replace(/[.\s\u00a0](?=\d{3}(\D|$))/g, '').replace(',', '.');
export function money(raw) {
  const t = spaces(raw).toLowerCase().replace(/(\d),(?=\d{3}(?!\d))/g, '$1'); if (!t) return null;
  if (/(?:\/|за)\s*\d*\s*(?:кг|гр?|мл|л|шт)(?!\p{L})/u.test(t)) return { text: spaces(raw) }; // «450 с./100 г» показываем как написано
  const list = t.match(/\d[\d.\s\u00a0]*/g); if (!list) return { text: spaces(raw) };
  const per = /час/.test(t) ? 'hour' : /песн/.test(t) ? 'song' : null, main = per ? list.slice(0, 1) : list;
  return { list: main.map(x => number(x.trim().replace(/\.$/, ''))), from: /^от\b|^от\s/.test(t), per };
}

// Длинный текст с пунктами «• …» по порядку: абзацы и списки
export function blocks(text) {
  const out = [];
  for (const row of text.split('\n').map(s => s.trim()).filter(Boolean)) {
    const item = row.match(/^[•*-]\s*(.+)$/), last = out[out.length - 1];
    if (!item) out.push({ p: row }); else if (last?.ul) last.ul.push(item[1]); else out.push({ ul: [item[1]] });
  }
  return out;
}

/* ---------- блюдо, раздел, меню ---------- */
function dish(d, lang, latin, group) {
  // Правка по номеру позиции действует, пока у позиции прежнее русское имя
  const k = KEYS[lang], mend = FIX[lang][`${group}/${d.id}`], own = mend && mend.was === spaces(d.name?.ru) ? mend : {}, name0 = spaces(d.name?.[k]) || spaces(d.name?.ru), sizes = spaces(d.weight).split(/\s*\/\s*/).filter(Boolean).map(x => size(x, lang)), cost = money(d.price) || { list: [] };
  const paired = sizes.length > 1 && cost.list?.length === sizes.length, raw = spaces(d.desc?.[k]) || spaces(d.desc?.ru);
  // В скобках после имени: сладость вина или пометка кабинки AST
  const m = name0.match(/^(.*?)\s*\(([^()]*)\)\s*$/), sort = !m ? '' : m[2] === 'AST' ? m[2] : /сух|слад|полу|dry|sweet|кургак|таттуу|ширин/i.test(m[2]) ? say(m[2], lang).toLowerCase() : '';
  return {
    id: d.id, name: own.name || say(sort ? m[1] : name0, lang, latin), sort: own.sort || sort, text: line(own.text || say(raw, lang)), fresh: !!d.isNew, pic: d.image || '',
    size: paired ? '' : sizes.join(' / '), cost: paired ? cost.list.map((n, i) => ({ size: sizes[i], n })) : (cost.list || []).map(n => ({ n })), from: !!cost.from, per: cost.per || null, other: cost.text || '',
  };
}
export function build(sections, lang) {
  const k = KEYS[lang], t = (o, latin) => say(o?.[k] || o?.ru, lang, latin);
  // В баре под напитком подписаны страна или вид. Если они повторяются, это подзаголовок, а не описание
  const kinds = (g, id) => { const said = g.items.map(i => i.text).filter(Boolean); if (id !== 'bar' || g.look !== 'list' || new Set(said).size === said.length || said.some(x => /\d/.test(x))) return g; let last = ''; g.items.forEach(i => { last = i.kind = i.text || last; i.text = ''; }); return g; };
  return PARTS.filter(id => sections[id]).map(id => {
    const s = sections[id], latin = id === 'kitchen' ? 'names' : 'title';
    return {
      id, title: t(s.title), hero: s.hero ? { pic: s.hero.image || '', head: t(s.hero.headline), text: line(t(s.hero.intro)), tag: t(s.hero.tagline) } : null, note: t(s.note).replace(/\s*@soulist_bishkek\s*$/i, ''),
      groups: s.categories.map(c => ({ id: c.id, title: t(c.title), look: c.layout || s.layout || '', pic: c.image || '', intro: t(c.intro), outro: t(c.outro), note: t(c.note), items: (c.dishes || []).map(d => dish(d, lang, latin, c.id)) })).filter(c => c.items.length || (id === 'kitchen' && c.intro)).map(g => kinds(g, id)),
    };
  });
}
