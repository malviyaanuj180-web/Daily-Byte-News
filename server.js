// Local dev server (no dependencies): node server.js
const http = require("http");
const fs = require("fs");
const path = require("path");
const news = require("./api/news");
const auth = require("./api/auth");

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };

http.createServer((req, res) => {
  if (req.url.startsWith("/api/news")) return news(req, res);
  if (req.url.startsWith("/api/auth")) return auth(req, res);
  if (req.url === "/login") req.url = "/login.html";
  const clean = decodeURIComponent(req.url.split("?")[0]);
  let file = path.join(__dirname, "public", clean === "/" ? "index.html" : clean);
  if (!file.startsWith(path.join(__dirname, "public"))) { res.statusCode = 403; return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end("Not found"); }
    res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
    res.end(data);
  });
}).listen(process.env.PORT || 3000, () => console.log("Daily Byte News running at http://localhost:" + (process.env.PORT || 3000)));
