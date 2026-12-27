const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const icon = name => `<svg class="icon" aria-hidden="true" data-symbol="${name}" viewBox="0 0 24 24">${icons[name]}</svg>`;
const locationName = s => countryName(s.countrycode) || s.country || "Онлайн";
const genre = s => {
  const tag = splitTags(s.tags)[0];
  return tag ? tag.charAt(0).toUpperCase() + tag.slice(1) : "";
};
const summary = s => [locationName(s), genre(s) || (s.bitrate && `${s.bitrate} кбит/с`)].filter(Boolean).join(" · ");
const random = list => list[Math.floor(Math.random() * list.length)];
const clock = ms => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

// Local, scalable tiles for the starter dial. Other stations use their supplied
// favicon with a deterministic monogram underneath if the image is unavailable.
const tiles = {
  paradise: ["#152343", "RP", "#ffcb81", 39, '<circle cx="50" cy="50" r="40" fill="none" stroke="#ffcb81" stroke-width="2"/><path d="M37 24h26M37 76h26" stroke="#ffcb81" stroke-width="3"/>'],
  record: ["#ff6435", "R", "#fff", 54, '<path d="M0 80L92 0h8v54L43 100H0" fill="#fc3628"/><path d="M21 71L79 29" stroke="#ffcf54" stroke-width="9"/>'],
  fip: ["#eb2278", "fip", "#fff", 57],
  europa: ["#1646ac", "Е+", "#fff", 45, '<path d="M21 0L100 77v23H56L0 40V0" fill="#f43142"/><path d="M64 0L100 36V0" fill="#ffd655"/>'],
  groove: ["#10554e", "GS", "#efffa9", 36, '<g fill="none" stroke="#9cd547" stroke-width="3"><circle cx="50" cy="50" r="31"/><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="52"/></g>'],
  nts: ["#101014", "NTS", "#fff", 36, '<ellipse cx="50" cy="50" rx="45" ry="28" fill="none" stroke="white" stroke-width="3"/>'],
  swiss: ["#ffb73c", "JAZZ", "#34150b", 31],
  nashe: ["#e93832", "НАШЕ", "white", 28, '<rect x="3" y="28" width="94" height="44" fill="#20181a"/>'],
  kexp: ["#ffffff", "KEXP", "#15151a", 30, '<path d="M14 74h72" stroke="#fa6439" stroke-width="7"/>'],
  fm4: ["#ffec36", "FM4", "#1a1b22", 35],
  france: ["#22212c", "info", "#fbe237", 36],
  "3fm": ["#1ebd94", "3FM", "#fff", 39],
};

function artwork(s, cover = "", equalizer = false) {
  const tile = tiles[stationId(s)?.replace(/^local-/, "")];
  const hue = [...s.name].reduce((n, c) => (n * 7 + c.charCodeAt(0)) % 360, 0);
  let inner = esc(s.name.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase());
  if (Array.isArray(tile)) {
    const [background, label, fill, size, design = ""] = tile;
    inner = `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="${background}"/>${design}
      <text x="50" y="${50 + size * .36}" text-anchor="middle" fill="${fill}" font-size="${size}" font-weight="800" letter-spacing="-2">${label}</text></svg>`;
  }
  const url = webUrl(cover || s.favicon);
  if (url) inner += `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
  if (equalizer) inner += '<span class="eq"><b></b><b></b><b></b><b></b></span>';
  return `<span class="art" aria-hidden="true" style="--h:${hue}">${inner}</span>`;
}

document.addEventListener("error", event => {
  if (event.target instanceof HTMLImageElement && event.target.closest(".art")) event.target.remove();
}, true);

function menuButton(image, label, action, className = "menu-item") {
  const button = document.createElement("button");
  button.className = className;
  button.innerHTML = `${icon(image)}<span class="label">${esc(label)}</span>`;
  button.onclick = action;
  return button;
}

function openModal(title, content, type = "") {
  $("modalTitle").textContent = title;
  $("modal").dataset.type = type;
  if (typeof content === "string") $("modalContent").innerHTML = content;
  else $("modalContent").replaceChildren(...content);
  if (!$("modal").open) $("modal").showModal();
}

function closeModal() {
  $("modal").close();
  $("modal").dataset.type = "";
}

let toastTimer;
function notify(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
}

$("closeModal").onclick = closeModal;
$("modal").addEventListener("cancel", () => { $("modal").dataset.type = ""; });
$("modal").onclick = event => {
  if (event.target !== $("modal")) return;
  const rect = $("modal").getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeModal();
};
all("[data-icon]").forEach(node => { node.outerHTML = icon(node.dataset.icon); });
all("button[aria-label]").forEach(b => { b.title = b.getAttribute("aria-label"); });
window.addEventListener("storage-full", () => notify("Браузер не смог сохранить изменения. Проверьте свободное место."));
