// Creates or updates the simple workflow through the n8n API and publishes it (publish is skipped with a message if credentials are missing).
import fs from "node:fs";
const env = Object.fromEntries(fs.readFileSync(".env", "utf8").split("\n").filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]));
const H = { "X-N8N-API-KEY": env.N8N_API_KEY, "Content-Type": "application/json" }, API = env.N8N_API_URL;
const wf = JSON.parse(fs.readFileSync("workflows/chronosync-simple.json", "utf8"));
const body = JSON.stringify({ name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: wf.settings });
let id = fs.existsSync("workflows/.simple-id") ? fs.readFileSync("workflows/.simple-id", "utf8").trim() : null;
const call = async (m, p, b) => { const r = await fetch(API + p, { method: m, headers: H, body: b }); const t = await r.text(); return { ok: r.ok, status: r.status, j: (() => { try { return JSON.parse(t); } catch { return t; } })() }; };
let r = id ? await call("PUT", `/workflows/${id}`, body) : { ok: false };
if (!r.ok) { r = await call("POST", "/workflows", body); if (!r.ok) { console.log("create failed", r.status, JSON.stringify(r.j).slice(0, 400)); process.exit(1); } id = r.j.id; fs.writeFileSync("workflows/.simple-id", id); }
const p = await call("POST", `/workflows/${id}/publish`, "{}");
console.log("workflow", id, p.ok ? "published" : "saved, not published: " + JSON.stringify(p.j).slice(0, 300));
