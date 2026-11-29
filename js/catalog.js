// Каталог профилей: читает data/groups.json, фильтрует, сортирует, делит на страницы, рисует карточки.
const DATA_URL = "data/groups.json";
const PAGE_SIZE = 6; 

const $ = (id) => document.getElementById(id);
const grid = $("grid");
const pager = $("pagination");
const statusBox = $("status");
const countBox = $("count");
const template = $("card-template");
const controls = {
  search: $("search"),
  type: $("type"),
  level: $("level"),
  sort: $("sort"),
};

let groups = []; // сюда попадут 12 профилей из JSON
let page = 1;    // текущая страница

// Число в русском формате; пропуск показываем как «нет данных»
function fmt(value, digits = 0) {
  if (value === null || value === undefined) return "нет данных";
  return value.toLocaleString("ru-RU", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// Индикатор загрузки / сообщение об ошибке
function setStatus(kind, text) {
  if (!kind) {
    statusBox.hidden = true;
    return;
  }
  statusBox.hidden = false;
  statusBox.textContent = text;
  statusBox.classList.toggle("status--error", kind === "error");
}

// Какие профили подходят под фильтры, в нужном порядке
function getVisible() {
  const query = controls.search.value.trim().toLowerCase();
  const [sortKey, sortDir] = controls.sort.value.split("-");
  const metric = sortKey === "calories" ? "calories_kcal" : "duration_h";

  return groups
    .filter((g) => !controls.type.value || g.type === controls.type.value)
    .filter((g) => !controls.level.value || String(g.level) === controls.level.value)
    .filter((g) => g.name.toLowerCase().includes(query))
    .sort((a, b) => {
      const diff = a.metrics[metric].median - b.metrics[metric].median;
      return sortDir === "asc" ? diff : -diff;
    });
}

// Одна карточка из шаблона <template>
function createCard(g) {
  const card = template.content.cloneNode(true);
  card.querySelector(".card__title").textContent = g.name;
  card.querySelector(".card__meta").textContent = `Записей в профиле: ${fmt(g.n)}`;
  card.querySelector("[data-calories]").textContent = fmt(g.metrics.calories_kcal.median);
  card.querySelector("[data-duration]").textContent = fmt(g.metrics.duration_h.median, 2);
  card.querySelector("[data-bpm]").textContent = fmt(g.metrics.avg_bpm.median);
  card.querySelector(".card__link").href = `workout.html?id=${encodeURIComponent(g.id)}`;
  const quick = card.querySelector("[data-quick]");
  if (quick) quick.dataset.quick = g.id; // кнопка «Быстрый просмотр»
  return card;
}

/* ---------- Пагинация ---------- */
function pagerButton(label, onClick, options = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pagination__button";
  button.textContent = label;
  if (options.ariaLabel) button.setAttribute("aria-label", options.ariaLabel);
  if (options.current) {
    button.classList.add("pagination__button--current");
    button.setAttribute("aria-current", "page");
  }
  if (options.disabled) button.disabled = true;
  else button.addEventListener("click", onClick);
  return button;
}

function goToPage(n) {
  page = n;
  render();
  // Фокус остаётся на текущей странице, а страница прокручивается к началу списка
  const current = pager.querySelector("[aria-current='page']");
  if (current) current.focus({ preventScroll: true });
  grid.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderPager(pages) {
  if (pages <= 1) {
    pager.hidden = true; // карточек помещается на одну страницу: пагинация не нужна
    pager.replaceChildren();
    return;
  }
  const items = [pagerButton("← Назад", () => goToPage(page - 1), { disabled: page === 1 })];
  for (let n = 1; n <= pages; n++) {
    items.push(
      pagerButton(String(n), () => goToPage(n), {
        current: n === page,
        ariaLabel: `Страница ${n} из ${pages}`,
      })
    );
  }
  items.push(pagerButton("Вперёд →", () => goToPage(page + 1), { disabled: page === pages }));
  pager.replaceChildren(...items);
  pager.hidden = false;
}

function render() {
  const visible = getVisible();
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  if (page > pages) page = pages;

  if (visible.length === 0) {
    countBox.textContent = `Найдено профилей: 0 из ${groups.length}`;
    const empty = document.createElement("p");
    empty.className = "catalog__empty";
    empty.textContent = "Ничего не найдено. Измените запрос или сбросьте фильтры.";
    grid.replaceChildren(empty);
    renderPager(1);
    return;
  }

  const start = (page - 1) * PAGE_SIZE;
  const shown = visible.slice(start, start + PAGE_SIZE);
  countBox.textContent = `Найдено профилей: ${visible.length} из ${groups.length}. Показаны ${start + 1}–${start + shown.length}.`;
  grid.replaceChildren(...shown.map(createCard));
  renderPager(pages);
}

// Любое изменение фильтров возвращает на первую страницу
function renderFromStart() {
  page = 1;
  render();
}

function resetFilters() {
  controls.search.value = "";
  controls.type.value = "";
  controls.level.value = "";
  controls.sort.value = "calories-desc";
  renderFromStart();
}

async function init() {
  setStatus("loading", "Загружаем данные…");
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    groups = data.groups;
    setStatus(null);
    render();
  } catch (error) {
    console.error(error);
    setStatus(
      "error",
      "Не удалось загрузить данные. Откройте сайт через Live Server или по опубликованной ссылке и обновите страницу."
    );
  }
}

controls.search.addEventListener("input", renderFromStart);
controls.type.addEventListener("change", renderFromStart);
controls.level.addEventListener("change", renderFromStart);
controls.sort.addEventListener("change", renderFromStart);
$("reset").addEventListener("click", resetFilters);

init();
