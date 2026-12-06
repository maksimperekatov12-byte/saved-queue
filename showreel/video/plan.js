/* Which real works appear in which category scene. Items whose capture is missing are skipped automatically.
   from/to are offsets in the prepared image's own pixels (1000px-wide for desktop shots). */
window.PLAN = {
  // works never shown, not even as small tiles: real people's names / contacts / personal travel details
  exclude: ['sixty-doors', 'punch-list', 'nyc'],
  pres: [
    { id: 'deck-loop', keys: ['slide-01', 'slide-1', '*', 'desktop-fold'], title: 'Презентация · Loop' },
    { id: 'deck-rw-nyc', keys: ['slide-01', 'slide-1', '*', 'desktop-fold'], title: 'Питч-дек · Right Window' },
    { id: 'rw-pitch', key: 'desktop-fold', title: 'Right Window — питч продукта', from: 0, to: 80 },
    { id: 'six-sheets', key: 'sheet-02', title: 'Разбор проекта — шесть листов-схем', from: 40, to: 160 },
    { id: 'six-sheets', key: 'sheet-05', title: 'Разбор проекта — шесть листов-схем', from: 40, to: 160 },
    { id: 'rw-market', key: 'desktop-fold', title: 'Меморандум для инвесторов', from: 0, to: 60 },
  ],
  sites: [
    { id: 'umi', key: 'desktop', title: 'UMI Coffee Point — сайт кофейни с 3D-залом', url: 'UMI Coffee Point', from: 0, to: 1500 },
    { id: 'fairtotal', key: 'desktop', title: 'FairTotal — сервис с платной проверкой', url: 'FairTotal · проверка выплаты', from: 0, to: 700 },
    { id: 'fairtotal', key: 'screen-3-result-paywall', title: 'FairTotal — сервис с платной проверкой', url: 'FairTotal · результат и оплата', from: 0, to: 500, sameSite: true },
    { id: 'fairtotal', key: 'screen-4-after-payment', title: 'FairTotal — сервис с платной проверкой', url: 'FairTotal · заказ оплачен', from: 0, to: 120, sameSite: true, toast: 'Оплата прошла' },
    { id: 'signed-off', key: 'desktop', title: 'Signed Off — сайт продукта', url: 'Signed Off', from: 0, to: 1300 },
  ],
  sitesPhone: [
    { id: 'umi', key: 'mobile', from: 0, to: 1400 },
    { id: 'fairtotal', key: 'mobile', from: 0, to: 900 },
    { id: 'signed-off', key: 'mobile', from: 0, to: 900 },
  ],
  apps: [
    { title: 'Lime Pass — приложение скидок для iOS и Android', screens: [
      { id: 'coupons', key: 'screen-02-catalog' }, { id: 'coupons', key: 'screen-01-welcome' }, { id: 'coupons', key: 'screen-06-discount-applied' }] },
    { title: 'Lime Pass — подписка и оплата внутри приложения', screens: [
      { id: 'coupons', key: 'screen-04-paywall' }, { id: 'coupons', key: 'screen-05-redeem-pin' }, { id: 'coupons', key: 'screen-07-profile-savings' }] },
    { title: 'Ratinov Clinic — приложение клиники', screens: [
      { id: 'ratinov', keys: ['screen-01*', 'screen-1*', '*'] }, { id: 'ratinov', keys: ['screen-02*', 'screen-2*'] }, { id: 'ratinov', keys: ['screen-03*', 'screen-3*'] }] },
    { title: 'Lime Pass — веб-кабинет партнёра', web: { id: 'coupons', key: 'partner-overview-dashboard', from: 0, to: 120 } },
    { title: 'Investor Radar — веб-приложение', web: { id: 'investor-radar', keys: ['desktop', '*'], from: 0, to: 600 } },
  ],
  video: [
    { id: 'montage', key: 'desktop', title: 'Монтаж: таймлайн и рецепты ffmpeg', vertical: false, from: 0, to: 500 },
    { id: 'doc-tranzit', key: 'mobile', title: '«Транзит» — сценарий сериала для TikTok', vertical: true, from: 60, to: 700 },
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
