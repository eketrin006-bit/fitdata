// «Сравнить свою тренировку». Введённые значения живут только в памяти страницы:
// ни localStorage, ни sessionStorage, ни адресная строка, ни сеть не используются.
const DATA_URL = "data/groups.json";

// Допустимые диапазоны ввода (шире, чем диапазоны набора)
const FIELDS = [
  { id: "duration", key: "duration_h", label: "Длительность", unit: "ч", min: 0.1, max: 6, digits: 2, required: true },
  { id: "bpm", key: "avg_bpm", label: "Средний пульс", unit: "уд/мин", min: 40, max: 220, digits: 0 },
  { id: "calories", key: "calories_kcal", label: "Расход калорий", unit: "ккал", min: 50, max: 5000, digits: 0 },
];

const $ = (id) => document.getElementById(id);
let data;
let chart = null;

const fmt = (v, d = 0) =>
  v == null ? "нет данных" : v.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* ---------- Проверка ввода ---------- */
function setError(id, text) {
  $(`error-${id}`).textContent = text;
  const input = $(id);
  if (input) input.setAttribute("aria-invalid", text ? "true" : "false");
}

function clearErrors() {
  FIELDS.forEach((f) => setError(f.id, ""));
  $("error-form").textContent = "";
}

// Возвращает {values} или {errors}. Запятая и точка допустимы как десятичный разделитель.
function readForm() {
  const values = {};
  let ok = true;
  FIELDS.forEach((f) => {
    const raw = $(f.id).value.trim().replace(",", ".");
    if (raw === "") {
      if (f.required) {
        setError(f.id, `Введите ${f.label.toLowerCase()}.`);
        ok = false;
      }
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      setError(f.id, "Введите число, например 1,25.");
      ok = false;
    } else if (num < f.min || num > f.max) {
      setError(f.id, `Допустимо от ${fmt(f.min, f.digits)} до ${fmt(f.max, f.digits)} ${f.unit}.`);
      ok = false;
    } else {
      values[f.key] = num;
    }
  });
  if (ok && values.avg_bpm === undefined && values.calories_kcal === undefined) {
    $("error-form").textContent = "Заполните средний пульс или расход калорий: достаточно одного поля.";
    ok = false;
  }
  return ok ? values : null;
}

/* ---------- Ползунки рядом с полями ---------- */
// Ползунок удобно двигать, а текстовое поле остаётся основным: значения синхронизируются.
function formatValue(value, digits) {
  return digits > 0 ? value.toFixed(digits).replace(".", ",") : String(value);
}

function bindRange(field) {
  const input = $(field.id);
  const range = $(`${field.id}-range`);
  if (!input || !range) return;

  range.addEventListener("input", () => {
    input.value = formatValue(Number(range.value), field.digits);
    setError(field.id, "");
  });

  input.addEventListener("input", () => {
    const num = Number(input.value.trim().replace(",", "."));
    if (Number.isFinite(num) && num >= field.min && num <= field.max) {
      range.value = String(num);
    }
  });
}

/* ---------- Результат ---------- */
function position(v, m) {
  if (v < m.q1) return "ниже: в нижней четверти записей профиля";
  if (v > m.q3) return "выше: в верхней четверти записей профиля";
  return "среднее: в средней половине записей профиля";
}

// Короткая словесная оценка положения значения внутри профиля (для текстового итога)
function place(v, m) {
  if (v < m.q1) return "в нижней четверти записей профиля";
  if (v > m.q3) return "в верхней четверти записей профиля";
  return "в средней половине записей профиля";
}

// Отклонение значения от медианы профиля в процентах
function deviation(value, m) {
  return ((value - m.median) / m.median) * 100;
}

/* ---------- Текстовый итог и график ---------- */
// Текстовая интерпретация: собирается из тех же цифр, что и шкалы.
function interpretation(group, values) {
  const parts = FIELDS.filter((f) => values[f.key] !== undefined).map((f) => {
    const m = group.metrics[f.key];
    const o = data.overall[f.key];
    const v = values[f.key];
    const pct = deviation(v, m);
    const dir =
      Math.abs(pct) < 0.5
        ? "совпадает с медианой профиля"
        : `на ${fmt(Math.abs(pct))} % ${pct > 0 ? "выше" : "ниже"} медианы профиля`;
    const outside = v < o.min || v > o.max ? " Значение выходит за пределы диапазона, встречающегося в наборе." : "";
    return `${f.label.toLowerCase()} — ${dir}, ${place(v, m)}.${outside}`;
  });
  return `Итог по профилю «${group.name}»: ${parts.join(" ")} На столбцах ниже показано отклонение каждого значения от медианы профиля: столбец выше нуля — ваше значение выше медианы, ниже нуля — ниже. Это сравнение с учебным набором, а не оценка вашей тренировки.`;
}

// Столбцы: для каждого введённого показателя — отклонение от медианы профиля, %
function drawChart(group, values) {
  if (typeof Chart === "undefined") return;
  const rows = FIELDS.filter((f) => values[f.key] !== undefined).map((f) => ({
    label: `${f.label}, ${f.unit}`,
    pct: deviation(values[f.key], group.metrics[f.key]),
  }));
  if (chart) chart.destroy();
  chart = new Chart($("chart-check"), {
    type: "bar",
    data: {
      labels: rows.map((r) => r.label),
      datasets: [
        {
          label: "Отклонение от медианы профиля, %",
          data: rows.map((r) => r.pct),
          backgroundColor: rows.map((r) => (r.pct >= 0 ? "#4FB0A5" : "#1D3D47")),
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { title: { display: true, text: "Отклонение от медианы, %" } },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => `${c.parsed.y > 0 ? "+" : ""}${fmt(c.parsed.y, 1)} % от медианы профиля`,
          },
        },
      },
    },
  });
}

function buildResult(field, value, group) {
  const m = group.metrics[field.key];
  const o = data.overall[field.key];
  const val = (v) => `${fmt(v, field.digits)} ${field.unit}`;
  const pos = (v) => Math.min(100, Math.max(0, ((v - o.min) / (o.max - o.min)) * 100));

  const wrap = el("div", "scale");
  wrap.append(el("h3", "scale__title", `${field.label}, ${field.unit}`));

  const track = el("div", "scale__track");
  const range = el("div", "scale__range");
  range.style.setProperty("--from", `${pos(m.q1)}%`);
  range.style.setProperty("--size", `${pos(m.q3) - pos(m.q1)}%`);
  const median = el("div", "scale__median");
  median.style.setProperty("--at", `${pos(m.median)}%`);
  const marker = el("div", "scale__marker");
  marker.style.setProperty("--at", `${pos(value)}%`);
  track.append(range, median, marker);

  const ends = el("div", "scale__ends");
  ends.append(el("span", "", `Минимум в наборе: ${val(o.min)}`), el("span", "", `Максимум: ${val(o.max)}`));

  const pct = ((value - m.median) / m.median) * 100;
  const diff = Math.abs(pct) < 0.05 ? "совпадает с медианой" : `на ${fmt(Math.abs(pct), 1)} % ${pct > 0 ? "выше" : "ниже"} медианы`;
  let text = `Ваше значение: ${val(value)}. Положение: ${position(value, m)}. Медиана профиля — ${val(m.median)}, ваше значение ${diff}. «Среднее» — от ${val(m.q1)} до ${val(m.q3)}.`;
  if (value < o.min || value > o.max) text += " Значение выходит за пределы диапазона, встречающегося в наборе.";

  wrap.append(track, ends, el("p", "scale__values", text));
  return wrap;
}

function showResult(group, values) {
  const lead = `Профиль «${group.name}», записей в профиле: ${fmt(group.n)}. Кружок на шкале — ваше значение, тёмная засечка — медиана профиля, цветной отрезок — «среднее».`;
  const nodes = FIELDS.filter((f) => values[f.key] !== undefined).map((f) => buildResult(f, values[f.key], group));
  $("result-lead").textContent = group.n < 30 ? `${lead} Записей меньше 30, поэтому значения ориентировочные.` : lead;
  $("result-scales").replaceChildren(...nodes);
  $("result-interpretation").textContent = interpretation(group, values);
  $("result-section").hidden = false;
  drawChart(group, values);
  // Секция была скрыта при инициализации AOS — пересчитываем позиции для появления блока
  if (window.AOS) AOS.refresh();
  $("result-section").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- Запуск ---------- */
async function init() {
  const status = $("status");
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();

    if (typeof Chart !== "undefined") {
      Chart.defaults.font.family = '"Open Sans", system-ui, sans-serif';
      Chart.defaults.font.size = 14;
      Chart.defaults.color = "#1D3D47";
    }

    const select = $("profile");
    select.replaceChildren(
      ...data.groups.map((g) => {
        const option = el("option", "", g.name);
        option.value = g.id;
        return option;
      })
    );
    const wanted = new URLSearchParams(location.search).get("id"); // в адресе только id профиля
    if (data.groups.some((g) => g.id === wanted)) select.value = wanted;

    FIELDS.forEach(bindRange);

    $("form").addEventListener("submit", (e) => {
      e.preventDefault();
      clearErrors();
      const values = readForm();
      if (!values) {
        $("result-section").hidden = true;
        return;
      }
      showResult(data.groups.find((g) => g.id === select.value), values);
    });
    $("form").addEventListener("reset", () => {
      clearErrors();
      $("result-section").hidden = true;
    });

    status.hidden = true;
    $("app").hidden = false;
    // Контейнер был скрыт при инициализации AOS — пересчитываем позиции для появления блоков
    if (window.AOS) AOS.refresh();
  } catch (error) {
    console.error(error);
    status.classList.add("status--error");
    status.textContent = "Не удалось загрузить данные. Откройте сайт через Live Server или по опубликованной ссылке и обновите страницу.";
  }
}

init();
