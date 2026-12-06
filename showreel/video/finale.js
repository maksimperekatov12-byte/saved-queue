/* Finale: quality wall, cost, offer, result, credentials, call to action. */
(function () {
  const H = window.__H;
  const { sfx, mk, tl, scene, wordsIn, beatsIn, beatNear, SEG, CUT, BEATS, W, END, SPARK, nextCut } = H;
  const firstImg = window.__firstImg;
  const w = (k, i) => SEG[k].words[Math.min(i, SEG[k].words.length - 1)].s - 0.06;

  // every work with a usable "first screen" picture
  const EXCL = (window.PLAN && window.PLAN.exclude) || [];
  const TH = (window.PLAN && window.PLAN.thumb) || {};
  const thumbs = Object.keys(W).sort().filter((id) => !EXCL.includes(id)).map((id) => firstImg(id, [...(TH[id] ? [TH[id]] : []), 'desktop-fold', '*', 'mobile-fold'])).filter(Boolean);
  const nWorks = thumbs.length;

  function head(sc, kicker, html, cls = 'h-xl', style = '') {
    const e = mk(`<div class="cat-head" style="${style}"><div class="kicker">${kicker}</div><div class="${cls}">${html}</div></div>`, sc);
    return { e, k: e.querySelector('.kicker'), h: e.querySelector('.' + cls) };
  }
  function exit(els, t1) { tl.to(els, { opacity: 0, y: -60, duration: 0.22, ease: 'power2.in' }, t1 - 0.22); }

  // mosaic wall of all works (used in quality + cta)
  function wall(parent, t0, t1, opts = {}) {
    const cols = opts.cols || 6, rows = opts.rows || 7, TW = opts.tw || 340, TH = Math.round(TW / 1.6), gap = 22;
    const wrap = mk(`<div class="abs" style="left:50%;top:${opts.top ?? 960}px;width:0;height:0"></div>`, parent);
    const plane = mk(`<div class="abs" style="left:${-(cols * (TW + gap)) / 2}px;top:${-(rows * (TH + gap)) / 2}px;width:${cols * (TW + gap)}px;height:${rows * (TH + gap)}px;transform:perspective(2000px) rotateX(${opts.rx ?? 30}deg) rotateZ(${opts.rz ?? -14}deg)"></div>`, wrap);
    let k = opts.offset || 0;
    const colsEls = [];
    for (let c = 0; c < cols; c++) {
      const col = mk(`<div class="abs" style="left:${c * (TW + gap)}px;top:0;width:${TW}px"></div>`, plane);
      for (let r = 0; r < rows + 2; r++) {
        const im = thumbs[k++ % nWorks];
        const tile = mk(`<div class="tile" style="left:0;top:${(r - 1) * (TH + gap)}px;width:${TW}px;height:${TH}px;background:#fff"><img src="${im.src}"></div>`, col);
      }
      colsEls.push(col);
      const dir = c % 2 ? 1 : -1;
      tl.fromTo(col, { y: dir * 120 }, { y: -dir * 120, duration: t1 - t0, ease: 'none' }, t0);
    }
    return { wrap, plane, cols: colsEls };
  }

  // =====================================================================
  // QUALITY
  // =====================================================================
  {
    const t0 = CUT.quality, t1 = CUT.cost;
    const ta = t0 - 0.2; // the wall starts under the previous scene's exit: no empty frame at the cut
    const sc = scene(ta, t1);
    const wl = wall(sc, ta, t1 + 0.4, { top: 1080, rx: 32, rz: -12 });
    const tw = t0 - 0.06;
    tl.fromTo(wl.wrap, { scale: 1.35, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'expo.out' }, tw);
    // tiles flip in, in waves
    wl.cols.forEach((col, ci) => Array.from(col.children).forEach((tile, ri) => {
      tl.fromTo(tile, { opacity: 0, rotateY: 70, z: -200 }, { opacity: 1, rotateY: 0, z: 0, duration: 0.45, ease: 'expo.out' }, tw + 0.025 * (ci + ri));
    }));
    const shade = mk(`<div class="abs" style="inset:0;background:linear-gradient(180deg,#0c0b10 0%,#0c0b10 25%,rgba(12,11,16,.55) 42%,rgba(12,11,16,.15) 60%,rgba(12,11,16,.82) 76%,#0c0b10 84%)"></div>`, sc);
    tl.fromTo(shade, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out' }, ta); // no pop over the previous scene
    const hd = head(sc, 'Качество', 'На уровне<br>конкурентов<br><span class="grad">и&nbsp;лучше</span>', 'h-xl', 'top:236px');
    tl.fromTo(hd.k, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.4 }, t0);
    wordsIn(hd.h, 0, { times: [w('quality', 2), w('quality', 3), w('quality', 4), w('quality', 5)], y: 100 }); // «и лучше» is one unit, shown on «и»
    const foot = mk(`<div class="cat-foot"><div class="cap"><div class="t-m">${nWorks} реальных работ в&nbsp;этом ролике</div><div class="made">${SPARK}<span>сделано с помощью <b>Claude</b></span></div></div></div>`, sc);
    tl.fromTo(foot, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.35 }, t0 + 0.6);
    tl.to([hd.e, foot], { opacity: 0, y: -60, duration: 0.14, ease: 'power2.in' }, t1 - 0.14); // «и лучше» stays readable as long as possible
    tl.to(wl.wrap, { opacity: 0, scale: 1.15, duration: 0.25, ease: 'power2.in' }, t1 - 0.25);
  }

  // =====================================================================
  // COST
  // =====================================================================
  {
    const t0 = CUT.cost, t1 = CUT.offer;
    const sc = scene(t0, t1);
    const hd = head(sc, 'Расходы', 'Из расходов —<br>только подписка', 'h-xl');
    tl.fromTo(hd.k, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.4 }, t0);
    wordsIn(hd.h, 0, { times: [w('cost', 1), w('cost', 2), w('cost', 3), w('cost', 4), w('cost', 5)], y: 100 });
    // VO: А из расходов — только подписка. Начинаем с самой простой — за двадцать долларов в месяц. Она подходит для первых задач.
    // the plan: start with the simplest subscription
    const plan = mk(`<div class="abs center-x" style="top:572px"><span class="chip" style="font-size:36px;padding:14px 30px"><span class="dot"></span>Начинаем с&nbsp;самой простой</span></div>`, sc);
    // enters big in the empty middle while «Начинаем с самой простой» is said, then moves up to make room for the price
    tl.fromTo(plan, { opacity: 0, y: 250, scale: 1.2 }, { opacity: 1, y: 220, scale: 1.45, duration: 0.45, ease: 'back.out(1.8)' }, w('cost', 6) - 0.05);
    tl.to(plan, { y: 0, scale: 1, duration: 0.4, ease: 'power3.inOut' }, w('cost', 12) - 0.3);
    // price
    const pr = mk(`<div class="abs center-x" style="top:672px"><span class="price grad" style="display:inline-block">$<span class="num">20</span></span><span class="h-m" style="margin-left:18px;color:var(--muted)">/мес</span></div>`, sc);
    const num = pr.querySelector('.num');
    const ctr = { v: 0 };
    sfx('pop', w('cost', 12), 1);
    tl.fromTo(pr, { opacity: 0, scale: 0.6, y: 60 }, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: 'back.out(1.8)' }, w('cost', 12) - 0.05);
    tl.fromTo(ctr, { v: 0 }, { v: 20, duration: 0.6, ease: 'power3.out', onUpdate: () => { num.textContent = Math.round(ctr.v); } }, w('cost', 12) - 0.05);
    const sub = mk(`<div class="abs center-x t-l" style="top:978px;color:var(--cream)">${SPARK.replace('class="spark"', 'class="spark" style="width:40px;height:40px;vertical-align:-6px;margin-right:10px"')}подписка Claude</div>`, sc);
    tl.fromTo(sub, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.4 }, w('cost', 13));
    // it fits the first tasks
    const fit = mk(`<div class="abs center-x" style="top:1078px"><span class="chip" style="border-color:rgba(239,127,87,.7);background:rgba(239,127,87,.14);font-size:36px;padding:16px 30px"><span class="check" style="width:38px;height:38px;font-size:23px">✓</span>Подходит для первых задач</span></div>`, sc);
    sfx('pop', w('cost', 16), 0.6);
    tl.fromTo(fit, { opacity: 0, y: 30, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(2)' }, w('cost', 16) - 0.05);
    // specialists crossed out
    const roles = ['Дизайнер', 'Веб-разработчик', 'Монтажёр', 'Таргетолог', 'Копирайтер', 'Аналитик'];
    const box = mk(`<div class="abs" style="left:80px;right:80px;top:1206px;display:flex;flex-wrap:wrap;gap:20px;justify-content:center"></div>`, sc);
    const bs = beatsIn(w('cost', 1), t1 - 0.3);
    roles.forEach((r, i) => {
      const c = mk(`<span class="chip strike" style="font-size:36px;padding:18px 32px;color:var(--muted)">${r}</span>`, box);
      tl.fromTo(c, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.35 }, t0 + 0.05 + i * 0.07);
      const ts = w('cost', 5) + 0.1 + i * 0.12; // struck out on «только подписка»
      sfx('tick', ts, 0.45);
      tl.fromTo(c, { '--s': 0 }, { '--s': 1, duration: 0.22, ease: 'power2.out' }, ts);
      tl.to(c, { opacity: 0.45, duration: 0.2 }, ts + 0.1);
    });
    const foot = mk(`<div class="cat-foot"><div class="cap"><div class="t-m">Вы экономите на&nbsp;специалистах</div><div class="made">${SPARK}<span>работу делаете сами — вместе с <b>Claude</b></span></div></div></div>`, sc);
    tl.fromTo(foot, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.35 }, w('cost', 5) + 0.3);
    exit([hd.e, foot, plan, pr, sub, fit, box], t1);
  }

  // =====================================================================
  // OFFER — individual · offline · Bishkek
  // =====================================================================
  {
    const t0 = CUT.offer, t1 = nextCut('offer');
    const sc = scene(t0, t1);
    // radar rings around the pin
    const rings = mk(`<div class="abs" style="left:155px;top:1275px;width:0;height:0"></div>`, sc);
    for (let i = 0; i < 5; i++) {
      const r = mk(`<div class="abs" style="left:${-150 - i * 120}px;top:${-150 - i * 120}px;width:${300 + i * 240}px;height:${300 + i * 240}px;border-radius:50%;border:2px solid rgba(239,127,87,${0.35 - i * 0.06})"></div>`, rings);
      tl.fromTo(r, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.9, ease: 'expo.out' }, w('offer', 3) + i * 0.06);
    }
    const kick = mk(`<div class="cat-head"><div class="kicker">Формат обучения</div></div>`, sc);
    tl.fromTo(kick, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.4 }, t0);
    const rowsDef = [
      { ic: '<svg viewBox="0 0 24 24" width="64" height="64"><circle cx="12" cy="8" r="4" fill="none" stroke="#1a0e08" stroke-width="2.2"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="#1a0e08" stroke-width="2.2" stroke-linecap="round"/></svg>', t: 'Индивидуально', sub: 'один на один, в вашем темпе', at: Math.max(w('offer', 0), t0 + 0.02) },
      { ic: '<svg viewBox="0 0 24 24" width="64" height="64"><rect x="3" y="5" width="18" height="12" rx="2" fill="none" stroke="#1a0e08" stroke-width="2.2"/><path d="M8 21h8M12 17v4" stroke="#1a0e08" stroke-width="2.2" stroke-linecap="round"/></svg>', t: 'Офлайн', sub: 'за одним столом, на вашем ноутбуке', at: w('offer', 2) },
      { ic: '<svg viewBox="0 0 24 24" width="64" height="64"><path d="M12 22s7-6.6 7-12a7 7 0 10-14 0c0 5.4 7 12 7 12z" fill="none" stroke="#1a0e08" stroke-width="2.2"/><circle cx="12" cy="10" r="2.6" fill="#1a0e08"/></svg>', t: 'В Бишкеке', sub: '', at: w('offer', 3) },
    ];
    rowsDef.forEach((r, i) => {
      const y = 560 + i * 320;
      const row = mk(`<div class="abs" style="left:80px;right:80px;top:${y}px;display:flex;align-items:center;gap:36px"><div style="width:150px;height:150px;flex:none;border-radius:40px;background:linear-gradient(135deg,var(--coral),var(--amber));display:grid;place-items:center;box-shadow:0 20px 60px rgba(239,127,87,.35)">${r.ic}</div><div><div class="h-xl" style="font-size:96px">${r.t}</div>${r.sub ? `<div class="t-m" style="color:var(--muted);margin-top:6px">${r.sub}</div>` : ''}</div></div>`, sc);
      const ic = row.firstChild, tx = row.children[1];
      sfx('pop', r.at, 0.7);
      tl.fromTo(ic, { scale: 0, rotate: -40 }, { scale: 1, rotate: 0, duration: 0.5, ease: 'back.out(2.2)' }, r.at);
      tl.fromTo(tx, { opacity: 0, x: 80, filter: 'blur(8px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.45, ease: 'expo.out' }, r.at + 0.04);
      exit([row], t1);
    });
    exit([kick], t1);
    tl.to(rings, { opacity: 0, scale: 1.3, duration: 0.25, ease: 'power2.in' }, t1 - 0.25);
  }

  // =====================================================================
  // RESULT — the point of the course: a finished result from ONE prompt
  // =====================================================================
  {
    const t0 = CUT.result, t1 = nextCut('result');
    const sc = scene(t0, t1);
    // right after the intro, on the music drop: the prompt typed in the intro was sent, here are the finished results
    // voice: «Главная особенность обучения — готовый результат с одного промта.»
    const hd = mk(`<div class="cat-head"><div class="kicker">Каждый урок</div>
      <div class="h-l lineA" style="font-size:56px;color:var(--muted);margin-bottom:10px;white-space:nowrap">Главная особенность обучения&nbsp;—</div>
      <div class="h-xl lineB" style="font-size:96px">готовый результат<br><span class="grad">с&nbsp;одного промта</span></div></div>`, sc);
    tl.fromTo(hd.querySelector('.kicker'), { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.4 }, t0);
    wordsIn(hd.querySelector('.lineA'), 0, { times: [0, 1, 2].map((i) => w('result', i) - 0.05), y: 90 }); // Главная / особенность / обучения —
    wordsIn(hd.querySelector('.lineB'), 0, { times: [4, 5, 6, 8].map((i) => w('result', i) - 0.05), y: 100 }); // готовый / результат / с одного / промта
    const bs = beatsIn(t0, t1);
    // four real works, each with the one prompt that produced it
    const lessons = [
      { name: 'Презентация', prompt: 'Сделай питч-дек для инвесторов', img: firstImg('deck-loop', ['slide-01']) || firstImg('rw-pitch', ['desktop-fold']) },
      { name: 'Сайт с оплатой', prompt: 'Сделай сайт с оплатой картой', img: firstImg('fairtotal', ['desktop-fold']) },
      { name: 'Приложение', prompt: 'Сделай приложение для клиники', img: firstImg('ratinov', ['patient-app-strip']) || firstImg('coupons', ['partner-overview-dashboard']), cover: true },
      { name: 'Отчёт и расчёты', prompt: 'Посчитай смету по проекту', img: firstImg('smeta', ['desktop-fold']) },
    ].filter((l) => l.img);
    lessons.forEach((l, i) => {
      const y = 640 + i * 184;
      const card = mk(`<div class="abs" style="left:80px;right:80px;top:${y}px;height:168px;border-radius:26px;background:#1b1922;border:2px solid rgba(255,255,255,.09);display:flex;align-items:center;gap:24px;padding:16px;box-shadow:0 24px 60px rgba(0,0,0,.45)">
        <div style="position:relative;width:210px;height:132px;flex:none;border-radius:14px;overflow:hidden;background:${l.img.tc || '#fff'}"><img src="${l.img.src}" style="width:100%;display:block${l.cover ? ';height:100%;object-fit:cover' : ''}"></div>
        <div style="flex:1;min-width:0"><div class="h-m" style="font-size:44px">${l.name}</div><div class="t-s" style="color:var(--muted);margin-top:6px;white-space:nowrap">«${l.prompt}»</div></div>
        <span class="chip one" style="flex:none;font-size:24px;padding:10px 18px;gap:10px;border-color:rgba(127,224,181,.55);background:rgba(127,224,181,.12)"><span class="check" style="width:30px;height:30px;font-size:18px">✓</span>1 промт</span></div>`, sc);
      const at = Math.max(t0 + 0.02, (bs[i] ?? t0 + i * 0.5) - 0.06); // one card per beat from the drop
      tl.fromTo(card, { opacity: 0, x: i % 2 ? 300 : -300, rotate: i % 2 ? 3 : -3 }, { opacity: 1, x: 0, rotate: 0, duration: 0.45, ease: 'expo.out' }, at);
      const one = w('result', 6) + i * 0.1; // the «1 промт» chips light up on «с одного промта»
      sfx('tick', one, 0.7);
      tl.fromTo(card.querySelector('.one'), { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2.4)' }, one);
      exit([card], t1);
    });
    const foot = mk(`<div class="cat-foot"><div class="cap"><div class="t-m">Не черновик, а&nbsp;готовый результат</div><div class="made">${SPARK}<span>с одного промта в <b>Claude</b></span></div></div></div>`, sc);
    tl.fromTo(foot, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.35 }, t0 + 0.7);
    exit([hd, foot], t1);
  }

  // =====================================================================
  // CREDENTIALS
  // =====================================================================
  {
    const t0 = CUT.cred, t1 = CUT.cta;
    const sc = scene(t0, t1);
    const ringWrap = mk(`<div class="abs" style="left:540px;top:1010px;width:0;height:0"></div>`, sc);
    const ringA = mk(`<div class="abs" style="left:-430px;top:-430px;width:860px;height:860px;border-radius:50%;border:2px dashed rgba(239,127,87,.35)"></div>`, ringWrap);
    const ringB = mk(`<div class="abs" style="left:-340px;top:-340px;width:680px;height:680px;border-radius:50%;border:2px solid rgba(255,178,92,.18)"></div>`, ringWrap);
    tl.fromTo(ringA, { rotate: 0, scale: 0.6, opacity: 0 }, { rotate: 40, scale: 1, opacity: 1, duration: t1 - t0, ease: 'none' }, t0);
    tl.fromTo(ringB, { rotate: 0, scale: 0.6, opacity: 0 }, { rotate: -30, scale: 1, opacity: 1, duration: t1 - t0, ease: 'none' }, t0);
    tl.fromTo([ringA, ringB], { opacity: 0 }, { opacity: 1, duration: 0.5 }, t0);
    const kick = mk(`<div class="cat-head"><div class="kicker">Кто ведёт</div></div>`, sc);
    tl.fromTo(kick, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.4 }, t0);
    const l1 = mk(`<div class="abs center-x h-l" style="top:700px">Преподаватель прошёл<br>обучение от</div>`, sc);
    wordsIn(l1, 0, { times: [w('cred', 0), w('cred', 1), w('cred', 2), w('cred', 3)], y: 90 });
    const l2 = mk(`<div class="abs center-x" style="top:930px"><span class="h-xl" style="font-size:128px;display:inline-block;color:var(--cream)">Anthropic</span></div>`, sc);
    sfx('shimmer', w('cred', 4), 0.8);
    tl.fromTo(l2.firstChild, { opacity: 0, scale: 1.25, filter: 'blur(14px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.55, ease: 'expo.out' }, w('cred', 4));
    const l3 = mk(`<div class="abs center-x h-m" style="top:1140px;color:var(--cream)">создателей Claude</div>`, sc);
    wordsIn(l3, 0, { times: [w('cred', 6), w('cred', 7)], y: 80 });
    exit([kick, l1, l2, l3], t1);
    tl.to(ringWrap, { opacity: 0, scale: 1.4, duration: 0.25, ease: 'power2.in' }, t1 - 0.25);
  }

  // =====================================================================
  // CTA / end card
  // =====================================================================
  {
    const t0 = CUT.cta, t1 = END;
    const sc = scene(t0, t1 + 1);
    const wl = wall(sc, t0, t1 + 1, { top: 960, rx: 26, rz: -12, tw: 300, rows: 8, cols: 7, offset: 5 });
    tl.fromTo(wl.wrap, { opacity: 0, scale: 1.3 }, { opacity: 0.22, scale: 1, duration: 1.2, ease: 'expo.out' }, t0);
    mk(`<div class="abs" style="inset:0;background:radial-gradient(ellipse 70% 45% at 50% 50%, rgba(12,11,16,.92) 0%, rgba(12,11,16,.75) 60%, rgba(12,11,16,.5) 100%)"></div>`, sc);
    const card = mk(`<div class="abs" style="left:70px;right:70px;top:380px;height:1100px;border-radius:48px;background:linear-gradient(180deg,#1c1a23,#141219);border:2px solid rgba(255,255,255,.10);box-shadow:0 60px 160px rgba(0,0,0,.7)"></div>`, sc);
    tl.fromTo(card, { opacity: 0, y: 120, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'expo.out' }, t0);
    const k = mk(`<div class="abs center-x kicker" style="top:450px">Claude для предпринимателей · обучение</div>`, sc);
    tl.fromTo(k, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4 }, t0 + 0.1);
    const h = mk(`<div class="abs center-x h-xl" style="top:530px;font-size:116px">Пишите<br>в&nbsp;личные<br><span class="grad">сообщения</span></div>`, sc);
    wordsIn(h, 0, { times: [Math.max(w('cta', 0), t0 + 0.08), w('cta', 1), w('cta', 3)], y: 100 }); // Пишите / в личные / сообщения; never before the card
    // message button
    const btn = mk(`<div class="abs" style="left:50%;top:930px;transform:translateX(-50%)"><div style="display:inline-flex;align-items:center;gap:20px;padding:30px 54px;border-radius:999px;background:linear-gradient(92deg,var(--coral),var(--amber));color:#1a0e08;font-weight:800;font-size:46px;box-shadow:0 24px 70px rgba(239,127,87,.45);white-space:nowrap"><svg width="50" height="50" viewBox="0 0 24 24"><path d="M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1H9l-5 4V6a1 1 0 011-1z" fill="#1a0e08"/></svg>Написать сообщение</div></div>`, sc);
    const bInner = btn.firstChild;
    sfx('pop', w('cta', 3) + 0.25, 1);
    tl.fromTo(bInner, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2.2)' }, w('cta', 3) + 0.25);
    // gentle pulse on beats until the end
    beatsIn(w('cta', 3) + 0.9, t1).forEach((b, i) => { if (i % 2 === 0) { tl.to(bInner, { scale: 1.06, duration: 0.1, ease: 'power2.out' }, b); tl.to(bInner, { scale: 1, duration: 0.35, ease: 'power2.out' }, b + 0.1); } });
    // tap
    const tap = mk(`<div class="abs" style="left:640px;top:945px;width:90px;height:90px;border-radius:50%;background:rgba(255,255,255,.85);opacity:0"></div>`, sc);
    tl.fromTo(tap, { opacity: 0, scale: 1.6, x: 120, y: 120 }, { opacity: 0.9, scale: 1, x: 0, y: 0, duration: 0.45, ease: 'power3.out' }, w('cta', 3) + 0.9);
    tl.to(tap, { scale: 0.7, duration: 0.1 }, w('cta', 3) + 1.4);
    sfx('click', w('cta', 3) + 1.4, 1);
    tl.to(bInner, { scale: 0.94, duration: 0.1 }, w('cta', 3) + 1.4);
    tl.to(bInner, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, w('cta', 3) + 1.5);
    tl.to(tap, { opacity: 0, scale: 1.8, duration: 0.4 }, w('cta', 3) + 1.5);
    // chips row
    const chips = mk(`<div class="abs" style="left:100px;right:100px;top:1110px;display:flex;justify-content:center;gap:16px;flex-wrap:wrap"><span class="chip"><span class="dot"></span>Индивидуально</span><span class="chip"><span class="dot"></span>Офлайн</span><span class="chip"><span class="dot"></span>Бишкек</span></div>`, sc);
    Array.from(chips.children).forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.35, ease: 'back.out(2)' }, w('cta', 1) + i * 0.1));
    // fact printed on vibecoding.kg (section «Стоимость»)
    const free = mk(`<div class="abs center-x" style="top:1195px"><span class="chip" style="border-color:rgba(239,127,87,.7);background:rgba(239,127,87,.14);font-size:34px;padding:16px 30px"><span class="check" style="width:36px;height:36px;font-size:22px">✓</span>Первая встреча — бесплатно</span></div>`, sc);
    sfx('pop', w('cta', 2), 0.6);
    tl.fromTo(free, { opacity: 0, y: 30, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(2)' }, w('cta', 2));
    const site = mk(`<div class="abs center-x" style="top:1290px;font-weight:800;font-size:64px;letter-spacing:-0.03em;color:#f3efe9">vibecoding<span style="color:var(--coral)">.kg</span></div>`, sc);
    tl.fromTo(site, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.45, ease: 'expo.out' }, w('cta', 3) + 1.0);
    const made = mk(`<div class="abs center-x" style="top:1385px"><span class="made" style="font-size:30px">${SPARK}<span>Научу получать готовый результат с&nbsp;одного промта</span></span></div>`, sc);
    tl.fromTo(made, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4 }, w('cta', 3) + 1.1);
  }

  window.__S2 = true;
})();
