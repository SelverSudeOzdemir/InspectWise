import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(40000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  await page.goto("http://127.0.0.1:5182/v2");
  const click = (name) => page.getByRole("button", { name }).first().click();
  await click(/Gerçek görüntü analizi/);
  await page.locator(".live fieldset").waitFor();
  const dir = "../docs/assets/local/live/";
  fs.mkdirSync(dir, { recursive: true });
  const snap = async (n) => {
    await page.screenshot({ path: dir + n + ".png", fullPage: true });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      n,
    );
  };
  await page.setViewportSize({ width: 1440, height: 1000 });
  await snap("empty");
  const file = page.locator(".live input[type=file]");
  await file.setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("bad"),
  });
  await click("Analizi başlat");
  await page.getByRole("alert").waitFor();
  await click("Tümünü temizle");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    const c = canvas.getContext("2d");
    for (let i = 0; i < 200; i++) {
      const v = 120 + Math.round(40 * Math.sin(i * 0.07) + 8 * Math.cos(i * 3));
      c.fillStyle = "rgb(" + [v, v, v] + ")";
      c.fillRect(0, i, 320, 1);
    }
    c.strokeStyle = "#414141";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(56, 142);
    c.lineTo(215, 54);
    c.stroke();
    return canvas.toDataURL().split(",")[1];
  });
  const image = {
    name: "sentetik.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
  await file.setInputFiles([image, image]);
  await click(/Kaldır/);
  const run = async () => {
    const response = page.waitForResponse((r) =>
      r.url().includes("inference/upload"),
    );
    await click("Analizi başlat");
    const res = await response;
    assert.equal(res.status(), 200);
    const data = await res.json();
    console.log(
      data.ds,
      data.rows.length,
      data.rows[0].elapsed,
      data.rows.map((r) => r.route),
      data.runs.length,
    );
    await page.locator(".liveReport").waitFor();
    assert.equal(await page.locator(".live .sample").count(), 3);
    assert(data.rows[0].predictor_ms[0] > 0);
    assert(
      data.rows.every((row) =>
        row.quality.every(
          (q, i) => Boolean(q.p) === row.route.includes("LMH"[i]),
        ),
      ),
    );
    assert.equal(await page.getByText(/Kullanıcı doğruluğu/).count(), 0);
    return data;
  };
  assert.equal((await run()).rows.length, 1);
  await page
    .locator(".liveReport .choices")
    .screenshot({ path: dir + "qualities.png" });
  await click("Sonuçları temizle");
  await click(/^NEU/);
  await file.setInputFiles([image]);
  await page.locator(".live select").nth(1).selectOption("100");
  await page.locator(".live input[type=checkbox]").check();
  const batch = await run();
  assert.equal(batch.runs.length, 6);
  assert.equal(batch.rows.length, 2);
  await page.waitForFunction(() =>
    document
      .querySelector(".liveReport .rig")
      .innerText.includes("Kazanç hesaplandı"),
  );
  await click("Duraklat");
  await page.locator(".liveReport").screenshot({ path: dir + "monitor.png" });
  await click("Tam ekran / çık");
  await page.waitForFunction(() => document.fullscreenElement !== null);
  await click("Tam ekran / çık");
  await page.waitForFunction(() => document.fullscreenElement === null);
  for (const width of [1440, 1280, 1024, 768]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(250);
    await snap("result" + width);
    console.log(width, "OK");
  }
  await page.locator(".liveReport select").nth(1).selectOption({ index: 1 });
  await page.getByText(/Kullanıcı doğruluğu/).waitFor();
  const download = page.waitForEvent("download");
  await click("Demo JSON indir");
  const raw = fs.readFileSync(await (await download).path(), "utf8");
  assert.equal(JSON.parse(raw).scope, "demo");
  assert(!raw.includes("data:image"));
  await click("Tümünü temizle");
  assert.equal(await page.locator(".liveReport").count(), 0);
  await click(/Akademik bulgular/);
  await page.locator(".chart").waitFor();
  assert.deepEqual(errors, []);
  console.log("Live Chrome OK");
} finally {
  await browser.close();
}
