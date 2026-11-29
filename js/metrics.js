// Страница «Показатели»: два графика Chart.js и выводы, собранные по цифрам из JSON.
const TYPES = ["Cardio", "HIIT", "Strength", "Yoga"];
// Тип тренировки отличается и цветом, и формой маркера (не только цветом)
const STYLE = {
  Cardio: { color: "#4FB0A5", shape: "circle" },
  HIIT: { color: "#FF7A59", shape: "triangle" },
  Strength: { color: "#1D3D47", shape: "rect" },
  Yoga: { color: "#7B5EA7", shape: "rectRot" },
};

const $ = (id) => document.getElementById(id);

// Число в русском формате (до d знаков после запятой)
const fmt = (v, d = 0) =>
  v == null ? "нет данных" : v.toLocaleString("ru-RU", { maximumFractionDigits: d });
// Число ровно с d знаками (для коэффициента корреляции)
const fixed = (v, d = 2) => v.toFixed(d).replace(".", ",");

async function loadJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

// Словесная оценка коэффициента корреляции
function describeR(r) {
  const a = Math.abs(r);
  if (a < 0.1) return "связи практически нет";
  if (a < 0.3) return "связь слабая";
  if (a < 0.7) return "связь умеренная";
  if (a < 0.9) return "связь сильная";
  return "связь очень сильная";
}

// Наклон линии МНК: на сколько ккал растёт расход при +1 ч
function slope(records) {
  const n = records.length;
  const mx = records.reduce((s, r) => s + r.duration_h, 0) / n;
  const my = records.reduce((s, r) => s + r.calories_kcal, 0) / n;
  let num = 0;
  let den = 0;
  records.forEach((r) => {
    num += (r.duration_h - mx) * (r.calories_kcal - my);
    den += (r.duration_h - mx) ** 2;
  });
  return num / den;
}

function scatterText(records, summary) {
  const r = summary.correlations.duration_vs_calories;
  const meds = TYPES.map((t) => summary.by_type[t].calories_kcal);
  const diff = ((Math.max(...meds) - Math.min(...meds)) / Math.min(...meds)) * 100;
  return `На диаграмме ${fmt(records.length)} записей. Чем длиннее тренировка, тем больше расход калорий: коэффициент корреляции в этом наборе равен ${fixed(r)}, ${describeR(r)}. По линейной оценке каждый дополнительный час соответствует примерно ${fmt(slope(records))} ккал. Медианы калорий по типам тренировок различаются лишь на ${fmt(diff, 1)} %. Это связь внутри учебного набора, а не закон для людей.`;
}

function bpmText(summary) {
  const groups = Object.keys(summary.by_age_group).sort();
  const sorted = [...groups].sort((a, b) => summary.by_age_group[a].avg_bpm - summary.by_age_group[b].avg_bpm);
  const lo = sorted[0];
  const hi = sorted[sorted.length - 1];
  const r = summary.correlations.avg_bpm_vs_age;
  let spread = 0;
  groups.forEach((g) => {
    const v = summary.avg_bpm_by_age_and_type.filter((e) => e.age_group === g).map((e) => e.avg_bpm_median);
    spread = Math.max(spread, Math.max(...v) - Math.min(...v));
  });
  return `Медианный средний пульс по возрастным группам лежит в пределах от ${fmt(summary.by_age_group[lo].avg_bpm, 1)} уд/мин (группа ${lo}) до ${fmt(summary.by_age_group[hi].avg_bpm, 1)} уд/мин (группа ${hi}). Коэффициент корреляции пульса с возрастом равен ${fixed(r)}: ${describeR(r)}. Внутри возрастной группы медианы разных типов тренировок различаются не более чем на ${fmt(spread, 1)} уд/мин. Ось пульса начинается не с нуля, поэтому небольшие различия выглядят заметнее.`;
}

function drawScatter(records, summary) {
  const labels = summary.type_labels;
  new Chart($("chart-scatter"), {
    type: "scatter",
    data: {
      datasets: TYPES.map((t) => ({
        label: labels[t],
        data: records.filter((r) => r.type === t).map((r) => ({ x: r.duration_h, y: r.calories_kcal })),
        backgroundColor: `${STYLE[t].color}99`,
        borderColor: STYLE[t].color,
        pointStyle: STYLE[t].shape,
        pointRadius: 4,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { title: { display: true, text: "Длительность, ч" } },
        y: { title: { display: true, text: "Расход калорий, ккал" } },
      },
      plugins: {
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmt(c.parsed.x, 2)} ч, ${fmt(c.parsed.y)} ккал` } },
      },
    },
  });
}

function drawBpm(summary) {
  const ages = Object.keys(summary.by_age_group).sort();
  const labels = summary.type_labels;
  new Chart($("chart-bpm"), {
    type: "line",
    data: {
      labels: ages.map((a) => `${a} лет`),
      datasets: TYPES.map((t) => ({
        label: labels[t],
        data: ages.map((a) => {
          const e = summary.avg_bpm_by_age_and_type.find((x) => x.age_group === a && x.type === t);
          return e ? e.avg_bpm_median : null; // пропуск = нет данных
        }),
        borderColor: STYLE[t].color,
        backgroundColor: STYLE[t].color,
        pointStyle: STYLE[t].shape,
        pointRadius: 6,
        borderWidth: 2,
        tension: 0,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { title: { display: true, text: "Возрастная группа" } },
        y: { title: { display: true, text: "Средний пульс (медиана), уд/мин" } },
      },
      plugins: {
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmt(c.parsed.y, 1)} уд/мин` } },
      },
    },
  });
}

async function init() {
  const status = $("status");
  try {
    if (typeof Chart === "undefined") throw new Error("Chart.js не загружен");
    const [records, summary] = await Promise.all([loadJson("data/records.json"), loadJson("data/summary.json")]);

    Chart.defaults.font.family = '"Open Sans", system-ui, sans-serif';
    Chart.defaults.font.size = 14;
    Chart.defaults.color = "#1D3D47";

    drawScatter(records, summary);
    drawBpm(summary);

    const t1 = scatterText(records, summary);
    const t2 = bpmText(summary);
    $("scatter-text").textContent = t1;
    $("bpm-text").textContent = t2;
    $("chart-scatter").setAttribute("aria-label", `Диаграмма рассеяния. ${t1}`);
    $("chart-bpm").setAttribute("aria-label", `Линейный график. ${t2}`);
    $("resting").textContent = fmt(summary.other_medians.resting_bpm);
    $("maxbpm").textContent = fmt(summary.other_medians.max_bpm);
    status.hidden = true;
  } catch (error) {
    console.error(error);
    status.classList.add("status--error");
    status.textContent = "Не удалось загрузить данные или графики. Откройте сайт через Live Server или по опубликованной ссылке, проверьте интернет и обновите страницу.";
  }
}

init();
