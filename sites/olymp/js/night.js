// Время Бишкека и «вечер»: он начинается в 18:00 и длится до 06:00 следующего утра.
// Часовой пояс телефона не используется: в Кыргызстане круглый год UTC+6.

const H = 3600e3, DAY = 864e5;
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const ACC = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'];
const NOM = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const GEN = ['воскресенья', 'понедельника', 'вторника', 'среды', 'четверга', 'пятницы', 'субботы'];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

export const plural = (n, one, few, many) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };
export const som = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0сом';

const iso = ts => new Date(ts).toISOString().slice(0, 10);
export const minutes = ts => { const d = new Date(ts + 6 * H); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export const nightNow = ts => iso(ts);                          // до 06:00 ещё идёт вчерашний вечер (UTC+6 минус 6 часов)
export const addDays = (d, k) => iso(Date.parse(d + 'T00:00Z') + k * DAY);
export const dow = d => new Date(d + 'T00:00Z').getUTCDay();
export const dayMonth = d => `${+d.slice(8)}\u00a0${MON[+d.slice(5, 7) - 1]}`;
export const weekday = d => NOM[dow(d)];

// day: 06:00–17:59, evening: 18:00–21:59, late: 22:00–23:59, after: 00:00–04:29, last: 04:30–05:59
export function phase(ts) {
  const m = minutes(ts);
  return m >= 1320 ? 'late' : m >= 1080 ? 'evening' : m >= 360 ? 'day' : m < 270 ? 'after' : 'last';
}
export const isOpen = ts => phase(ts) !== 'day';
export const canComeNow = ts => ['evening', 'late', 'after'].includes(phase(ts));
export const hoursLeft = ts => { const m = minutes(ts); return m >= 1080 ? Math.floor((1800 - m) / 60) : m < 360 ? Math.floor((360 - m) / 60) : 0; };

// Строка о том, открыто ли сейчас
export function status(ts) {
  const p = phase(ts), n = hoursLeft(ts);
  if (p === 'day') return 'Сегодня с\u00a018:00 до\u00a006:00';
  if (p === 'last') return 'Закрываемся в\u00a006:00';
  if (p === 'evening') return 'Открыто до\u00a006:00';
  return `Открыто, петь ещё\u00a0${n}\u00a0${plural(n, 'час', 'часа', 'часов')}`;
}

// Ближайшие вечера для выбора даты
export function nights(ts, count = 21) {
  const p = phase(ts), first = p === 'last' ? addDays(nightNow(ts), 1) : nightNow(ts);
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(first, i), w = dow(date);
    let label = WD[w];
    if (p === 'after') label = i === 0 ? 'сейчас' : i === 1 ? 'сегодня' : label;
    else label = i === 0 ? 'сегодня' : i === 1 ? 'завтра' : label;
    return { date, day: +date.slice(8), wd: WD[w], label, full: `${NOM[w]}, ${dayMonth(date)}`, weekend: w === 5 || w === 6, now: i === 0 && canComeNow(ts) };
  });
}

// «в пятницу, 25 декабря, к 19:00», а после полуночи «в ночь с пятницы на субботу, 26 декабря, к 00:30»
export function when(date, time) {
  const w = dow(date);
  if (time && +time.slice(0, 2) < 6) return `в\u00a0ночь с\u00a0${GEN[w]} на\u00a0${ACC[(w + 1) % 7]}, ${dayMonth(addDays(date, 1))}, к\u00a0${time}`;
  return `${w === 2 ? 'во' : 'в'}\u00a0${ACC[w]}, ${dayMonth(date)}` + (time ? `, к\u00a0${time}` : '');
}
// Когда приедете, если выезжаете сейчас: плюс полчаса, до десятка минут
export function arrival(ts) {
  const m = Math.ceil((minutes(ts) + 30) / 10) * 10 % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
export const nightWords = d => `в\u00a0ночь с\u00a0${GEN[dow(d)]} на\u00a0${ACC[(dow(d) + 1) % 7]}`;
