// Всё о 40×40 в одном месте: контакты, цены, даты. Правится здесь.
import { som, plural } from './night.js';
import { tr } from './tr.js';

const show = Array.from({ length: 12 }, (_, i) => `2026-12-${18 + i}`);
const special = ['2026-12-31', '2027-01-01'];     // условия этих вечеров администратор называет сам

export const venue = {
  id: 'forty', name: '40×40', latin: '40x40',
  phones: [{ label: '0700 40 40 40', tel: '+996700404040' }],
  whatsapp: '996700404040',
  instagram: { label: '@40x40', url: 'https://www.instagram.com/40x40/', direct: 'https://ig.me/m/40x40' },
  address: 'ул.\u00a0Сухэ-Батора, 3/3',
  map: 'https://2gis.kg/bishkek/firm/70000001020156270',
  hours: 'Каждый день 18:00–06:00',
  bookingUntil: '22:00',
  entry: 'Вход с 21 года, без спортивной одежды.',
  late: 'Не опаздываем: бронь держат 15 минут.',
  prices: 'Цены на декабрь 2026, уточняйте при брони.',
  showDates: show,

  places: [
    { id: 'hall', name: 'Общий зал', kind: 'hall', line: 'Живой зал: припев подхватывают соседние столы.' },
    { id: 'cabin', name: 'Кабинка', kind: 'cabin', line: 'Внутри только ваша компания.' },
  ],

  suggest({ people: n, occasion }) {
    const p = id => this.places.find(x => x.id === id);
    if (n > 14) return { place: p('hall'), title: tr('Общий зал'), why: tr('Большая компания садится в зале, рассадку подтвердит администратор.'), confirm: true };
    if (n <= 3 && occasion !== 'first') return { place: p('hall'), title: tr('Стол в общем зале'), why: tr('Живой зал, припев подхватят соседние столы.'), confirm: false };
    return { place: p('cabin'), title: tr('Кабинка'), many: true, why: tr('Внутри только ваша компания. Размер подберёт администратор.'), confirm: true };
  },
  money(s, place, dow) {
    const hall = place?.kind === 'hall', out = [hall ? { label: tr('Песня'), value: som(50) } : { label: tr('Час'), value: tr('600–700\u00a0сом') }];
    if ([5, 6, 0].includes(dow) && !special.includes(s.date)) out.push({ label: tr('Депозит'), value: hall ? tr('стол 2\u00a0000–8\u00a0000\u00a0сом') : tr('кабинка 4\u00a0000–20\u00a0000\u00a0сом') });
    out.push({ label: tr('Предоплата'), value: tr('2\u00a0000\u00a0сом, при отмене в\u00a0день визита не возвращается') });
    return out;
  },
  questions(s) {
    if (s.occasion === 'corp') return [tr(plural(s.people, 'Пришлите, пожалуйста, расчёт на {n} человека: что входит, депозит, предоплата.', 'Пришлите, пожалуйста, расчёт на {n} человека: что входит, депозит, предоплата.', 'Пришлите, пожалуйста, расчёт на {n} человек: что входит, депозит, предоплата.'), { n: s.people })];
    if (s.time !== 'now' && (s.time > '22:00' || s.time < '06:00')) return [tr('Получится забронировать на это время? Какой депозит, что в него входит и какая предоплата?')];
    return [tr('Есть ли место? Какой на этот день депозит, что в него входит и какая предоплата?')];
  },
  wishes: [
    { id: 'again', label: 'Мы у вас не первый раз', text: 'Мы у вас не первый раз.' },
    { id: 'age', label: 'Всем есть 21', text: 'Всем есть 21.' },
    { id: 'greet', label: 'С нами именинник', text: 'С нами именинник.' },
    { id: 'santa', label: 'Ждём Деда Мороза', text: 'Ждём Деда Мороза и Снегурочку.', only: show },
    { id: 'menu', label: 'Пришлите меню', text: 'Пришлите, пожалуйста, меню.' },
  ],
};
