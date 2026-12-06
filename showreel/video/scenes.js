/* Category scenes and finale. Uses helpers exported by main.js as window.__H */
(function () {
  const H = window.__H;
  const { clipSeq, sfx, mk, tl, scene, wordsIn, category, captions, browser, phone, scrollImg, beatsIn, beatNear, SEG, CUT, BEATS, W, END, SPARK, nextCut, wt } = H;
  const IMG = (id, key) => (W[id] && W[id].img && W[id].img[key]) || null;
  const firstImg = (id, keys) => {
    for (const k of keys) {
      if (k === '*') { // any extra screen (not the full-page captures)
        const ks = Object.keys((W[id] && W[id].img) || {}).filter((x) => !['desktop', 'mobile', 'mobile-fold'].includes(x)).sort();
        if (ks.length) return IMG(id, ks[0]);
        continue;
      }
      if (k.length > 1 && k.endsWith('*')) { // prefix match
        const ks = Object.keys((W[id] && W[id].img) || {}).filter((x) => x.startsWith(k.slice(0, -1))).sort();
        if (ks.length) return IMG(id, ks[0]);
        continue;
      }
      const i = IMG(id, k); if (i) return i;
    }
    return null;
  };
  window.__firstImg = firstImg;
  const PLAN = window.PLAN || {};
  // generic list resolver: [{id, key|keys, title, ...}] -> only those with an image
  const resolve = (list) => list.map((it) => ({ ...it, img: firstImg(it.id, it.keys || [it.key]) })).filter((it) => it.img);
  // a web screenshot on a phone screen: below a status-bar inset (clear of the notch), the screen filled with the shot's own edge colours
  const INSET = 44;
  function phoneShot(box, img, w, h, t0, t1, from, to, ease) {
    box.style.background = `linear-gradient(180deg, ${img.tc || '#0b0b0d'} 0 50%, ${img.bc || '#0b0b0d'} 50% 100%)`;
    const inner = mk(`<div class="abs" style="left:0;top:${INSET}px;width:${w}px;height:${h - INSET}px;overflow:hidden"></div>`, box);
    scrollImg(inner, img, w, h - INSET, t0, t1, from, to, ease);
    return inner;
  }
  const beatSlots = (t0, t1, n) => { // n start times on beats within [t0, t1)
    const bs = [t0, ...beatsIn(t0 + 0.25, t1)]; // first item right at the cut, then on beats
    if (bs.length >= n) { const step = bs.length / n; return Array.from({ length: n }, (_, i) => bs[Math.floor(i * step)]); }
    return Array.from({ length: n }, (_, i) => t0 + (i * (t1 - t0)) / n);
  };

  // =====================================================================
  // 01 PRESENTATIONS — a deck of slides stacking on each beat
  // =====================================================================
  {
    const c = category('pres', '01', 'Презентации', 'Презентации', 'от 1 часа');
    const slides = resolve(PLAN.pres || []);
    const n = slides.length;
    const starts = beatSlots(c.t0 + 0.1, c.t1 - 0.25, n);
    const SW = 920, SH = 518, X = 80, Y = 720; // 16:9 slides
    slides.forEach((s, i) => {
      const fr = mk(`<div class="slide" style="left:${X}px;top:${Y}px;width:${SW}px;height:${SH}px"></div>`, c.stage);
      scrollImg(fr, s.img, SW, SH, starts[i], c.t1, s.from || 0, s.to ?? (s.from || 0) + 140, 'none');
      tl.set(fr, { zIndex: 10 + i, transformPerspective: 1600 }, 0);
      if (i > 0) sfx('swish', starts[i], 0.45);
      tl.set(fr, { opacity: 0 }, 0); tl.set(fr, { opacity: 1 }, starts[i]); // enters opaque from off-screen: never see-through
      tl.fromTo(fr, { x: 1100, rotateY: -38, scale: 0.86 }, { x: 0, rotateY: 0, scale: 1, duration: 0.5, ease: 'expo.out' }, starts[i]);
      for (let j = i + 1; j < n; j++) { // push back when later slides arrive
        const depth = j - i;
        tl.to(fr, { y: -46 * depth, scale: 1 - 0.06 * depth, opacity: depth > 2 ? 0 : 1 - 0.28 * depth, duration: 0.45, ease: 'expo.out' }, starts[j]);
      }
    });
    captions(c.foot, slides.filter((s, i) => i === 0 || s.title !== slides[i - 1].title).map((s) => ({ t: starts[slides.indexOf(s)], title: s.title })));
  }

  // =====================================================================
  // 02 WEBSITES — browser + phone, payment flow highlighted
  // =====================================================================
  {
    const c = category('sites', '02', 'Сайты', 'Сайты с&nbsp;оплатой', 'от 1 дня');
    const items = resolve(PLAN.sites || []);
    const BW = 940, BH = 610, BX = 70, BY = 640;
    const b = browser(c.stage, BX, BY, BW, BH, '');
    tl.fromTo(b, { opacity: 0, y: 140, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'expo.out' }, c.t0 + 0.05);
    const view = b.querySelector('.view'), url = b.querySelector('.url');
    const starts = items.map((it, i) => it.at != null ? beatNear(c.t0 + it.at) : null);
    const n = items.length;
    const auto = beatSlots(c.t0 + 0.05, c.t1 - 0.3, n);
    items.forEach((it, i) => { if (starts[i] == null) starts[i] = auto[i]; });
    items.forEach((it, i) => {
      const t0 = i === 0 ? 0 : starts[i];
      const t1 = i + 1 < n ? starts[i + 1] : c.t1;
      const layer = mk(`<div class="abs" style="left:0;top:0;width:${BW}px;height:${BH - 58}px;overflow:hidden;background:${it.img.bc || '#fff'}"></div>`, view);
      scrollImg(layer, it.img, BW, BH - 58, Math.max(starts[i], c.t0) + 0.15, t1, it.from || 0, it.to ?? null, 'power1.inOut');
      tl.set(layer, { zIndex: i + 1 }, 0);
      if (i > 0) tl.fromTo(layer, { xPercent: it.sameSite ? 0 : 100, opacity: it.sameSite ? 0 : 1 }, { xPercent: 0, opacity: 1, duration: it.sameSite ? 0.2 : 0.4, ease: 'expo.out' }, starts[i]);
      const u = mk(`<span class="abs" style="left:18px;top:6px;opacity:0">${it.url || ''}</span>`, url);
      tl.set(u, { opacity: 1 }, t0); if (i + 1 < n) tl.set(u, { opacity: 0 }, t1);
      if (it.toast) {
        const toast = mk(`<div class="abs" style="left:${BX + 40}px;top:${BY + BH - 130}px;z-index:30"><span class="chip" style="background:#10261b;border-color:#2f7a55;font-size:32px;padding:18px 30px"><span class="check" style="width:40px;height:40px;font-size:24px">✓</span>${it.toast}</span></div>`, c.stage);
        sfx('ding', starts[i] + 0.25, 1);
        tl.fromTo(toast, { opacity: 0, y: 40, scale: 0.8 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(2)' }, starts[i] + 0.25);
        tl.to(toast, { opacity: 0, y: -20, duration: 0.2 }, t1 - 0.1);
      }
    });
    // phone with mobile versions
    const ph = (PLAN.sitesPhone ? resolve(PLAN.sitesPhone) : []);
    if (ph.length) {
      const P = phone(c.stage, 730, 880, 290, 600);
      const pi = Math.max(0, items.findIndex((it) => it.phone)); // the phone joins with the payment item it belongs to
      const p0 = pi ? starts[pi] : c.t0 + 0.35;
      tl.set(P, { opacity: 0 }, 0); tl.set(P, { opacity: 1 }, p0); // slides in opaque: nothing shows through it
      tl.fromTo(P, { x: 420, rotate: 12 }, { x: 0, rotate: 4, duration: 0.6, ease: 'expo.out' }, p0);
      const scr = P.querySelector('.screen');
      const pst = PLAN.sitesPhoneAt ? PLAN.sitesPhoneAt.map((a) => c.t0 + a) : beatSlots(p0, c.t1 - 0.3, ph.length);
      pst[0] = p0;
      ph.forEach((it, i) => {
        const layer = mk(`<div class="abs" style="left:0;top:0;width:258px;height:568px;overflow:hidden"></div>`, scr);
        const t1 = i + 1 < ph.length ? pst[i + 1] : c.t1;
        phoneShot(layer, it.img, 258, 568, pst[i] + 0.1, t1, it.from || 0, it.to ?? null, 'power1.inOut');
        tl.set(layer, { zIndex: i + 1 }, 0);
        if (i > 0) tl.fromTo(layer, { yPercent: 100 }, { yPercent: 0, duration: 0.4, ease: 'expo.out' }, pst[i]);
        if (it.toast) { // small confirmation badge over the phone
          const toast = mk(`<div class="abs" style="left:560px;top:1415px;z-index:30"><span class="chip" style="background:#10261b;border-color:#2f7a55;font-size:28px;padding:14px 24px"><span class="check" style="width:34px;height:34px;font-size:20px">✓</span>${it.toast}</span></div>`, c.stage);
          sfx('ding', pst[i] + 0.12, 0.8);
          tl.fromTo(toast, { opacity: 0, y: 30, scale: 0.8 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(2)' }, pst[i] + 0.12);
          tl.to(toast, { opacity: 0, duration: 0.2 }, c.t1 - 0.2);
        }
      });
    }
    captions(c.foot, items.filter((it, i) => i === 0 || it.title !== items[i - 1].title).map((it) => ({ t: starts[items.indexOf(it)], title: it.title })));
  }

  // =====================================================================
  // 03 APPS — fanned phones, then a web app
  // =====================================================================
  {
    const c = category('apps', '03', 'Приложения', 'iOS · Android · Web', 'прототип за 1–2 дня');
    const groups = (PLAN.apps || []).map((g) => ({ ...g, screens: resolve(g.screens || []), web: g.web ? resolve([g.web])[0] : null })).filter((g) => g.screens.length || g.web);
    const n = groups.length;
    const gst = beatSlots(c.t0 + 0.05, c.t1 - 0.3, n);
    const PW = 320, PH = 668;
    const pos = [{ x: 380, y: 640, r: 0, s: 1, z: 3 }, { x: 95, y: 700, r: -8, s: 0.86, z: 2 }, { x: 665, y: 700, r: 8, s: 0.86, z: 2 }];
    groups.forEach((g, gi) => {
      const t0 = gst[gi], t1 = gi + 1 < n ? gst[gi + 1] : c.t1;
      const grp = mk(`<div class="abs" style="inset:0"></div>`, c.stage);
      tl.set(grp, { opacity: 0 }, 0); tl.set(grp, { opacity: 1 }, t0);
      if (gi + 1 < n) tl.to(grp, { opacity: 0, y: -60, scale: 0.94, duration: 0.2, ease: 'power2.in' }, t1 - 0.21); // fully out before the next group
      if (g.web) {
        const b = browser(grp, 70, 660, 940, 640, g.web.url || '');
        scrollImg(b.querySelector('.view'), g.web.img, 940, 582, t0 + 0.2, t1, g.web.from || 0, g.web.to ?? null);
        tl.fromTo(b, { opacity: 0, y: 160, rotateX: 18, transformPerspective: 1400 }, { opacity: 1, y: 0, rotateX: 0, duration: 0.6, ease: 'expo.out' }, t0);
      } else {
        g.screens.slice(0, 3).forEach((s, i) => {
          const p = pos[i];
          const P = phone(grp, p.x, p.y, PW, PH);
          tl.set(P, { zIndex: p.z }, 0);
          const scr = P.querySelector('.screen');
          phoneShot(scr, s.img, PW - 32, PH - 32, t0 + 0.3, t1, s.from || 0, s.to ?? (s.scroll ? null : 0), 'power1.inOut');
          const nx = s.then ? firstImg(s.then.id, [s.then.key]) : null;
          if (nx) { // the screen changes state mid-shot (e.g. QR -> redeemed)
            const ov = mk(`<div class="abs" style="left:0;top:0;width:${PW - 32}px;height:${PH - 32}px;z-index:2;opacity:0"></div>`, scr);
            phoneShot(ov, nx, PW - 32, PH - 32, 0, 0, 0, 0);
            const ts = t0 + Math.min(0.7, (t1 - t0) * 0.55);
            tl.fromTo(ov, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.18, ease: 'power2.out' }, ts);
            sfx('ding', ts + 0.05, 0.7);
          }
          tl.fromTo(P, { opacity: 0, y: 260, rotate: p.r * 2.5, scale: p.s * 0.9 }, { opacity: 1, y: 0, rotate: p.r, scale: p.s, duration: 0.6, ease: 'expo.out' }, t0 + (i === 0 ? 0 : 0.08 + i * 0.05));
        });
      }
    });
    captions(c.foot, groups.map((g, gi) => ({ t: gst[gi], title: g.title })));
  }

  // =====================================================================
  // 04 VIDEO
  // =====================================================================
  {
    const c = category('video', '04', 'Видео', '<span style="font-size:100px">Монтаж<br>и&nbsp;генерация видео</span>', '30 мин – 1,5 ч', { until: CUT.meta });
    const CT = PLAN.clipText || {};
    const clipsAll = (window.DATA.clips ? Object.values(window.DATA.clips) : []).map((x) => ({ ...x, ...(CT[x.slug] || {}) }));
    const wanted = (PLAN.clips || []).map((slug) => clipsAll.find((x) => x.slug === slug)).filter(Boolean);
    const clips = wanted.length ? wanted : clipsAll.filter((x) => x.series).concat(clipsAll.filter((x) => !x.series)).slice(0, 4);
    if (clips.length) {
      // a vertical player in the middle, clips cut on beats, an edit timeline underneath
      const n = clips.length;
      const st = beatSlots(c.t0 + 0.05, c.t1 - 0.15, n);
      const PW = 440, PH = 780, PX = (1080 - PW) / 2, PY = 690;
      const player = mk(`<div class="slide" style="left:${PX}px;top:${PY}px;width:${PW}px;height:${PH}px;border-radius:44px;background:#000;border:3px solid rgba(255,255,255,.12)"></div>`, c.stage);
      tl.fromTo(player, { opacity: 0, scale: 0.85, y: 90, rotate: -3 }, { opacity: 1, scale: 1, y: 0, rotate: 0, duration: 0.55, ease: 'expo.out' }, c.t0 + 0.02);
      clips.forEach((cl, i) => {
        const t0 = st[i], t1 = i + 1 < n ? st[i + 1] : c.t1 + 0.3;
        const wide = cl.w > cl.h;
        const layer = mk(`<div class="abs" style="inset:0;overflow:hidden;background:#000"></div>`, player);
        if (wide) { // 16:9 source: blurred fill behind, sharp clip in the middle
          const bgL = mk(`<div class="abs" style="inset:-40px;filter:blur(28px) brightness(.55)"></div>`, layer);
          clipSeq(bgL, cl.slug, t0, t1);
          const mid = mk(`<div class="abs" style="left:0;right:0;top:${(PH - PW * 9 / 16) / 2}px;height:${PW * 9 / 16}px;overflow:hidden"></div>`, layer);
          clipSeq(mid, cl.slug, t0, t1);
        } else clipSeq(layer, cl.slug, t0, t1);
        tl.set(layer, { zIndex: i + 1, opacity: 0 }, 0);
        tl.set(layer, { opacity: 1 }, t0);
        if (i > 0) { tl.fromTo(layer, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.22, ease: 'power3.out' }, t0); sfx('swish', t0, 0.35); }
        if (i + 1 < n) tl.set(layer, { opacity: 0 }, t1 + 0.25);
      });
      // the clips are realistic AI-generated video: say so on the player
      const ai = mk(`<div class="abs" style="left:22px;top:22px;z-index:22;display:inline-flex;align-items:center;gap:10px;padding:10px 18px;border-radius:999px;background:rgba(12,11,16,.62);border:1.5px solid rgba(255,255,255,.22);font:700 24px IDisp;color:#fff;backdrop-filter:blur(6px)">${SPARK}<span>ИИ-генерация</span></div>`, player);
      tl.fromTo(ai, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }, c.t0 + 0.35);
      // player chrome: progress + series label
      const ui = mk(`<div class="abs" style="left:0;right:0;bottom:0;height:200px;z-index:20;background:linear-gradient(transparent,rgba(0,0,0,.8))"></div>`, player);
      const lab = mk(`<div class="abs" style="left:30px;right:30px;bottom:52px;z-index:21;font:700 30px IDisp;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.6)"></div>`, player);
      const bar = mk(`<div class="abs" style="left:30px;right:30px;bottom:30px;height:6px;border-radius:3px;z-index:21;background:rgba(255,255,255,.25)"><div style="width:100%;height:100%;border-radius:3px;background:var(--coral);transform-origin:left;transform:scaleX(0)"></div></div>`, player);
      tl.fromTo(bar.firstChild, { scaleX: 0 }, { scaleX: 1, duration: c.t1 - c.t0, ease: 'none' }, c.t0);
      clips.forEach((cl, i) => { tl.set(lab, { textContent: cl.label || cl.what_ru || '' }, st[i]); });
      tl.set(lab, { textContent: '' }, 0);
      // edit timeline (clip blocks) under the player
      const trk = mk(`<div class="abs" style="left:120px;right:120px;top:${PY + PH + 12}px;height:14px;display:flex;gap:6px"></div>`, c.stage);
      clips.forEach((cl, i) => {
        const blk = mk(`<div style="flex:1;border-radius:6px;background:${['#ef7f57', '#ffb25c', '#c98bff', '#7fb8ff', '#7fe0b5'][i % 5]};opacity:.35"></div>`, trk);
        tl.to(blk, { opacity: 1, duration: 0.15 }, st[i]);
      });
      tl.fromTo(trk, { opacity: 0 }, { opacity: 1, duration: 0.3 }, c.t0 + 0.3);
      captions(c.foot, clips.map((cl, i) => ({ t: st[i], title: cl.caption || cl.what_ru, sub: cl.sub })).filter((x, i, arr) => i === 0 || x.title !== arr[i - 1].title));
    } else {
      const items = resolve(PLAN.video || []);
      const st = beatSlots(c.t0 + 0.05, c.t1 - 0.2, Math.max(1, items.length));
      items.forEach((it, i) => {
        const t0 = st[i], t1 = i + 1 < items.length ? st[i + 1] : c.t1;
        const box = it.vertical ? { x: 250, y: 600, w: 580, h: 900 } : { x: 70, y: 660, w: 940, h: 620 };
        const fr = mk(`<div class="slide" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;border-radius:${it.vertical ? 40 : 22}px;background:#000"></div>`, c.stage);
        const inner = mk(`<div class="abs" style="inset:0;overflow:hidden"></div>`, fr);
        scrollImg(inner, it.img, box.w, box.h, t0 + 0.1, t1 + 0.3, it.from || 0, it.to ?? null, 'none');
        tl.set(fr, { opacity: 0 }, 0);
        tl.fromTo(fr, { opacity: 0, scale: 0.85, y: 80 }, { opacity: 1, scale: 1, y: 0, duration: 0.45, ease: 'expo.out' }, t0);
        if (i + 1 < items.length) tl.to(fr, { opacity: 0, scale: 1.08, duration: 0.2 }, t1 - 0.05);
      });
      captions(c.foot, items.map((it, i) => ({ t: st[i], title: it.title })));
    }
  }

  // =====================================================================
  // META — "this video is made with Claude too"
  // =====================================================================
  {
    const t0 = CUT.meta, t1 = CUT.ads;
    const sc = scene(t0, t1);
    const head = mk(`<div class="cat-head"><div class="kicker">Кстати</div><div class="h-xl" style="font-size:96px">Этот ролик тоже<br><span class="grad">собран в&nbsp;Claude</span></div></div>`, sc);
    tl.fromTo(head.querySelector('.kicker'), { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.4 }, t0);
    const mw = SEG.meta.words; // Кстати, этот ролик тоже собран с помощью Клода.
    wordsIn(head.querySelector('.h-xl'), 0, { times: [mw[1].s, mw[2].s, mw[3].s, mw[4].s, mw[7].s].map((x) => x - 0.06), y: 90 });
    const ed = mk(`<div class="editor" style="top:640px;height:840px"></div>`, sc);
    tl.fromTo(ed, { opacity: 0, y: 120 }, { opacity: 1, y: 0, duration: 0.55, ease: 'expo.out' }, t0 + 0.1);
    const bar = mk(`<div class="abs" style="left:0;right:0;top:0;height:56px;background:#1c1a23;display:flex;align-items:center;gap:10px;padding:0 22px"><i style="width:14px;height:14px;border-radius:50%;background:#ff5f57"></i><i style="width:14px;height:14px;border-radius:50%;background:#febc2e"></i><i style="width:14px;height:14px;border-radius:50%;background:#28c840"></i><span style="margin-left:18px;font-family:Mono;font-size:21px;color:var(--muted)">showreel/video/main.js</span></div>`, ed);
    const code = [
      `<span class="c">// сцена «Сайты»: браузер + телефон, смена на каждый бит</span>`,
      `<span class="k">const</span> c = category(<span class="s">'sites'</span>, <span class="s">'02'</span>, <span class="s">'Сайты с оплатой'</span>);`,
      `<span class="k">const</span> b = browser(c.stage, <span class="n">70</span>, <span class="n">640</span>, <span class="n">940</span>, <span class="n">610</span>);`,
      `tl.fromTo(b, { y: <span class="n">140</span> }, { y: <span class="n">0</span>, ease: <span class="s">'expo.out'</span> }, c.t0);`,
      `<span class="c">// озвучка + музыка → финальный mp4</span>`,
      `ffmpeg -i frames/%05d.jpg -i voice.wav -i music.mp3 \\`,
      `  -filter_complex <span class="s">"sidechaincompress"</span> showreel.mp4`,
    ];
    const pre = mk(`<div class="code abs" style="top:62px;left:0;right:0"></div>`, ed);
    code.forEach((line, i) => {
      const ln = mk(`<div>${line}</div>`, pre);
      tl.fromTo(ln, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.25 }, t0 + 0.15 + i * 0.2);
    });
    // timeline tracks
    const trY = 470;
    const lab = (txt, y) => mk(`<div class="track-label" style="top:${y}px">${txt}</div>`, ed);
    lab('СЦЕНЫ', trY); lab('ГОЛОС · voice.wav', trY + 110); lab('МУЗЫКА · music.mp3', trY + 220);
    const scTrack = mk(`<div class="track" style="top:${trY + 30}px;display:flex;gap:4px;background:transparent"></div>`, ed);
    const order = ['hook', 'intro', 'result', 'pres', 'sites', 'apps', 'video', 'meta', 'ads', 'auto', 'quality', 'cost', 'offer', 'cred', 'cta'];
    const cols = ['#3a3346', '#4a3a5c', '#ef7f57', '#e8925e', '#ffb25c', '#c98bff', '#ff7aa8', '#7fb8ff', '#7fe0b5', '#9fe0e8', '#ffd27a', '#ef7f57', '#e8925e', '#c8a8ff', '#ffb25c'];
    order.forEach((k, i) => {
      const a = CUT[k], b2 = i + 1 < order.length ? CUT[order[i + 1]] : END;
      mk(`<div style="flex:${(b2 - a).toFixed(2)};height:100%;border-radius:8px;background:${cols[i]};opacity:.85"></div>`, scTrack);
    });
    const t2 = mk(`<div class="track" style="top:${trY + 140}px"><img src="assets/wave_vo.png"></div>`, ed);
    const t3 = mk(`<div class="track" style="top:${trY + 250}px"><img src="assets/wave_music.png"></div>`, ed);
    [scTrack, t2, t3].forEach((t, i) => tl.fromTo(t, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.6, ease: 'power2.out' }, t0 + 0.2 + i * 0.12));
    const ph = mk(`<div class="playhead" style="top:${trY + 20}px;height:320px;left:30px"></div>`, ed);
    const trackW = 960 - 60 - 4; // editor width = 1080-120
    tl.fromTo(ph, { x: (t0 / END) * trackW }, { x: (t1 / END) * trackW, duration: t1 - t0, ease: 'none' }, t0);
    tl.to([head, ed], { opacity: 0, y: -60, duration: 0.22, ease: 'power2.in' }, t1 - 0.22);
  }

  // =====================================================================
  // 05 ADS — creatives + texts
  // =====================================================================
  {
    const c = category('ads', '05', 'Таргет', 'Таргет: креативы<br>и&nbsp;тексты', 'за 1 час');
    const items = resolve(PLAN.ads || []);
    const st = beatSlots(c.t0 + 0.05, c.t1 - 0.25, Math.max(1, items.length));
    items.forEach((it, i) => {
      const t0 = st[i], t1 = i + 1 < items.length ? st[i + 1] : c.t1;
      // social post card
      const CW = it.cw || 780, CX = (1080 - CW) / 2;
      const card = mk(`<div class="abs" style="left:${CX}px;top:690px;width:${CW}px;border-radius:30px;background:#fff;color:#111;overflow:hidden;box-shadow:0 50px 120px rgba(0,0,0,.6)"></div>`, c.stage);
      const top = mk(`<div style="display:flex;align-items:center;gap:16px;padding:20px 24px"><div style="width:58px;height:58px;border-radius:50%;background:linear-gradient(135deg,#ef7f57,#ffb25c)"></div><div style="font:700 26px IDisp">${it.account || 'Ваш бренд'}<div style="font:500 20px IDisp;color:#888">${it.tag || 'Реклама'}</div></div></div>`, card);
      const MH = Math.min(it.h || 660, 660);
      const media = mk(`<div style="position:relative;width:${CW}px;height:${MH}px;overflow:hidden;background:${it.img.bc || '#eee'}"></div>`, card);
      scrollImg(media, it.img, CW, MH, t0 + 0.1, t1, it.from || 0, it.to ?? (it.from || 0), 'power1.inOut');
      const cta = mk(`<div style="display:flex;justify-content:space-between;align-items:center;padding:18px 24px;background:#f4f4f6;font:700 26px IDisp"><span>${it.cta || 'Подробнее'}</span><span style="font-size:30px">›</span></div>`, card);
      tl.set(card, { opacity: 0 }, 0);
      const tin = i ? t0 + 0.06 : t0; // the previous card is already on its way out
      tl.fromTo(card, { opacity: 0, y: 70, rotate: i % 2 ? 4 : -4, scale: 0.9 }, { opacity: 1, y: 0, rotate: i % 2 ? 1.5 : -1.5, scale: 1, duration: 0.45, ease: 'back.out(1.3)' }, tin);
      if (i + 1 < items.length) { tl.to(card, { x: -1250, rotate: -14, opacity: 0, duration: 0.3, ease: 'power2.in' }, t1 - 0.2); sfx('swish', t1 - 0.2, 0.6); }
    });
    captions(c.foot, items.map((it, i) => ({ t: st[i], title: it.title })));
  }

  // =====================================================================
  // 06 AUTOMATION — dashboards grid with checks
  // =====================================================================
  {
    const c = category('auto', '06', 'Автоматизация', 'Рутина — на&nbsp;Claude', null);
    const items = resolve(PLAN.auto || []).slice(0, 6);
    const st = items.map((_, i) => c.t0 + i * 0.18);
    const TW = 450, TH = 270, gx = 60, gy = 30, X0 = 60, Y0 = 590;
    items.forEach((it, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = X0 + col * (TW + gx), y = Y0 + row * (TH + gy);
      const tile = mk(`<div class="tile" style="left:${x}px;top:${y}px;width:${TW}px;height:${TH}px;background:#fff"></div>`, c.stage);
      scrollImg(tile, it.img, TW, TH, st[i] + 0.2, c.t1, it.from || 0, (it.from || 0) + 260, 'none');
      const chk = mk(`<div class="abs" style="right:14px;top:14px;z-index:3"><span class="check">✓</span></div>`, tile);
      tl.fromTo(tile, { opacity: 0, scale: 0.6, y: 80, rotate: col ? 5 : -5 }, { opacity: 1, scale: 1, y: 0, rotate: 0, duration: 0.45, ease: 'back.out(1.6)' }, st[i]);
      sfx('tick', st[i] + 0.3, 0.6);
      tl.fromTo(chk, { scale: 0, rotate: -90 }, { scale: 1, rotate: 0, duration: 0.35, ease: 'back.out(3)' }, st[i] + 0.3);
    });
    const names = items.map((it) => it.short || it.title);
    const capEl = mk(`<div class="cap"><div class="t-m">${names.slice(0, 3).join(' · ')}</div><div class="made">${SPARK}<span>отчёты, реестры, расчёты — сделано в <b>Claude</b></span></div></div>`, c.foot);
    tl.fromTo(capEl, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.3 }, c.t0 + 0.5);
  }

  window.__S1 = true;
})();
