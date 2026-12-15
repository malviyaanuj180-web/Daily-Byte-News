const articles = require("../data/articles.json");

// GET /api/news?cat=tech&q=ai&id=3&page=1&limit=9
module.exports = (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = url.searchParams;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate");

  const id = p.get("id");
  if (id) {
    const a = articles.find(x => String(x.id) === id);
    if (!a) { res.statusCode = 404; return res.end(JSON.stringify({ error: "Not found" })); }
    const related = articles.filter(x => x.category === a.category && x.id !== a.id).slice(0, 3);
    return res.end(JSON.stringify({ article: a, related }));
  }

  const cat = p.get("cat");
  const q = (p.get("q") || "").toLowerCase().trim();
  let list = [...articles].sort((a, b) => new Date(b.date) - new Date(a.date));
  if (cat && cat !== "all") list = list.filter(a => a.category === cat);
  if (q) list = list.filter(a => (a.title + " " + a.summary + " " + a.body.join(" ")).toLowerCase().includes(q));

  const limit = Math.min(parseInt(p.get("limit")) || 9, 50);
  const page = Math.max(parseInt(p.get("page")) || 1, 1);
  const total = list.length;
  res.end(JSON.stringify({ total, page, pages: Math.ceil(total / limit), articles: list.slice((page - 1) * limit, page * limit) }));
};
