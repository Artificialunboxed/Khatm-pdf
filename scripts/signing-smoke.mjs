import { chromium } from "playwright-core";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { Buffer } from "node:buffer";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { service } from "../signing/server.mjs";

// Exercise a real signing server with ephemeral data and a local mail sink.
let link;
const access = randomBytes(32).toString("hex");
const server = service({
  file: ":memory:",
  access,
  key: randomBytes(32),
  origin: "https://sign.test",
  deliver: async (_, url) => {
    link = url;
  },
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const local = "http://127.0.0.1:" + server.address().port;
const id = randomUUID();
const owner = async (path, data) => {
  const response = await fetch(local + "/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + access,
    },
    body: JSON.stringify({ id, ...data }),
  });
  assert(response.ok);
  return response.json();
};
let browser;
try {
  const source = await PDFDocument.create();
  source.addPage().drawText("Approval test");
  const bytes = Buffer.from(await source.save());
  await owner("send", {
    email: "test@example.org",
    pdf: bytes.toString("base64"),
  });
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "https://sign.test") {
      errors.push("unexpected host");
      return route.abort();
    }
    const response = await fetch(local + url.pathname, {
      method: req.method(),
      headers: {
        "Content-Type": "application/json",
        Authorization: req.headers().authorization || "",
      },
      body: req.postData(),
    });
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: Buffer.from(await response.arrayBuffer()),
    });
  });
  const download = async () => {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#pdf"),
    ]);
    return readFile(await file.path());
  };
  await page.goto(link);
  await page.waitForSelector("#pdf");
  assert.equal(page.url(), "https://sign.test/sign");
  await page.click("#submit");
  assert.match(await page.innerText("#notice"), /confirm consent/);
  assert.deepEqual(await download(), bytes);
  const box = await page.locator("canvas").boundingBox();
  await page.mouse.move(box.x + 20, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 170, box.y + 18, { steps: 16 });
  await page.mouse.move(box.x + 250, box.y + 65, { steps: 10 });
  await page.mouse.up();
  await page.check("#consent");
  await page.click("#submit");
  await page.waitForSelector('a[download="signed.pdf"]');
  const signed = await download(),
    status = await owner("status", {});
  assert.equal((await PDFDocument.load(signed)).getPageCount(), 2);
  assert.equal(status.signed, signed.toString("base64"));
  assert.equal(status.digest, createHash("sha256").update(bytes).digest("hex"));
  await page.goto("about:blank");
  await page.goto(link);
  await page.getByText(/Request unavailable/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Signing smoke passed: review, consent, drawing, download, owner verification and link expiry.",
  );
} finally {
  await browser?.close();
  server.close();
}
