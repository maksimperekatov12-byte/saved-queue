// Статьи: орнаменты и стена, которая трескается, когда до неё дошли
import { mountFriezes } from './friezes.js';
import { reduce } from './core.js';

mountFriezes();
if (!reduce && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('whole'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -34% 0px' });
  document.querySelectorAll('.shard').forEach(s => { if (s.getBoundingClientRect().top > innerHeight * .66) { s.classList.add('whole'); io.observe(s); } });
}
