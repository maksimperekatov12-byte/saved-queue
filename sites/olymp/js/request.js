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

const UNSURE = 'Вместимость подтвердит администратор.';
const sure = f => (f.confirm && !/подтвердит/.test(f.why) ? { ...f, why: `${f.why} ${UNSURE}` } : f);

// Что подходит: { place, title, why, confirm }. confirm: вместимость ещё подтвердит администратор, об этом сказано и в why
export function suggest(s) {
  const chosen = placeById(s.place);
  const best = sure(venue.suggest(s));
  if (!chosen) return { ...best, chosen: false };
  const n = s.people, big = chosen.min && n < chosen.min;
  // Кабинка без известной вместимости мала, если компания уже доросла до места с известной
  const small = chosen.kind === 'cabin' && (chosen.max ? n > chosen.max : best.place.id !== chosen.id && n >= 15);
  return sure({
    place: chosen, title: chosen.name, chosen: true, confirm: !chosen.max && !small, small: !!small,
    why: small && best.place.kind === 'hall' ? `Вас ${n >= 30 ? '30 или больше' : n}. Больше двадцати садятся в общем зале.`
      : small && !chosen.max ? `Вас ${n}. Такой компании лучше подойдёт ${best.title}: ${best.place.size}.`
      : small ? `${chosen.name}: ${chosen.size}. Вас ${n}, лучше подойдёт ${best.title}.`
      : big ? `${chosen.name}: ${chosen.size}. Для ${n} гостей есть место поменьше: ${best.title}.`
      : chosen.line || (best.place.id === chosen.id && !best.many ? best.why : UNSURE),
    better: small || big ? best : null,
  });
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
  const n = s.people === 1 ? 'На одного человека.' : `Нас ${s.people === 2 ? 'двое' : s.people >= 30 ? '30 или больше' : s.people}.`;
  if (s.time === 'now') out.push(`${n} Хотим приехать ${phase(ts) === 'after' ? 'сейчас, ' + nightWords(s.date) : 'сегодня'}, будем примерно в\u00a0${arrival(ts)}.`);
  else out.push(`Хотим ${venue.toName} ${when(s.date, s.time)}. ${n}`);
  if (WORD[s.occasion]) out.push(`Повод: ${WORD[s.occasion]}.`);
  if (hall) out.push('Нужны места в\u00a0общем зале.');
  else if (fit.chosen) out.push(`Нужна кабинка, понравилась «${fit.title}».${fit.small ? ' Поместимся?' : ''}`);
  else if (fit.place && !fit.many) out.push(`Нужна кабинка, думаем про «${fit.title}».`);
  else out.push('Нужна кабинка.');
  if (s.occasion === 'first') out.push('Поём впервые, помогите, пожалуйста, с\u00a0тональностью.');
  out.push(...s.wishes);
  if (late) out.push(`Знаем, что бронь на сегодня до\u00a0${venue.bookingUntil}. Есть ли сейчас свободная кабинка или стол?`);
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

// Копирование без разрешений: работает и во встроенных браузерах. Пока открыто окно, всё за ним недоступно, поэтому поле кладём внутрь окна
export function copy(text) {
  const t = document.createElement('textarea');
  t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  const back = document.activeElement; (document.querySelector('dialog[open]') || document.body).append(t); t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = t.selectionEnd > 0 && document.execCommand('copy'); } catch { ok = false; }
  t.remove(); back?.focus?.({ preventScroll: true });
  if (!ok) try { navigator.clipboard.writeText(text).catch(() => {}); ok = true; } catch { /* остаётся выделить текст вручную */ }
  return ok;
}
