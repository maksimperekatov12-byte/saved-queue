// Меню из art/menu.txt: разделы, блюда, цены. Берут menu.mjs и pages.mjs.
import { read, som } from './shell.mjs';

export const parts = []; export let month = '';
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
  part.subs.at(-1).items.push({ id, name, price: price.split('/'), size, what: rest[0] ? rest[0][0].toUpperCase() + rest[0].slice(1) : '', bare: rest[1] === 'без фото' });
}
export const all = parts.flatMap(p => p.subs.flatMap(s => s.items));

const byId = new Map(all.map(i => [i.id, i]));
export const dish = id => { const d = byId.get(String(id)); if (!d) throw new Error(`Нет блюда ${id} в art/menu.txt`); return d; };
// цена блюда словами: 1&nbsp;995
export const cost = id => som(dish(id).price[0]);
// от и до по подразделу или разделу
export const range = (part, sub) => { const p = parts.find(p => p.id === part), v = p.subs.filter(s => !sub || s.name === sub).flatMap(s => s.items.map(i => +i.price[0])); if (!v.length) throw new Error(`Нет раздела ${part} ${sub}`); const a = Math.min(...v), b = Math.max(...v); return a === b ? som(a) : `${som(a)}–${som(b)}`; };
