const crypto = require("crypto");
const users = require("../data/users.json");

const SECRET = process.env.AUTH_SECRET || "dev-only-secret-change-me";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

const b64 = b => Buffer.from(b).toString("base64url");
const sign = data => crypto.createHmac("sha256", SECRET).update(data).digest("base64url");

function makeToken(user) {
  const payload = b64(JSON.stringify({ email: user.email, name: user.name, exp: Date.now() + MAX_AGE * 1000 }));
  return payload + "." + sign(payload);
}
function readToken(token) {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString());
    return d.exp > Date.now() ? { email: d.email, name: d.name } : null;
  } catch { return null; }
}
function getCookie(req, name) {
  const m = (req.headers.cookie || "").split(/;\s*/).find(c => c.startsWith(name + "="));
  return m ? m.slice(name.length + 1) : null;
}
function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const test = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(test), Buffer.from(hash));
}
async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  let raw = "";
  for await (const c of req) { raw += c; if (raw.length > 1e5) break; }
  try { return JSON.parse(raw || "{}"); } catch { return {}; }
}
function send(res, code, obj, cookie) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  if (cookie) res.setHeader("Set-Cookie", cookie);
  res.end(JSON.stringify(obj));
}
const cookieStr = (val, age) =>
  `session=${val}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${age}` + (process.env.VERCEL ? "; Secure" : "");

// GET /api/auth            -> current user
// POST /api/auth {action:"login"|"logout", email, password}
module.exports = async (req, res) => {
  if (req.method === "GET") {
    const user = readToken(getCookie(req, "session"));
    return send(res, 200, { user });
  }
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const body = await readBody(req);
  if (body.action === "logout") return send(res, 200, { ok: true }, cookieStr("", 0));

  const email = String(body.email || "").toLowerCase().trim();
  const password = String(body.password || "");
  if (!email || !password) return send(res, 400, { error: "Email and password are required." });

  const u = users.find(x => x.email === email);
  // run a hash either way to keep timing similar
  const ok = u ? verifyPassword(password, u.password) : (crypto.scryptSync(password, "x", 32), false);
  if (!ok) return send(res, 401, { error: "Invalid email or password." });

  const user = { email: u.email, name: u.name };
  send(res, 200, { user }, cookieStr(makeToken(user), MAX_AGE));
};
