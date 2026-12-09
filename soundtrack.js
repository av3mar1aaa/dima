"use strict";
(() => {
  const audio = document.getElementById("soundtrack");
  const button = document.getElementById("sound-toggle");
  const label = document.getElementById("sound-label");
  let wanted = true;
  let pending = false;
  let resumeTime = 0;
  try {
    wanted = sessionStorage.getItem("birthday-sound") !== "off";
    resumeTime = Number(sessionStorage.getItem("birthday-sound-time")) || 0;
  } catch { /* Audio works even when browser storage is unavailable. */ }
  audio.volume = .45;
  function update() {
    const playing = !audio.paused && !audio.ended;
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", playing ? "Выключить звук" : "Включить звук");
    button.classList.toggle("is-playing", playing);
    label.textContent = playing ? "Выключить звук" : "Включить звук";
  }
  function remember() {
    try {
      sessionStorage.setItem("birthday-sound", wanted ? "on" : "off");
      sessionStorage.setItem("birthday-sound-time", String(audio.currentTime || 0));
    } catch { /* Keep the switch usable without storage. */ }
  }
  async function start() {
    if (pending || !wanted) return;
    pending = true;
    try {
      await audio.play();
      if (!wanted) audio.pause();
    } catch (error) {
      if (error.name !== "NotAllowedError" && error.name !== "AbortError") {
        button.title = "Не удалось воспроизвести запись. Попробуй включить звук ещё раз.";
      }
    } finally {
      pending = false;
      update();
    }
  }
  audio.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0 && resumeTime > 0) {
      audio.currentTime = resumeTime % audio.duration;
      resumeTime = 0;
    }
  }, { once: true });
  audio.addEventListener("playing", update);
  audio.addEventListener("pause", update);
  audio.addEventListener("error", () => {
    button.title = "Не удалось загрузить запись. Попробуй обновить страницу.";
    update();
  });
  button.addEventListener("click", () => {
    if (!audio.paused || pending) {
      wanted = false;
      audio.pause();
      update();
    } else {
      wanted = true;
      void start();
    }
    remember();
  });
  // Respect autoplay blocking; retry inside a real user gesture instead of bypassing it.
  function firstInteraction(event) {
    if (event.target.closest?.("#sound-toggle")) return;
    if (wanted && audio.paused) void start();
  }
  document.addEventListener("pointerdown", firstInteraction);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") firstInteraction(event);
  });
  window.addEventListener("pagehide", remember);
  update();
  if (wanted) void start();
})();
