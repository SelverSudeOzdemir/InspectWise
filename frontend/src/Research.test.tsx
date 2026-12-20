import { renderToStaticMarkup } from "react-dom/server";
import { test, expect } from "vitest";
import { Research } from "./Research";
test("V2 starts with a separate workspace and no invented scores", () => {
  const html = renderToStaticMarkup(<Research />);
  expect(html).toContain("V1 çalışma alanı");
  expect(html).toContain("KolektorSDD2");
  expect(html).toContain("Deneyler yükleniyor");
  expect(html).not.toContain("%93");
});
