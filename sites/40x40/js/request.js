// Заявка: что подходит компании, сколько это стоит и какое сообщение уйдёт администратору.
// Чистые функции: вид формы здесь не описан. Все сведения о заведении лежат в venue.js.
import { venue } from './venue.js';
import { nightNow, addDays, phase, canComeNow, when, arrival, nightWords, dow } from './night.js';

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
    why: small ? `${chosen.name}: ${chosen.size}. Вас ${s.people}, лучше подойдёт ${best.title}.`
      : big ? `${chosen.name}: ${chosen.size}. Для ${s.people} гостей есть место поменьше: ${best.title}.`
      : chosen.line || best.why,
    better: small || big ? best : null,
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
  const one = s.people === 1, who = one ? 'Гость один' : `Нас ${s.people === 2 ? 'двое' : s.people >= 30 ? '30 или больше' : s.people}`;
  if (s.time === 'now') {
    const day = phase(ts) === 'after' ? 'сейчас, ' + nightWords(s.date) : 'сегодня', at = `примерно в\u00a0${arrival(ts)}`;
    out.push(one ? `Хочу приехать ${day}, буду ${at}. ${who}.` : `${who}, хотим приехать ${day}, будем ${at}.`);
  } else out.push(`${one ? 'Хочу' : 'Хотим'} ${venue.toName} ${when(s.date, s.time)}. ${who}.`);
  if (WORD[s.occasion]) out.push(`Повод: ${WORD[s.occasion]}.`);
  out.push(!hall ? 'Нужна кабинка.' : one ? 'Нужно место в\u00a0общем зале.' : 'Нужны места в\u00a0общем зале.');
  out.push(...s.wishes);
  if (late) out.push(`Знаем, что бронь на сегодня до\u00a0${venue.bookingUntil}. Есть ли сейчас свободная кабинка или стол, какой депозит?`);
  else out.push(...venue.questions(s, fit, dow(s.date)));
  return out.join('\n').replace(/\u00a0/g, ' ');
}

// Приглашение в чат друзьям
export function invite(s, ts) {
  const now = s.time === 'now';
  const head = now ? 'Едем петь!' : s.occasion === 'birthday' ? 'Отмечаем день рождения' : s.occasion === 'hen' ? 'Девичник' : s.occasion === 'corp' ? 'Наш вечер' : s.people === 2 ? 'Поём вдвоём' : 'Поём';
  return [now ? `${head} ${venue.name}, ${venue.address}.` : `${head}: ${when(s.date, s.time)}.\n${venue.name}, ${venue.address}.`, venue.entry, venue.late, now ? '' : 'Бронь подтвердят, напишу.']
    .filter(Boolean).join('\n').replace(/\u00a0/g, ' ');
}

export const waLink = text => venue.whatsapp ? `https://wa.me/${venue.whatsapp}?text=${encodeURIComponent(text)}` : null;
export const shareLink = text => `https://wa.me/?text=${encodeURIComponent(text)}`;

// Копирование без разрешений: работает и во встроенных браузерах
export function copy(text) {
  const t = document.createElement('textarea');
  t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  // Поле должно лежать внутри открытого окна брони, иначе браузер не даст его выделить
  const back = document.activeElement; (document.querySelector('dialog[open]') || document.body).append(t); t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = t.selectionEnd > 0 && document.execCommand('copy'); } catch { ok = false; }
  t.remove(); back?.focus?.({ preventScroll: true });
  if (!ok) try { navigator.clipboard.writeText(text).catch(() => {}); ok = true; } catch { /* остаётся выделить текст вручную */ }
  return ok;
}
