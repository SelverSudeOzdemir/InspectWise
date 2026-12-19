import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1024 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.setDefaultTimeout(15000);
  const path = "../docs/assets/local/";
  fs.mkdirSync(path, { recursive: true });
  const snap = async (name) => {
    await page.waitForTimeout(350);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: path + name + ".png", fullPage: true });
    console.log(name);
  };
  await page.goto("http://127.0.0.1:5173/");
  await page.locator("table").waitFor();
  const tab = (i) => page.locator("nav button").nth(i).click();
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  for (const w of [1440, 1280, 1024, 768]) {
    await page.setViewportSize({ width: w, height: 1000 });
    await snap("overview" + w);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await tab(1);
  await button("Başlat");
  await page.locator(".rail img").waitFor();
  await page.waitForTimeout(3850);
  await button("Duraklat");
  await snap("line");
  await button("Devam et");
  await page.waitForTimeout(200);
  await button("Sıfırla");
  await tab(2);
  await button("İncele");
  await page.locator(".sample").first().waitFor();
  await snap("lab");
  await page.locator("input").setInputFiles("../data/gallery.png");
  await page.getByText("Bilinmiyor").waitFor();
  for (const i of [3, 4, 5, 6]) {
    await tab(i);
    await snap("page" + (i + 1));
  }
  const methods = (
    await (await page.request.get("http://127.0.0.1:5173/api/info")).json()
  ).methods;
  for (const method of methods) {
    const res = await page.request.get("http://127.0.0.1:5173/api/batch", {
      params: { method },
    });
    assert(res.ok(), method);
    const data = await res.json();
    assert(data.length === 20 && data[0].used <= data[0].limit);
    console.log(method, data[0].used);
  }
  for (const width of [1440,1280,1024,768]) { await page.setViewportSize({width,height:1000}); for(let index=0; index<7; index++){await tab(index); await page.waitForTimeout(100); assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)); } console.log(width,"7 screens OK"); }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
