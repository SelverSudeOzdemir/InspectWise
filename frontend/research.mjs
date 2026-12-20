import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1024 },
  });
  const errors = [];
  page.on(
    "pageerror",
    (e) => console.error(e.message) || errors.push(e.message),
  );
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const dir = "../docs/assets/local/redesign/after/";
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
  for (const width of [1920, 1440, 1280, 1024, 768]) {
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
  await tab(0);
  for (const ds of ["ks", "neu"]) {
    if (ds === "neu") {
      await page.locator("header button").click();
      await page.getByText(/NEU · altı kusur/).waitFor();
    }
    await click("Hattı incele →");
    await click("Başlat");
    await page.locator(".photo img").waitFor();
    await page.waitForTimeout(2950);
    await click("Duraklat");
    const paused = await page.locator(".workcell").innerText();
    await snap(ds + "-line");
    assert.equal(await page.locator(".workcell").innerText(), paused);
    await page.locator(".photo").click();
    await page.locator("dialog[open] input").press("ArrowRight");
    await page.locator("dialog[open]").getByText("Tam ekran").click();
    await page.waitForFunction(() =>
      document.fullscreenElement?.classList.contains("viewer"),
    );
    await click("Kapat");
    await page.waitForFunction(() => !document.fullscreenElement);
    await click("Devam et");
    await click("Sıfırla");
    assert.equal(
      await page.locator(".kpis strong").first().innerText(),
      "0 / 20",
    );
    const pick = (i, s) =>
      page.locator("fieldset select").nth(i).selectOption(s);
    await pick(0, "entropy");
    await pick(1, "0");
    await pick(2, { index: 0 });
    await click("Tam ekran");
    await click("20’li demo");
    await page.locator(".piece").waitFor();
    await pick(3, "4");
    const start = await page.locator(".piece").getAttribute("style");
    await page.waitForTimeout(450);
    assert.notEqual(start, await page.locator(".piece").getAttribute("style"));
    await page.waitForFunction(
      () =>
        document.querySelector(".q2.selected") &&
        document.querySelector(".rig").innerText.includes("Sonuç"),
      null,
      { timeout: 40000 },
    );
    await click("Duraklat");
    await snap(ds + "-demo");
    await click("Devam et");
    await page
      .getByText("Tamamlandı", { exact: true })
      .waitFor({ timeout: 35000 });
    const values = await page.locator("tbody tr").allTextContents();
    assert.equal(values.length, 20);
    for (const route of ["L→M", "L→H"])
      assert(values.some((x) => x.includes(route)));
    const cells = await page.locator("tbody td:nth-child(6)").allTextContents();
    const sum = cells.reduce((v, x) => v + Number(x.replace(/\D/g, "")), 0);
    assert.equal(
      await page.locator(".kpis strong").nth(1).innerText(),
      sum.toLocaleString("tr-TR") + " B",
    );
    console.log(ds, "demo", sum);
    await click("Sunumdan çık");
    await click("Yeni parti");
    await page.locator(".piece").waitFor();
    await click("Sıfırla");
    await tab(2);
    await click("İncele");
    await page.locator(".sample").first().waitFor();
    await snap(ds + "-lab");
    await page.locator("input[type=file]").setInputFiles("../data/gallery.png");
    await page
      .locator(".why")
      .getByText(/bilinmiyor/)
      .waitFor();
    await tab(4);
    for (const q of ["Orta", "Yüksek", "Düşük"]) await click(q + " kalite");
    await tab(5);
    if (ds === "ks") await page.getByText("0,04846").waitFor();
    for (const option of await page
      .locator("select option")
      .evaluateAll((os) => os.map((o) => o.value))) {
      await page.locator("select").selectOption(option);
      await page.locator(".chart").evaluate((img) => img.decode());
    }
    await tab(3);
    await pick(1, "17");
    await pick(1, "42");
    await pick(2, { index: 1 });
    await pick(3, "macro");
    await tab(0);
    await page.locator(".intro").waitFor();
    console.log(ds, "OK");
  }
  assert.deepEqual(errors, []);
  await tab(2);
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  await page.getByRole("alert").waitFor();
  assert.equal(errors.length, 1);
  assert(errors[0].includes("/upload"));
  console.log("Invalid upload OK");
} finally {
  await browser.close();
}
