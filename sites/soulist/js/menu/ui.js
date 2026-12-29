// Слова самой страницы на трёх языках. Блюда, цены и названия разделов приходят из действующего меню.
// from и every это слова вокруг цены: [до числа, сразу после «сом»]. По-кыргызски «от» и «по» стоят окончанием.
// hello это начало письма о брони в WhatsApp: форма брони на сайте только русская, поэтому у русской страницы его нет.
export const UI = {
  ru: {
    title: 'Меню Soulist: кухня, бар, цены. Караоке в\u00a0Бишкеке', about: 'Кухня, бар, Crazy Menu и цены на кабинки караоке Soulist, Бишкек. Блюда со снимками, вес, состав и цены в сомах.', share: 'Антракт. Меню караоке Soulist',
    word: 'Антракт', plain: ['Меню кухни', 'и\u00a0бара'], skip: 'Сразу к\u00a0меню', home: 'Soulist, на\u00a0главную', langs: 'Язык', nav: 'Части меню', all: 'Разделы',
    tabs: { kitchen: 'Кухня', bar: 'Бар', crazy: 'Crazy', services: 'Кабинки' }, signs: { services: 'Кабинки' }, untitled: 'Желания',
    leaves: { '': 'Наборы', champagne: 'Вино', cocktails: 'Коктейли и\u00a0шоты', whiskey: 'Крепкое', 'bottled-beer': 'Пиво', 'soft-drinks': 'Без\u00a0алкоголя' },
    som: 'сом', from: ['от', ''], every: ['все по', ''], hour: 'в\u00a0час', song: 'за\u00a0песню', fresh: 'новинка',
    cash: 'Касса', stub: 'Контроль', whose: 'Чьё имя на\u00a0двери?', peek: 'Откройте дверь и\u00a0загляните внутрь.', people: (a, b) => a ? `${a}–${b} человек` : `до\u00a0${b} человек`,
    pick: 'Выбрать кабинку', book: 'Забронировать', bookOne: n => `Забронировать «${n}»`,
    bell: 'Третий звонок', back: 'На\u00a0главную', firm: 'Франшиза', top: 'К\u00a0началу меню', asOf: d => `Цены на ${d}`,
    close: 'Закрыть', prev: 'Предыдущий снимок', next: 'Следующий снимок', look: 'Снимок крупно',
  },
  ky: {
    title: 'Soulist менюсу: ашкана, бар, баалар. Бишкектеги караоке', about: 'Soulist караокесинин ашкана жана бар менюсу, Crazy Menu жана кабиналардын баасы, Бишкек. Тамактардын сүрөтү, салмагы, курамы жана сомдогу баасы.', share: 'Антракт. Soulist караокесинин менюсу',
    word: 'Антракт', plain: ['Ашкана жана', 'бар менюсу'], skip: 'Менюга өтүү', home: 'Soulist, башкы бетке', langs: 'Тил', nav: 'Менюнун бөлүктөрү', all: 'Бөлүмдөр',
    tabs: { kitchen: 'Ашкана', bar: 'Бар', crazy: 'Crazy', services: 'Кабиналар' }, signs: { services: 'Кабиналар' }, untitled: 'Каалоолор',
    leaves: { '': 'Топтомдор', champagne: 'Шараптар', cocktails: 'Коктейлдер жана шоттор', whiskey: 'Күчтүү ичимдиктер', 'bottled-beer': 'Сыра', 'soft-drinks': 'Алкоголсуз' },
    som: 'сом', from: ['', 'дон баштап'], every: ['баары', 'дон'], hour: 'саатына', song: 'бир ырга', fresh: 'жаңы',
    cash: 'Касса', stub: 'Контроль', whose: 'Эшиктеги ысым кимдики?', peek: 'Эшикти ачып, ичин карап көрүңүз.', people: (a, b) => a ? `${a}–${b} киши` : `${b} кишиге чейин`,
    book: 'Брондоо', bookOne: n => `«${n}» кабинасын брондоо`, hello: room => `Саламатсызбы! Soulist караокесинен кабина брондогум келет.\n${room && `Кабина: ${room}\n`}Күнү жана убактысы: \nАдам саны: `,
    bell: 'Үчүнчү коңгуроо', back: 'Башкы бетке', firm: 'Франшиза', top: 'Менюнун башына', asOf: d => `Баалар ${d} карата`,
    close: 'Жабуу', prev: 'Мурунку сүрөт', next: 'Кийинки сүрөт', look: 'Сүрөттү чоңойтуп көрүү',
  },
  en: {
    title: 'Soulist menu: kitchen, bar, prices. Karaoke in\u00a0Bishkek', about: 'Kitchen, bar, Crazy Menu and room prices at Soulist karaoke, Bishkek. Dishes with photos, weights, ingredients and prices in som.', share: 'Intermission. The Soulist karaoke menu',
    word: 'Intermission', plain: ['Kitchen', 'and bar menu'], skip: 'Skip to the menu', home: 'Soulist, home page', langs: 'Language', nav: 'Menu parts', all: 'Sections',
    tabs: { kitchen: 'Kitchen', bar: 'Bar', crazy: 'Crazy', services: 'Rooms' }, signs: { services: 'Rooms' }, untitled: 'Wishes',
    leaves: { '': 'Sets', champagne: 'Wine', cocktails: 'Cocktails and shots', whiskey: 'Spirits', 'bottled-beer': 'Beer', 'soft-drinks': 'Soft drinks' },
    som: 'som', from: ['from', ''], every: ['', ' each'], hour: 'per\u00a0hour', song: 'per\u00a0song', fresh: 'new',
    cash: 'Box office', stub: 'Admit one', whose: 'Whose name is on the door?', peek: 'Open a\u00a0door and look inside.', people: (a, b) => a ? `${a}–${b} people` : `up to\u00a0${b} people`,
    book: 'Book a room', bookOne: n => `Book “${n}”`, hello: room => `Hello! I would like to book a room at Soulist.\n${room && `Room: ${room}\n`}Date and time: \nNumber of guests: `,
    bell: 'Curtain call', back: 'Home page', firm: 'Franchise', top: 'Back to top', asOf: d => `Prices as of ${d}`,
    close: 'Close', prev: 'Previous photo', next: 'Next photo', look: 'Look closer',
  },
};
const MONTH = { ru: 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря', ky: 'январына февралына мартына апрелине майына июнуна июлуна августуна сентябрына октябрына ноябрына декабрына', en: 'January February March April May June July August September October November December' };
export function day(iso, lang) {
  const [y, m, d] = iso.split('-').map(Number), name = MONTH[lang].split(' ')[m - 1];
  return lang === 'ky' ? `${y}-жылдын ${d}-${name}` : lang === 'en' ? `${name}\u00a0${d}, ${y}` : `${d}\u00a0${name} ${y}\u00a0года`;
}
