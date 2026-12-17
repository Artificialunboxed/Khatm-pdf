import { Buffer } from "node:buffer";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import { service } from "./server.mjs";
test("signing consent, isolation, one-use links, signed PDF, cancellation and expiry", async (t) => {
  let time = Date.now(),
    token;
  const access = randomBytes(32).toString("hex");
  const server = service({
    file: ":memory:",
    key: randomBytes(32),
    access,
    origin: "https://sign.example.org",
    now: () => time,
    deliver: async (_, url) => {
      token = url.split("#")[1];
    },
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const call = (path, body, secret = access, scheme = "Bearer ") =>
    fetch("http://127.0.0.1:" + server.address().port + "/" + path, {
      method: "POST",
      headers: {
        Authorization: scheme + secret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const doc = await PDFDocument.create();
  doc.addPage();
  const input = {
    id: randomUUID(),
    pdf: Buffer.from(await doc.save()).toString("base64"),
    email: "test@example.org",
  };
  assert.equal((await call("send", input, "wrong")).status, 401);
  assert.equal((await call("send", input)).status, 201);
  assert.equal((await call("read", {}, token)).status, 200);
  assert.equal((await call("read", {}, token, "Other  ")).status, 401);
  assert.equal(
    (
      await call(
        "accept",
        { consent: true, lines: Array(1001).fill([0, 0, 1, 1]) },
        token,
      )
    ).status,
    400,
  );
  const lines = [[0, 0, 1, 1]];
  assert.equal((await call("accept", { lines }, token)).status, 400);
  const sign = () => call("accept", { consent: true, lines }, token);
  const results = await Promise.all([sign(), sign()]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal((await call("read", {}, token)).status, 404);
  const status = await (await call("status", { id: input.id })).json();
  assert.equal(
    (
      await PDFDocument.load(Buffer.from(status.signed, "base64"))
    ).getPageCount(),
    2,
  );
  assert.equal(status.events.length, 5);
  await call("cancel", { id: input.id });
  assert.equal((await call("status", { id: input.id })).status, 404);
  await call("send", input);
  time += 8 * 86400000;
  assert.equal((await call("read", {}, token)).status, 404);
});
