// Стена: выбирает живую трибуну или запасную, следит за размером, плавностью и покоем.
import { onFrame, onResize, view, reduce, wake } from './core.js';
import { createPlain, textPicture } from './plain.js';

const g = window.grid;
let canvas = document.querySelector('.wall'), crowd = null, pics = null, said = null, lean = 0, covered = false, real = 0, dead = 0;
const cache = new Map(), jobs = new Set();

export const ready = (async () => {
  if (reduce) return;
  const [c, p] = await Promise.allSettled([import('./crowd.js'), import('./pictures.js')]);
  if (p.status === 'fulfilled') pics = p.value;
  if (c.status === 'fulfilled') try {
    const made = c.value.createCrowd(canvas);
    made?.size(g.w, g.lvh, view.dpr, g.box);
    if (await made?.ready) crowd = made;
  } catch { crowd = null; }
  if (!crowd) await spare();
  onResize(size);
  onFrame(frame);
})();
export const loadPictures = async () => { if (!pics) try { pics = await import('./pictures.js'); } catch { pics = null; } return pics; };
export const people = () => !!crowd?.cheer;                 // есть ли за карточками люди

// Живой трибуны нет или телефон отобрал у неё видеопамять: дальше ту же картинку держит запасная.
// На холсте, где уже был WebGL, обычный контекст не создать, поэтому берём новый.
async function spare() {
  const n = canvas.cloneNode(); canvas.replaceWith(n); canvas = n; crowd = null;
  await document.fonts?.load('900 40px "Sofia Plakat"', '40').catch(() => {});
  crowd = createPlain(n);
  if (crowd && said) { size(); crowd.set(...said); }
}

function size() {
  g.update();
  crowd?.size(g.w, g.lvh, view.dpr, g.box);
}

export function pic(name) {
  if (!name) return null;
  if (cache.has(name)) return cache.get(name);
  let r = null;
  try { r = pics ? pics.picture(name) : textPicture({ late: '23:00', age: '21+', cake: 'УРА', toi: 'ТОЙ', friday: 'ПТ' }[name] || '40×40', name === 'late' ? 'sun' : 'ink'); } catch { r = null; }
  cache.set(name, r); return r;
}
export function plate(text) { try { return pics ? pics.nameplate(text) : textPicture(text, 'ultra'); } catch { return textPicture(text, 'ultra'); } }

export const show = (p, o) => { said = [p, o]; crowd?.show(p, o); };
export const set = (p, o) => { said = [p, o]; crowd?.set(p, o); };
// Зал: если людей показать нечем, остаётся рисунок
export const cheer = (p, o) => { said = [p, o]; crowd?.cheer ? crowd.cheer(o) : crowd?.show(p, o); };
export const open = (p, o) => { said = [p, o]; crowd?.open ? crowd.open(p, o) : crowd?.show(p, o); };
export function touch(x, y) { if (!covered) crowd?.touch(x, y); }
export function tap(x, y) { if (!covered) crowd?.tap?.(x, y); }
export const aim = area => crowd?.aim?.(area);
export function cover(v) { covered = v; }
export function tilt(v) { lean = v; }

// Сделать, когда на трибуне пройдёт столько секунд: если телефон запнулся, слова не обгонят волну
export function after(sec, fn) { jobs.add({ at: (crowd?.time ?? real) + sec, limit: real + sec * 2 + .5, fn }); }

// Трибуна сама не рисует, когда ничего не движется
function frame(t, dt) {
  if (document.hidden || !crowd) return;
  real += dt;
  if (crowd.hurry) wake(150);                                  // волне нужны все кадры, дыханию в покое хватит половины
  if (!covered) try { crowd.draw({ t, dt, lean, rest: view.rest || view.capped }); } catch (e) { if (!('alive' in crowd)) throw e; dead = 9; }
  dead = dead < 9 && crowd.alive !== false ? 0 : dead + dt;
  for (const j of jobs) if ((crowd.time ?? real) >= j.at || real > j.limit) { jobs.delete(j); j.fn(); }
  if (dead > 1.6) { dead = 0; spare(); }                       // полторы секунды ждём, вдруг видеопамять вернут
}
