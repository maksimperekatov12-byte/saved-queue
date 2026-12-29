// GET /menu/live?v=отпечаток. Страница меню готова заранее, а здесь она узнаёт, не сменились ли цены на menu.soulist.kg.
// 204: всё как на странице. 200: свежее меню текстом, страница сама обновит строки. Ошибка: страница остаётся с ценами последней сборки.
// На бесплатном плане у функции 10 мс счёта, поэтому разбирает меню не она, а браузер (js/menu/source.js).
import { HOME, PARTS, pack, stamp } from '../../js/menu/source.js';

const FRESH = 300; // столько секунд один ответ служит всем гостям

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url), key = new Request(url.origin + '/menu/live'), cache = caches.default;
  let kept = await cache.match(key).catch(() => null);
  if (!kept || Date.now() - kept.headers.get('x-at') > FRESH * 1000) try {
    const text = pack(await Promise.all(PARTS.map(async id => {
      const r = await fetch(`${HOME}/${id}`, { headers: { RSC: '1' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(id + ' ' + r.status);
      return r.text();
    })));
    // В хранилище ответ лежит сутки: если menu.soulist.kg не отвечает, есть что отдать
    kept = new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'x-at': String(Date.now()), 'x-stamp': await stamp(text) } });
    waitUntil(cache.put(key, kept.clone()));
  } catch (e) { if (!kept) return new Response(null, { status: 502, headers: { 'Cache-Control': 'no-store' } }); }
  const v = kept.headers.get('x-stamp'), head = { 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'x-stamp': v, 'x-at': kept.headers.get('x-at') };
  return v === url.searchParams.get('v') ? new Response(null, { status: 204, headers: head }) : new Response(kept.body, { headers: { ...head, 'Content-Type': 'text/plain; charset=utf-8' } });
}
