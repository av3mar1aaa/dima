"use strict";
(() => {
  const config = window.birthdayContent;
  const storageKey = "birthday-text-draft-v1";
  const elements = Array.from(document.querySelectorAll("[data-text]"));
  const defaults = new Map(elements.map((element) => [element.dataset.text, element.textContent]));
  const published = { ...(config.texts || {}) };
  let changes = {};
  let storageAvailable = true;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      changes = Object.fromEntries(Object.entries(saved).filter(([key, value]) => typeof value === "string" && key.length < 150));
    }
  } catch { storageAvailable = false; }
  const panel = document.getElementById("text-editor");
  const status = document.getElementById("text-status");
  const launcher = document.getElementById("edit-text");
  let editing = false;
  const links = new Map(Array.from(document.querySelectorAll("a[href]")).map((link) => [link, link.getAttribute("href")]));
  function apply(except) {
    config.texts = { ...published, ...changes };
    for (const element of elements) {
      if (element === except) continue;
      const key = element.dataset.text;
      element.textContent = Object.hasOwn(config.texts, key) ? config.texts[key] : defaults.get(key);
    }
  }
  function saveDraft() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(changes));
      storageAvailable = true;
      status.textContent = "Черновик сохранён в этом браузере. На публичном сайте текст пока прежний.";
    } catch {
      storageAvailable = false;
      status.textContent = "Браузер не сохранил черновик. Скачай content.js перед закрытием страницы.";
    }
  }
  function toggleEditing(enabled) {
    editing = enabled;
    document.body.classList.toggle("text-editing", enabled);
    panel.hidden = !enabled;
    for (const [link, href] of links) {
      if (enabled) link.removeAttribute("href");
      else link.setAttribute("href", href);
    }
    launcher.textContent = enabled ? "Закончить редактирование" : "Редактировать текст";
    launcher.setAttribute("aria-pressed", String(enabled));
    for (const element of elements) {
      if (enabled) {
        element.setAttribute("contenteditable", "plaintext-only");
        element.setAttribute("spellcheck", "true");
        element.setAttribute("tabindex", "0");
      } else {
        element.removeAttribute("contenteditable");
        element.removeAttribute("spellcheck");
        element.removeAttribute("tabindex");
      }
    }
    if (!storageAvailable && enabled) status.textContent = "Черновик не сохраняется в браузере — скачай content.js перед закрытием.";
  }
  for (const element of elements) {
    element.addEventListener("input", () => {
      changes[element.dataset.text] = element.innerText;
      apply(element);
      saveDraft();
    });
  }
  // Preserve formatting and never interpret the saved text as HTML.
  document.addEventListener("click", (event) => {
    if (!editing) return;
    const target = event.target.closest("[data-text]");
    if (target) {
      event.stopImmediatePropagation();
      target.focus();
    }
  }, true);
  launcher.addEventListener("click", () => toggleEditing(!editing));
  document.getElementById("finish-editing").addEventListener("click", () => {
    toggleEditing(false);
    launcher.focus();
  });
  document.getElementById("reset-text").addEventListener("click", () => {
    if (!window.confirm("Сбросить локальный черновик и вернуть опубликованный текст?")) return;
    changes = {};
    apply();
    saveDraft();
    status.textContent = "Восстановлен опубликованный текст.";
  });
  document.getElementById("download-text").addEventListener("click", () => {
    const source = "// Поздравление, фотографии и текст страницы.\nwindow.birthdayContent = " + JSON.stringify(config, null, 2) + ";\n";
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "content.js";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    status.textContent = "Файл подготовлен. Замени content.js в репозитории av3mar1aaa/dima, чтобы текст увидели все.";
  });
  apply();
})();
