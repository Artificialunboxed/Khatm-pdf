import { chromium } from "playwright-core";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  p.on("pageerror", (error) => errors.push(error.message));
  await p.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (
      url.origin !== "https://khatm.test" ||
      route.request().method() !== "GET"
    ) {
      errors.push("Unexpected external request");
      return route.abort();
    }
    return route.fulfill({
      path:
        url.pathname === "/demo"
          ? "dist/Khatm-PDF.html"
          : url.pathname === "/offline-tools"
            ? "dist/Khatm-Organizer.html"
            : "launch/site" +
            (url.pathname === "/" ? "/index.html" : url.pathname),
    });
  });
  for (const width of [1440, 1024, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 950 });
    await p.goto("https://khatm.test/");
    await p.evaluate(() => document.fonts.ready);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert(
      await p.evaluate(
        () =>
          document.fonts.check("400 36px Fraunces") &&
          document.fonts.check('500 16px "Plus Jakarta Sans"') &&
          Array.from(document.fonts).filter((f) => f.status === "loaded")
            .length >= 3,
      ),
    );
    assert.equal(await p.locator(".tiers article").count(), 2);
    for (const [period, price] of [
      ["month", "$4.99"],
      ["lifetime", "$59.99"],
      ["year", "$24.99"],
    ]) {
      await p.click("[data-cycle=" + period + "]");
      assert.equal(await p.innerText("#price"), price);
    }
    await p.locator(".intro button").click();
    const pad = await p.locator("canvas").boundingBox();
    await p.mouse.move(pad.x + 22, pad.y + 41);
    await p.mouse.down();
    await p.mouse.move(pad.x + 117, pad.y + 75, { steps: 10 });
    await p.mouse.up();
    await p.locator("#apply").click();
    assert(await p.locator("#mark").isVisible());
    await p.locator("#toggle").click();
    assert.equal(
      await p.locator("#toggle").getAttribute("aria-pressed"),
      "false",
    );
    await p.locator("#reset").click();
    assert(!(await p.locator("#mark").isVisible()));
    await p.locator(".status").click();
    assert(await p.locator("#availability p").isVisible());
    await p.locator('footer a[href="privacy.html"]').click();
    assert(await p.locator(".legal").isVisible());
  }
  for (const path of ["/", "/demo"]) {
    await p.goto("https://khatm.test" + path);
    await p.click("#mode");
    await p.locator(".devices img").first().click();
    await p.locator(".screen-preview[open] img").waitFor();
    await p.locator(".screen-preview button").click();
    await p.focus(".signature");
    for (let i = 0; i < 22; i++) await p.keyboard.press("ArrowUp");
    await p.locator("#scale").press("ArrowLeft");
    await p.click('[data-effect="redact"]');
    assert((await p.locator(".proof div+div").innerText()).includes("██"));
    const pending = p.waitForEvent("download", { timeout: 10000 });
    await p.click("#download");
    const doc = await PDFDocument.load(
      await readFile(await (await pending).path()),
    );
    assert.equal(doc.getPageCount(), 1);
    const image = doc.context
      .enumerateIndirectObjects()
      .map(([, obj]) => obj)
      .find(
        (obj) =>
          obj instanceof PDFRawStream && obj.dict.toString().includes("/Image"),
      );
    const marks = await p.evaluate(
      async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const el = document.createElement("canvas");
        el.width = 300;
        el.height = 390;
        const c = el.getContext("2d");
        c.drawImage(img, 0, 0, 300, 390);
        return [
          [20, 135],
          [174, 228],
        ].map(([x, y]) => {
          const data = c.getImageData(x, y, 120, 106).data;
          let ink = 0;
          for (let i = 0; i < data.length; i += 4)
            if (data[i + 2] - data[i] > 55) ink++;
          return ink;
        });
      },
      "data:image/jpeg;base64," +
        Buffer.from(image.contents).toString("base64"),
    );
    assert(
      marks.every((count) => count > 50),
      JSON.stringify(marks),
    );
    for (const name of ["scan", "sign", "stamp", "compress"]) {
      await p
        .locator(
          'a[href="' +
            (path === "/" ? name + ".html" : "#" + name + "-guide") +
            '"]',
        )
        .click();
      await p
        .locator("h3")
        .filter({ hasText: "1." })
        .first()
        .waitFor({ state: "attached" });
      await p.goBack();
    }
  }
  for (const path of ["tools.html", "offline-tools"]) {
    await p.goto("https://khatm.test/" + path);
    await p.context().setOffline(path === "offline-tools");
    const original = await PDFDocument.create();
    original.addPage([100, 200]);
    original.addPage([300, 400]);
    const buffer = Buffer.from(await original.save());
    await p.setInputFiles('input[type=file]', ["one.pdf", "two.pdf"].map(name => ({
      name, buffer, mimeType: "application/pdf"
    })));
    await p.locator("li input").first().fill("3");
    await p.click("#organizer .primary");
    await p.getByText(/Export failed/).waitFor();
    await p.locator("li input").first().fill("2");
    await p.locator("select").first().selectOption("90");
    await p.getByText("Move down").first().click();
    const downloading = p.waitForEvent("download");
    await p.click("#organizer .primary");
    const result = await PDFDocument.load(await readFile(await (await downloading).path()));
    assert.deepEqual(result.getPages().map(page => [page.getWidth(), page.getRotation().angle]), [[100,0],[300,0],[300,90]]);
    await p.click("[type=reset]");
    assert.equal(await p.locator("li").count(), 0);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Responsive interaction, local-only PDF output, both marks and all guides passed.",
  );
} finally {
  await browser.close();
}
