// До первого кадра: можно ли показывать живую сцену. Если скрипты не дошли, страница остаётся простой и читаемой.
(function () {
  var c = document.documentElement.classList, gl = false;
  try { gl = !!window.WebGL2RenderingContext && !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { gl = false; }
  c.add('js'); if (gl) c.add('live');
  var plain = function () { c.remove('js', 'live'); };
  window.guard = setTimeout(plain, 7000);
  addEventListener('error', function (e) { var t = e.target; if (window.guard && (t === window || (t && t.tagName === 'SCRIPT') || (t && t.rel === 'modulepreload'))) { clearTimeout(window.guard); window.guard = 0; plain(); } }, true);
})();
