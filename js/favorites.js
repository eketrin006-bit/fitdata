// Список избранных профилей в каталоге. Читает localStorage (до 5 профилей), имена берёт из groups.json.
const FAV_KEY = "fitdata:favorites";

const section = document.getElementById("favorites");
const list = document.getElementById("favorites-list");
let groups = [];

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
  } catch (error) {
    console.error(error);
  }
}

function render() {
  // Оставляем только профили, которые есть в данных
  const ids = readFavs().filter((id) => groups.some((g) => g.id === id));
  section.hidden = ids.length === 0;

  list.replaceChildren(
    ...ids.map((id) => {
      const group = groups.find((g) => g.id === id);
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
        writeFavs(readFavs().filter((x) => x !== id));
        render();
      });

      item.append(link, remove);
      return item;
    })
  );
}

async function init() {
  try {
    const response = await fetch("data/groups.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    groups = (await response.json()).groups;
    render();
    // Если вернулись на страницу кнопкой «Назад», список нужно обновить
    window.addEventListener("pageshow", render);
  } catch (error) {
    console.error(error); // каталог сам покажет сообщение об ошибке загрузки
  }
}

init();
