// Шрифт китайских и корейских заголовков: берёт у Google Fonts только те знаки, которые есть в крупных словах, и кладёт файл на сайт.
//   node sites/lang/cjk.mjs && node sites/lang/build.mjs
// Остальной текст набран системным шрифтом телефона. Noto Sans, Noto Serif, ZCOOL XiaoWei и Gowun Dodum: лицензия OFL, она лежит рядом со шрифтами (OFL.txt).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('./', import.meta.url)), LIST = HERE + 'cjk.json';
const FAMILY = { 'olymp/zh': 'Noto Sans SC', 'olymp/ko': 'Noto Sans KR', 'soulist/zh': 'Noto Serif SC', 'soulist/ko': 'Noto Serif KR', 'michelle/zh': 'ZCOOL XiaoWei', 'michelle/ko': 'Gowun Dodum' };
const WEIGHT = { michelle: 400 };                                  // у остальных жирный, 900
const get = (url, ...more) => execFileSync('curl', ['-sSf', '--max-time', '40', '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', ...more, url], { maxBuffer: 1 << 26 });

const shown = JSON.parse(execFileSync('node', [HERE + 'build.mjs', '--show'], { maxBuffer: 1 << 26 })), old = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {}, out = {};
for (const [key, family] of Object.entries(FAMILY)) {
  const [site, lang] = key.split('/'), chars = shown[key], was = old[site]?.[lang], dir = `${HERE}../${site}/fonts/`;
  if (was?.chars === chars && existsSync(dir + was.file)) { (out[site] ??= {})[lang] = was; console.log(key, 'без изменений'); continue; }
  const css = String(get(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@${WEIGHT[site] || 900}&text=${encodeURIComponent(chars)}`));
  const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
  if (urls.length !== 1) throw Error(`${key}: ждали один файл, пришло ${urls.length}`);
  const font = get(urls[0]), file = `${lang}-${createHash('sha256').update(font).digest('hex').slice(0, 8)}.woff2`;
  if (String(font.subarray(0, 4)) !== 'wOF2') throw Error(`${key}: это не woff2`);
  writeFileSync(dir + file, font);
  if (was && was.file !== file && existsSync(dir + was.file)) unlinkSync(dir + was.file);
  (out[site] ??= {})[lang] = { file, family, chars };
  console.log(key, file, `${chars.length} знаков, ${(font.length / 1024).toFixed(1)} КБ`);
}
writeFileSync(LIST, JSON.stringify(out, null, 1) + '\n');
