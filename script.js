"use strict";
const content = window.birthdayContent;
document.getElementById("intro").textContent = content.intro;
document.getElementById("letter-title").textContent = `${content.name}, это тебе.`;
document.getElementById("signature").textContent = content.signature;
for (const paragraph of content.greeting) {
  const p = document.createElement("p");
  p.textContent = paragraph;
  document.getElementById("greeting").append(p);
}
const gallery = document.getElementById("gallery");
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightbox-image");
function closePhoto() { lightbox.close(); }
document.getElementById("close-lightbox").addEventListener("click", closePhoto);
lightbox.addEventListener("click", (event) => { if (event.target === lightbox) closePhoto(); });
const pendingPhotos = new Map();
const fileInput = document.getElementById("photo-files");
const exportButton = document.getElementById("export-gallery");
const galleryStatus = document.getElementById("gallery-status");
let galleryDirty = false;
let galleryRevision = 0;
let processingPhotos = false;
function renderGallery() {
  gallery.replaceChildren();
  if (content.photos.length) {
    for (const [index, photo] of content.photos.entries()) {
      const figure = document.createElement("figure");
      figure.className = "photo";
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", `Открыть фото: ${photo.caption || photo.alt || "Наш момент"}`);
      const img = document.createElement("img");
      img.src = pendingPhotos.get(photo.src)?.url || photo.src;
      img.alt = photo.alt || photo.caption || "Наш совместный момент";
      img.loading = "lazy";
      button.append(img);
      button.addEventListener("click", () => {
        lightboxImage.src = img.src;
        lightboxImage.alt = img.alt;
        document.getElementById("lightbox-caption").textContent = photo.caption || "";
        lightbox.showModal();
      });
      figure.append(button);
      const caption = document.createElement("figcaption");
      caption.textContent = photo.caption || "Наш момент";
      figure.append(caption);
      const controls = document.createElement("div");
      controls.className = "photo-controls";
      const label = document.createElement("label");
      label.textContent = "Подпись к фото";
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 160;
      input.value = photo.caption || "";
      input.placeholder = "Например: тот самый вечер";
      input.addEventListener("input", () => {
        photo.caption = input.value;
        caption.textContent = input.value || "Наш момент";
        galleryDirty = true;
        galleryRevision++;
      });
      label.append(input);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-photo";
      remove.textContent = "Убрать фото";
      remove.setAttribute("aria-label", `Убрать фото ${index + 1} из галереи`);
      remove.addEventListener("click", () => {
        const pending = pendingPhotos.get(photo.src);
        if (pending) { URL.revokeObjectURL(pending.url); pendingPhotos.delete(photo.src); }
        content.photos.splice(index, 1);
        galleryDirty = true;
        galleryRevision++;
        renderGallery();
        galleryStatus.textContent = `Фото убрано. В галерее: ${content.photos.length} / 20. Скачай архив, чтобы сохранить изменения.`;
        document.getElementById("gallery-editor").querySelector("summary").focus();
      });
      controls.append(label, remove);
      figure.append(controls);
      gallery.append(figure);
    }
  } else {
    ["Наши встречи", "Наши приключения", "И просто мы"].forEach((label, index) => {
      const figure = document.createElement("figure");
      figure.className = "photo";
      const placeholder = document.createElement("div");
      placeholder.className = "placeholder";
      const symbol = document.createElement("span");
      symbol.textContent = ["✧", "⟡", "✳"][index];
      symbol.setAttribute("aria-hidden", "true");
      const hint = document.createElement("small");
      hint.textContent = "Здесь будет наше фото";
      placeholder.append(symbol, hint);
      const caption = document.createElement("figcaption");
      caption.textContent = label;
      figure.append(placeholder, caption);
      gallery.append(figure);
    });
  }
}
renderGallery();

async function preparePhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("нужен JPG, PNG или WebP");
  if (file.size > 20 * 1024 * 1024) throw new Error("размер больше 20 МБ");
  const source = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = source;
    await image.decode();
    if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 60000000) throw new Error("слишком большое разрешение");
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("браузер не поддерживает обработку фото");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", .85));
    if (!blob) throw new Error("не удалось обработать фото");
    return blob;
  } finally {
    URL.revokeObjectURL(source);
  }
}
fileInput.addEventListener("change", async () => {
  if (processingPhotos) return;
  const files = Array.from(fileInput.files || []);
  if (!files.length) return;
  processingPhotos = true;
  fileInput.disabled = true;
  exportButton.disabled = true;
  const errors = [];
  let added = 0;
  for (const file of files) {
    if (content.photos.length >= 20) { errors.push("Достигнут лимит 20 фото, остальные не добавлены."); break; }
    galleryStatus.textContent = `Обрабатываю фото: ${added + 1} / ${files.length}…`;
    try {
      const blob = await preparePhoto(file);
      const src = `photos/moment-${crypto.randomUUID()}.jpg`;
      pendingPhotos.set(src, { blob, url: URL.createObjectURL(blob) });
      content.photos.push({ src, caption: "", alt: "Наш совместный момент" });
      galleryDirty = true;
      galleryRevision++;
      added++;
    } catch (error) {
      errors.push(`${file.name}: ${error.message || "не удалось прочитать изображение"}.`);
    }
  }
  renderGallery();
  galleryStatus.textContent = `Добавлено: ${added}. В галерее: ${content.photos.length} / 20. ${errors.join(" ")} ${added ? "Скачай архив, чтобы сохранить фото." : ""}`;
  fileInput.value = "";
  fileInput.disabled = false;
  exportButton.disabled = false;
  processingPhotos = false;
});
exportButton.addEventListener("click", async () => {
  exportButton.disabled = true;
  const exportedRevision = galleryRevision;
  try {
    const config = "// Поздравление и галерея. Фотографии находятся в папке photos.\nwindow.birthdayContent = " + JSON.stringify(content, null, 2) + ";\n";
    const entries = [{ name: "content.js", blob: new Blob([config], { type: "text/javascript;charset=utf-8" }) }];
    for (const [name, photo] of pendingPhotos) entries.push({ name, blob: photo.blob });
    entries.push({ name: "HOW-TO.txt", blob: new Blob(["Распакуйте архив. Замените content.js и добавьте новые файлы из photos в папку сайта или в корень репозитория GitHub. Существующие фотографии в папке photos сохраните. Опубликуйте изменения. Архив содержит только новые фото и полный список галереи.\n"], { type: "text/plain;charset=utf-8" }) });
    const archive = await window.createGalleryArchive(entries);
    const url = URL.createObjectURL(archive);
    const link = document.createElement("a");
    link.href = url;
    link.download = "birthday-gallery.zip";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (galleryRevision === exportedRevision) galleryDirty = false;
    galleryStatus.textContent = "Архив подготовлен. Сохрани его, распакуй и загрузи content.js и папку photos в репозиторий. До публикации изменения видны только тебе.";
  } catch (error) {
    galleryStatus.textContent = "Не удалось создать архив. Фото остаются в предпросмотре — попробуй скачать ещё раз.";
  } finally {
    exportButton.disabled = false;
  }
});
window.addEventListener("beforeunload", (event) => {
  if (galleryDirty || processingPhotos) { event.preventDefault(); event.returnValue = ""; }
});
let celebrating = false;
document.getElementById("celebrate").addEventListener("click", () => {
  document.getElementById("celebration-status").textContent = "С днём рождения! Пусть сбудется то самое.";
  if (celebrating || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  celebrating = true;
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.setAttribute("aria-hidden", "true");
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = ["#b5ff37", "#e6eddc", "#74866b", "#607d32"][i % 4];
    piece.style.setProperty("--drift", `${Math.random() * 180 - 90}px`);
    piece.style.animationDelay = `${Math.random() * .5}s`;
    document.body.append(piece);
    piece.addEventListener("animationend", () => piece.remove(), { once: true });
  }
  setTimeout(() => { celebrating = false; }, 3200);
});
