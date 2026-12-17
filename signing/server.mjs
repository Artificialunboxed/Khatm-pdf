import { Buffer } from "node:buffer";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
  timingSafeEqual,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PDFDocument, rgb } from "pdf-lib";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const font = (name) =>
  readFileSync(
    new URL(
      "../launch/site/fonts/" + name + "-latin-wght-normal.woff2",
      import.meta.url,
    ),
  ).toString("base64");
const html = readFileSync(new URL("./sign.html", import.meta.url), "utf8")
  .replace("JAKARTA_DATA", () => font("plus-jakarta-sans"))
  .replace("FRAUNCES_DATA", () => font("fraunces"));
// Hash the exact packaged signing script. Browsers normalize CRLF to LF.
const script = html
  .toString()
  .replace(/\r\n?/g, "\n")
  .match(/<script>([\s\S]*?)<\/script>/)[1];
const scriptHash = createHash("sha256").update(script).digest("base64");
const day = 86400000;
export function service({
  file,
  key,
  access,
  origin,
  deliver,
  now = Date.now,
}) {
  if (
    key.length !== 32 ||
    !access ||
    access.length < 32 ||
    !/^https:\/\/[\w.-]+$/.test(origin)
  )
    throw Error("Invalid signing configuration");
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA secure_delete=ON;CREATE TABLE IF NOT EXISTS envelopes(id TEXT PRIMARY KEY,token TEXT UNIQUE,expires INTEGER,content BLOB)",
  );
  function seal(id, value) {
    const nonce = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(Buffer.from(id));
    const body = Buffer.concat([
      cipher.update(JSON.stringify(value)),
      cipher.final(),
    ]);
    return Buffer.concat([nonce, cipher.getAuthTag(), body]);
  }
  function open({ id, content: b }) {
    const c = createDecipheriv("aes-256-gcm", key, b.slice(0, 12));
    c.setAAD(Buffer.from(id));
    c.setAuthTag(b.slice(12, 28));
    return JSON.parse(
      Buffer.concat([c.update(b.slice(28)), c.final()]).toString(),
    );
  }
  function purge() {
    db.prepare("DELETE FROM envelopes WHERE expires<=?").run(now());
  }
  const timer = setInterval(purge, 3600000).unref();
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      `default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; font-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
    );
    function reply(status, data = {}) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    }
    try {
      if (req.url === "/sign" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
        res.end(html);
        return;
      }
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
      )
        return reply(400);
      const auth = req.headers.authorization || "";
      const owner = timingSafeEqual(
        Buffer.from(sha(auth)),
        Buffer.from(sha("Bearer " + access)),
      );
      const recipient = ["/read", "/accept"].includes(req.url);
      if (recipient && !/^Bearer [a-f0-9]{64}$/.test(auth)) return reply(401);
      if (!recipient && !owner) return reply(401);
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (req.url === "/send" ? 15000000 : 100000)) return reply(413);
        chunks.push(chunk);
      }
      const input = JSON.parse(Buffer.concat(chunks).toString());
      purge();
      const at = () => new Date(now()).toISOString();
      if (req.url === "/send") {
        const { id, email, pdf } = input;
        if (
          typeof id !== "string" ||
          typeof email !== "string" ||
          !/^[a-f0-9-]{36}$/.test(id) ||
          !/^[-.\w+]+@[\w.-]+\.[A-Za-z]{2,}$/.test(email) ||
          email.length > 200 ||
          typeof pdf !== "string"
        )
          return reply(400);
        const raw = Buffer.from(pdf, "base64");
        if (raw.length > 10485760 || raw.toString("ascii", 0, 5) !== "%PDF-")
          return reply(400);
        await PDFDocument.load(raw);
        const token = randomBytes(32).toString("hex");
        const env = {
          pdf,
          email,
          digest: sha(raw),
          events: [["Created", at()]],
        };
        if (
          !db
            .prepare("INSERT OR IGNORE INTO envelopes VALUES(?,?,?,?)")
            .run(id, sha(token), now() + 7 * day, seal(id, env)).changes
        )
          return reply(409);
        try {
          await deliver(email, origin + "/sign#" + token);
        } catch {
          db.prepare("DELETE FROM envelopes WHERE id=?").run(id);
          return reply(502);
        }
        const row = db.prepare("SELECT * FROM envelopes WHERE id=?").get(id);
        if (row) {
          const current = open(row);
          current.events.push(["Email accepted by provider", at()]);
          db.prepare("UPDATE envelopes SET content=? WHERE id=?").run(
            seal(id, current),
            id,
          );
        }
        return reply(201);
      }
      const row = recipient
        ? db
            .prepare("SELECT * FROM envelopes WHERE token=?")
            .get(sha(auth.slice(7)))
        : db.prepare("SELECT * FROM envelopes WHERE id=?").get(input.id);
      if (!row) return reply(404);
      const { id } = row,
        env = open(row);
      if (req.url === "/cancel") {
        db.prepare("DELETE FROM envelopes WHERE id=?").run(id);
        return reply(200);
      }
      if (req.url === "/status")
        return reply(200, {
          events: env.events,
          signed: env.signed,
          digest: env.digest,
        });
      if (!recipient || env.signed) return reply(409);
      if (req.url === "/read") {
        if (!env.opened) {
          env.opened = true;
          env.events.push(["Opened", at()]);
          db.prepare("UPDATE envelopes SET content=? WHERE id=?").run(
            seal(id, env),
            id,
          );
        }
        return reply(200, { pdf: env.pdf });
      }
      const lines = input.lines;
      if (
        !env.opened ||
        input.consent !== true ||
        !Array.isArray(lines) ||
        !lines.length ||
        lines.length > 1000 ||
        lines.some(
          (l) =>
            !Array.isArray(l) ||
            l.length !== 4 ||
            l.some((v) => !Number.isFinite(v) || v < 0 || v > 1),
        )
      )
        return reply(400);
      const doc = await PDFDocument.load(Buffer.from(env.pdf, "base64")),
        page = doc.addPage([612, 792]);
      const stamp = at();
      const draw = (text, y, size = 12) =>
        page.drawText(text, { x: 48, y, size, maxWidth: 510 });
      draw("Electronic signature", 700, 26);
      draw("Signed by the holder of the link sent to", 644);
      draw(env.email, 620, 10);
      draw("I agree to sign this document electronically.", 540);
      for (const [x, y, u, v] of lines)
        page.drawLine({
          start: { x: 48 + x * 480, y: 490 - y * 160 },
          end: { x: 48 + u * 480, y: 490 - v * 160 },
          thickness: 2,
          color: rgb(0.11, 0.25, 0.68),
        });
      draw(stamp, 288);
      draw("Reference  " + id, 250);
      draw("Original SHA-256", 208);
      draw(env.digest, 186, 10);
      env.signed = Buffer.from(await doc.save()).toString("base64");
      env.events.push(
        ["Consent and signature recorded", stamp],
        ["Signed SHA-256", sha(Buffer.from(env.signed, "base64"))],
      );
      const changed = db
        .prepare(
          "UPDATE envelopes SET content=?,token=NULL WHERE id=? AND token=? AND expires>?",
        )
        .run(seal(id, env), id, row.token, now());
      return changed.changes ? reply(200, { pdf: env.signed }) : reply(409);
    } catch {
      return reply(400);
    }
  });
  server.on("close", () => {
    clearInterval(timer);
    db.close();
  });
  return server;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { SIGN_KEY, SIGN_ACCESS, SIGN_ORIGIN, RESEND_API_KEY, SIGN_FROM } =
    process.env || {};
  if (!RESEND_API_KEY || !SIGN_FROM)
    throw Error("Mail provider configuration required");
  service({
    file: process.env.SIGN_DB || "signing/requests.sqlite",
    key: Buffer.from(SIGN_KEY, "hex"),
    access: SIGN_ACCESS,
    origin: SIGN_ORIGIN,
    deliver: async (to, url) => {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: SIGN_FROM,
          to: [to],
          subject: "Signature requested · Khatm PDF",
          text:
            "Review and sign within seven days. Anyone with this private link can sign. Do not forward it.\n" +
            url,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw Error();
    },
  }).listen(8787, "127.0.0.1");
}
