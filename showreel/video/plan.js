/* Which real works appear in which category scene. Items whose capture is missing are skipped automatically.
   from/to are offsets in the prepared image's own pixels (1000px-wide for desktop shots). */
window.PLAN = {
  // works never shown, not even as small tiles: real people's names / contacts / personal travel details
  // doc-tranzit: the readable plot is about money laundering / scams; investor-radar: real-looking company names with claims about them
  exclude: ['sixty-doors', 'punch-list', 'nyc', 'doc-tranzit', 'investor-radar'],
  // which picture stands for a work in the mosaic walls (default: desktop-fold, then any extra screen)
  thumb: { ratinov: 'screen-05-progress', coupons: 'partner-overview-dashboard', linkedin: 'attached-exam' },
  pres: [
    // web keynote, ratinov-keynote.vercel.app (no slides with the founder's photo or revenue)
    { id: 'ratinov-keynote', key: 'slide-01', title: 'Ratinov Clinic — веб-презентация основателя' },
    { id: 'ratinov-keynote', key: 'slide-03', title: 'Ratinov Clinic — веб-презентация основателя' },
    { id: 'ratinov-keynote', key: 'slide-27', title: 'Ratinov Clinic — веб-презентация основателя' },
    { id: 'deck-loop', keys: ['slide-01', 'slide-1', '*', 'desktop-fold'], title: 'Питч-деки и коммерческие предложения' },
    { id: 'deck-rw-nyc', keys: ['slide-01', 'slide-1', '*', 'desktop-fold'], title: 'Питч-деки и коммерческие предложения' },
    { id: 'rw-market', key: 'desktop-fold', title: 'Питч-деки и коммерческие предложения', from: 0, to: 40 },
  ],
  sites: [
    { id: 'vibecoding-site', key: 'desktop', title: 'vibecoding.kg — сайт обучения', url: 'vibecoding.kg', from: 0, to: 420 },
    { id: 'rich-site', key: 'desktop', title: 'RICH — клуб инвесторов клиники', url: 'investor-app · RICH', from: 0, to: 520 },
    { id: 'fairtotal', key: '30-paywall-card', title: 'Оплата картой — FairTotal · по&nbsp;QR — Сигнал', url: 'FairTotal · оплата картой (Stripe)', from: 0, to: 40 },
    { id: 'fairtotal', key: '32-payment-received', title: 'Оплата картой — FairTotal · по&nbsp;QR — Сигнал', url: 'FairTotal · заказ оплачен', from: 0, to: 30, sameSite: true, toast: 'Оплата картой прошла' },
  ],
  sitesPhone: [
    { id: 'signal', key: '22-pay-qr-mobile', from: 0, to: 0 },
    { id: 'signal', key: '24-pay-success-mobile', from: 0, to: 0, toast: 'Оплачено по QR' },
  ],
  apps: [
    // lod-phuket.vercel.app: guest app + venue staff app, QR goes live, staff confirm, ticket stamped
    { title: 'Lod — купоны Пхукета: гость и заведение', screens: [
      { id: 'lod-app', key: 'phone-guest-05-qr-live', then: { id: 'lod-app', key: 'phone-guest-10-stamped' } },
      { id: 'lod-app', key: 'phone-guest-01-home' }, { id: 'lod-app', key: 'phone-partner-07-scanned' }] },
    { title: 'RICH — кабинет инвестора клиники', screens: [
      { id: 'rich-site', key: '31-cabinet-mobile-demo-capital' }, { id: 'rich-site', key: '32-cabinet-mobile-demo-clinics' }, { id: 'rich-site', key: '33-cabinet-mobile-demo-invest' }] },
    { title: 'Ratinov Clinic — приложение клиники', screens: [
      { id: 'ratinov', keys: ['screen-03*'] }, { id: 'ratinov', keys: ['screen-05*'] }, { id: 'ratinov', keys: ['screen-07*'] }] },
    { title: 'Lime Pass — веб-кабинет партнёра', web: { id: 'coupons', key: 'partner-overview-dashboard', from: 0, to: 120 } },
  ],
  // the TikTok series and a music video: Claude drove ElevenLabs (voices + lipsync) over Kling footage (video/assets/clips/index.json)
  clips: ['andrey-shock', 'lev-angel', 'nevr-rap', 'nevr-wave'],
  clipText: {
    'andrey-talk': { label: 'Андрей · сцена 2', caption: 'Сериал для TikTok «Однажды в&nbsp;жизни Андрея»', sub: 'собрано в <b>Claude</b> · голоса и&nbsp;липсинк ElevenLabs' },
    'andrey-shock': { label: 'Андрей · сцена 2', caption: 'Сериал для TikTok «Однажды в&nbsp;жизни Андрея»', sub: 'собрано в <b>Claude</b> · голоса и&nbsp;липсинк ElevenLabs' },
    'andrey-wakes': { label: 'Андрей · сцена 2', caption: 'Сериал для TikTok «Однажды в&nbsp;жизни Андрея»', sub: 'собрано в <b>Claude</b> · голоса и&nbsp;липсинк ElevenLabs' },
    'lev-angel': { label: 'Лев-ангел · сцена 12', caption: 'Сериал для TikTok «Однажды в&nbsp;жизни Андрея»', sub: 'собрано в <b>Claude</b> · голоса и&nbsp;липсинк ElevenLabs' },
    'nevr-rap': { label: 'Клип «Не верь»', caption: 'Клип «Не верь»: липсинк под вокал', sub: 'собрано в <b>Claude</b> · голоса и&nbsp;липсинк ElevenLabs' },
    'nevr-wave': { label: 'Клип «Не верь»', caption: 'Клип «Не верь»: липсинк под вокал', sub: 'собрано в <b>Claude</b> · голоса и&nbsp;липсинк ElevenLabs' },
  },
  video: [
    { id: 'montage', key: 'desktop', title: 'Монтаж: таймлайн и рецепты ffmpeg', vertical: false, from: 0, to: 500 },
    { id: 'doc-youtube', keys: ['*', 'desktop-fold'], title: 'Сценарий и раскадровка для YouTube', vertical: false },
  ],
  ads: [
    { id: 'vibecoding-cover', keys: ['*', 'desktop-fold'], title: 'Обложка и креатив для соцсетей', account: 'vibecoding', h: 780 },
    { id: 'linkedin', key: 'attached-exam', title: 'Рекламный креатив для LinkedIn', account: 'Right Window', h: 780, from: 60, to: 260 },
    { id: 'linkedin', key: 'desktop', title: 'Тексты постов на каждый день', account: 'Right Window', h: 700, from: 0, to: 600 },
  ],
  auto: [
    { id: 'kartoteka', keys: ['desktop', '*'], title: 'Картотека', short: 'картотека', from: 0 },
    { id: 'smeta', key: 'desktop', title: 'Смета проекта', short: 'сметы', from: 380 },
    { id: 'two-versions', key: 'desktop', title: 'Сверка версий с ТЗ', short: 'сверки с ТЗ', from: 280 },
    { id: 'ai-calc', key: 'desktop', title: 'Расчёт затрат', short: 'расчёты', from: 880 },
    { id: 'norm-map', key: 'desktop', title: 'Реестр нормативов', short: 'реестры', from: 40 },
    { id: 'tz-coverage', key: 'desktop', title: 'Покрытие ТЗ', short: 'отчёты', from: 320 },
    { id: 'energy-diff', key: 'desktop', title: 'Отчёт об изменениях', short: 'отчёты', from: 90 },
  ],
};
