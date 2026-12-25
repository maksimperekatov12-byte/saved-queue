// Всё о Солисте в одном месте: контакты, кабинки, цены. Правится здесь.
import { plural } from './night.js';

const ICONS = ['Монро', 'Тиффани', 'Хьюстон', 'Шанель', 'Синатра', 'Джексон', 'Тупак', 'Битлз', 'Боб Марли', 'Цой', 'Каллас', 'Хайям', 'Токтогул', 'VIP Lounge'];
const KNOWN = {
  'Синатра': { max: 4, size: 'на четверых', hour: 600, line: 'Маленькая кабинка на четверых, 600\u00a0сом в\u00a0час.' },
  'Боб Марли': { max: 30, size: 'до\u00a030\u00a0человек', line: 'Самая большая кабинка, до\u00a030\u00a0человек.' },
  'VIP Lounge': { min: 8, max: 10, size: 'на\u00a08–10\u00a0человек', line: 'Кабинка на\u00a08–10\u00a0человек.' },
};

export const venue = {
  id: 'soulist', name: 'Солист', latin: 'Soulist', toName: 'в Солист',
  phones: [{ label: '0990 998 998', tel: '+996990998998' }, { label: '0702 998 998', tel: '+996702998998' }],
  whatsapp: null,                 // впишите номер в формате '996XXXXXXXXX', и появится кнопка WhatsApp
  instagram: { label: '@soulist_bishkek', url: 'https://www.instagram.com/soulist_bishkek/', direct: 'https://ig.me/m/soulist_bishkek' },
  address: 'ул.\u00a0Жусупа Абдрахманова, 177',
  map: null,                      // ссылка на карту: добавить, когда адрес подтвердят
  hours: 'Каждый день 18:00–06:00',
  bookingUntil: null,
  entry: 'Вход: девушкам с\u00a021\u00a0года, парням с\u00a023. Есть дресс-код.',
  late: 'Не опаздываем: через 30\u00a0минут бронь снимают.',
  prices: 'Цены на декабрь\u00a02026, уточняйте при\u00a0брони.',
  showDates: [],

  places: ICONS.map((name, i) => ({ id: 'c' + (i + 1), name, kind: 'cabin', ...KNOWN[name] })),

  suggest({ people: n }) {
    const p = name => this.places.find(x => x.name === name), one = (name, why) => ({ place: p(name), title: name, why, confirm: false });
    if (n > 30) return { place: null, title: 'Подберёт администратор', many: true, why: 'Самая большая кабинка, Боб Марли, принимает до\u00a030\u00a0человек.', confirm: true };
    if (n >= 15) return one('Боб Марли', 'Самая большая кабинка, до\u00a030\u00a0человек.');
    if (n <= 4) return one('Синатра', 'Кабинка на четверых: внутри только\u00a0вы.');
    if (n >= 8 && n <= 10) return one('VIP Lounge', 'Кабинка как раз на\u00a08–10\u00a0человек.');
    return { place: null, title: 'Кабинка под\u00a0вашу компанию', many: true, why: 'Скажите, чьё имя нравится, размер подберёт администратор.', confirm: true };
  },
  money(s, place, dow) {
    const out = [{ label: 'Час', value: place?.hour ? place.hour + '\u00a0сом' : '600–1\u00a0200\u00a0сом' }];
    if (s.occasion === 'birthday' && dow <= 4) out.push({ label: 'Имениннику', value: '−50% на\u00a0кабинку с\u00a0воскресенья по\u00a0четверг' });
    if (s.occasion === 'birthday' || s.occasion === 'hen') out.push({ label: 'Скидка', value: '−10% на\u00a0счёт' });
    out.push({ label: 'Предоплата', value: '3\u00a0000\u00a0сом', note: 'Не возвращается, но\u00a0бронь можно перенести в\u00a0течение\u00a0месяца.' });
    return out;
  },
  questions(s, fit, dow) {
    if (s.occasion === 'corp') return [`Пришлите, пожалуйста, расчёт на ${s.people > 30 ? 'компанию больше\u00a030\u00a0человек' : `${s.people} ${plural(s.people, 'человека', 'человека', 'человек')}`}: что входит, депозит, предоплата.`];
    const q = ['Есть ли место? Какие на этот день цена за час и депозит?'];
    if (s.occasion === 'birthday' && dow <= 4) q.push('Действует ли на эту дату скидка имениннику?');
    return q;
  },
  wishes: [
    { id: 'age', label: 'Все проходят по возрасту', text: 'Девушкам есть 21, парням 23.' },
    { id: 'decor', label: 'Украсить стол', text: 'Хотим украсить стол.' },
    { id: 'greet', label: 'С нами именинник', text: 'С нами именинник.' },
    { id: 'menu', label: 'Пришлите меню', text: 'Пришлите, пожалуйста, меню.' },
  ],
};
