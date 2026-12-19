import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";

test("renders the project heading", () => {
  expect(renderToStaticMarkup(<App />)).toContain("<h1>InspectWise</h1>");
});
import { readBatch } from "./stream";
function stream(n: number) {
  const bytes = new TextEncoder().encode('{"reason":"ölçüm"}\n'.repeat(n));
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(c) {
      c.enqueue(bytes.slice(0, 12));
      c.enqueue(bytes.slice(12));
      c.close();
    },
  });
}
test("reassembles split UTF-8 decisions", async () => {
  let result: string[] = [];
  await readBatch<{ reason: string }>(
    stream(20),
    (rows) => (result = rows.map((x) => x.reason)),
  );
  expect(result).toEqual(Array(20).fill("ölçüm"));
});
test("rejects incomplete batches", async () => {
  await expect(readBatch(stream(19), () => {})).rejects.toThrow("Eksik");
});
