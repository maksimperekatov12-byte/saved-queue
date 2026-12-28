// Заявка: что подходит компании, сколько это стоит и какое сообщение уйдёт администратору.
// Чистые функции: вид формы здесь не описан. Все сведения о заведении лежат в venue.js.
import { venue } from './venue.js';
import { nightNow, addDays, phase, canComeNow, when, arrival, nightWords, dow } from './night.js';

export const MANY = 31;                             // последний шаг счётчика: «больше 30»
const TOGETHER = { 2: 'двое', 3: 'трое', 4: 'четверо', 5: 'пятеро', 6: 'шестеро', 7: 'семеро', 8: 'восьмеро', 9: 'девятеро', 10: 'десятеро' };
export const crowd = n => n >= MANY ? 'больше\u00a030' : TOGETHER[n] || String(n);

export const OCCASIONS = [
  { id: 'just', label: 'Просто попеть' },
  { id: 'birthday', label: 'День рождения' },
  { id: 'hen', label: 'Девичник' },
  { id: 'corp', label: 'Корпоратив' },
  { id: 'duo', label: 'Вдвоём' },
  { id: 'first', label: 'Поём впервые' },
];
const WORD = { birthday: 'день рождения', hen: 'девичник', corp: 'корпоратив' };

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
  return {
    place: chosen, title: chosen.name, chosen: true, confirm: !chosen.max,
    why: small || big ? `«${chosen.name}» ${chosen.size}. Вас ${crowd(s.people)}: ` + (best.place ? `лучше подойдёт «${best.title}».` : small ? 'нужна кабинка побольше, администратор подскажет.' : 'можно взять кабинку поменьше, администратор подскажет.')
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

export function message(s, ts) {
  const out = ['Здравствуйте! Пишу с сайта.'], fit = suggest(s), hall = fit.place?.kind === 'hall', late = lateBooking(s, ts);
  const n = s.people === 2 ? 'двое' : s.people >= MANY ? 'больше\u00a030' : s.people;
  if (s.time === 'now') out.push(`Нас ${n}, хотим приехать ${phase(ts) === 'after' ? 'сейчас, ' + nightWords(s.date) : 'сегодня'}, будем примерно в\u00a0${arrival(ts)}.`);
  else out.push(`Хотим ${venue.toName} ${when(s.date, s.time)}. Нас ${n}.`);
  if (WORD[s.occasion]) out.push(`Повод: ${WORD[s.occasion]}.`);
  if (hall) out.push('Нужны места в\u00a0общем зале.');
  else if (fit.small) out.push(`Понравилась «${fit.title}», но\u00a0нам нужна кабинка побольше.`);
  else if (fit.chosen) out.push(`Нужна кабинка, понравилась «${fit.title}».`);
  else if (fit.place && !fit.many) out.push(`Нужна кабинка, думаем про «${fit.title}».`);
  else out.push('Нужна кабинка.');
  out.push(...s.wishes);
  if (late) out.push(`Знаем, что бронь на сегодня до\u00a0${venue.bookingUntil}. Есть ли сейчас свободная кабинка или стол?`);
  else out.push(...venue.questions(s, fit, dow(s.date)));
  return out.join('\n').replace(/\u00a0/g, ' ');
}

// Приглашение в чат друзьям
export function invite(s, ts) {
  const now = s.time === 'now';
  const head = now ? 'Едем петь!' : s.occasion === 'birthday' ? 'Отмечаем день рождения' : s.occasion === 'hen' ? 'Девичник' : s.occasion === 'corp' ? 'Наш вечер' : s.people === 2 ? 'Поём вдвоём' : 'Поём';
  const where = `${venue.name}, ${venue.address}${venue.addressWas ? ` (${venue.addressWas})` : ''}.`;
  return [now ? `${head} ${where}` : `${head}: ${when(s.date, s.time)}.\n${where}`, venue.entry, venue.late, now ? '' : 'Бронь подтвердят, напишу.']
    .filter(Boolean).join('\n').replace(/\u00a0/g, ' ');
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
