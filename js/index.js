// Главная: число записей, три типичных показателя и три самых многочисленных профиля.
const ICONS = {
  duration_h:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  avg_bpm:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.6 12 20 12 20z"/></svg>',
  calories_kcal:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1 3 5 4.5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 1.2.8 2 1.8 2C11.6 9.5 12 6.5 12 3z"/></svg>',
};

const METRICS = [
  { key: "duration_h", label: "Длительность тренировки", unit: "ч", digits: 2 },
  { key: "avg_bpm", label: "Средний пульс", unit: "уд/мин", digits: 0 },
  { key: "calories_kcal", label: "Расход калорий", unit: "ккал", digits: 0 },
];

const $ = (id) => document.getElementById(id);

const fmt = (v, d = 0) =>
  v == null ? "нет данных" : v.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function loadJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

function renderFigures(summary) {
  $("figures").replaceChildren(
    ...METRICS.map((m) => {
      const s = summary.overall[m.key];
      const item = el("div", "figures__item");
      const icon = el("span", "figures__icon");
      icon.innerHTML = ICONS[m.key] || "";
      const value = el("dd", "figures__value", fmt(s.median, m.digits));
      value.append(" ", el("span", "figures__unit", m.unit));
      item.append(
        icon,
        el("dt", "figures__label", `${m.label}, медиана`),
        value,
        el("dd", "figures__note", `Типичный диапазон: от ${fmt(s.q1, m.digits)} до ${fmt(s.q3, m.digits)} ${m.unit} (между квартилями)`)
      );
      return item;
    })
  );
}

function createCard(g) {
  const card = $("card-template").content.cloneNode(true);
  card.querySelector(".card__title").textContent = g.name;
  card.querySelector(".card__meta").textContent = `Записей в профиле: ${fmt(g.n)}`;
  card.querySelector("[data-calories]").textContent = fmt(g.metrics.calories_kcal.median);
  card.querySelector("[data-duration]").textContent = fmt(g.metrics.duration_h.median, 2);
  card.querySelector("[data-bpm]").textContent = fmt(g.metrics.avg_bpm.median);
  card.querySelector(".card__link").href = `workout.html?id=${encodeURIComponent(g.id)}`;
  card.querySelector("[data-quick]").dataset.quick = g.id;
  return card;
}

async function init() {
  const status = $("status");
  try {
    const [groups, summary] = await Promise.all([loadJson("data/groups.json"), loadJson("data/summary.json")]);

    const total = fmt(summary.records_total);
    $("total").textContent = total;
    document.querySelectorAll("[data-total]").forEach((n) => (n.textContent = total));

    renderFigures(summary);
    const top = [...groups.groups].sort((a, b) => b.n - a.n).slice(0, 3);
    $("profiles").replaceChildren(...top.map(createCard));
    status.hidden = true;
  } catch (error) {
    console.error(error);
    status.classList.add("status--error");
    status.textContent = "Не удалось загрузить данные. Откройте сайт через Live Server или по опубликованной ссылке и обновите страницу.";
  }
}

init();
