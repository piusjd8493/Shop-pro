// Saves the push server's address in Firestore (config/push) so every Tanza app knows where to send alerts.
// Uses the FIREBASE_SA service account. Run: node save-url.mjs https://tanza-push.<name>.workers.dev
import { createSign } from "node:crypto";
const url = process.argv[2] || "";
if (!/^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/.test(url)) { console.log("No push server address found; not saved."); process.exit(1); }
const sa = JSON.parse(process.env.FIREBASE_SA);
const b64u = (x) => Buffer.from(x).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" })), body = b64u(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600 }));
const sig = createSign("RSA-SHA256").update(head + "." + body).sign(sa.private_key).toString("base64url");
const tk = await (await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + head + "." + body + "." + sig })).json();
if (!tk.access_token) { console.log("Could not sign in with FIREBASE_SA:", tk.error || ""); process.exit(1); }
const r = await fetch(`https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents/config/push?updateMask.fieldPaths=url&updateMask.fieldPaths=live&updateMask.fieldPaths=at`, {
  method: "PATCH", headers: { Authorization: "Bearer " + tk.access_token, "Content-Type": "application/json" },
  body: JSON.stringify({ fields: { url: { stringValue: url }, live: { booleanValue: true }, at: { integerValue: String(Date.now()) } } })
});
console.log(r.ok ? "Push alerts are live at " + url : "Could not save the address: " + r.status + " " + (await r.text()).slice(0, 200));
process.exit(r.ok ? 0 : 1);
