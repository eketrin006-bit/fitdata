// Избранное: хранится в localStorage (до 5 профилей), имена берутся из groups.json.
// Здесь же живёт общая логика, которой пользуются кнопки-сердечки в карточках каталога.
const FAV_KEY = "fitdata:favorites";
const FAV_LIMIT = 5;

const section = document.getElementById("favorites");
const list = document.getElementById("favorites-list");
// Имя не должно совпадать с catalog.js: скрипты делят одну глобальную область видимости
let catalogGroups = [];

function readFavs() {
  try {
    const value = JSON.parse(localStorage.getItem(FAV_KEY));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeFavs(ids) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(ids));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

// Сообщаем карточкам, что избранное изменилось, чтобы обновить сердечки
function notifyChanged() {
  document.dispatchEvent(new CustomEvent("fitdata:favorites-changed"));
}

function renderList() {
  // Оставляем только профили, которые есть в данных
  const ids = readFavs().filter((id) => catalogGroups.some((g) => g.id === id));
  section.hidden = ids.length === 0;

  list.replaceChildren(
    ...ids.map((id) => {
      const group = catalogGroups.find((g) => g.id === id);
      const item = document.createElement("li");
      item.className = "favorites__item";

      const link = document.createElement("a");
      link.className = "favorites__link";
      link.href = `workout.html?id=${encodeURIComponent(id)}`;
      link.textContent = group.name;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "favorites__remove";
      remove.textContent = "Убрать";
      remove.setAttribute("aria-label", `Убрать из избранного: ${group.name}`);
      remove.addEventListener("click", () => {
        removeFav(id);
        if (window.FitToast) window.FitToast("Профиль удалён из избранного");
      });

      item.append(link, remove);
      return item;
    })
  );
}

// Добавить или убрать профиль. Возвращает {ok, added} либо {ok:false, full:true}
function toggleFav(id) {
  const ids = readFavs();
  if (ids.includes(id)) {
    if (!writeFavs(ids.filter((x) => x !== id))) return { ok: false };
    renderList();
    notifyChanged();
    return { ok: true, added: false };
  }
  if (ids.length >= FAV_LIMIT) return { ok: false, full: true };
  ids.push(id);
  if (!writeFavs(ids)) return { ok: false };
  renderList();
  notifyChanged();
  return { ok: true, added: true };
}

function removeFav(id) {
  if (!writeFavs(readFavs().filter((x) => x !== id))) return false;
  renderList();
  notifyChanged();
  return true;
}

// Общий доступ для карточек каталога
window.FitFavorites = {
  LIMIT: FAV_LIMIT,
  has: (id) => readFavs().includes(id),
  read: readFavs,
  toggle: toggleFav,
  remove: removeFav,
};

async function init() {
  try {
    const response = await fetch("data/groups.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    catalogGroups = (await response.json()).groups;
    renderList();
    // Если вернулись на страницу кнопкой «Назад», список нужно обновить
    window.addEventListener("pageshow", renderList);
  } catch (error) {
    console.error(error); // каталог сам покажет сообщение об ошибке загрузки
  }
}

init();
