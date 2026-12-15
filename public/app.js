const CATS = ["all", "world", "tech", "business", "sports", "health"];
const $ = s => document.querySelector(s);
const app = $("#app");

// ---------- state: saved articles & theme (localStorage) ----------
const store = {
  get saved() { return JSON.parse(localStorage.getItem("saved") || "[]"); },
  set saved(v) { localStorage.setItem("saved", JSON.stringify(v)); updateCount(); }
};
function updateCount() { $("#savedCount").textContent = store.saved.length; }
function toggleSave(id) {
  const s = store.saved;
  store.saved = s.includes(id) ? s.filter(x => x !== id) : [...s, id];
}
if (localStorage.getItem("dark") === "1") document.body.classList.add("dark");
$("#theme").onclick = () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("dark", document.body.classList.contains("dark") ? "1" : "0");
};

// ---------- helpers ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = d => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
async function api(qs) {
  const r = await fetch("/api/news?" + qs);
  if (!r.ok) throw new Error("Request failed");
  return r.json();
}

function card(a, hero) {
  const on = store.saved.includes(a.id);
  return `<article class="card ${hero ? "hero" : ""}">
    <button class="star ${on ? "on" : ""}" data-id="${a.id}" aria-label="Save article">${on ? "&#9733;" : "&#9734;"}</button>
    <a href="#/article/${a.id}"><img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy"></a>
    <div class="body"><span class="tag">${esc(a.category)}</span>
      <h3><a href="#/article/${a.id}">${esc(a.title)}</a></h3>
      <p>${esc(a.summary)}</p><small>${esc(a.author)} &middot; ${fmt(a.date)}</small></div>
  </article>`;
}

app.addEventListener("click", e => {
  const b = e.target.closest(".star");
  if (!b) return;
  toggleSave(+b.dataset.id);
  const on = store.saved.includes(+b.dataset.id);
  b.classList.toggle("on", on);
  b.innerHTML = on ? "&#9733;" : "&#9734;";
  if (location.hash === "#/saved") route();
});

// ---------- views ----------
function renderNav(active) {
  $("#nav").innerHTML = CATS.map(c => `<a href="#/${c === "all" ? "" : "cat/" + c}" class="${c === active ? "active" : ""}">${c === "all" ? "Top" : c}</a>`).join("");
}

async function listView(params, title, active) {
  renderNav(active);
  app.innerHTML = '<div class="loading">Loading news...</div>';
  try {
    const d = await api(params.toString());
    if (!d.articles.length) { app.innerHTML = `<h2 class="title">${title}</h2><div class="empty">No stories found.</div>`; return; }
    const page = d.page;
    const [first, ...rest] = d.articles;
    app.innerHTML = `<h2 class="title">${title} <small>(${d.total})</small></h2>` +
      card(first, page === 1) +
      `<div class="grid">${rest.map(a => card(a)).join("")}</div>` +
      (d.pages > 1 ? `<div class="pager"><button id="prev" ${page <= 1 ? "disabled" : ""}>&laquo; Prev</button><span>Page ${page} of ${d.pages}</span><button id="next" ${page >= d.pages ? "disabled" : ""}>Next &raquo;</button></div>` : "");
    const go = n => { const base = location.hash.split("?")[0]; location.hash = base + "?page=" + n; };
    if ($("#prev")) { $("#prev").onclick = () => go(page - 1); $("#next").onclick = () => go(page + 1); }
    $("#ticker").innerHTML = ""; loadTicker();
  } catch (e) { app.innerHTML = '<div class="empty">Could not load news. Please try again.</div>'; }
}

async function articleView(id) {
  app.innerHTML = '<div class="loading">Loading...</div>';
  try {
    const { article: a, related } = await api("id=" + id);
    renderNav(a.category);
    document.title = a.title + " - Daily Byte News";
    const on = store.saved.includes(a.id);
    app.innerHTML = `<article class="article">
      <a href="javascript:history.back()" class="muted">&larr; Back</a>
      <h1>${esc(a.title)}</h1>
      <p class="muted"><span class="tag">${esc(a.category)}</span> By ${esc(a.author)} &middot; ${fmt(a.date)}</p>
      <img src="${esc(a.image)}" alt="${esc(a.title)}">
      ${a.body.map(p => `<p>${esc(p)}</p>`).join("")}
      <button class="btn" id="saveBtn">${on ? "Remove from saved" : "Save article"}</button>
      <button class="btn" id="shareBtn">Share</button>
    </article>
    ${related.length ? `<h2 class="title">Related</h2><div class="grid">${related.map(r => card(r)).join("")}</div>` : ""}`;
    $("#saveBtn").onclick = () => { toggleSave(a.id); articleView(id); };
    $("#shareBtn").onclick = async () => {
      if (navigator.share) navigator.share({ title: a.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); $("#shareBtn").textContent = "Link copied!"; }
    };
  } catch (e) { app.innerHTML = '<div class="empty">Article not found. <a href="#/" class="btn">Home</a></div>'; }
}

async function savedView() {
  renderNav("");
  const ids = store.saved;
  if (!ids.length) { app.innerHTML = '<h2 class="title">Saved</h2><div class="empty">No saved articles yet. Tap the star on any story.</div>'; return; }
  const d = await api("limit=50");
  const list = d.articles.filter(a => ids.includes(a.id));
  app.innerHTML = `<h2 class="title">Saved Articles</h2><div class="grid">${list.map(a => card(a)).join("")}</div>`;
}

let tickerLoaded = false;
async function loadTicker() {
  if (tickerLoaded) return;
  try {
    const d = await api("limit=6");
    $("#ticker").innerHTML = d.articles.map(a => `<a href="#/article/${a.id}">${esc(a.title)}</a>`).join("");
    tickerLoaded = true;
  } catch (e) {}
}

// ---------- router ----------
function route() {
  document.title = "Daily Byte News";
  const [path, query = ""] = location.hash.slice(1).split("?");
  const page = new URLSearchParams(query).get("page") || 1;
  const parts = path.split("/").filter(Boolean);
  window.scrollTo(0, 0);
  if (parts[0] === "article") return articleView(parts[1]);
  if (parts[0] === "saved") return savedView();
  if (parts[0] === "search") {
    const q = decodeURIComponent(parts[1] || "");
    return listView(new URLSearchParams({ q, page, limit: 9 }), `Results for "${esc(q)}"`, "");
  }
  if (parts[0] === "cat") {
    return listView(new URLSearchParams({ cat: parts[1], page, limit: 9 }), parts[1] + " News", parts[1]);
  }
  listView(new URLSearchParams({ page, limit: 9 }), "Top Stories", "all");
}

$("#searchForm").onsubmit = e => {
  e.preventDefault();
  const q = $("#search").value.trim();
  if (q) location.hash = "#/search/" + encodeURIComponent(q);
};
window.addEventListener("hashchange", route);
async function loadUser() {
  try {
    const { user } = await (await fetch("/api/auth")).json();
    $("#userBox").innerHTML = user
      ? `<span>Hi, ${esc(user.name)}</span> <a href="#" id="logout" class="muted">Logout</a>`
      : `<a href="/login" class="btn" style="border-radius:4px">Login</a>`;
    if ($("#logout")) $("#logout").onclick = async e => {
      e.preventDefault();
      await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
      loadUser();
    };
  } catch (e) {}
}
loadUser();
updateCount();
loadTicker();
route();
