const crypto = require("crypto");
const fs = require("fs");
const mk = (email, name, pw) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return { email, name, password: salt + ":" + crypto.scryptSync(pw, salt, 32).toString("hex") };
};
fs.writeFileSync(__dirname + "/users.json", JSON.stringify([
  mk("demo@dailybyte.com", "Demo Reader", "demo1234"),
  mk("anuj@dailybyte.com", "Anuj Malviya", "anuj1234")
], null, 2));
console.log("users written");
