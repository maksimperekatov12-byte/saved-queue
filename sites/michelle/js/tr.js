// Языки. Все слова в скриптах написаны по-русски, а перевод приходит вместе со страницей:
// window.WORDS кладёт в неё сборщик sites/lang/build.mjs. На русских страницах его нет, и tr возвращает сами слова.
const W = globalThis.WORDS || null;
let on = !!W;

export const lang = W ? W.lang : 'ru';
export const fill = (t, slots) => slots ? t.replace(/\{(\w+)\}/g, (_, k) => slots[k]) : t;
export const tr = (s, slots) => fill(on && s && W.s[s.replace(/\u00a0/g, ' ')] || s, slots);
export const T = s => s;                                       // строка в данных: переведётся, когда её покажут
export const pack = () => on ? W.night : null;                 // названия дней и месяцев, порядок слов в дате

// То же самое по-русски: так заявка с иностранной страницы понятна администратору
export function inRussian(fn) { const was = on; on = false; try { return fn(); } finally { on = was; } }
export const forStaff = lang !== 'ru' && lang !== 'ky';

// В китайском свои знаки препинания, и пробелов между фразами нет
export const neat = s => on && lang === 'zh' ? s.replace(/\. (?=[\u4e00-\u9fff“])/g, '。').replace(/([。！？，：；）]) +/g, '$1').replace(/: /g, '：').replace(/, /g, '，').replace(/\.$/gm, '。').replace(/ ?\(/g, '（').replace(/\)/g, '）') : s;
