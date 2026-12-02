import test from "node:test";
import assert from "node:assert/strict";
import { activityYears, solveHeatmap } from "../lib/solve-activity.mjs";

test("the rolling year includes today, sums bulk solves and counts distinct active days", () => {
  const logs = [
    { day: "2027-01-01", count: 10 },
    { day: "2026-12-31", count: 2 },
    { day: "2026-12-31", count: 3 },
    { day: "2026-01-01", count: 1 },
    { day: "2025-12-31", count: 4 },
    { day: "2025-12-30", count: 1 },
  ];
  const map = solveHeatmap(logs, "2026-12-31");
  assert.equal(map.start, "2026-01-01");
  assert.equal(map.end, "2026-12-31");
  assert.equal(map.solved, 6);
  assert.equal(map.activeDays, 2);
  assert.equal(map.longestStreak, 3);
  assert.equal(map.months[0].key, "2026-01");
  assert.equal(map.months[0].offset, 3);
  assert.deepEqual(map.months[0].days[0], { date: "2026-01-01", count: 1 });
  assert.deepEqual(map.months.at(-1).days.at(-1), {
    date: "2026-12-31",
    count: 5,
  });
  assert.deepEqual(activityYears(logs, "2026-12-31"), ["2026", "2025"]);
});

test("the heatmap handles leap day, empty activity, and calendar years", () => {
  const today = "2024-02-29";
  const empty = solveHeatmap([], today);
  assert.equal(empty.start, "2023-03-01");
  assert.equal(
    empty.months.reduce((n, month) => n + month.days.length, 0),
    366,
  );
  assert.equal(empty.activeDays, 0);
  assert.equal(empty.longestStreak, 0);
  assert.equal(solveHeatmap([], today, "2023").end, "2023-12-31");
  assert.equal(solveHeatmap([], today, "2024").months.at(-1).days.length, 29);
});
