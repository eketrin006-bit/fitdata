// Общие улучшения интерфейса на всех страницах:
// всплывающие уведомления, бургер-меню, липкая шапка и кнопка «Наверх».
// Разметка секций не меняется: элементы создаются скриптом поверх существующей вёрстки.
(function () {
  "use strict";

  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Всплывающее уведомление ---------- */
  let toastEl = null;
  let toastTimer = null;

  function toast(message) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.append(toastEl);
    }
    toastEl.textContent = message;
    requestAnimationFrame(() => toastEl.classList.add("toast--visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("toast--visible"), 2600);
  }

  window.FitToast = toast;

  /* ---------- Липкая шапка и бургер-меню ---------- */
  const header = document.querySelector(".header");
  const inner = header && header.querySelector(".header__inner");
  const nav = header && header.querySelector(".header__nav");

  if (header && inner && nav) {
    // Класс включает сворачивание меню на узких экранах только при работающем скрипте
    document.documentElement.classList.add("has-nav-js");
    if (!nav.id) nav.id = "site-nav";

    const burger = document.createElement("button");
    burger.type = "button";
    burger.className = "header__burger";
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-controls", nav.id);
    burger.setAttribute("aria-label", "Меню");
    burger.innerHTML = '<span class="header__burger-icon" aria-hidden="true"></span>';
    inner.append(burger);

    const closeNav = () => {
      header.classList.remove("header--nav-open");
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Меню");
    };

    burger.addEventListener("click", () => {
      const open = header.classList.toggle("header--nav-open");
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Закрыть меню" : "Меню");
    });

    // Переход по ссылке закрывает меню на узких экранах
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeNav();
    });

    // Возврат к обычной навигации при расширении окна
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 768) closeNav();
    });
  }

  /* ---------- Кнопка «Наверх» ---------- */
  const toTop = document.createElement("button");
  toTop.type = "button";
  toTop.className = "to-top";
  toTop.setAttribute("aria-label", "Наверх");
  toTop.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>';
  document.body.append(toTop);

  const onScroll = () => {
    toTop.classList.toggle("to-top--visible", window.scrollY > 400);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  toTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });
})();
