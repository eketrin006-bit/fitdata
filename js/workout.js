// Страница профиля: id берётся из адреса (workout.html?id=yoga-1).
const DATA_URL = "data/groups.json";
const FAV_KEY = "fitdata:favorites";
const FAV_LIMIT = 5;

const METRICS = [
  { key: "calories_kcal", label: "Расход калорий", unit: "ккал", digits: 0 },
  { key: "duration_h", label: "Длительность тренировки", unit: "ч", digits: 2 },
  { key: "avg_bpm", label: "Средний пульс", unit: "уд/мин", digits: 0 },
];

const $ = (id) => document.getElementById(id);

function fmt(value, digits = 0) {
  if (value === null || value === undefined) return "нет данных";
  return value.toLocaleString("ru-RU", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// Короткая запись «создать элемент с классом и текстом»
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showError(text) {
  const box = $("status");
  box.hidden = false;
  box.classList.add("status--error");
  box.textContent = text;
}

/* ---------- Избранное (localStorage) ---------- */
function readFavs() {
  try {
    const list = JSON.parse(localStorage.getItem(FAV_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeFavs(list) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

function setupFavorite(group) {
  const button = $("fav");
  const message = $("fav-message");

  function refresh() {
    const on = readFavs().includes(group.id);
    button.textContent = on ? "Убрать из избранного" : "В избранное";
    button.setAttribute("aria-pressed", String(on));
  }

  button.addEventListener("click", () => {
    let list = readFavs();
    message.textContent = "";
    if (list.includes(group.id)) {
      list = list.filter((id) => id !== group.id);
    } else if (list.length >= FAV_LIMIT) {
      message.textContent = `В избранном уже ${FAV_LIMIT} профилей — это максимум. Откройте один из них и уберите из избранного.`;
      return;
    } else {
      list.push(group.id);
    }
    if (!writeFavs(list)) {
      message.textContent = "Не удалось сохранить: браузер не разрешает хранилище.";
    }
    refresh();
  });

  refresh();
}

/* ---------- Шкала «ниже / среднее / выше» ---------- */
function buildScale(metric, group, overall) {
  const m = group.metrics[metric.key];
  const o = overall[metric.key];
  const pos = (v) => Math.min(100, Math.max(0, ((v - o.min) / (o.max - o.min)) * 100));
  const val = (v) => `${fmt(v, metric.digits)} ${metric.unit}`;

  const wrap = el("div", "scale");
  wrap.append(el("h3", "scale__title", `${metric.label}, ${metric.unit}`));

  const track = el("div", "scale__track");
  const range = el("div", "scale__range");
  range.style.setProperty("--from", `${pos(m.q1)}%`);
  range.style.setProperty("--size", `${pos(m.q3) - pos(m.q1)}%`);
  const median = el("div", "scale__median");
  median.style.setProperty("--at", `${pos(m.median)}%`);
  track.append(range, median);

  const ends = el("div", "scale__ends");
  ends.append(el("span", "", `Минимум в наборе: ${val(o.min)}`), el("span", "", `Максимум: ${val(o.max)}`));

  const values = el(
    "p",
    "scale__values",
    `Ниже: меньше ${val(m.q1)}. Среднее: от ${val(m.q1)} до ${val(m.q3)}. Выше: больше ${val(m.q3)}. Медиана: ${val(m.median)}.`
  );

  wrap.append(track, ends, values);
  return wrap;
}

/* ---------- Выводы по данным профиля ---------- */
function conclusions(group, overall) {
  const cal = group.metrics.calories_kcal;
  const dur = group.metrics.duration_h;
  const bpm = group.metrics.avg_bpm;
  const pct = ((cal.median - overall.calories_kcal.median) / overall.calories_kcal.median) * 100;

  let first;
  if (Math.abs(pct) < 0.5) {
    first = `Медианный расход калорий в профиле «${group.name}» составляет ${fmt(cal.median)} ккал и практически совпадает с медианой по всему набору (${fmt(overall.calories_kcal.median)} ккал).`;
  } else {
    first = `Медианный расход калорий в профиле «${group.name}» составляет ${fmt(cal.median)} ккал, что на ${fmt(Math.abs(pct), 1)} % ${pct > 0 ? "выше" : "ниже"} медианы по всему набору (${fmt(overall.calories_kcal.median)} ккал).`;
  }

  const second = `Медианная длительность тренировки — ${fmt(dur.median, 2)} ч (по набору — ${fmt(overall.duration_h.median, 2)} ч), средний пульс — ${fmt(bpm.median)} уд/мин (по набору — ${fmt(overall.avg_bpm.median)} уд/мин).`;

  let third = `Половина записей профиля по расходу калорий лежит между ${fmt(cal.q1)} и ${fmt(cal.q3)} ккал; всего в профиле ${fmt(group.n)} записей.`;
  if (group.n < 30) third += " Записей меньше 30, поэтому значения ориентировочные.";

  return [first, second, third];
}

/* ---------- Похожие профили ---------- */
function similar(groups, group) {
  const sameType = groups.filter((g) => g.type === group.type && g.id !== group.id);
  const sameLevel = groups.filter((g) => g.level === group.level && g.type !== group.type).slice(0, 1);
  return [...sameType, ...sameLevel];
}

function createCard(g) {
  const card = $("card-template").content.cloneNode(true);
  card.querySelector(".card__title").textContent = g.name;
  card.querySelector(".card__meta").textContent = `Записей в профиле: ${fmt(g.n)}`;
  card.querySelector("[data-calories]").textContent = fmt(g.metrics.calories_kcal.median);
  card.querySelector(".card__link").href = `workout.html?id=${encodeURIComponent(g.id)}`;
  return card;
}

/* ---------- Сборка страницы ---------- */
function render(data, group) {
  document.title = `${group.name} — FitData`;
  $("title").textContent = group.name;
  $("lead").textContent = `Тип тренировки: ${group.type_label}. Уровень опыта: ${group.level_label.toLowerCase()}. Записей в профиле: ${fmt(group.n)}.`;

  $("figures").replaceChildren(
    ...METRICS.map((m) => {
      const item = el("div", "figures__item");
      const value = el("dd", "figures__value", fmt(group.metrics[m.key].median, m.digits));
      value.append(" ", el("span", "figures__unit", m.unit));
      item.append(el("dt", "figures__label", `Медиана: ${m.label.toLowerCase()}`), value);
      return item;
    })
  );

  $("scales").replaceChildren(...METRICS.map((m) => buildScale(m, group, data.overall)));
  $("conclusions").replaceChildren(...conclusions(group, data.overall).map((t) => el("p", "section__text", t)));
  $("similar").replaceChildren(...similar(data.groups, group).map(createCard));
  $("compare-link").href = `compare.html?a=${encodeURIComponent(group.id)}`;
  setupFavorite(group);

  $("status").hidden = true;
  $("profile").hidden = false;
}

async function init() {
  const id = new URLSearchParams(location.search).get("id");
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const group = data.groups.find((g) => g.id === id);
    if (!group) {
      showError("Профиль не найден. Вернитесь в каталог и выберите профиль из списка.");
      return;
    }
    render(data, group);
  } catch (error) {
    console.error(error);
    showError("Не удалось загрузить данные. Откройте сайт через Live Server или по опубликованной ссылке и обновите страницу.");
  }
}

init();
