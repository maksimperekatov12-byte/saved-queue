// Заявка: стол, торт или детский праздник. Чистые функции: что написать администратору и сколько это примерно стоит.
import { venue } from './venue.js';
import { today, addDays, minutes, when, som, plural, openAt } from './hours.js';
import { tr, T, inRussian, forStaff, neat, lang, pack } from './tr.js';

export const MODES = [{ id: 'table', label: T('Стол') }, { id: 'cake', label: T('Торт') }, { id: 'kids', label: T('Детям') }];
export const PARTY = [{ id: 'class', label: T('Мастер-класс') }, { id: 'birthday', label: T('День рождения') }];
export const WISHES = [
  { id: 'chair', label: T('Детский стульчик'), text: T('Нужен детский стульчик.') },
  { id: 'window', label: T('Стол у\u00a0окна'), text: T('Если можно, стол у\u00a0окна.') },
  { id: 'birthday', label: T('Отмечаем день рождения'), text: T('Отмечаем день рождения.') },
  { id: 'diet', label: T('Есть аллергия'), text: T('Есть аллергия, расскажем подробнее.') },
  { id: 'cakeown', label: T('Нужен и\u00a0торт'), text: T('Хотим заказать и\u00a0торт.') },
];
export const branch = id => venue.branches.find(b => b.id === id) || venue.branches[0];
const pad = n => String(n).padStart(2, '0'), clockOf = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);

// Начальное состояние: ближайшее разумное время
export function initial(ts) {
  const m = minutes(ts), day = m >= 420 && m < 1200, next = Math.ceil((m + 45) / 30) * 30;
  return { mode: 'table', branch: 'tok', date: day || m < 420 ? today(ts) : addDays(today(ts), 1), time: day ? clockOf(next) : '10:00', people: 2, kids: 4, party: 'class', cake: null, kg: 1.5, note: '', wishes: [], breakfast: null };
}
// Можно ли прийти в это время: место открыто и час ещё не прошёл
export const canCome = (s, ts, m) => openAt(branch(s.branch), m) && (s.date !== today(ts) || m >= minutes(ts) + 10);

// Продукты в строку: «яйца пашот, малосольная сёмга, авокадо»
export const foods = list => list.map(x => { const n = tr(x); return n[0].toLocaleLowerCase(lang) + n.slice(1); }).join(tr(', '));
export const cakePrice = s => som(venue.cakes.perKg * s.kg);
export const kilos = kg => String(kg).replace('.', pack() && /en|zh|ko/.test(lang) ? '.' : ',');

// С иностранной страницы уходит два одинаковых текста: на языке гостя и по-русски, для администратора
export const message = s => forStaff ? `${letter(s)}\n\n${inRussian(() => letter(s))}` : letter(s);
function letter(s) {
  const out = [tr('Здравствуйте! Пишу с сайта Michelle.')], b = branch(s.branch), at = { when: when(s.date, s.time), place: tr(b.full) };
  if (s.mode === 'cake') {
    out.push(s.cake ? tr('Хочу заказать торт «{cake}», примерно {kg}\u00a0кг.', { cake: tr(s.cake), kg: kilos(s.kg) }) : tr('Хочу заказать торт, примерно {kg}\u00a0кг. Начинку помогите выбрать.', { kg: kilos(s.kg) }));
    out.push(tr('Нужен {when}. Заберу здесь: {place}.', at));
    if (s.note) out.push(tr('Пожелание: {note}', { note: s.note }));
    out.push(tr('Успеете к этому дню? Сколько он будет стоить?'));
  } else if (s.mode === 'kids') {
    out.push(s.party === 'class' ? tr('Хотим на детский мастер-класс.') : tr('Хотим отметить детский день рождения.'));
    out.push(tr(plural(s.kids, 'Будет {n} ребёнок.', 'Будет {n} ребёнка.', 'Будет {n} детей.'), { n: s.kids }) + ' ' + tr('Удобно {when}. Место: {place}.', at));
    if (s.note) out.push(tr('Пожелание: {note}', { note: s.note }));
    out.push(s.party === 'class' ? tr('Когда ближайший, с какого возраста и сколько стоит?') : tr('Что можно устроить и сколько это стоит?'));
  } else {
    const n = s.people, who = n === 1 ? tr('Гость один.') : n === 2 ? tr('Нас двое.') : n >= 30 ? tr('Нас 30 или больше.') : tr('Нас {n}.', { n });
    out.push((n === 1 ? tr('Хочу забронировать стол {when}.', at) : tr('Хотим забронировать стол {when}.', at)) + ' ' + who);
    out.push(tr('Место: {place}.', at));
    if (s.breakfast) out.push(tr('Завтрак из конструктора: {list}, примерно {sum}.', { list: foods(s.breakfast.list), sum: som(s.breakfast.sum) }));
    out.push(...s.wishes.map(id => WISHES.find(w => w.id === id)).filter(Boolean).map(w => tr(w.text)));
    if (s.note) out.push(tr('Пожелание: {note}', { note: s.note }));
    out.push(tr('Есть ли место?'));
  }
  return neat(out.join('\n').replace(/\u00a0/g, ' ').replace(/\u2060/g, ''));
}

export const waLink = text => `https://wa.me/${venue.whatsapp}?text=${encodeURIComponent(text)}`;

// Копирование без разрешений: работает и во встроенных браузерах
export function copy(text) {
  const t = document.createElement('textarea');
  t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  // Поле должно лежать внутри открытого окна, иначе браузер не даст его выделить
  const back = document.activeElement; (document.querySelector('dialog[open]') || document.body).append(t); t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = t.selectionEnd > 0 && document.execCommand('copy'); } catch { ok = false; }
  t.remove(); back?.focus?.({ preventScroll: true });
  if (!ok) try { navigator.clipboard.writeText(text).catch(() => {}); ok = true; } catch { /* остаётся выделить текст вручную */ }
  return ok;
}
