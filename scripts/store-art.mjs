import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, "https://khatm.test");
    return route.fulfill({ path: "launch/site" + url.pathname });
  });
  await page.goto("https://khatm.test/index.html");
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: `
 body {overflow:hidden;background:radial-gradient(ellipse 44vw 70vh at 75% 60%,#dfe7ff,transparent),#faf9f6}
 body>*:not(header,main),header>*:not(.brand),main>*:not(.hero),.actions,.toolbar,.eyebrow,.intro p,.opening{display:none!important}
 header.wrap {position:absolute;top:13vh;left:10vw;height:auto;border:none;padding:0}
 .brand{font-size:2.4vw;gap:1vw} .brand img{width:3.65vw;height:3.65vw}
 .hero.wrap{display:block;padding:0;margin:0}
 .intro{position:absolute;top:27vh;left:10vw;padding:0}
 #headline{font-size:9vw;line-height:.99;margin:0}
 .scene{position:absolute;top:50vh;left:53vw;transform:translateY(-47%);width:39vw}
 `,
  });
  for (const [name, width, height] of [
    ["play-feature", 1024, 500],
    ["social", 1200, 630],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: "launch/" + name + ".png" });
  }
} finally {
  await browser.close();
}
