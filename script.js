"use strict";
const content = window.birthdayContent;
const photos = content.photos || [];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const byId = (id) => document.getElementById(id);
if (byId("intro")) {
  byId("intro").textContent = content.intro;
  byId("letter-title").textContent = `${content.name}, с днём рождения.`;
  byId("signature").textContent = content.signature;
  for (const paragraph of content.greeting) {
    const p = document.createElement("p");
    p.textContent = paragraph;
    p.dataset.text = `greeting.${byId("greeting").children.length}`;
    byId("greeting").append(p);
  }
}

const lightbox = byId("lightbox");
let currentPhoto = 0;
function showPhoto(index) {
  if (!photos.length) return;
  currentPhoto = (index + photos.length) % photos.length;
  const photo = photos[currentPhoto];
  byId("lightbox-image").src = photo.src;
  byId("lightbox-image").alt = photo.alt || photo.caption || "Наш совместный момент";
  byId("lightbox-caption").textContent = content.texts?.[`photo.${currentPhoto}.caption`] ?? photo.caption ?? "";
  byId("lightbox-counter").textContent = `${currentPhoto + 1} / ${photos.length}`;
  byId("previous-photo").disabled = photos.length < 2;
  byId("next-photo").disabled = photos.length < 2;
}
function openPhoto(index) {
  if (document.body.classList.contains("text-editing")) return;
  showPhoto(index);
  lightbox.showModal();
}
byId("close-lightbox").addEventListener("click", () => lightbox.close());
byId("previous-photo").addEventListener("click", () => showPhoto(currentPhoto - 1));
byId("next-photo").addEventListener("click", () => showPhoto(currentPhoto + 1));
lightbox.addEventListener("click", (event) => { if (event.target === lightbox) lightbox.close(); });
lightbox.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    showPhoto(currentPhoto + (event.key === "ArrowRight" ? 1 : -1));
  }
});

function photoCard(photo, index, isFilm = false) {
  const figure = document.createElement("figure");
  figure.className = isFilm ? "film-photo" : "wall-photo";
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", `Открыть фото ${index + 1}${photo.caption ? `: ${photo.caption}` : ""}`);
  const image = document.createElement("img");
  image.src = photo.src;
  image.alt = photo.alt || photo.caption || "Наш совместный момент";
  image.loading = isFilm && index < 4 ? "eager" : "lazy";
  image.decoding = "async";
  button.append(image);
  button.addEventListener("click", () => openPhoto(index));
  figure.append(button);
  if (photo.caption) {
    const caption = document.createElement("figcaption");
    caption.textContent = photo.caption;
    caption.dataset.text = `photo.${index}.caption`;
    figure.append(caption);
  }
  return figure;
}
function emptyMessage(container) {
  const p = document.createElement("p");
  p.className = "empty-gallery";
  p.textContent = "Здесь будут наши фото.";
  container.append(p);
}

const film = byId("film-track");
if (film) {
  const motionButton = byId("toggle-motion");
  const viewport = byId("film-window");
  byId("photo-count").textContent = photos.length ? ` (${photos.length})` : "";
  let manuallyPaused = false;
  function updateMotion() {
    const paused = manuallyPaused || reducedMotion.matches;
    viewport.classList.toggle("is-paused", paused);
    motionButton.textContent = content.texts?.["photos.motion"] || (paused ? "Крутить ленту" : "Пауза");
    motionButton.setAttribute("aria-pressed", String(paused));
  }
  motionButton.addEventListener("click", () => {
    // Respect the system's motion preference; offer manual scrolling instead.
    if (reducedMotion.matches) return;
    manuallyPaused = !manuallyPaused;
    updateMotion();
  });
  reducedMotion.addEventListener("change", () => {
    motionButton.hidden = reducedMotion.matches || photos.length < 2;
    updateMotion();
  });
  if (photos.length) {
    const group = document.createElement("div");
    group.className = "film-group";
    photos.forEach((photo, index) => group.append(photoCard(photo, index, true)));
    film.append(group);
    if (photos.length > 1) {
      const duplicate = group.cloneNode(true);
      duplicate.setAttribute("aria-hidden", "true");
      duplicate.classList.add("film-copy");
      duplicate.querySelectorAll("button").forEach((button, index) => {
        button.tabIndex = -1;
        button.addEventListener("click", () => openPhoto(index));
      });
      film.append(duplicate);
      film.style.setProperty("--duration", `${Math.max(24, photos.length * 5)}s`);
      viewport.classList.add("has-motion");
    }
  } else {
    emptyMessage(film);
  }
  motionButton.hidden = reducedMotion.matches || photos.length < 2;
  updateMotion();
  let hovered = false;
  let focused = false;
  let touching = false;
  let lastFrame = null;
  let autoplayRemainder = 0;
  viewport.addEventListener("pointerenter", (event) => { if (event.pointerType !== "touch") hovered = true; });
  viewport.addEventListener("pointerleave", () => { hovered = false; });
  viewport.addEventListener("focusin", () => { focused = true; });
  viewport.addEventListener("focusout", () => { focused = viewport.contains(document.activeElement); });
  viewport.addEventListener("touchstart", () => { touching = true; }, { passive: true });
  viewport.addEventListener("touchend", () => { touching = false; }, { passive: true });
  viewport.addEventListener("touchcancel", () => { touching = false; }, { passive: true });
  function moveFilm(delta) {
    const width = film.firstElementChild?.offsetWidth || 0;
    const canLoop = !reducedMotion.matches && photos.length > 1 && width > viewport.clientWidth;
    const next = viewport.scrollLeft + delta;
    viewport.scrollLeft = canLoop ? ((next % width) + width) % width : next;
  }
  // Handle wheel input on hover; no click or keyboard focus is needed.
  viewport.addEventListener("wheel", (event) => {
    if (event.ctrlKey || photos.length < 2) return;
    const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!raw) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? viewport.clientWidth : 1;
    moveFilm(raw * unit);
  }, { passive: false });
  function animateFilm(timestamp) {
    const elapsed = lastFrame === null ? 0 : Math.min(timestamp - lastFrame, 50);
    lastFrame = timestamp;
    if (!manuallyPaused && !hovered && !focused && !touching && !reducedMotion.matches && !document.hidden && !document.body.classList.contains("text-editing") && !lightbox.open && photos.length > 1) {
      autoplayRemainder += elapsed * .045;
      const pixels = Math.trunc(autoplayRemainder);
      if (pixels) { moveFilm(pixels); autoplayRemainder -= pixels; }
    }
    window.requestAnimationFrame(animateFilm);
  }
  window.requestAnimationFrame(animateFilm);
}
const wall = byId("all-photos");
if (wall) {
  byId("album-count").textContent = photos.length ? `Всего фотографий: ${photos.length}` : "";
  photos.forEach((photo, index) => wall.append(photoCard(photo, index)));
  if (!photos.length) emptyMessage(wall);
}

const celebrate = byId("celebrate");
let celebrating = false;
if (celebrate) celebrate.addEventListener("click", () => {
  byId("celebration-status").textContent = "С днём рождения!";
  if (document.body.classList.contains("text-editing") || celebrating || reducedMotion.matches) return;
  celebrating = true;
  for (let i = 0; i < 55; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.setAttribute("aria-hidden", "true");
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = ["#c1ff38", "#eeeae2", "#fc6444"][i % 3];
    piece.style.setProperty("--drift", `${Math.random() * 180 - 90}px`);
    piece.style.animationDelay = `${Math.random() * .4}s`;
    document.body.append(piece);
    piece.addEventListener("animationend", () => piece.remove(), { once: true });
  }
  setTimeout(() => { celebrating = false; }, 3000);
});
