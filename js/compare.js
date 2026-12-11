// Сравнение двух профилей. Выбор хранится в адресе (?a=...&b=...), в localStorage ничего не пишем.
const DATA_URL = "data/groups.json";

const METRICS = [
  { key: "calories_kcal", label: "Расход калорий", unit: "ккал", digits: 0 },
  { key: "duration_h", label: "Длительность", unit: "ч", digits: 2 },
  { key: "avg_bpm", label: "Средний пульс", unit: "уд/мин", digits: 0 },
];
const STATS = [
  ["q1", "нижний квартиль"],
  ["median", "медиана"],
  ["q3", "верхний квартиль"],
];

// Строки таблицы: сначала число записей, потом три статистики по каждому показателю
const ROWS = [{ label: "Число записей", get: (g) => g.n, digits: 0, diff: false }];
METRICS.forEach((m) =>
  STATS.forEach(([k, name]) =>
    ROWS.push({ label: `${m.label}: ${name}, ${m.unit}`, get: (g) => g.metrics[m.key][k], digits: m.digits, diff: true })
  )
);

const $ = (id) => document.getElementById(id);
const selA = $("a");
const selB = $("b");
let groups = [];

const fmt = (v, d = 0) =>
  v == null ? "нет данных" : v.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Разница второго значения относительно первого в процентах
function pctDiff(a, b) {
  if (a == null || b == null || a === 0) return null;
  return ((b - a) / a) * 100;
}

function diffText(a, b) {
  const p = pctDiff(a, b);
  if (p === null) return "нет данных";
  if (Math.abs(p) < 0.05) return "0 %";
  return `${p > 0 ? "+" : "−"}${fmt(Math.abs(p), 1)} %`;
}

function buildTable(a, b) {
  const table = el("table", "table");
  table.append(el("caption", "visually-hidden", `Сравнение профилей «${a.name}» и «${b.name}»`));

  const head = el("thead", "table__head");
  const headRow = el("tr", "table__row");
  ["Показатель", a.name, b.name, "Разница, %"].forEach((t) => {
    const th = el("th", "table__th", t);
    th.scope = "col";
    headRow.append(th);
  });
  head.append(headRow);

  const body = el("tbody", "table__body");
  ROWS.forEach((row) => {
    const tr = el("tr", "table__row");
    const th = el("th", "table__rowhead", row.label);
    th.scope = "row";
    const va = row.get(a);
    const vb = row.get(b);
    const cells = [
      [a.name, fmt(va, row.digits)],
      [b.name, fmt(vb, row.digits)],
      ["Разница, %", row.diff ? diffText(va, vb) : "—"],
    ];
    tr.append(th);
    cells.forEach(([label, text]) => {
      const td = el("td", "table__cell", text);
      td.dataset.label = label; // на узком экране подпись берётся отсюда
      tr.append(td);
    });
    body.append(tr);
  });

  table.append(head, body);
  return table;
}

// Пояснение различий по цифрам двух профилей
function explain(a, b) {
  const ca = a.metrics.calories_kcal;
  const cb = b.metrics.calories_kcal;
  const calPct = pctDiff(cb.median, ca.median);
  const durPct = pctDiff(b.metrics.duration_h.median, a.metrics.duration_h.median);
  const bpmPct = pctDiff(b.metrics.avg_bpm.median, a.metrics.avg_bpm.median);
  const abs = (p) => fmt(Math.abs(p), 1);

  const first =
    Math.abs(calPct) < 0.5
      ? `Медианный расход калорий в профилях «${a.name}» и «${b.name}» практически одинаков: ${fmt(ca.median)} и ${fmt(cb.median)} ккал.`
      : `Медианный расход калорий в профиле «${a.name}» на ${abs(calPct)} % ${calPct > 0 ? "выше" : "ниже"}, чем в профиле «${b.name}»: ${fmt(ca.median)} против ${fmt(cb.median)} ккал.`;
  const second = `Медианная длительность отличается на ${abs(durPct)} %, средний пульс — на ${abs(bpmPct)} %.`;
  const overlap = Math.max(ca.q1, cb.q1) <= Math.min(ca.q3, cb.q3);
  const third = overlap
    ? "Интервалы между квартилями по калориям пересекаются, поэтому значения отдельных записей двух профилей могут совпадать."
    : "Интервалы между квартилями по калориям не пересекаются: типичные значения профилей заметно разделены.";
  return `${first} ${second} ${third} Данные учебные, поэтому различия относятся только к этому набору.`;
}

const byId = (id) => groups.find((g) => g.id === id);

function update() {
  const a = byId(selA.value);
  const b = byId(selB.value);
  history.replaceState(null, "", `${location.pathname}?a=${a.id}&b=${b.id}`);

  const same = a.id === b.id;
  $("message").hidden = !same;
  $("result").hidden = same;
  if (same) return;

  $("table-box").replaceChildren(buildTable(a, b));
  $("explain").textContent = explain(a, b);
  $("link-a").href = `workout.html?id=${encodeURIComponent(a.id)}`;
  $("link-a").textContent = `Открыть: ${a.name}`;
  $("link-b").href = `workout.html?id=${encodeURIComponent(b.id)}`;
  $("link-b").textContent = `Открыть: ${b.name}`;
}

function fillSelect(select, selectedId) {
  select.replaceChildren(
    ...groups.map((g) => {
      const option = el("option", "", g.name);
      option.value = g.id;
      return option;
    })
  );
  select.value = selectedId;
}

async function init() {
  const status = $("status");
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    groups = (await response.json()).groups;

    const params = new URLSearchParams(location.search);
    const a = byId(params.get("a")) || groups[0];
    const b = byId(params.get("b")) && params.get("b") !== a.id ? byId(params.get("b")) : groups.find((g) => g.id !== a.id);
    fillSelect(selA, a.id);
    fillSelect(selB, b.id);

    selA.addEventListener("change", update);
    selB.addEventListener("change", update);
    $("swap").addEventListener("click", () => {
      [selA.value, selB.value] = [selB.value, selA.value];
      update();
    });

    status.hidden = true;
    $("app").hidden = false;
    // Контейнер был скрыт при инициализации AOS — пересчитываем позиции для появления блоков
    if (window.AOS) AOS.refresh();
    update();
  } catch (error) {
    console.error(error);
    status.classList.add("status--error");
    status.textContent = "Не удалось загрузить данные. Откройте сайт через Live Server или по опубликованной ссылке и обновите страницу.";
  }
}

init();
