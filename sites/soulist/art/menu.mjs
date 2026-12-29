// Пересобрать страницы меню из действующего меню menu.soulist.kg: node art/menu.mjs
// Пишет menu/index.html, menu/ky/index.html, menu/en/index.html. Папка art на сайт не попадает.
// Между сборками страница сама сверяет цены (functions/menu/live.js), поэтому пересобирать нужно, только когда меню сильно поменялось или правите вид страницы.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { HOME, PARTS, build, pack, readSection, stamp } from '../js/menu/source.js';
import { page } from '../js/menu/page.js';
import { PICS } from '../js/menu/pics.js';

const site = new URL('../', import.meta.url), saved = process.argv[2]; // необязательная папка с ответами rsc-*.txt вместо сети
const texts = await Promise.all(PARTS.map(async id => {
  if (saved) return readFile(`${saved}/rsc-${id}.txt`, 'utf8');
  const r = await fetch(`${HOME}/${id}`, { headers: { RSC: '1' } });
  if (!r.ok) throw new Error(`${id}: ${r.status}`);
  return r.text();
}));
const text = pack(texts), v = await stamp(text), date = new Date().toLocaleDateString('sv', { timeZone: 'Asia/Bishkek' });
const sections = Object.fromEntries(PARTS.map(id => [id, readSection(text, id)]));

for (const lang of ['ru', 'ky', 'en']) {
  await import(`../js/menu/words-${lang}.js`);
  const parts = build(sections, lang), dir = new URL(lang === 'ru' ? 'menu/' : `menu/${lang}/`, site), html = page(parts, PICS, { lang, date, v });
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('index.html', dir), html);
  const all = parts.flatMap(p => p.groups.flatMap(g => g.items)), bare = all.filter(i => i.pic && !PICS[i.pic]);
  console.log(`${lang}: ${all.length} позиций, ${Math.round(html.length / 1024)} КБ${bare.length ? `, без сжатого снимка: ${bare.map(i => i.name).join(', ')}` : ''}`);
}
console.log('отпечаток', v, 'дата', date);
