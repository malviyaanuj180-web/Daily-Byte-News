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
const readTime = a => Math.max(1, Math.ceil((a.title + " " + a.body.join(" ")).split(/\s+/).length / 200));

// reading progress bar + back-to-top
window.addEventListener("scroll", () => {
  const h = document.documentElement;
  const pct = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) * 100;
  $("#progress").style.width = pct + "%";
  $("#top").style.display = h.scrollTop > 400 ? "block" : "none";
});
$("#top").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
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
      <p>${esc(a.summary)}</p><small>${esc(a.author)} &middot; ${fmt(a.date)} &middot; ${readTime(a)} min read</small></div>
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

async function sidebar() {
  let trending = "";
  try {
    const d = await api("trending=1");
    trending = d.articles.map((a, i) => `<li><b>${i + 1}</b><a href="#/article/${a.id}">${esc(a.title)}</a><small>${a.views} views</small></li>`).join("");
  } catch (e) {}
  return `<aside class="side">
    <div class="widget"><h3>&#128293; Trending</h3><ol class="trend">${trending}</ol></div>
    <div class="widget"><h3>&#9728; Weather</h3><div id="weather" class="muted">Loading...</div></div>
    <div class="widget"><h3>&#9993; Newsletter</h3>
      <form id="news-form"><input type="email" id="nl-email" placeholder="you@example.com" required><button class="btn">Subscribe</button></form>
      <p id="nl-msg" class="muted"></p></div>
  </aside>`;
}

function bindSidebar() {
  const f = $("#news-form");
  if (f) {
    if (localStorage.getItem("subscribed")) $("#nl-msg").textContent = "You're subscribed. Thanks!";
    f.onsubmit = e => {
      e.preventDefault();
      localStorage.setItem("subscribed", $("#nl-email").value);
      $("#nl-msg").textContent = "Subscribed! \u2713"; f.reset();
    };
  }
  loadWeather();
}

async function loadWeather() {
  const box = $("#weather"); if (!box) return;
  const show = (name, w) => box.innerHTML = `<div class="temp">${Math.round(w.temperature)}&deg;C</div><div>${esc(name)}</div><small>Wind ${w.windspeed} km/h</small>`;
  const fetchW = async (lat, lon, name) => {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
    show(name, (await r.json()).current_weather);
  };
  try {
    await new Promise((ok, no) => navigator.geolocation
      ? navigator.geolocation.getCurrentPosition(p => fetchW(p.coords.latitude, p.coords.longitude, "Your location").then(ok, no), no, { timeout: 5000 })
      : no());
  } catch (e) {
    try { await fetchW(22.72, 75.86, "Indore"); } catch (_) { box.textContent = "Weather unavailable."; }
  }
}

async function listView(params, title, active) {
  renderNav(active);
  app.innerHTML = '<div class="loading">Loading news...</div>';
  try {
    const sort = new URLSearchParams(location.hash.split("?")[1] || "").get("sort") || "new";
    params.set("sort", sort);
    const d = await api(params.toString());
    const side = await sidebar();
    const sortSel = `<select id="sort"><option value="new">Newest</option><option value="old">Oldest</option><option value="popular">Most viewed</option></select>`;
    if (!d.articles.length) { app.innerHTML = `<div class="layout"><div><h2 class="title">${title}</h2><div class="empty">No stories found.</div></div>${side}</div>`; bindSidebar(); return; }
    const page = d.page;
    const [first, ...rest] = d.articles;
    app.innerHTML = `<div class="layout"><div><div class="bar"><h2 class="title">${title} <small>(${d.total})</small></h2>${sortSel}</div>` +
      card(first, page === 1) +
      `<div class="grid">${rest.map(a => card(a)).join("")}</div>` +
      (d.pages > 1 ? `<div class="pager"><button id="prev" ${page <= 1 ? "disabled" : ""}>&laquo; Prev</button><span>Page ${page} of ${d.pages}</span><button id="next" ${page >= d.pages ? "disabled" : ""}>Next &raquo;</button></div>` : "") +
      `</div>${side}</div>`;
    $("#sort").value = sort;
    const base = () => location.hash.split("?")[0];
    $("#sort").onchange = e => { location.hash = base() + "?sort=" + e.target.value; };
    const go = n => { location.hash = base() + "?page=" + n + "&sort=" + sort; };
    if ($("#prev")) { $("#prev").onclick = () => go(page - 1); $("#next").onclick = () => go(page + 1); }
    bindSidebar();
  } catch (e) { app.innerHTML = '<div class="empty">Could not load news. Please try again.</div>'; }
}

let speaking = false;
async function articleView(id) {
  app.innerHTML = '<div class="loading">Loading...</div>';
  speechSynthesis && speechSynthesis.cancel(); speaking = false;
  try {
    const { article: a, related } = await api("id=" + id);
    renderNav(a.category);
    document.title = a.title + " - Daily Byte News";
    const on = store.saved.includes(a.id);
    const comments = JSON.parse(localStorage.getItem("c" + a.id) || "[]");
    const size = localStorage.getItem("fs") || "17";
    app.innerHTML = `<article class="article">
      <a href="javascript:history.back()" class="muted">&larr; Back</a>
      <h1>${esc(a.title)}</h1>
      <p class="muted"><span class="tag">${esc(a.category)}</span> By ${esc(a.author)} &middot; ${fmt(a.date)} &middot; ${readTime(a)} min read &middot; ${a.views} views</p>
      <div class="actions"><button class="btn" id="listen">&#128266; Listen</button>
        <button class="btn" id="smaller">A-</button><button class="btn" id="bigger">A+</button></div>
      <img src="${esc(a.image)}" alt="${esc(a.title)}">
      <div id="text" style="font-size:${size}px">${a.body.map(p => `<p>${esc(p)}</p>`).join("")}</div>
      <button class="btn" id="saveBtn">${on ? "Remove from saved" : "Save article"}</button>
      <button class="btn" id="shareBtn">Share</button>
      <section class="comments"><h3>Comments (<span id="cc">${comments.length}</span>)</h3>
        <form id="cform"><input id="cname" placeholder="Your name" required maxlength="30"><textarea id="ctext" placeholder="Write a comment..." required maxlength="300"></textarea><button class="btn">Post</button></form>
        <div id="clist"></div></section>
    </article>
    ${related.length ? `<h2 class="title">Related</h2><div class="grid">${related.map(r => card(r)).join("")}</div>` : ""}`;
    $("#saveBtn").onclick = () => { toggleSave(a.id); articleView(id); };
    $("#shareBtn").onclick = async () => {
      if (navigator.share) navigator.share({ title: a.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); $("#shareBtn").textContent = "Link copied!"; }
    };
    const setSize = d => { const s = Math.min(26, Math.max(13, +(localStorage.getItem("fs") || 17) + d)); localStorage.setItem("fs", s); $("#text").style.fontSize = s + "px"; };
    $("#bigger").onclick = () => setSize(2); $("#smaller").onclick = () => setSize(-2);
    $("#listen").onclick = () => {
      if (!window.speechSynthesis) return alert("Speech not supported in this browser.");
      if (speaking) { speechSynthesis.cancel(); speaking = false; $("#listen").innerHTML = "&#128266; Listen"; return; }
      const u = new SpeechSynthesisUtterance(a.title + ". " + a.body.join(" "));
      u.onend = () => { speaking = false; if ($("#listen")) $("#listen").innerHTML = "&#128266; Listen"; };
      speechSynthesis.speak(u); speaking = true; $("#listen").innerHTML = "&#9209; Stop";
    };
    const drawC = () => {
      const list = JSON.parse(localStorage.getItem("c" + a.id) || "[]");
      $("#cc").textContent = list.length;
      $("#clist").innerHTML = list.map(c => `<div class="comment"><b>${esc(c.name)}</b> <small>${new Date(c.t).toLocaleString()}</small><p>${esc(c.text)}</p></div>`).reverse().join("") || '<p class="muted">Be the first to comment.</p>';
    };
    drawC();
    $("#cform").onsubmit = e => {
      e.preventDefault();
      const list = JSON.parse(localStorage.getItem("c" + a.id) || "[]");
      list.push({ name: $("#cname").value.trim(), text: $("#ctext").value.trim(), t: Date.now() });
      localStorage.setItem("c" + a.id, JSON.stringify(list));
      $("#ctext").value = ""; drawC();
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
