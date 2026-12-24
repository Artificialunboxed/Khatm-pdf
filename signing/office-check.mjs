import { Buffer } from "node:buffer";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { office } from "./office.mjs";
test("workspace isolates teams and enforces roles", async (t) => {
  const members = ["owner", "viewer", "editor", "owner"].map((role, i) => ({
    role,
    token: randomBytes(32).toString("hex"),
    team: i === 3 ? "b" : "a",
    name: "member" + i,
  }));
  const app = office(":memory:", randomBytes(32), members);
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  t.after(() => app.close());
  const send = (i, op, data = {}) =>
    fetch("http://127.0.0.1:" + app.address().port + "/" + op, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: "Bearer " + members[i]?.token,
      },
      body: JSON.stringify(data),
    });
  const body = {
    title: "Invoice",
    pdf: Buffer.from("%PDF-1.7").toString("base64"),
  };
  assert.equal((await send(0, "list", { data: "a".repeat(5000) })).status, 413);
  assert.equal((await send(5, "list")).status, 401);
  assert.equal((await send(1, "upload", body)).status, 403);
  const { files } = await (await send(2, "upload", body)).json();
  const ref = { id: files[0].id };
  assert.equal((await send(3, "download", ref)).status, 404);
  assert.equal((await (await send(1, "download", ref)).json()).pdf, body.pdf);
  assert.equal((await send(2, "delete", ref)).status, 403);
  assert.deepEqual((await (await send(0, "delete", ref)).json()).files, []);
});
test("private review enforces input caps and an explicit task list before provider access", async () => {
  const { review } = await import("./review.mjs");
  const config = {
    AI_URL: "https://provider.invalid/chat",
    AI_MODEL: "test",
    AI_SECRET: "secret",
  };
  let count = 0;
  const send = async (url, options) => {
    count++;
    assert.equal(url, config.AI_URL);
    assert.equal(options.redirect, "error");
    return Response.json({
      choices: [{ message: { content: JSON.stringify({ answer: "page 3" }) } }],
    });
  };
  await assert.rejects(review({ text: "x".repeat(25001) }, config, send));
  await assert.rejects(review({ text: "x", task: "other" }, config, send));
  assert.equal(count, 0);
  assert.deepEqual(
    await review(
      { task: "Answer with page citations", text: "[Page 3] ACME" },
      config,
      send,
    ),
    { answer: "page 3" },
  );
});

test("authenticated review forwards only supplied text and filters provider output", async (t) => {
  const token = randomBytes(32).toString("hex");
  const member = { token, role: "viewer", team: "test", name: "Test" };
  const config = {
    AI_URL: "https://provider.invalid/chat",
    AI_MODEL: "fixture",
    AI_SECRET: randomBytes(32).toString("hex"),
  };
  let calls = 0;
  const review = {summary: ["Synthetic"], keyFacts: [], redFlags: [], suggestedEdits: []};
  const app = office(":memory:", randomBytes(32), [member], config, async (url, options) => {
    calls++;
    assert.equal(url, config.AI_URL);
    assert.equal(options.redirect, "error");
    const messages = JSON.parse(options.body).messages;
    assert.deepEqual(JSON.parse(messages[1].content), { question: "", document: "Example" });
    return Response.json({ choices: [{message: {
      content: JSON.stringify({...review, unused: true}),
    }}] });
  });
  await new Promise(resolve => app.listen(0, "127.0.0.1", resolve));
  t.after(() => app.close());
  const request = auth => fetch("http://127.0.0.1:" + app.address().port + "/review", {
    method: "POST",
    headers: {"Content-Type": "application/json", Authorization: "Bearer " + auth},
    body: JSON.stringify({text: "Example", filename: "excluded.pdf"}),
  });
  assert.equal((await request("invalid")).status, 401);
  assert.equal(calls, 0);
  const result = await request(token);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.deepEqual(await result.json(), review);
  assert.equal(calls, 1);
});
