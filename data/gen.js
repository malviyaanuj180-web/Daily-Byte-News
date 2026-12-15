const fs = require("fs");
const t = [["Leaders Meet for Global Climate Summit","world"],["City Launches Free Public Wi-Fi in All Parks","tech"],["Markets Close Higher on Strong Earnings","business"],["Home Team Wins Thrilling Final in Overtime","sports"],["New AI Tools Help Students Learn Faster","tech"],["New Metro Line to Open Next Month","world"],["Startup Funding Reaches Record High","business"],["Young Athlete Breaks National Record","sports"],["Study Links Daily Walking to Longer Life","health"],["Hospitals Adopt Faster Cancer Screening","health"],["Chipmakers Announce Next-Gen Processors","tech"],["Trade Deal Eases Export Rules","business"]];
const authors = ["Riya Sharma","Aman Verma","Neha Joshi","Karan Patel"];
const a = t.map((x, i) => ({
  id: i + 1, title: x[0], category: x[1], author: authors[i % 4],
  date: new Date(Date.UTC(2026, 11, 15 - Math.floor(i / 2), 8 - (i % 5))).toISOString(),
  image: "https://picsum.photos/seed/dbn" + (i + 1) + "/900/500",
  summary: "What you need to know about this developing story and why it matters.",
  body: [
    "Officials confirmed the details on Monday, saying the development marks a significant step forward.",
    "Experts say the impact will be felt across communities over the coming months, with further updates expected.",
    "\"This is a turning point,\" one analyst told reporters. Follow our coverage for more."
  ]
}));
fs.writeFileSync(__dirname + "/articles.json", JSON.stringify(a, null, 2));
console.log(a.length + " articles");
