/* Showreel engine: one paused GSAP timeline, rendered frame by frame via window.seek(t). */
(function () {
  const D = window.DATA;
  const W = D.works;
  const SEG = Object.fromEntries(D.timing.segments.map((s) => [s.key, s]));
  const BEATS = D.beats.map((b) => +(b + D.musicOffset).toFixed(3));
  const END = D.duration;
  const stage = document.getElementById('stage');
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out', duration: 0.6 } });
  window.TL = tl;

  // ---------- helpers ----------
  const SFX = (window.SFX = []);
  const sfx = (type, t, gain = 1) => { SFX.push({ type, t: +(+t).toFixed(3), gain }); };
  const mk = (html, parent = stage) => { const t = document.createElement('template'); t.innerHTML = html.trim(); const el = t.content.firstElementChild; parent.appendChild(el); return el; };
  const beatNear = (t, tol = 0.26) => { let best = null; for (const b of BEATS) if (Math.abs(b - t) <= tol && (best === null || Math.abs(b - t) < Math.abs(best - t))) best = b; return best === null ? t : best; };
  const beatsIn = (a, b) => BEATS.filter((x) => x >= a - 1e-3 && x < b - 1e-3);
  const wt = (key, i, edge = 's') => SEG[key].words[Math.min(i, SEG[key].words.length - 1)][edge];
  const CUT = {};
  const ORDER = ['hook', 'intro', 'result', 'pres', 'sites', 'apps', 'video', 'meta', 'ads', 'auto', 'quality', 'cost', 'offer', 'cred', 'cta']; // the course's key point (result) comes right after the intro, on the music drop
  ORDER.forEach((k) => { CUT[k] = k === 'hook' ? 0 : beatNear(SEG[k].speech_start - 0.08); });
  const nextCut = (k) => { const i = ORDER.indexOf(k); return i + 1 < ORDER.length ? CUT[ORDER[i + 1]] : END; };
  window.CUTS = CUT;

  function scene(t0, t1, cls = '') {
    const el = mk(`<div class="scene ${cls}"></div>`);
    tl.set(el, { visibility: 'visible' }, Math.max(0, t0));
    if (t1 < END) tl.set(el, { visibility: 'hidden' }, t1);
    return el;
  }
  // split text of an element into word spans (keeps nested spans' classes)
  function split(el) {
    const out = [];
    const walk = (node, parent) => {
      for (const ch of Array.from(node.childNodes)) {
        if (ch.nodeType === 3) {
          const parts = ch.textContent.split(/([^\S\u00a0]+)/); // U+00A0 stays inside the word: &nbsp; keeps its glue
          const frag = document.createDocumentFragment();
          for (const p of parts) {
            if (!p) continue;
            if (/^[^\S\u00a0]+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); continue; }
            const s = document.createElement('span'); s.className = 'word'; s.textContent = p; frag.appendChild(s); out.push(s);
          }
          node.replaceChild(frag, ch);
        } else if (ch.nodeType === 1 && ch.tagName !== 'BR' && !ch.classList.contains('word') && !ch.classList.contains('nosplit')) {
          // gradient text: move the gradient onto each word (a clipped parent leaves ghost copies when words move)
          const isGrad = ch.classList.contains('grad'), before = out.length;
          walk(ch, node);
          if (isGrad) { ch.classList.remove('grad'); for (let k = before; k < out.length; k++) out[k].classList.add('grad'); }
        } else if (ch.nodeType === 1 && ch.classList.contains('nosplit')) { ch.classList.add('word'); out.push(ch); }
      }
    };
    walk(el, null);
    return out;
  }
  // reveal words of el so word i lands at times[i] (or evenly from t over dur)
  function wordsIn(el, t, opts = {}) {
    const ws = split(el);
    const times = (opts.times || ws.map((_, i) => t + i * (opts.stagger ?? 0.07))).slice();
    for (let i = times.length; i < ws.length; i++) times[i] = times[times.length - 1] + 0.07; // never leave a word unanimated (invisible)
    ws.forEach((w, i) => tl.fromTo(w, { yPercent: opts.y ?? 70, opacity: 0, rotate: opts.rot ?? 0, filter: 'blur(8px)' },
      { yPercent: 0, opacity: 1, rotate: 0, filter: 'blur(0px)', duration: opts.dur ?? 0.45, ease: 'power3.out' }, times[i]));
    return ws;
  }
  const outUp = (el, t, d = 0.3) => tl.to(el, { y: -80, opacity: 0, duration: d, ease: 'power2.in' }, t);
  const SPARK = `<svg class="spark" viewBox="0 0 24 24"><path fill="#ef7f57" d="M12 1.5l2.3 6.9 6.9 2.3-6.9 2.3L12 19.9l-2.3-6.9L2.8 10.7l6.9-2.3z"/><circle cx="19.5" cy="19" r="2" fill="#ffb25c"/></svg>`;
  const CLOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="#1a0e08" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 6.8V12l3.4 2.2"/></svg>`;

  // ---------- global background ----------
  const bg = mk(`<div class="abs" style="inset:0"></div>`);
  const grid = mk(`<div class="bg-grid"></div>`, bg);
  const g1 = mk(`<div class="bg-glow" style="width:900px;height:900px;left:-260px;top:-200px;background:radial-gradient(circle,#ef7f57 0%,transparent 65%)"></div>`, bg);
  const g2 = mk(`<div class="bg-glow" style="width:1000px;height:1000px;right:-380px;bottom:-260px;background:radial-gradient(circle,#6b4cff 0%,transparent 62%);opacity:.38"></div>`, bg);
  const g3 = mk(`<div class="bg-glow" style="width:700px;height:700px;left:200px;top:900px;background:radial-gradient(circle,#ffb25c 0%,transparent 60%);opacity:.18"></div>`, bg);
  tl.fromTo(bg, { opacity: 0.75 }, { opacity: 1, duration: 0.5, ease: 'none' }, 0); // first frame is the feed thumbnail: never black
  tl.fromTo(grid, { y: 0 }, { y: -900, duration: END, ease: 'none' }, 0);
  tl.fromTo(g1, { x: 0, y: 0 }, { x: 420, y: 760, duration: END, ease: 'sine.inOut' }, 0);
  tl.fromTo(g2, { x: 0, y: 0 }, { x: -360, y: -900, duration: END, ease: 'sine.inOut' }, 0);
  tl.fromTo(g3, { x: 0, y: 0, scale: 1 }, { x: -300, y: -500, scale: 1.4, duration: END, ease: 'sine.inOut' }, 0);

  // =====================================================================
  // 1. HOOK
  // =====================================================================
  {
    const t1 = CUT.intro;
    const sc = scene(0, t1 + 0.4);
    const h = mk(`<div class="abs center-x h-mega" style="top:700px;font-size:104px;white-space:nowrap">Предприниматели!</div>`, sc);
    // visible from frame 0 (the feed thumbnail), punches in as the voice starts
    tl.fromTo(h, { scale: 1.04, opacity: 0.92 }, { scale: 0.94, opacity: 1, duration: 0.3, ease: 'power2.in' }, 0);
    tl.to(h, { scale: 1, duration: 0.9, ease: 'expo.out' }, 0.3);
    tl.to(h, { y: -430, scale: 0.7, duration: 0.7, ease: 'power3.inOut' }, wt('hook', 1) - 0.45); // clear of the first role chip
    // what this is, readable on the very first frame (the feed thumbnail); rides up with the headline
    const tag = mk(`<div class="abs center-x" style="top:850px"><span class="chip" style="font-size:34px;padding:16px 30px"><span class="dot"></span>Научу работать с&nbsp;Claude · офлайн, Бишкек</span></div>`, sc);
    tl.to(tag, { y: -480, scale: 0.85, duration: 0.7, ease: 'power3.inOut' }, wt('hook', 1) - 0.45);
    const q = mk(`<div class="abs center-x h-l" style="top:1290px;padding:0 50px;font-size:74px">Что, если одна нейросеть<br>заменит вам<br><span class="grad">целую команду?</span></div>`, sc);
    const vw = SEG.hook.words; // Что, если одна нейросеть заменит вам целую команду?
    wordsIn(q, 0, { times: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => vw[i].s - 0.05), y: 80 });
    // team roles
    const roles = [
      ['Дизайнер', '#ff8fb1', '✎', 120, 520, -6], ['Веб-разработчик', '#7fb8ff', '&lt;/&gt;', 470, 470, 4], ['Монтажёр', '#ffcf7a', '▶', 640, 640, -3],
      ['Таргетолог', '#7fe0b5', '◎', 110, 760, 3], ['Копирайтер', '#c8a8ff', '¶', 560, 830, -5], ['iOS / Android', '#ff9a6c', '▢', 230, 960, 5],
      ['Аналитик', '#9fe0e8', '▤', 640, 1030, -2],
    ];
    const roleEls = roles.map(([name, col, ic, x, y, r], i) => {
      const e = mk(`<div class="role" style="left:${x}px;top:${y + 120}px"><span class="ic" style="background:${col}22;color:${col}">${ic}</span>${name}</div>`, sc);
      const t = vw[1].s + i * 0.28;
      sfx('pop', t + 0.05, 0.45);
      tl.fromTo(e, { opacity: 0, scale: 0.6, rotate: r * 3, y: 40 }, { opacity: 1, scale: 1, rotate: r, y: 0, duration: 0.55, ease: 'back.out(1.8)' }, t);
      tl.to(e, { y: -18 + (i % 2) * 30, duration: 2.6, ease: 'sine.inOut' }, t + 0.55);
      return e;
    });
    // collapse into one point
    const tc = SEG.hook.speech_end - 0.05;
    roleEls.forEach((e, i) => {
      const r = e.getBoundingClientRect();
      tl.to(e, { x: 540 - (r.left + r.width / 2), y: 900 - (r.top + r.height / 2) - 120, scale: 0.1, opacity: 0, rotate: 0, duration: 0.5, ease: 'power3.in' }, tc + i * 0.025);
    });
    tl.to([h, q, tag], { opacity: 0, y: '-=60', duration: 0.35, ease: 'power2.in' }, tc + 0.1);
    const burst = mk(`<div class="abs" style="left:540px;top:900px;width:20px;height:20px;margin:-10px;border-radius:50%;background:radial-gradient(circle,#ffd2b8,#ef7f57 40%,transparent 70%)"></div>`, sc);
    sfx('suck', tc, 0.8); sfx('impact', tc + 0.42, 0.9);
    tl.fromTo(burst, { scale: 0, opacity: 0 }, { scale: 70, opacity: 0.9, duration: 0.45, ease: 'expo.out' }, tc + 0.42);
    tl.to(burst, { opacity: 0, duration: 0.4 }, tc + 0.75);
  }

  // =====================================================================
  // 2. INTRO — "Это Claude" + chat prompt
  // =====================================================================
  {
    const t0 = CUT.intro - 0.05, t1 = nextCut('intro');
    const sc = scene(t0, t1);
    const h = mk(`<div class="abs center-x h-xl" style="top:330px">Это <span class="grad nosplit">Claude.</span></div>`, sc);
    wordsIn(h, 0, { times: [wt('intro', 0) - 0.05, wt('intro', 1) - 0.05], y: 80 });
    const chat = mk(`<div class="chat" style="top:640px"><div class="prompt"><span class="txt"></span><span class="caret"></span></div>
      <div class="row"><div class="model">${SPARK}<span>Claude</span></div><div class="send"><svg viewBox="0 0 24 24" fill="none" stroke="#1a0e08" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/></svg></div></div></div>`, sc);
    tl.fromTo(chat, { opacity: 0, scale: 0.85, y: 60 }, { opacity: 1, scale: 1, y: 0, duration: 0.7, ease: 'back.out(1.4)' }, t0 + 0.05);
    const prompt = 'Сделай презентацию, сайт с оплатой и приложение';
    const txt = chat.querySelector('.txt');
    const ty0 = t0 + 0.45, ty1 = SEG.intro.speech_end - 0.35;
    const st = { n: 0 };
    tl.to(st, { n: prompt.length, duration: ty1 - ty0, ease: 'none', onUpdate: () => { txt.textContent = prompt.slice(0, Math.round(st.n)); } }, ty0);
    tl.set(txt, { textContent: '' }, 0);
    for (let i = 0; i < prompt.length; i++) if (prompt[i] !== ' ') sfx('type', ty0 + ((i + 0.5) / prompt.length) * (ty1 - ty0), 0.5 + 0.3 * ((i * 7) % 5) / 5);
    const caret = chat.querySelector('.caret');
    for (let t = t0; t < t1; t += 0.5) { tl.set(caret, { opacity: 1 }, t); tl.set(caret, { opacity: 0 }, t + 0.25); }
    const sub = mk(`<div class="abs center-x t-l" style="top:1000px;padding:0 90px;color:var(--cream)">Смотрите, что вы научитесь в&nbsp;нём создавать</div>`, sc);
    const iw = SEG.intro.words; // Это Клод. Смотрите, что вы научитесь в нём создавать.
    wordsIn(sub, 0, { times: [iw[2].s, iw[3].s, iw[4].s, iw[5].s, iw[6].s, iw[8].s].map((x) => x - 0.05) }); // Смотрите, / что / вы / научитесь / в нём / создавать
    const chip = mk(`<div class="abs center-x" style="top:1200px"><span class="chip"><span class="dot"></span>Дальше — реальные проекты, сделанные в Claude</span></div>`, sc);
    tl.fromTo(chip, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5 }, SEG.intro.speech_end - 0.55);
    const send = chat.querySelector('.send');
    tl.to(send, { scale: 0.82, duration: 0.12, ease: 'power2.in' }, t1 - 0.42);
    sfx('click', t1 - 0.34, 1);
    tl.to(send, { scale: 1, duration: 0.2, ease: 'back.out(3)' }, t1 - 0.3);
    tl.to([h, sub, chip], { opacity: 0, y: -50, duration: 0.28, ease: 'power2.in' }, t1 - 0.32);
    tl.to(chat, { scale: 1.6, opacity: 0, duration: 0.3, ease: 'power3.in' }, t1 - 0.36);
  }
  // flash on the drop (the cut after the intro)
  const DROP = nextCut('intro');
  const flash = mk(`<div class="flash"></div>`);
  tl.fromTo(flash, { opacity: 0.0 }, { opacity: 0.42, duration: 0.05, ease: 'none' }, DROP - 0.02);
  tl.to(flash, { opacity: 0, duration: 0.3, ease: 'power2.out' }, DROP + 0.03);

  // =====================================================================
  // category scaffolding
  // =====================================================================
  function category(key, num, kicker, titleHTML, badgeText, opts = {}) {
    const t0 = CUT[key], t1 = opts.until ?? nextCut(key);
    const sc = scene(t0, t1);
    const head = mk(`<div class="cat-head"><div class="kicker">${num} — ${kicker}</div><div class="h-xl">${titleHTML}</div>${badgeText ? `<span class="badge">${CLOCK}${badgeText}</span>` : ''}</div>`, sc);
    const k = head.querySelector('.kicker'), h = head.querySelector('.h-xl'), b = head.querySelector('.badge');
    tl.fromTo(k, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.4 }, t0);
    wordsIn(h, t0 + 0.04, { stagger: 0.06, y: 100, dur: 0.5 });
    if (b) sfx('pop', opts.badgeAt ?? t0 + 0.32, 0.8);
    if (b) tl.fromTo(b, { opacity: 0, scale: 0.6, x: -30 }, { opacity: 1, scale: 1, x: 0, duration: 0.5, ease: 'back.out(2)' }, opts.badgeAt ?? t0 + 0.32);
    const stageEl = mk(`<div class="abs" style="left:0;top:0;width:1080px;height:1920px"></div>`, sc);
    const foot = mk(`<div class="cat-foot"></div>`, sc);
    // exit
    tl.to([head, foot], { opacity: 0, y: -60, duration: 0.22, ease: 'power2.in' }, t1 - 0.22);
    tl.to(stageEl, { opacity: 0, y: -120, scale: 0.96, duration: 0.24, ease: 'power2.in' }, t1 - 0.24);
    return { sc, head, stage: stageEl, foot, t0, t1 };
  }
  // footer caption that changes per work
  function captions(foot, list) { // list: [{t, title, sub}]
    list.forEach((c, i) => {
      const e = mk(`<div class="cap"><div class="t-m">${c.title}</div><div class="made">${SPARK}<span>${c.sub || 'сделано в <b>Claude</b>'}</span></div></div>`, foot);
      tl.fromTo(e, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.3 }, c.t + (i ? 0.03 : 0));
      const tEnd = i + 1 < list.length ? list[i + 1].t : null;
      if (tEnd) tl.to(e, { opacity: 0, y: -18, duration: 0.15, ease: 'power2.in' }, tEnd - 0.15); // fully out before the next one fades in
    });
  }
  // device builders
  function browser(parent, x, y, w, h, urlText) {
    return mk(`<div class="browser" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div class="bar"><i></i><i></i><i></i><div class="url">${urlText || ''}</div></div><div class="view"></div></div>`, parent);
  }
  function phone(parent, x, y, w, h) {
    return mk(`<div class="phone" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div class="screen"></div><div class="notch"></div></div>`, parent);
  }
  // put an image into a viewport and scroll it between t0..t1. img = {src, w, h} (natural px); fits width.
  function scrollImg(view, img, vw, vh, t0, t1, from = 0, to = null, ease = 'power1.inOut') {
    const e = mk(`<img src="${img.src}" style="position:absolute;left:0;top:0;width:${vw}px;display:block">`, view);
    const scale = vw / img.w, ih = img.h * scale;
    const maxY = Math.max(0, ih - vh);
    const a = Math.min(from * scale, maxY), b = Math.min(to == null ? maxY : to * scale, maxY);
    tl.set(e, { y: -a }, 0);
    if (t1 > t0 && b !== a) tl.to(e, { y: -b, duration: t1 - t0, ease }, t0);
    return e;
  }
  // swap content inside a frame: each item gets its own layer that slides in
  function frameSequence(view, vw, vh, items, dir = 'x') { // items: [{img, t0, t1, from, to}]
    items.forEach((it, i) => {
      const layer = mk(`<div class="abs" style="left:0;top:0;width:${vw}px;height:${vh}px;overflow:hidden;background:#fff"></div>`, view);
      scrollImg(layer, it.img, vw, vh, it.t0 + 0.1, it.t1, it.from || 0, it.to, it.ease);
      if (i > 0) tl.fromTo(layer, dir === 'x' ? { xPercent: 100 } : { yPercent: 100 }, dir === 'x' ? { xPercent: 0, duration: 0.38, ease: 'expo.out' } : { yPercent: 0, duration: 0.38, ease: 'expo.out' }, it.t0);
      else tl.set(layer, { xPercent: 0 }, 0);
      tl.set(layer, { zIndex: i + 1 }, 0);
    });
  }
  // play a pre-extracted frame sequence (video/assets/clips/<slug>/f001.jpg ...) inside parent, starting at t0
  function clipSeq(parent, slug, t0, t1, opts = {}) {
    const c = (D.clips || {})[slug];
    if (!c) return null;
    const fit = opts.fit || 'cover';
    // native 30 fps: play a window of the slot's length (never squeeze the whole clip into a short slot), centred on the poster frame
    const last = c.frames - 1;
    const n = Math.max(1, Math.min(last, Math.round((t1 - t0) * 30)));
    const f0 = Math.max(0, Math.min(last - n, Math.round((c.poster_frame || 1) - 1 - n / 2)));
    const img = mk(`<img data-seq="1" src="assets/clips/${slug}/f${String(f0 + 1).padStart(3, '0')}.jpg" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:${fit};display:block">`, parent);
    const st = { f: f0 };
    tl.fromTo(st, { f: f0 }, { f: f0 + n, duration: n / 30, ease: 'none', onUpdate: () => {
      const src = `assets/clips/${slug}/f${String(Math.round(st.f) + 1).padStart(3, '0')}.jpg`;
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    } }, t0);
    return img;
  }
  window.__H = { clipSeq, sfx, mk, tl, scene, wordsIn, split, category, captions, browser, phone, scrollImg, frameSequence, beatsIn, beatNear, SEG, CUT, BEATS, W, END, SPARK, CLOCK, nextCut, wt };
})();
