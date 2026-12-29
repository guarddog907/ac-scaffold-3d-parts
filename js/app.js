import { CATEGORIES, PART_BY_SLUG } from "./parts.js";

const gallery = document.getElementById("gallery");
const viewerRoot = document.getElementById("viewer");
const viewer = document.getElementById("part-viewer");
const viewerTitle = document.getElementById("viewer-title");
const viewerCategory = document.getElementById("viewer-category");
const viewerStatus = document.getElementById("viewer-status");
const closeBtn = document.getElementById("viewer-close");

const modelCache = new Map();
let activeSlug = null;
let objectUrl = null;
let loadToken = 0;

function modelPath(slug) {
  return `./models/${slug}.glb`;
}

function thumbPath(slug) {
  return `./thumbs/${slug}.webp`;
}

function renderGallery() {
  const frag = document.createDocumentFragment();
  for (const category of CATEGORIES) {
    const section = document.createElement("section");
    section.className = "category";
    section.id = category.id;
    const heading = document.createElement("h2");
    heading.textContent = category.title;
    const grid = document.createElement("div");
    grid.className = "grid";
    for (const part of category.parts) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "card";
      button.dataset.slug = part.slug;
      button.setAttribute("aria-label", `View ${part.name} in 3D`);
      const img = document.createElement("img");
      img.className = "thumb";
      img.src = thumbPath(part.slug);
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.width = 640;
      img.height = 640;
      const name = document.createElement("span");
      name.className = "card-name";
      name.textContent = part.name;
      button.append(img, name);
      button.addEventListener("click", () => openPart(part.slug, true));
      grid.append(button);
    }
    section.append(heading, grid);
    frag.append(section);
  }
  gallery.append(frag);
}

async function loadModel(slug) {
  if (modelCache.has(slug)) return modelCache.get(slug);
  const response = await fetch(modelPath(slug), {
    headers: { Accept: "model/gltf-binary" },
    cache: "force-cache",
  });
  if (!response.ok) throw new Error(`Could not load ${slug}`);
  const blob = await response.blob();
  modelCache.set(slug, blob);
  return blob;
}

function revokeObjectUrl() {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  }
}

function stopAutoRotateOnTouch() {
  viewer.removeAttribute("auto-rotate");
}

async function openPart(slug, pushHash) {
  const part = PART_BY_SLUG[slug];
  if (!part) return;
  activeSlug = slug;
  viewerRoot.hidden = false;
  document.body.classList.add("viewer-open");
  viewerTitle.textContent = part.name;
  viewerCategory.textContent = part.category;
  viewer.setAttribute("alt", `3D model of ${part.name}`);
  viewerStatus.hidden = false;
  viewerStatus.textContent = "Loading model…";
  viewer.setAttribute("auto-rotate", "");
  viewer.setAttribute("orientation", part.orientation || "0deg -90deg 0deg");
  viewer.setAttribute("camera-orbit", part.orbit || "35deg 68deg auto");
  if (pushHash && location.hash !== `#${slug}`) {
    history.pushState({ slug }, "", `#${slug}`);
  }

  const token = ++loadToken;
  try {
    const blob = await loadModel(slug);
    if (token !== loadToken) return;
    revokeObjectUrl();
    objectUrl = URL.createObjectURL(blob);
    viewer.src = objectUrl;
  } catch (error) {
    if (token !== loadToken) return;
    viewerStatus.hidden = false;
    viewerStatus.textContent = "This model could not be loaded.";
  }
}

function closeViewer(pushHash) {
  if (viewerRoot.hidden) return;
  loadToken += 1;
  activeSlug = null;
  viewerRoot.hidden = true;
  document.body.classList.remove("viewer-open");
  viewer.removeAttribute("src");
  revokeObjectUrl();
  if (pushHash && location.hash) {
    history.pushState({}, "", location.pathname + location.search);
  }
}

function slugFromHash() {
  const slug = decodeURIComponent(location.hash.replace(/^#/, "")).trim();
  return PART_BY_SLUG[slug] ? slug : null;
}

function syncFromLocation() {
  const slug = slugFromHash();
  if (slug) openPart(slug, false);
  else closeViewer(false);
}

viewer.addEventListener("load", () => {
  viewerStatus.hidden = true;
});

viewer.addEventListener("error", () => {
  viewerStatus.hidden = false;
  viewerStatus.textContent = "This model could not be loaded.";
});

viewer.addEventListener("camera-change", (event) => {
  if (event.detail?.source === "user-interaction") stopAutoRotateOnTouch();
});

closeBtn.addEventListener("click", () => closeViewer(true));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeViewer(true);
});

window.addEventListener("popstate", syncFromLocation);
window.addEventListener("hashchange", syncFromLocation);

renderGallery();
syncFromLocation();
