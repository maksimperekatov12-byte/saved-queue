// Всё о Солисте в одном месте: контакты, кабинки, цены. Правится здесь.
const ICONS = ['Хьюстон', 'Тиффани', 'Монро', 'Шанель', 'Синатра', 'Джексон', 'Тупак', 'Битлз', 'Боб Марли', 'Цой', 'Каллас', 'Хайям', 'Токтогул', 'VIP Lounge'];
const KNOWN = {
  'Синатра': { max: 4, size: 'на четверых', hour: 600, line: 'Маленькая кабинка на четверых, 600\u00a0сом в\u00a0час.' },
  'Боб Марли': { min: 12, max: 30, size: 'до 30 человек', line: 'Самая большая кабинка, до 30 человек.' },
  'VIP Lounge': { min: 6, max: 10, size: 'на 8–10 человек', line: 'Кабинка на 8–10 человек.' },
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
  entry: 'Вход: девушкам с 21 года, парням с 23. Есть дресс-код.',
  late: 'Не опаздываем: через 30 минут бронь снимают.',
  prices: 'Цены на декабрь 2026, уточняйте при брони.',
  showDates: [],

  places: ICONS.map((name, i) => ({ id: 'c' + (i + 1), name, kind: 'cabin', ...KNOWN[name] })),

  suggest({ people: n }) {
    const p = name => this.places.find(x => x.name === name), one = (name, why) => ({ place: p(name), title: name, why, confirm: false });
    if (n > 30) return { place: null, title: 'Подберёт администратор', many: true, why: 'Самая большая кабинка, Боб Марли, принимает до 30 человек.', confirm: true };
    if (n >= 15) return one('Боб Марли', 'Самая большая кабинка, до 30 человек.');
    if (n <= 4) return one('Синатра', 'Кабинка на четверых: внутри только вы.');
    if (n >= 8 && n <= 10) return one('VIP Lounge', 'Кабинка как раз на 8–10 человек.');
    return { place: null, title: 'Кабинка под вашу компанию', many: true, why: 'Скажите, чьё имя нравится, размер подберёт администратор.', confirm: true };
  },
  money(s, place, dow) {
    const out = [{ label: 'Час', value: place?.hour ? place.hour + '\u00a0сом' : '600–1\u00a0200\u00a0сом' }];
    if (s.occasion === 'birthday' && dow <= 4) out.push({ label: 'Имениннику', value: '−50% на кабинку с\u00a0воскресенья по\u00a0четверг' });
    if (s.occasion === 'birthday' || s.occasion === 'hen') out.push({ label: 'Скидка', value: '−10% на счёт' });
    out.push({ label: 'Предоплата', value: '3\u00a0000\u00a0сом. Не возвращается, но бронь можно перенести в\u00a0течение месяца' });
    return out;
  },
  questions(s, fit, dow) {
    if (s.occasion === 'corp') return [`Пришлите, пожалуйста, расчёт на ${s.people} человек: что входит, депозит, предоплата.`];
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
