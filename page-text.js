"use strict";
// Apply published text without exposing editing controls or reading local drafts.
(() => {
  const texts = window.birthdayContent.texts || {};
  for (const element of document.querySelectorAll("[data-text]")) {
    const key = element.dataset.text;
    if (Object.hasOwn(texts, key) && typeof texts[key] === "string") {
      element.textContent = texts[key];
    }
  }
})();
