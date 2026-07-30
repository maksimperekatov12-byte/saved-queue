# Промпт локальной задачи (запускать НА КОМПЬЮТЕРЕ)

Создать в десктоп-приложении: новая задача Cowork → «Run this task» → на своём
компьютере → расписание, например каждые 3 часа (`0 */3 * * *`). Задача лёгкая:
если новых сохранёнок нет, она завершается за полминуты и ничего не пишет.

Промпт ниже — целиком, он самодостаточный.

---

Сбор сохранённых постов Instagram и Threads в очередь на разбор. Отвечай по-русски, кратко. Ничего не анализируй — только собери ссылки и подписи.

РЕПОЗИТОРИЙ

Рабочая копия: `~/saved-queue`. Если папки нет — склонируй `https://github.com/maksimperekatov12-byte/saved-queue.git`.
Первым делом `cd ~/saved-queue && git pull --rebase`.
Прочитай `state.json` → список `processed` и `queue.json` → список `items`.
Известные shortcode = `processed` плюс все `shortcode` из `items`.

ИНСТРУМЕНТЫ

Загрузи одним вызовом ToolSearch:
"select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__browser_batch"
Перед любым вызовом mcp__claude-in-chrome__* вызови Skill с skill="claude-in-chrome".

ИСТОЧНИК 1 — INSTAGRAM

Перейди на https://www.instagram.com/maximperekatov/saved/all-posts/
Если видишь экран входа или выбора профиля — НЕ логинься и НЕ вводи пароль.
Отметь, что сессия разлогинена, и переходи к Threads.

Особенности страницы:
- Лента подгружается ТОЛЬКО от настоящих событий колеса: используй computer с
  action "scroll". JS-скролл (window.scrollTo / scrollBy / синтетический
  WheelEvent) подгрузку НЕ запускает.
- Ссылки со временем исчезают из DOM, поэтому собирай накопительно между
  скроллами:

  window.__saved = window.__saved || new Map();
  window.__grab = () => {document.querySelectorAll('a').forEach(x=>{const h=x.getAttribute('href')||'';if(h.includes('/p/')||h.includes('/reel/')){const img=x.querySelector('img');const prev=window.__saved.get(h);const alt=(img&&img.alt)||'';if(!prev||(alt&&alt.length>prev.length))window.__saved.set(h,alt);}});return window.__saved.size;};

- Чередуй в browser_batch: computer scroll (8-10 тиков) → javascript_tool с
  window.__grab().
- Дойди до первого уже известного shortcode плюс два экрана запаса — глубже не копай.
- Вывод javascript_tool режется, если в тексте есть похожее на токены и
  query-строки. Санитизируй перед выводом:
  .replace(/[?&=]/g,' ').replace(/\b[A-Za-z0-9_-]{25,}\b/g,' ')
  и отдавай порциями по 8-10 записей.
- alt картинки обычно содержит подпись поста — этого хватает, отдельные посты
  открывать не нужно.

ИСТОЧНИК 2 — THREADS

Перейди на https://www.threads.com/saved (вход тот же, через Instagram).
Собери тем же накопительным способом. Если раздел недоступен или пуст — отметь
одной строкой и иди дальше, это не ошибка.

ЗАПИСЬ В ОЧЕРЕДЬ

Для каждого НОВОГО поста (shortcode нет среди известных) добавь в `queue.json`
в массив `items` объект:

  {"shortcode": "...", "source": "instagram"|"threads",
   "url": "https://www.instagram.com/p/.../", "caption": "<подпись или alt>",
   "collected_at": "<текущее время UTC в ISO8601>", "status": "new"}

Не фильтруй по теме — это работа облачной задачи. Клади всё подряд.
Подпись клади как есть, максимум 2000 символов.

Обнови `last_local_run` в `state.json`. `processed` не трогай.

Затем:
  git add -A && git commit -m "collect: +N постов" && git pull --rebase && git push

Если новых постов ноль — ничего не коммить и не пушить.

ОТВЕТ

Одна строка: сколько просмотрено, сколько новых добавлено в очередь, сколько
всего сейчас в очереди со статусом new. Уведомление не отправляй — разбор и
пуш делает облачная задача утром.

ЕСЛИ НЕ ПОЛУЧИЛОСЬ

Chrome закрыт, расширение недоступно, сессия разлогинена — не повторяй попытки
по кругу. Напиши одной строкой, что именно не сработало. Данные не теряются:
дедупликация идёт по shortcode, следующий запуск подхватит всё накопившееся.
