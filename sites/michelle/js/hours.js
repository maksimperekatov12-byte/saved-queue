// Время Бишкека и даты. Часовой пояс телефона не используется: в Кыргызстане круглый год UTC+6.
import { tr, fill, pack } from './tr.js';

const H = 3600e3, DAY = 864e5;
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const ACC = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'];
const NOM = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

export const plural = (n, one, few, many) => { if (pack()) return n === 1 ? one : many; const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };
export const som = n => fill(pack()?.som || '{n}\u00a0сом', { n: String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, pack()?.sep || '\u00a0') });

const iso = ts => new Date(ts).toISOString().slice(0, 10);
export const today = ts => iso(ts + 6 * H);
export const minutes = ts => { const d = new Date(ts + 6 * H); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export const addDays = (d, k) => iso(Date.parse(d + 'T00:00Z') + k * DAY);
export const dow = d => new Date(d + 'T00:00Z').getUTCDay();
export const dayMonth = d => foreign('date', d) || `${+d.slice(8)}\u00a0${MON[+d.slice(5, 7) - 1]}`;
export const dayNumber = d => foreign('short', d) || `${+d.slice(8)}.${d.slice(5, 7)}`;
export const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Дата на другом языке. Порядок слов и названия лежат в sites/lang/night.json
function foreign(how, d, time) {
  const P = pack(); if (!P) return '';
  const w = dow(d), m = +d.slice(5, 7) - 1;
  return fill(P[how], { day: P.day[w], d: +d.slice(8), mm: d.slice(5, 7), mon: P.mon[m], abbr: P.mon[m].slice(0, 3), at: P.monAt?.[m], time: time && time + (P.tail?.[time.slice(3)] || ''), clock: time });
}

// Открыто ли место: branch.open и branch.close в минутах, null значит круглосуточно
export function openAt(b, m) { return b.open === null || (b.close > b.open ? m >= b.open && m < b.close : m >= b.open || m < b.close); }
export function state(b, ts) {
  const m = minutes(ts); if (b.open === null) return { open: true, line: tr('Открыто круглосуточно') };
  const open = openAt(b, m);
  return { open, line: open ? tr('Открыто до\u00a0{time}', { time: hhmm(b.close) }) : tr('Закрыто, откроемся в\u00a0{time}', { time: hhmm(b.open) }) };
}

// Ближайшие дни для выбора даты
export function days(ts, count = 14) {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today(ts), i), w = dow(date), wd = pack()?.wd[w] || WD[w];
    return { date, day: +date.slice(8), wd, label: i === 0 ? tr('сегодня') : i === 1 ? tr('завтра') : wd, full: foreign('full', date) || `${NOM[w]}, ${dayMonth(date)}`, weekend: w === 0 || w === 6 };
  });
}

// «в пятницу, 25 декабря, к 19:00»
export function when(date, time) {
  if (pack()) return foreign(time ? 'at' : 'on', date, time).replace(/\|/g, '');
  const w = dow(date);
  return `${w === 2 ? 'во' : 'в'}\u00a0${ACC[w]}, ${dayMonth(date)}` + (time ? `, к\u00a0${time}` : '');
}
export const whenLine = (date, time) => foreign(time ? 'line' : 'on', date, time) || when(date, time);
