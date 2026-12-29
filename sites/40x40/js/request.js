// Заявка: что подходит компании, сколько это стоит и какое сообщение уйдёт администратору.
// Чистые функции: вид формы здесь не описан. Все сведения о заведении лежат в venue.js.
import { venue } from './venue.js';
import { nightNow, addDays, phase, canComeNow, when, whenLine, arrival, nightWords, dow } from './night.js';
import { tr, T, inRussian, forStaff, neat } from './tr.js';

export const OCCASIONS = [
  { id: 'just', label: 'Просто попеть' },
  { id: 'birthday', label: 'День рождения' },
  { id: 'hen', label: 'Девичник' },
  { id: 'corp', label: 'Корпоратив' },
  { id: 'duo', label: 'Вдвоём' },
  { id: 'first', label: 'Поём впервые' },
];
const WORD = { birthday: T('день рождения'), hen: T('девичник'), corp: T('корпоратив') };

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
  return { place: chosen, title: tr(chosen.name), chosen: true, confirm: true, why: tr(chosen.line) };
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
  const out = [tr('Здравствуйте! Пишу с сайта.')], fit = suggest(s), hall = fit.place?.kind === 'hall', late = lateBooking(s, ts), what = WORD[s.occasion];
  const one = s.people === 1, who = one ? tr('Гость один.') : s.people === 2 ? tr('Нас двое.') : s.people >= 30 ? tr('Нас 30 или больше.') : tr('Нас {n}.', { n: s.people });
  if (s.time === 'now') {
    const at = { night: phase(ts) === 'after' && nightWords(s.date), time: arrival(ts) };
    out.push((at.night ? one ? tr('Хочу приехать сейчас, {night}, буду примерно в\u00a0{time}.', at) : tr('Хотим приехать сейчас, {night}, будем примерно в\u00a0{time}.', at)
      : one ? tr('Хочу приехать сегодня, буду примерно в\u00a0{time}.', at) : tr('Хотим приехать сегодня, будем примерно в\u00a0{time}.', at)) + ' ' + who);
  } else out.push((one ? tr('Хочу в 40×40 {when}.', { when: when(s.date, s.time) }) : tr('Хотим в 40×40 {when}.', { when: when(s.date, s.time) })) + ' ' + who);
  if (what) out.push(tr('Повод: {what}.', { what: tr(what) }));
  out.push(!hall ? tr('Нужна кабинка.') : one ? tr('Нужно место в\u00a0общем зале.') : tr('Нужны места в\u00a0общем зале.'));
  out.push(...s.wishes.map(w => w.text ? tr(w.text, w) : tr(w)));      // у именинника есть имя: { text, name }
  if (late) out.push(tr('Знаем, что бронь на сегодня до\u00a0{time}. Есть ли сейчас свободная кабинка или стол, какой депозит?', { time: venue.bookingUntil }));
  else out.push(...venue.questions(s, fit, dow(s.date)));
  return neat(out.join('\n').replace(/\u00a0/g, ' ').replace(/\u2060/g, ''));
}

// Приглашение в чат друзьям
export function invite(s, ts) {
  const now = s.time === 'now';
  const head = now ? tr('Едем петь!') : s.occasion === 'birthday' ? tr('Отмечаем день рождения') : s.occasion === 'hen' ? tr('Девичник') : s.occasion === 'corp' ? tr('Наш вечер') : s.people === 2 ? tr('Поём вдвоём') : tr('Поём');
  const where = `${venue.name}, ${tr(venue.address)}.`.replace(/\.\.$/, '.');
  return neat([now ? `${head} ${where}` : `${head}: ${whenLine(s.date, s.time)}.\n${where}`, tr(venue.entry), tr(venue.late), now ? '' : tr('Бронь подтвердят, напишу.')]
    .filter(Boolean).join('\n').replace(/\u00a0/g, ' ').replace(/\u2060/g, ''));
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
