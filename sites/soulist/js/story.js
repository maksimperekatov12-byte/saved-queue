// Статьи Soulist: билеты выезжают из-за кулис, когда до них дошли, потом отрывается корешок
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -14% 0px' });
  document.querySelectorAll('.tick').forEach(t => { if (t.getBoundingClientRect().top > innerHeight * .8) { t.classList.add('wait'); io.observe(t); } });
}
