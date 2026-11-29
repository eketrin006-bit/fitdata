// Главная: число записей, три типичных показателя и три самых многочисленных профиля.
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
      const value = el("dd", "figures__value", fmt(s.median, m.digits));
      value.append(" ", el("span", "figures__unit", m.unit));
      item.append(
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
