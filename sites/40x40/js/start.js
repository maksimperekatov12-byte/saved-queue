// До первого кадра: можно ли показывать живой город, зима ли на улице. Если скрипты не дошли, страница остаётся простой и читаемой.
(function () {
  var c = document.documentElement.classList, d = new Date(Date.now() + 6 * 36e5), m = d.getUTCMonth() + 1, gl = false;
  try { gl = !!window.WebGL2RenderingContext && !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { gl = false; }
  c.add('js'); if (gl) c.add('live');
  if (m > 11 || m < 3) c.add('snowy');                               // снег на карнизах с декабря по февраль
  if (m === 12 || (m === 1 && d.getUTCDate() < 16)) c.add('fest');   // гирлянды и снежинки до середины января
  var plain = function () { c.remove('js', 'live'); };
  window.guard = setTimeout(plain, 7000);
  addEventListener('error', function (e) { var t = e.target; if (window.guard && (t === window || (t && t.tagName === 'SCRIPT') || (t && t.rel === 'modulepreload'))) { clearTimeout(window.guard); window.guard = 0; plain(); } }, true);
})();
