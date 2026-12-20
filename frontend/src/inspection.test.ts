import { expect, test } from "vitest";
import {
  displayedLevel,
  playback,
  phases,
  level,
  explain,
  type Event,
} from "./inspection";

function product(route: string, y: number | null, final: number): Event {
  const extra =
    (route.includes("M") ? 30 : 0) + (route.includes("H") ? 100 : 0);
  return {
    route,
    y,
    final,
    method: "greedy",
    extra,
    bytes: 18 + extra,
    limit: 150,
    quality: [{ pred: 0, bytes: 10 }, { bytes: 30 }, { bytes: 100 }],
    utility: [0, -1],
  } as Event;
}
const rows = [product("L", 0, 0), product("L→M", 1, 1), product("L→H", 0, 1)];
const period = phases.length;
test("An empty or reset line has no measured accuracy or savings", () => {
  for (const a of [playback([], 0), playback(rows, 0)])
    expect(a).toMatchObject({
      count: 0,
      known: false,
      saving: null,
      sent: 0,
      used: 0,
    });
});
test("Repeated render during exit does not spend or count the current item", () => {
  const a = playback(rows, period * 2 - 1);
  expect(a).toMatchObject({ count: 1, used: 0, sent: 18, active: rows[1] });
  expect(playback(rows, period * 2 - 1)).toEqual(a);
});
test("Complete line reconciles with delivered bytes and JPEG reference", () => {
  const a = playback(rows, period * 4);
  expect(a).toMatchObject({
    count: 3,
    correct: 2,
    fix: 1,
    harm: 1,
    levels: [1, 1, 1],
    used: 130,
    sent: 184,
    known: true,
  });
  expect(a.saving).toBeCloseTo(1 - 184 / 300);
});
test("Sequential requests count both files but only one item", () => {
  const item = product("L→M→H", null, 0);
  expect(level(item)).toBe(2);
  expect(playback([item], period)).toMatchObject({
    known: false,
    levels: [0, 1, 1],
    count: 1,
    used: 130,
  });
});
test("Distinguish zero budget from nonpositive utilities", () => {
  expect(explain({ ...rows[0], limit: 0 })).toContain("bütçe");
  expect(explain(rows[0])).toContain("negatif");
});

test("Only the purchased image appears after transfer, including sequential requests", () => {
  for (const [route, stages] of [
    ["L", [0, 0, 0]],
    ["L→M", [0, 1, 1]],
    ["L→H", [0, 2, 2]],
    ["L→M→H", [0, 1, 2]],
  ] as const) {
    const item = product(route, 0, 0);
    expect([4, 5, 6].map((step) => displayedLevel(item, step))).toEqual(stages);
  }
});
