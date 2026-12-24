import { review } from "./review.mjs";
import { Buffer } from "node:buffer";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import {
  randomBytes,
  randomUUID,
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";
import { pathToFileURL } from "node:url";
const digest = (value) => createHash("sha256").update(value).digest("hex");
export function office(path, key, members, config = process.env, provider = fetch) {
  if (key.length !== 32 || !members.length)
    throw Error("Configure key and members");
  const users = new Map();
  for (const { token, role, team, name } of members) {
    if (
      !/^[\w-]{32,128}$/.test(token) ||
      !team ||
      !name ||
      !["owner", "editor", "viewer"].includes(role) ||
      users.has(digest(token))
    )
      throw Error("Invalid membership");
    users.set(digest(token), { team, role, name });
  }
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA secure_delete=ON;CREATE TABLE IF NOT EXISTS shared(id TEXT PRIMARY KEY, team TEXT, title TEXT, author TEXT, payload BLOB)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS usage (member TEXT, month TEXT, requests INTEGER, PRIMARY KEY(member,month))",
  );
  const server = createServer(async (req, res) => {
    function finish(status, data = {}) {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    }
    const member = users.get(
      digest((req.headers.authorization || "").slice(7)),
    );
    if (!member || !req.headers.authorization.startsWith("Bearer "))
      return finish(401);
    const { team, role, name } = member;
    if (
      req.method !== "POST" ||
      !["/review", "/upload", "/list", "/download", "/delete"].includes(req.url)
    )
      return finish(404);
    try {
      if (
        req.headers["content-type"]?.split(";")[0].trim() !== "application/json"
      )
        return finish(415);
      const limit =
        req.url === "/upload"
          ? 14000000
          : req.url === "/review"
            ? 180000
            : 4096;
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        if ((size += chunk.length) > limit) return finish(413);
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString());
      if (req.url === "/review") {
        if (!config.AI_URL) return finish(503);
        const month = new Date().toISOString().slice(0, 7);
        const usage = db
          .prepare(
            "INSERT INTO usage VALUES(?,?,1) ON CONFLICT(member,month) DO UPDATE SET requests=requests+1 WHERE requests<30",
          )
          .run(digest(req.headers.authorization), month);
        if (!usage.changes) return finish(429);
        return finish(200, await review(body, config, provider));
      }
      if (req.url === "/upload") {
        if (role === "viewer") return finish(403);
        if (typeof body.pdf !== "string") return finish(400);
        const pdf = Buffer.from(body.pdf, "base64");
        if (
          pdf.length > 10485760 ||
          pdf.subarray(0, 5).toString() !== "%PDF-" ||
          typeof body.title !== "string" ||
          body.title.length > 256
        )
          return finish(400);
        const id = randomUUID(),
          iv = randomBytes(12),
          cipher = createCipheriv("aes-256-gcm", key, iv);
        cipher.setAAD(Buffer.from(JSON.stringify([team, id])));
        const payload = Buffer.concat([
          iv,
          cipher.update(pdf),
          cipher.final(),
          cipher.getAuthTag(),
        ]);
        db.prepare("INSERT INTO shared VALUES(?,?,?,?,?)").run(
          id,
          team,
          body.title,
          name,
          payload,
        );
      }
      if (req.url === "/delete") {
        if (role !== "owner") return finish(403);
        db.prepare("DELETE FROM shared WHERE team=? AND id=?").run(
          team,
          body.id,
        );
      }
      if (req.url === "/download") {
        const row = db
          .prepare("SELECT payload FROM shared WHERE team=? AND id=?")
          .get(team, body.id);
        if (!row) return finish(404);
        const b = row.payload,
          d = createDecipheriv("aes-256-gcm", key, b.slice(0, 12));
        d.setAAD(Buffer.from(JSON.stringify([team, body.id])));
        d.setAuthTag(b.slice(-16));
        return finish(200, {
          pdf: Buffer.concat([d.update(b.slice(12, -16)), d.final()]).toString(
            "base64",
          ),
        });
      }
      finish(200, {
        name,
        role,
        files: db
          .prepare(
            "SELECT id,title,author FROM shared WHERE team=? ORDER BY rowid DESC",
          )
          .all(team),
      });
    } catch {
      finish(400);
    }
  });
  server.on("close", () => db.close());
  return server;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  office(
    env.TEAM_DB || "office.sqlite",
    Buffer.from(env.TEAM_KEY || "", "hex"),
    JSON.parse(env.TEAM_MEMBERS || "[]"),
  ).listen(Number(env.PORT || 8788), "127.0.0.1");
}
