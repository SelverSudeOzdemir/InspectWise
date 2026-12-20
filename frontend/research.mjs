import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1024 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const dir = "../docs/assets/local/v2/";
  fs.mkdirSync(dir, { recursive: true });
  page.setDefaultTimeout(12000);
  await page.goto("http://127.0.0.1:5182/v2");
  await page.locator(".intro").waitFor();
  const tab = (i) => page.locator("nav button").nth(i).click();
  const click = (t) =>
    page.getByRole("button", { name: t, exact: true }).click();
  const snap = async (n) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: dir + n + ".png", fullPage: true });
  };
  for (const width of [1440, 1280, 1024, 768]) {
    await page.setViewportSize({ width, height: 1024 });
    for (let i = 0; i < 7; i++) {
      await tab(i);
      await page.waitForTimeout(160);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (i === 0 || width === 1440) await snap(width + "-" + i);
    }
    console.log(width, "OK");
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const ds of ["ks", "neu"]) {
    if (ds === "neu") {
      await page.locator("header button").click();
      await page.getByText("NEU · altı kusur").waitFor();
    }
    await tab(1);
    await click("Başlat");
    await page.locator(".rail img").waitFor();
    await page.waitForTimeout(4250);
    await click("Duraklat");
    await snap(ds + "-line");
    await click("Devam et");
    await click("Sıfırla");
    await tab(2);
    await click("İncele");
    await page.locator(".sample").first().waitFor();
    await snap(ds + "-lab");
    await page.locator("input").setInputFiles("../data/gallery.png");
    await page.getByText(/bilinmiyor/).waitFor();
    console.log(ds, "OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
