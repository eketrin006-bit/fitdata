// Модальные окна. Кнопка data-modal="metrics|quartiles|origin" открывает окно с готовым текстом,
// кнопка data-quick="<id профиля>" открывает быстрый просмотр профиля.
(() => {
  const MODALS = {
    metrics: {
      title: "Расшифровка показателей",
      terms: [
        ["Пульс покоя, уд/мин", "Число ударов сердца в минуту в спокойном состоянии."],
        ["Средний пульс, уд/мин", "Среднее число ударов в минуту за время одной тренировки."],
        ["Максимальный пульс, уд/мин", "Наибольшее значение пульса, зафиксированное за тренировку. Сервис не вычисляет по нему зоны нагрузки и ничего не рекомендует."],
        ["Индекс массы тела, кг/м²", "Вес в килограммах, делённый на квадрат роста в метрах. В сервисе это просто число из набора, без оценочных названий."],
        ["Расход калорий, ккал", "Сколько энергии, по данным набора, потрачено за одну тренировку."],
        ["Длительность, ч", "Продолжительность одной тренировки в часах."],
      ],
    },
    quartiles: {
      title: "Как читать квартили",
      paragraphs: [
        "Возьмём семь значений расхода калорий: 300, 450, 600, 700, 800, 950 и 1200 ккал.",
        "Медиана — серединное значение: 700 ккал. Три значения лежат ниже неё, три выше.",
        "Нижний квартиль — середина нижней половины (300, 450, 600): 450 ккал. Верхний квартиль — середина верхней половины (800, 950, 1200): 950 ккал.",
        "Значит, около половины значений лежит между 450 и 950 ккал. Это и есть «среднее» на шкале профиля. На больших наборах программа считает квартили чуть точнее, поэтому числа на сайте могут быть не целыми.",
      ],
    },
    origin: {
      title: "Происхождение данных",
      paragraphs: [
        "Источник: набор «Gym Members Exercise Dataset», автор Vala Khorasani, платформа Kaggle. Лицензия Apache 2.0. Последнее обновление на Kaggle — октябрь 2024 года.",
        "Данные учебные: их происхождение не подтверждено проверяемым источником, они не получены в клиническом исследовании и не отражают реальную популяцию. Выводы на сайте относятся только к этому набору.",
        "Мы очистили данные и сгруппировали их по профилям (тип тренировки и уровень опыта). Сервис не является медицинской оценкой и не даёт рекомендаций по тренировкам, питанию и лечению.",
      ],
    },
  };

  let root, dialog, titleEl, bodyEl, lastTrigger, groupsCache;

  const fmt = (v, d = 0) =>
    v == null ? "нет данных" : v.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function termsList(rows) {
    const dl = el("dl", "modal__list");
    rows.forEach(([term, text]) => {
      dl.append(el("dt", "", term), el("dd", "", text));
    });
    return dl;
  }

  function build() {
    root = el("div", "modal");
    root.hidden = true;
    dialog = el("div", "modal__dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "modal-title");
    dialog.tabIndex = -1;

    const header = el("div", "modal__header");
    titleEl = el("h2", "modal__title");
    titleEl.id = "modal-title";
    const closeBtn = el("button", "button button--outline modal__close", "Закрыть");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", close);
    header.append(titleEl, closeBtn);

    bodyEl = el("div", "modal__body");
    dialog.append(header, bodyEl);
    root.append(dialog);
    document.body.append(root);

    // Клик на фон закрывает окно
    root.addEventListener("click", (e) => {
      if (e.target === root) close();
    });
    // Esc закрывает; Tab не выпускает фокус за пределы окна
    document.addEventListener("keydown", (e) => {
      if (root.hidden) return;
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const items = dialog.querySelectorAll("a[href], button:not([disabled])");
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  function open(title, nodes, trigger) {
    if (!root) build();
    titleEl.textContent = title;
    bodyEl.replaceChildren(...nodes);
    lastTrigger = trigger || null;
    root.hidden = false;
    document.body.classList.add("page--modal-open");
    dialog.focus();
  }

  function close() {
    if (!root || root.hidden) return;
    root.hidden = true;
    document.body.classList.remove("page--modal-open");
    if (lastTrigger) lastTrigger.focus(); // фокус возвращается на кнопку
  }

  function openStatic(key, trigger) {
    const m = MODALS[key];
    if (!m) return;
    const nodes = [];
    if (m.paragraphs) m.paragraphs.forEach((t) => nodes.push(el("p", "modal__text", t)));
    if (m.terms) nodes.push(termsList(m.terms));
    open(m.title, nodes, trigger);
  }

  async function openQuick(id, trigger) {
    try {
      if (!groupsCache) {
        const response = await fetch("data/groups.json");
        if (!response.ok) throw new Error(response.status);
        groupsCache = (await response.json()).groups;
      }
      const g = groupsCache.find((x) => x.id === id);
      if (!g) throw new Error("not found");
      const link = el("a", "button", "Открыть профиль");
      link.href = `workout.html?id=${encodeURIComponent(g.id)}`;
      open(g.name, [
        termsList([
          ["Медианный расход калорий", `${fmt(g.metrics.calories_kcal.median)} ккал`],
          ["Медианная длительность", `${fmt(g.metrics.duration_h.median, 2)} ч`],
          ["Медианный средний пульс", `${fmt(g.metrics.avg_bpm.median)} уд/мин`],
          ["Записей в профиле", fmt(g.n)],
        ]),
        link,
      ], trigger);
    } catch (error) {
      console.error(error);
      open("Быстрый просмотр", [el("p", "modal__text", "Не удалось загрузить данные профиля. Обновите страницу.")], trigger);
    }
  }

  // Один обработчик на весь документ: работает и для кнопок, созданных скриптом
  document.addEventListener("click", (e) => {
    const staticBtn = e.target.closest("[data-modal]");
    if (staticBtn) return openStatic(staticBtn.dataset.modal, staticBtn);
    const quickBtn = e.target.closest("[data-quick]");
    if (quickBtn) openQuick(quickBtn.dataset.quick, quickBtn);
  });
})();
