// Бронь: билет с одной фразой. Подчёркнутые слова нажимаются и меняют фразу.
// Что подходит, сколько стоит и какое сообщение уйдёт, решает request.js.
import { venue } from './venue.js';
import { MANY, OCCASIONS, crowd, initial, suggest, money, primary, message, waLink, copy, placeById } from './request.js';
import { nights, nightNow, phase, minutes, when, plural, dow, arrival, canComeNow } from './night.js';

const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
const whole = s => s.replace(/дресс-код|\d+–\d+/gi, '<span class="nb">$&</span>');      // не рвём и на узком телефоне
const PLEDGE = 'Бронь действует, когда администратор её\u00a0подтвердит.';
const lower = s => s[0].toLowerCase() + s.slice(1);
const TIMES = ['18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00', '23:30', '00:00', '00:30', '01:00', '01:30', '02:00', '03:00', '04:00'];
const order = t => { const m = +t.slice(0, 2) * 60 + +t.slice(3); return m < 360 ? m + 1440 : m; };

// Времена, которые на выбранный вечер ещё не прошли
function timesFor(date, ts) {
  if (date !== nightNow(ts) || phase(ts) === 'day') return TIMES;
  const m = minutes(ts), now = m < 360 ? m + 1440 : m;
  return TIMES.filter(t => order(t) >= now + 15);
}

const TEMPLATE = `
  <div class="bk">
    <form class="paper" method="dialog" novalidate>
      <div class="half-a">
        <button class="shut" type="button" aria-label="Закрыть бронь"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M21 3L3 21"/></svg></button>
        <h2 id="book-title" class="sr">Бронь в\u00a0Soulist</h2>
        <div class="phrase"></div>
        <p class="hint">Нажмите на подчёркнутое слово, чтобы его поменять.</p>
      </div>
      <div class="half-b">
        <div class="pick" id="pick" hidden></div>
        <div class="sum">
          <p class="fit" aria-live="polite"></p>
          <dl class="money"></dl>
          <p class="note" data-prices></p>
          <fieldset class="wishes"><legend>Можно добавить</legend><div></div></fieldset>
          <p class="rule" data-entry></p>
          <p class="rule" data-late></p>
          <h3>Готовое сообщение</h3>
          <p class="ready" tabindex="0"></p>
          <p class="second"></p>
        </div>
      </div>
      <div class="act-bar"><div class="acts"></div><p class="confirm">${PLEDGE}</p></div>
    </form>
  </div>`;

export function createBooking(dialog, { speak }) {
  dialog.innerHTML = TEMPLATE;
  const phrase = $('.phrase', dialog), pick = $('.pick', dialog), sum = $('.sum', dialog), acts = $('.acts', dialog), paper = $('.paper', dialog), scroller = $('.bk', dialog);
  const api = { isOpen: false, covers: false, open, close };
  let s = null, from = null, panel = '', pushed = false, done = 0, counted = false, copied = '';
  // Страницу перезагрузили с открытым билетом: лишний шаг «Назад» не нужен
  if (history.state?.book) try { history.replaceState(null, ''); } catch { /* останется лишний шаг */ }

  $('[data-prices]', dialog).textContent = venue.prices;
  $('[data-entry]', dialog).innerHTML = whole(venue.entry);
  $('[data-late]', dialog).textContent = venue.late;
  $('.wishes div', dialog).innerHTML = venue.wishes.map(w => `<label class="tick"><input type="checkbox" value="${w.id}"><span>${w.label}</span></label>`).join('');

  /* ---------- фраза ---------- */
  // Длинная дата делится на части, чтобы переноситься по словам; для чтения вслух это одна кнопка
  const word = (key, parts, label) => parts.map((t, i) => {
    const tail = /[.,]$/.test(t) ? t.slice(-1) : '', body = tail ? t.slice(0, -1) : t;
    return `<span class="nb"><button type="button" class="slot" data-key="${key}" ${i ? 'tabindex="-1" aria-hidden="true"' : `aria-label="${label}" aria-expanded="${panel === key}" aria-controls="pick"`}>${body}</button>${tail}</span>`;
  }).join(' ');
  function say() {
    const occ = OCCASIONS.find(o => o.id === s.occasion), place = placeById(s.place);
    const who = word('people', [crowd(s.people)], `Нас ${crowd(s.people)}, изменить`);
    let date;
    if (s.time === 'now') date = `едем ${word('when', ['прямо', 'сейчас.'], 'Едем прямо сейчас, изменить')}`;
    else {
      const text = when(s.date, s.time), bits = text.split(', ');
      const time = s.time, days = bits.slice(0, -1).flatMap(b => b.split(/\s(?=на\s)/));
      days[days.length - 1] = days.at(-1);
      const head = +time.slice(0, 2) < 6 && days.length > 2 ? [days[0], days[1] + ',', days[2]] : [days[0] + ',', days[1]];
      date = `придём ${word('when', head, `День: ${bits.slice(0, -1).join(', ')}, изменить`)} <span class="nb">к\u00a0${word('time', [time + '.'], `Время: ${time}, изменить`)}</span>`;
    }
    const why = { just: 'просто попеть', duo: 'вечер вдвоём', first: 'поём впервые' }[s.occasion] || lower(occ.label);
    phrase.innerHTML = `<p>Нас ${who}, ${date}</p><p>Повод: ${word('occasion', (why + '.').split(' '), `Повод: ${why}, изменить`)}</p><p>Кабинка: ${word('place', place ? [place.name + '.'] : ['подберите', 'сами.'], `Кабинка: ${place ? place.name : 'подберите сами'}, изменить`)}</p>`;
    $$('.slot', phrase).forEach(b => b.classList.toggle('on', b.dataset.key === panel));
  }

  /* ---------- низ билета ---------- */
  function tell() {
    const ts = Date.now(), fit = suggest(s), msg = message(s, ts), first = primary(s, ts), tel = venue.phones[0], wa = waLink(msg);
    const place = fit.place;
    $('.fit', dialog).innerHTML = whole(fit.better || !fit.chosen ? fit.chosen ? fit.why : place && !fit.many ? `Подойдёт «${fit.title}». ${fit.why}` : fit.why
      : fit.confirm && !place?.max ? `«${place.name}»: вместит ли всех, администратор скажет при брони.` : fit.why);
    $('.money', dialog).innerHTML = money(s).map(m => `<div><dt>${m.label}</dt><dd>${m.value}</dd>${m.note ? `<dd class="aside">${m.note}</dd>` : ''}</div>`).join('');
    $('.ready', dialog).textContent = msg.replace(/(\d) (?=[а-яё])/g, '$1\u00a0').replace(/(^|\s)(в|во|к|с|на|до) /gm, '$1$2\u00a0');
    if (copied && copied !== msg) { copied = ''; $('.confirm', dialog).textContent = PLEDGE; }
    const call = `<a class="go" data-go="call" href="tel:${tel.tel}">Позвонить ${tel.label.replace(/ /g, '\u00a0')}</a>`;
    const direct = `<a class="go" data-go="direct" href="${venue.instagram.direct}" target="_blank" rel="noopener">Скопировать и\u00a0открыть Direct</a>`;
    const chat = wa ? `<a class="go" data-go="wa" href="${wa}" target="_blank" rel="noopener">Написать в\u00a0WhatsApp</a>` : '';
    const list = { call: [call, chat || direct], direct: [direct, call], wa: [chat, call] }[first];
    if (acts.innerHTML !== list.join('')) acts.innerHTML = list.join('');
    $('.second', dialog).innerHTML = `Второй телефон: <a href="tel:${venue.phones[1].tel}">${venue.phones[1].label.replace(/ /g, '\u00a0')}</a>. Instagram: <a href="${venue.instagram.url}" target="_blank" rel="noopener">${venue.instagram.label}</a>. <button type="button" class="just-copy">Скопировать сообщение</button>`;
  }
  function render() { say(); tell(); }

  const BY_HAND = 'Выделите сообщение и\u00a0скопируйте';
  function take(tell) {
    const msg = message(s, Date.now());
    copy(msg).then(ok => { copied = msg; tell(ok); speak(ok ? 'Сообщение скопировано' : BY_HAND); });
  }
  acts.addEventListener('click', e => {
    const a = e.target.closest('[data-go="direct"]');
    if (!a) return;
    take(ok => { $('.confirm', dialog).textContent = ok ? `Сообщение скопировано, вставьте его в\u00a0Direct. ${PLEDGE}` : `${BY_HAND}. ${PLEDGE}`; });   // успевает до перехода по ссылке
  });
  dialog.addEventListener('click', e => {
    const c = e.target.closest('.just-copy');
    if (c) take(ok => { c.textContent = ok ? 'Скопировано' : BY_HAND; clearTimeout(done); done = setTimeout(() => { c.textContent = 'Скопировать сообщение'; }, 2400); });
    if (e.target === dialog || e.target === scroller) close();
  });
  $('.wishes', dialog).addEventListener('change', () => { s.wishes = venue.wishes.filter(w => $(`.wishes [value="${w.id}"]`, dialog).checked).map(w => w.text); tell(); });

  /* ---------- выбор слова ---------- */
  const radio = (name, value, label, on, extra = '') => `<label class="opt ${extra}"><input type="radio" name="${name}" value="${value}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
  const PANELS = {
    people: () => `<div class="count"><button type="button" class="step" data-step="-1" aria-label="На одного меньше">−</button>
        <output class="big-n" aria-live="polite"></output>
        <button type="button" class="step" data-step="1" aria-label="На одного больше">+</button></div>
        <input class="slide" type="range" min="2" max="${MANY}" value="${s.people}" aria-label="Сколько вас">`,
    when: () => {
      const ts = Date.now(), list = nights(ts), pad = (dow(list[0].date) + 6) % 7;
      const heads = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(d => `<i aria-hidden="true">${d}</i>`).join('');
      return `${canComeNow(ts) ? `<div class="now-row">${radio('date', 'now', `Едем сейчас, будем к\u00a0${arrival(ts)}`, s.time === 'now', 'long')}</div>` : ''}
        <fieldset class="days"><legend class="sr">Вечер</legend>${heads}${'<b></b>'.repeat(pad)}${list.map(n => radio('date', n.date, `<span class="sr">${n.full}</span><span aria-hidden="true">${n.day}</span>`, s.time !== 'now' && n.date === s.date)).join('')}</fieldset>`;
    },
    time: () => `<fieldset class="hours"><legend class="sr">Время</legend>${timesFor(s.date, Date.now()).map(t => radio('time', t, t, t === s.time)).join('')}</fieldset>`,
    occasion: () => `<fieldset class="list"><legend class="sr">Повод</legend>${OCCASIONS.map(o => radio('occasion', o.id, o.label, o.id === s.occasion)).join('')}</fieldset>`,
    place: () => `<fieldset class="list two"><legend class="sr">Кабинка</legend>${radio('place', '', 'Подберите сами', !s.place, 'wide')}${venue.places.map(p => radio('place', p.id, `${p.name}${p.size ? ` <small>${whole(p.size.replace(/(\d)\u00a0/, '$1 '))}</small>` : ''}`, p.id === s.place)).join('')}</fieldset>`,
  };
  const TITLES = { people: 'Сколько вас?', when: 'В\u00a0какой вечер?', time: 'К\u00a0которому часу?', occasion: 'Какой повод?', place: 'Чьё имя на\u00a0двери?' };

  function showPanel(key) {
    if (panel === key) return hidePanel(true);
    panel = key; paper.classList.add('picking');
    pick.innerHTML = `<h3 tabindex="-1">${TITLES[key]}</h3>${PANELS[key]()}<button type="button" class="ok">Готово</button>`;
    pick.hidden = false; sum.hidden = true;
    pick.classList.remove('in'); void pick.offsetWidth; pick.classList.add('in');
    if (key === 'people') countUp(0);
    say();
    ($('input:checked', pick) || $('.step', pick) || $('h3', pick)).focus({ preventScroll: true });
    reveal();
  }
  function hidePanel(back) {
    const key = panel; panel = ''; paper.classList.remove('picking');
    pick.hidden = true; pick.innerHTML = ''; sum.hidden = false;
    render();
    if (back) ($(`.slot[data-key="${key}"]`, phrase) || $('.slot[data-key="when"]', phrase)).focus({ preventScroll: true });
    if (scroller.scrollTop > 0) scroller.scrollTo({ top: 0, behavior: quiet() ? 'instant' : 'smooth' });
  }
  // Если выбор не помещается на экран, билет сам подъезжает
  function reveal() {
    const a = pick.getBoundingClientRect(), bar = $('.act-bar', dialog).getBoundingClientRect(), over = a.bottom - bar.top + 12;
    if (over > 0) scroller.scrollBy({ top: Math.min(over, a.top - 70), behavior: quiet() ? 'instant' : 'smooth' });
  }
  function countUp(d) {
    s.people = Math.min(MANY, Math.max(2, s.people + d));
    $('.big-n', pick).innerHTML = s.people >= MANY ? '<small>больше</small>30' : s.people;
    $('.big-n', pick).setAttribute('aria-label', `${s.people >= MANY ? 'больше 30' : s.people} ${plural(s.people, 'гость', 'гостя', 'гостей')}`);
    $('.slide', pick).value = s.people;
    $('.slide', pick).style.setProperty('--f', (s.people - 2) / (MANY - 2));
    $('[data-step="-1"]', pick).disabled = s.people <= 2; $('[data-step="1"]', pick).disabled = s.people >= MANY;
    if (s.people > 2 && s.occasion === 'duo') s.occasion = 'just';
    render();
  }
  phrase.addEventListener('click', e => { const b = e.target.closest('.slot'); if (b) showPanel(b.dataset.key); });
  pick.addEventListener('click', e => {
    const b = e.target.closest('[data-step]');
    if (b) { counted = true; countUp(+b.dataset.step); }
    if (e.target.closest('.ok')) hidePanel(true);
  });
  pick.addEventListener('input', e => {
    const t = e.target, v = t.value;
    if (t.type === 'range') { counted = true; s.people = +v; countUp(0); return; }
    if (t.name === 'date') {
      if (v === 'now') { s.date = nightNow(Date.now()); s.time = 'now'; }
      else {
        s.date = v;
        const ok = timesFor(v, Date.now());
        if (!ok.includes(s.time)) s.time = ok.includes('19:00') ? '19:00' : ok[0] || 'now';
      }
    }
    if (t.name === 'time') s.time = v;
    if (t.name === 'occasion') { s.occasion = v; if (v === 'duo') { s.people = 2; counted = true; } }
    if (t.name === 'place') s.place = v || null;
    render();
  });
  // Мышью или пальцем выбрали: фраза уже переписалась, выбор закрывается сам. С клавиатуры ждём «Готово».
  pick.addEventListener('pointerup', e => { if (e.target.closest('.opt')) setTimeout(() => panel && hidePanel(true), 420); });

  /* ---------- открыть и закрыть ---------- */
  function open(preset = {}, opener = null) {
    if (api.isOpen) return;
    const ts = Date.now();
    s = { ...initial(ts), ...(s && { people: s.people, date: s.date, time: s.time, occasion: s.occasion, place: s.place, wishes: s.wishes }) };
    if (s.date < nightNow(ts) || (s.time === 'now' && !canComeNow(ts)) || (s.time !== 'now' && !timesFor(s.date, ts).includes(s.time))) Object.assign(s, { date: initial(ts).date, time: initial(ts).time });
    if (s.time !== 'now' && !timesFor(s.date, ts).includes(s.time)) s.time = timesFor(s.date, ts)[0] || 'now';
    if (preset.place) s.place = preset.place;
    if (preset.pick === 'place') s.place = null;
    // Число гостей меняет только сам гость. Пока он его не трогал, начинаем с числа, которое помещается в кабинку
    if (!counted) s.people = Math.min(initial(ts).people, placeById(s.place)?.max || MANY);
    if (preset.occasion) s.occasion = preset.occasion;
    from = opener; panel = ''; paper.classList.remove('picking'); pick.hidden = true; sum.hidden = false;
    render();
    dialog.classList.remove('out');
    dialog.showModal();
    scroller.scrollTop = 0;
    document.documentElement.classList.add('held');
    api.isOpen = true;
    setTimeout(() => { if (api.isOpen) api.covers = true; }, 900);
    if (preset.pick) showPanel(preset.pick); else $('.slot', phrase).focus({ preventScroll: true });
    try { history.pushState({ book: 1 }, ''); pushed = true; } catch { pushed = false; }
  }
  function close(viaBack) {
    if (!api.isOpen) return;
    api.isOpen = api.covers = false;
    if (pushed && viaBack !== true) { pushed = false; try { history.back(); } catch { /* остаёмся на месте */ } }
    pushed = false;
    dialog.classList.add('out');
    setTimeout(() => {
      if (api.isOpen) return;
      dialog.close(); dialog.classList.remove('out');
      document.documentElement.classList.remove('held');
      from?.focus?.({ preventScroll: true });
    }, quiet() ? 0 : 420);
  }
  addEventListener('popstate', () => close(true));
  dialog.addEventListener('cancel', e => { e.preventDefault(); panel ? hidePanel(true) : close(); });
  dialog.addEventListener('close', () => { if (api.isOpen) { api.isOpen = api.covers = false; document.documentElement.classList.remove('held'); from?.focus?.({ preventScroll: true }); } });
  $('.shut', dialog).addEventListener('click', () => close());
  paper.addEventListener('submit', e => e.preventDefault());
  return api;
}
