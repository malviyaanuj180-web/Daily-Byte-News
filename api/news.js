const articles = require("../data/articles.json");
const views = {}; // in-memory view counter (resets on restart)
const withViews = a => ({ ...a, views: views[a.id] || 0 });

// GET /api/news?cat=tech&q=ai&id=3&page=1&limit=9&sort=new|old|popular&trending=1
module.exports = (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = url.searchParams;
  res.setHeader("Content-Type", "application/json");

  const id = p.get("id");
  if (id) {
    res.setHeader("Cache-Control", "no-store");
    const a = articles.find(x => String(x.id) === id);
    if (!a) { res.statusCode = 404; return res.end(JSON.stringify({ error: "Not found" })); }
    views[a.id] = (views[a.id] || 0) + 1;
    const related = articles.filter(x => x.category === a.category && x.id !== a.id).slice(0, 3);
    return res.end(JSON.stringify({ article: withViews(a), related }));
  }

  res.setHeader("Cache-Control", "no-store");
  if (p.get("trending")) {
    const top = [...articles].sort((a, b) => (views[b.id] || 0) - (views[a.id] || 0) || new Date(b.date) - new Date(a.date)).slice(0, 5);
    return res.end(JSON.stringify({ articles: top.map(withViews) }));
  }

  const cat = p.get("cat");
  const q = (p.get("q") || "").toLowerCase().trim();
  const sort = p.get("sort") || "new";
  let list = articles.map(withViews);
  if (sort === "old") list.sort((a, b) => new Date(a.date) - new Date(b.date));
  else if (sort === "popular") list.sort((a, b) => b.views - a.views || new Date(b.date) - new Date(a.date));
  else list.sort((a, b) => new Date(b.date) - new Date(a.date));
  if (cat && cat !== "all") list = list.filter(a => a.category === cat);
  if (q) list = list.filter(a => (a.title + " " + a.summary + " " + a.body.join(" ")).toLowerCase().includes(q));

  const limit = Math.min(parseInt(p.get("limit")) || 9, 50);
  const page = Math.max(parseInt(p.get("page")) || 1, 1);
  const total = list.length;
  res.end(JSON.stringify({ total, page, pages: Math.ceil(total / limit), articles: list.slice((page - 1) * limit, page * limit) }));
};
