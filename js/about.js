// «О данных»: таблица полей собирается из массива, число записей и возраст берутся из summary.json.
const FIELDS = [
  ["Age", "лет", "возраст; возрастные группы; records.json"],
  ["Gender", "male / female", "пол; records.json"],
  ["Weight (kg)", "кг", "только медиана в summary.json"],
  ["Height (m)", "м", "только медиана в summary.json"],
  ["Max_BPM", "уд/мин", "только медиана в summary.json"],
  ["Avg_BPM", "уд/мин", "профили, графики, форма сравнения"],
  ["Resting_BPM", "уд/мин", "только медиана в summary.json"],
  ["Session_Duration (hours)", "ч", "профили, графики, форма сравнения"],
  ["Calories_Burned", "ккал", "профили, графики, форма сравнения"],
  ["Workout_Type", "Cardio, HIIT, Strength, Yoga", "тип профиля"],
  ["Fat_Percentage", "%", "не используется"],
  ["Water_Intake (liters)", "л", "не используется"],
  ["Workout_Frequency (days/week)", "дней в неделю", "не используется"],
  ["Experience_Level", "1, 2, 3", "уровень профиля"],
  ["BMI", "кг/м²", "только медиана в summary.json"],
];

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// На узком экране строки таблицы превращаются в карточки (см. блок table)
function buildFieldsTable() {
  const table = el("table", "table table--text");
  table.append(el("caption", "visually-hidden", "Поля набора данных и их использование"));

  const head = el("thead", "table__head");
  const headRow = el("tr", "table__row");
  ["Поле", "Единица или значения", "Где используется"].forEach((t) => {
    const th = el("th", "table__th", t);
    th.scope = "col";
    headRow.append(th);
  });
  head.append(headRow);

  const body = el("tbody", "table__body");
  FIELDS.forEach(([name, unit, use]) => {
    const tr = el("tr", "table__row");
    const th = el("th", "table__rowhead", name);
    th.scope = "row";
    const c1 = el("td", "table__cell", unit);
    c1.dataset.label = "Единица или значения";
    const c2 = el("td", "table__cell", use);
    c2.dataset.label = "Где используется";
    tr.append(th, c1, c2);
    body.append(tr);
  });

  table.append(head, body);
  $("fields-table").replaceChildren(table);
}

async function loadSummary() {
  try {
    const response = await fetch("data/summary.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const s = await response.json();
    $("total").textContent = s.records_total.toLocaleString("ru-RU");
    $("ages").textContent = `от ${s.age_range[0]} до ${s.age_range[1]} лет`;
  } catch (error) {
    console.error(error);
    $("total").textContent = "нет данных";
    $("ages").textContent = "нет данных";
    const status = $("status");
    status.hidden = false;
    status.classList.add("status--error");
    status.textContent = "Не удалось загрузить часть данных. Откройте сайт через Live Server или по опубликованной ссылке и обновите страницу.";
  }
}

buildFieldsTable();
loadSummary();
