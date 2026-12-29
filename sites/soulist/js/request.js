// Заявка: что подходит компании, сколько это стоит и какое сообщение уйдёт администратору.
// Чистые функции: вид формы здесь не описан. Все сведения о заведении лежат в venue.js.
import { venue } from './venue.js';
import { nightNow, addDays, phase, canComeNow, when, whenLine, arrival, nightWords, dow } from './night.js';
import { tr, T, pack, inRussian, forStaff, neat } from './tr.js';

export const MANY = 31;                             // последний шаг счётчика: «больше 30»
const TOGETHER = { 2: 'двое', 3: 'трое', 4: 'четверо', 5: 'пятеро', 6: 'шестеро', 7: 'семеро', 8: 'восьмеро', 9: 'девятеро', 10: 'десятеро' };
export const crowd = n => n >= MANY ? tr('больше\u00a030') : !pack() && TOGETHER[n] || String(n);

export const OCCASIONS = [
  { id: 'just', label: 'Просто попеть' },
  { id: 'birthday', label: 'День рождения' },
  { id: 'hen', label: 'Девичник' },
  { id: 'corp', label: 'Корпоратив' },
  { id: 'duo', label: 'Вдвоём' },
  { id: 'first', label: 'Поём впервые' },
];
export const WORD = { birthday: T('день рождения'), hen: T('девичник'), corp: T('корпоратив') };

// Начальное состояние: { people, date, time, occasion, place, wishes }
// time === 'now' значит «едем сейчас»; place: id места из venue.js или null («подберите»)
export const initial = ts => {
  const p = phase(ts);
  return { people: 6, date: p === 'last' ? addDays(nightNow(ts), 1) : nightNow(ts), time: canComeNow(ts) && p !== 'evening' ? 'now' : '19:00', occasion: 'just', place: null, wishes: [] };
};

export const placeById = id => venue.places.find(p => p.id === id) || null;

// Что подходит: { place, title, why, confirm }. confirm: вместимость ещё подтвердит администратор
export function suggest(s) {
  const chosen = placeById(s.place);
  const best = venue.suggest(s);
  if (!chosen) return { ...best, chosen: false };
  const small = chosen.max && s.people > chosen.max, big = chosen.min && s.people < chosen.min;
  const name = tr(chosen.name), say = { name, size: chosen.size, n: crowd(s.people), best: best.title };
  return {
    place: chosen, title: name, chosen: true, confirm: !chosen.max,
    why: small || big ? best.place ? tr('«{name}» {size}. Вас {n}: лучше подойдёт «{best}».', say) : small ? tr('«{name}» {size}. Вас {n}: нужна кабинка побольше, администратор подскажет.', say) : tr('«{name}» {size}. Вас {n}: можно взять кабинку поменьше, администратор подскажет.', say)
      : chosen.line || best.why,
    better: small || big ? best : null, small,
  };
}

// Деньги: [{ label, value }]. Чего не знаем, то спрашиваем в сообщении.
export const money = s => venue.money(s, suggest(s).place, dow(s.date));

export const lateBooking = (s, ts) => !!venue.bookingUntil && s.date === nightNow(ts) && ['late', 'after'].includes(phase(ts));

// С чего начать: 'wa' написать, 'call' позвонить, 'direct' открыть Direct
export function primary(s, ts) {
  const tonight = s.date === nightNow(ts) && canComeNow(ts);
  if (!venue.whatsapp) return tonight ? 'call' : 'direct';
  return tonight && (s.time === 'now' || lateBooking(s, ts)) ? 'call' : 'wa';
}

// С иностранной страницы уходит два одинаковых текста: на языке гостя и по-русски, для администратора
export const message = (s, ts) => forStaff ? `${letter(s, ts)}\n\n${inRussian(() => letter(s, ts))}` : letter(s, ts);
function letter(s, ts) {
  const out = [tr('Здравствуйте! Пишу с сайта.')], fit = suggest(s), hall = fit.place?.kind === 'hall', late = lateBooking(s, ts), what = WORD[s.occasion], name = fit.title;
  const n = s.people === 2 ? tr('Нас двое.') : s.people >= MANY ? tr('Нас больше\u00a030.') : tr('Нас {n}.', { n: s.people });
  if (s.time === 'now') out.push(`${n} ` + (phase(ts) === 'after' ? tr('Хотим приехать сейчас, {night}, будем примерно в\u00a0{time}.', { night: nightWords(s.date), time: arrival(ts) }) : tr('Хотим приехать сегодня, будем примерно в\u00a0{time}.', { time: arrival(ts) })));
  else out.push(`${tr('Хотим в Soulist {when}.', { when: when(s.date, s.time) })} ${n}`);
  if (what) out.push(tr('Повод: {what}.', { what: tr(what) }));
  if (hall) out.push(tr('Нужны места в\u00a0общем зале.'));
  else if (fit.small) out.push(tr('Понравилась «{name}», но\u00a0нам нужна кабинка побольше.', { name }));
  else if (fit.chosen) out.push(tr('Нужна кабинка, понравилась «{name}».', { name }));
  else if (fit.place && !fit.many) out.push(tr('Нужна кабинка, думаем про «{name}».', { name }));
  else out.push(tr('Нужна кабинка.'));
  out.push(...s.wishes.map(w => tr(w)));
  if (late) out.push(tr('Знаем, что бронь на сегодня до\u00a0{time}. Есть ли сейчас свободная кабинка или стол?', { time: venue.bookingUntil }));
  else out.push(...venue.questions(s, fit, dow(s.date)));
  return neat(out.join('\n').replace(/\u00a0/g, ' ').replace(/\u2060/g, ''));
}

// Приглашение в чат друзьям
export function invite(s, ts) {
  const now = s.time === 'now';
  const head = now ? tr('Едем петь!') : s.occasion === 'birthday' ? tr('Отмечаем день рождения') : s.occasion === 'hen' ? tr('Девичник') : s.occasion === 'corp' ? tr('Наш вечер') : s.people === 2 ? tr('Поём вдвоём') : tr('Поём');
  const where = `${venue.name}, ${tr(venue.address)}${venue.addressWas ? ` (${tr(venue.addressWas)})` : ''}.`.replace(/\.\.$/, '.');
  return neat([now ? `${head} ${where}` : `${head}: ${whenLine(s.date, s.time)}.\n${where}`, tr(venue.entry), tr(venue.late), now ? '' : tr('Бронь подтвердят, напишу.')]
    .filter(Boolean).join('\n').replace(/\u00a0/g, ' ').replace(/\u2060/g, ''));
}

export const waLink = text => venue.whatsapp ? `https://wa.me/${venue.whatsapp}?text=${encodeURIComponent(text)}` : null;
export const shareLink = text => `https://wa.me/?text=${encodeURIComponent(text)}`;

// Копирование без разрешений: работает и во встроенных браузерах. Обещает true, только если текст правда в буфере.
// Поле кладётся в открытое окно: всё, что снаружи, браузер в это время не даёт выделить.
export function copy(text) {
  const t = document.createElement('textarea'), back = document.activeElement;
  let put = false, ok = false;
  const fill = e => { if (!e.clipboardData) return; e.clipboardData.setData('text/plain', text); e.preventDefault(); put = true; };
  t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  (document.querySelector('dialog[open]') || document.body).append(t);
  t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, text.length);
  const ready = document.activeElement === t;
  document.addEventListener('copy', fill, true);
  try { ok = document.execCommand('copy') && (put || ready); } catch { ok = false; }
  document.removeEventListener('copy', fill, true);
  t.remove(); back?.focus?.({ preventScroll: true });
  if (ok) return Promise.resolve(true);
  try { return navigator.clipboard.writeText(text).then(() => true, () => false); } catch { return Promise.resolve(false); }
}
