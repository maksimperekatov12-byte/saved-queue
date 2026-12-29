// Снимки кабинки крупно: оба ракурса, имя, размер и кнопка брони. Сами снимки и подписи к ним берутся с афиши в index.html.
import { venue } from './venue.js';
import { tr } from './tr.js';

const cap = s => s[0].toUpperCase() + s.slice(1);

// Файл покрупнее лежит рядом. Пока он едет, под ним виден тот снимок, что уже был на афише
const shot = img => {
  const src = img.getAttribute('src'), was = img.currentSrc;
  return `<picture><source type="image/avif" srcset="${src.replace('.webp', '.avif')}"><img src="${src}" width="${img.getAttribute('width')}" height="${img.getAttribute('height')}" alt="${img.alt}"${was ? ` style="background-image:url('${was}')"` : ''}></picture>`;
};

export function createRooms(dialog) {
  dialog.innerHTML = `<div class="rm"><button class="shut" type="button" autofocus aria-label="${tr('Закрыть фотографии')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M21 3L3 21"/></svg></button><div class="rooms"></div></div>`;
  const pane = dialog.querySelector('.rm'), list = dialog.querySelector('.rooms'), api = { covers: false, open };
  let pushed = false;
  // Страницу перезагрузили с открытыми снимками: лишний шаг «Назад» не нужен
  if (history.state?.room) try { history.replaceState(null, ''); } catch { /* останется лишний шаг */ }

  function open(bill) {
    if (dialog.open) return;
    const rooms = new Map();
    for (const p of bill.querySelectorAll('.face picture')) {
      const id = p.dataset.place || bill.querySelector('.cta').dataset.place;
      rooms.set(id, [...rooms.get(id) || [], p.querySelector('img')]);
    }
    const all = [...rooms].map(([id, shots]) => ({ ...venue.places.find(p => p.id === id), shots }));
    list.innerHTML = all.map(p => `<section class="room"><h2>${tr(p.name)}</h2><p>${cap(p.size)}</p>${p.shots.map(shot).join('')}<button class="cta" type="button" data-book data-place="${p.id}">${tr('Забронировать «{name}»', { name: tr(p.name) })}</button></section>`).join('');
    dialog.setAttribute('aria-label', `${tr('Фотографии')}: ${all.map(p => tr(p.name)).join(', ')}`);
    dialog.showModal();
    pane.scrollTop = 0;
    setTimeout(() => { api.covers = dialog.open; }, 500);
    try { history.pushState({ room: 1 }, ''); pushed = true; } catch { pushed = false; }
  }
  // «Назад» закрывает снимки. Если поверх них открывали бронь, «Назад» закрывает сначала её
  addEventListener('popstate', () => { if (dialog.open && !history.state?.room) { pushed = false; dialog.close(); } });
  dialog.addEventListener('close', () => {
    api.covers = false;
    if (pushed) { pushed = false; try { history.back(); } catch { /* остаёмся на месте */ } }
  });
  dialog.querySelector('.shut').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog || e.target === pane || e.target === list) dialog.close(); });
  return api;
}
