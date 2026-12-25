// Всё об Олимпе в одном месте: контакты, кабинки, цены, даты. Правится здесь.
import { som, plural } from './night.js';

const show = ['2026-12-18', '2026-12-19', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29'];
const special = ['2026-12-31', '2027-01-01'];     // цены и условия этих вечеров администратор называет сам
const heads = n => n === 1 ? 'одного человека' : n === 2 ? 'двоих' : n >= 30 ? '30 человек или больше' : `${n} ${plural(n, 'человека', 'человека', 'человек')}`;     // «на …»

export const venue = {
  id: 'olymp', name: 'Олимп', latin: 'Olymp', toName: 'в Олимп',
  phones: [{ label: '0706 44 54 44', tel: '+996706445444' }],
  whatsapp: '996706445444',
  instagram: { label: '@olymp.karaoke', url: 'https://www.instagram.com/olymp.karaoke/', direct: 'https://ig.me/m/olymp.karaoke' },
  address: 'ул.\u00a0Сухэ-Батора, 3/3',
  map: 'https://2gis.kg/bishkek/search/' + encodeURIComponent('Olymp караоке Сухэ-Батора 3/3'),
  hours: 'Каждый день 18:00–06:00',
  bookingUntil: null,
  entry: 'Возьмите паспорт или Түндүк. Есть дресс-код.',
  late: '',
  prices: 'Цены на декабрь 2026, уточняйте при брони.',
  showDates: show,

  // size: сколько гостей (словами), max: вместимость, если она известна; deposit: пятница и суббота
  places: [
    { id: 'apollo', name: 'Аполлон', kind: 'cabin', max: 4, size: 'примерно на четверых', deposit: 10000, line: 'Маленькая кабинка, примерно на четверых.' },
    { id: 'aphrodite', name: 'Афродита', kind: 'cabin', deposit: 15000 },
    { id: 'athena', name: 'Афина', kind: 'cabin', deposit: 15000 },
    { id: 'hera', name: 'Гера', kind: 'cabin', deposit: 20000 },
    { id: 'zeus', name: 'Зевс', kind: 'cabin', deposit: 20000, hour: 900 },
    { id: 'poseidon', name: 'Посейдон', kind: 'cabin', deposit: 20000, hour: 900 },
    { id: 'ares', name: 'Арес', kind: 'cabin', min: 10, max: 20, size: 'на 15–20 человек', deposit: 25000, line: 'Самая большая кабинка, на 15–20 человек.' },
    { id: 'hall', name: 'Общий зал', kind: 'hall', perPerson: 2000, line: 'Места в\u00a0общем зале, рассадку подтвердит администратор.' },
  ],

  suggest({ people: n, occasion }) {
    const p = id => this.places.find(x => x.id === id);
    const one = (id, why, confirm = false) => ({ place: p(id), title: p(id).name, why, confirm });
    if (n > 20) return one('hall', 'Компания больше двадцати садится в общем зале, рассадку подтвердит администратор.', true);
    if (n >= 15) return one('ares', 'Самая большая кабинка: 15–20 человек сядут вместе.');
    if (n <= 4) return one('apollo', 'Маленькая кабинка, примерно на четверых.');
    if (occasion === 'hen') return one('aphrodite', 'Кто ещё соберёт подруг, если не Афродита.', true);
    if (occasion === 'birthday' && n >= 8) return one('zeus', 'Именинник сегодня главный, как Зевс.', true);
    if (n <= 7) return { place: p('athena'), title: 'Афина или Афродита', many: true, why: 'Две кабинки на выбор, вместимость подтвердит администратор.', confirm: true };
    return { place: p('hera'), title: 'Гера, Зевс или Посейдон', many: true, why: 'Три кабинки на выбор, вместимость подтвердит администратор.', confirm: true };
  },

  money(s, place, dow) {
    const out = [], weekend = dow === 5 || dow === 6;
    if (special.includes(s.date)) return out;
    if (place?.hour) out.push({ label: 'Час', value: som(place.hour) });
    if (place?.kind === 'hall') out.push({ label: 'Песня', value: som(100) });
    if (weekend && place?.kind === 'hall') out.push({ label: 'Депозит', value: `${som(place.perPerson)} с\u00a0человека, идёт на еду и\u00a0песни` });
    if (weekend && place?.deposit) out.push({ label: 'Депозит', value: `${som(place.deposit)}, идёт на еду и\u00a0песни` });
    return out;
  },
  questions(s, fit, dow) {
    const known = (dow === 5 || dow === 6) && !special.includes(s.date), wish = this.wishes.find(w => w.id === 'show').text;      // known: депозит этого вечера показан на странице
    if (s.occasion === 'corp') return [...(show.includes(s.date) && !s.wishes.includes(wish) ? ['Интересно греческое шоу.'] : []), `Пришлите, пожалуйста, расчёт на ${heads(s.people)}: что входит, депозит, предоплата.`];
    if (fit.place?.kind === 'hall') return [`Есть ли места на ${heads(s.people)}? Как нас рассадят?${known ? '' : ' Какие на этот вечер депозит и предоплата?'}`];
    const hour = fit.place?.hour && !fit.many && !special.includes(s.date);                                                     // час уже назван, второй раз не спрашиваем
    if (known) return [hour ? 'Есть ли место? Час считается отдельно от депозита?' : 'Есть ли место? Сколько стоит час и считается ли он отдельно от депозита?'];
    return [hour ? 'Есть ли место? Какие на этот вечер депозит и предоплата?' : 'Есть ли место? Какие на этот вечер цена за час, депозит и предоплата?'];
  },
  wishes: [
    { id: 'cake', label: 'Принесём свой торт', text: 'Торт принесём свой, до 2 кг.' },
    { id: 'greet', label: 'Поздравьте именинника', text: 'Поздравьте, пожалуйста, именинника.' },
    { id: 'show', label: 'Хотим греческое шоу', text: 'Интересно греческое шоу с битьём тарелок.', only: show },
    { id: 'menu', label: 'Пришлите меню', text: 'Пришлите, пожалуйста, меню.' },
  ],
};
