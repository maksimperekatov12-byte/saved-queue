// Всё о Michelle в одном месте: контакты, адреса, часы, конструктор завтрака, торты. Правится здесь.
export const venue = {
  id: 'michelle', name: 'Michelle',
  phone: { label: '0999 99 99 24', tel: '+996999999924' },
  kidsPhone: { label: '0999 777 758', tel: '+996999777758' },
  whatsapp: '996550444493',
  instagram: { label: '@michelle_bishkek', url: 'https://www.instagram.com/michelle_bishkek/' },
  prices: 'Цены на декабрь 2026, уточняйте при заказе.',

  // open и close: минуты от полуночи, null значит круглосуточно
  branches: [
    { id: 'tok', name: 'Токомбаева', full: 'проспект Аалы Токомбаева, 21/1', at: 'на\u00a0Токомбаева', open: null, close: null },
    { id: 'san', name: 'Санжыра', full: 'сквер «Санжыра», проспект Чынгыза Айтматова, 299а/1', at: 'в\u00a0сквере «Санжыра»', open: 450, close: 120 },
  ],

  // Конструктор завтрака, с 06:00 до 12:00. at: клетка на картинке img/bits (колонка, строка), size: доля радиуса тарелки
  builder: [
    { id: 'poached', kind: 'egg', short: 'Пашот', name: 'Яйца пашот', price: 95, at: [1, 0], size: .86 },
    { id: 'fried', kind: 'egg', name: 'Глазунья', price: 95, at: [0, 0], size: 1.0 },
    { id: 'omelet', kind: 'egg', name: 'Омлет', price: 95, at: [4, 0], size: 1.05 },
    { id: 'scramble', kind: 'egg', name: 'Скрэмбл', price: 95, at: [2, 0], size: .84 },
    { id: 'boiled', kind: 'egg', short: 'Отварные', name: 'Отварные яйца', price: 95, at: [3, 0], size: .74 },
    { id: 'salmon', kind: 'main', short: 'Сёмга', name: 'Малосольная сёмга', price: 230, at: [2, 1], size: .72 },
    { id: 'avocado', kind: 'side', name: 'Авокадо', price: 135, at: [5, 1], size: .62 },
    { id: 'cherry', kind: 'side', name: 'Черри', price: 85, at: [1, 2], size: .56 },
    { id: 'black', kind: 'bread', short: 'Чёрный', name: 'Чёрный хлеб', price: 95, at: [5, 0], size: .82 },
    { id: 'cheese', kind: 'side', short: 'Сыр', name: 'Творожный сыр', price: 130, at: [4, 1], size: .58 },
    { id: 'lettuce', kind: 'side', name: 'Микс трав', price: 80, at: [3, 3], size: .66 },
    { id: 'sausage9', kind: 'main', short: 'Колбаски', name: 'Охотничьи колбаски', price: 130, at: [3, 1], size: .72 },
    { id: 'toast', kind: 'bread', short: 'Тост', name: 'Тостерный хлеб', price: 50, at: [0, 1], size: .82 },
    { id: 'cucumber', kind: 'side', name: 'Огурец', price: 65, at: [0, 2], size: .62 },
    { id: 'olives', kind: 'side', short: 'Оливки', name: 'Оливки и маслины', price: 130, at: [3, 2], size: .46 },
    { id: 'baguette', kind: 'bread', short: 'Багет', name: 'Багет на закваске', price: 180, at: [1, 1], size: .82 },
    { id: 'mushroom', kind: 'side', short: 'Грибы', name: 'Шампиньоны', price: 80, at: [4, 2], size: .62 },
    { id: 'tomato', kind: 'side', name: 'Томат', price: 65, at: [2, 2], size: .52 },
    { id: 'beans', kind: 'side', short: 'Фасоль', name: 'Фасоль в томате', price: 105, at: [5, 2], size: .56 },
    { id: 'chuka', kind: 'side', name: 'Чукка', price: 65, at: [1, 3], size: .52 },
    { id: 'onion', kind: 'side', name: 'Лук', price: 45, at: [2, 3], size: .48 },
    { id: 'jalapeno', kind: 'side', name: 'Халапеньо', price: 55, at: [0, 3], size: .54 },
  ],

  cakes: { perKg: 2300, list: ['Сникерс', 'Бархат', 'Медовый', 'Клубничный', 'Морковный', 'Наполеон', 'Блинный'] },
};
