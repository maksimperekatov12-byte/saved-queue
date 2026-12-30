// Китайский пишут без пробелов, поэтому браузер рвёт заголовок посреди слова: «比什凯 / 克的早餐». Здесь между словами ставится <wbr>,
// а в стилях у таких заголовков стоит word-break: keep-all, и строка переносится только там, где слово кончилось.
// Слова находит Intl.Segmenter, WHOLE держит вместе те, которых он не знает.
const WHOLE = '比什凯克 西葫芦 西兰花 小牛肉排 小牛肉 马苏里拉 哈罗米 帕玛森 意式 辣香肠 小扁豆 小香肠 香梨 温沙拉 碎烤土豆 烤土豆 青芥末酱 酸奶油 欧姆蛋 牛油果 三文鱼 华夫饼 波奇饭 薄饼 煎饼 燕麦饼 奶酪碗 星星面 小白菜 鹰嘴豆泥 芹菜根 芝士饼 无麸质 暖一暖 睡过头 长话短说 卡拉OK'.split(' ').sort((a, b) => b.length - a.length);
const NEXT = new Set('和配在去有吃一两三四半也很都不还从给到用请想把被没再就才更最几哪这那要点冰无小大第是您你我他'), OPEN = /[（“‘]$/, SHUT = /^[，。！？、：；）”’%]/, HAN = /[\u4e00-\u9fff]/;
const seg = new Intl.Segmenter('zh', { granularity: 'word' }), known = new RegExp(`(${WHOLE.join('|')})`);

// «在比什凯克，清早去哪儿吃早餐？» → ['在比什凯克，', '清早', '去哪儿', '吃早餐？']
export function phrases(text) {
  const out = []; let glue = true;
  for (const part of text.split(known)) for (const t of WHOLE.includes(part) ? [part] : [...seg.segment(part)].map(x => x.segment)) {
    const one = [...t].length === 1 && HAN.test(t), lead = one && NEXT.has(t), last = out.at(-1) || '';
    if (out.length && (glue || SHUT.test(t) || /^\s/.test(t) || (one && !lead && !SHUT.test(last.at(-1))))) out[out.length - 1] += t; else out.push(t);
    glue = lead || OPEN.test(t);
  }
  return out;
}
// То же для строки с разметкой: теги и &nbsp; остаются на своих местах
export function split(html) {
  let plain = ''; const at = [];
  for (const m of html.matchAll(/<br>|<[^>]+>|&\w+;|[^<&]/gu)) { const t = m[0]; if (t === '<br>') { plain += '\n'; at.push(m.index); } else if (t[0] === '<' && t.length > 1) continue; else if (t === '&NoBreak;') continue; else { const c = t[0] === '&' && t.length > 1 ? (t === '&nbsp;' ? '\u00a0' : '&') : t; plain += c; for (let i = 0; i < c.length; i++) at.push(m.index); } }
  const cut = []; let i = 0;
  for (const line of plain.split('\n')) { let k = i; phrases(line).forEach((p, n) => { if (n && !/\s$/.test(plain.slice(0, k))) cut.push(at[k]); k += p.length; }); i += line.length + 1; }
  return cut.reverse().reduce((s, k) => `${s.slice(0, k)}<wbr>${s.slice(k)}`, html);
}
