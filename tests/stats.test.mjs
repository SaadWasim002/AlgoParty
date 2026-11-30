import test from "node:test";
import assert from "node:assert/strict";
import { monday, shift, standings, streak } from "../lib/stats.mjs";

test("week boundaries include Sunday in the prior Monday week", () => {
  assert.equal(monday("2026-11-29"), "2026-11-23");
  assert.equal(monday("2026-11-30"), "2026-11-30");
  assert.equal(shift("2027-01-01", -1), "2026-12-31");
});
test("weekly rankings ignore older logs and share ties", () => {
  const members = ["a", "b", "c"].map((id) => ({ id, name: id }));
  const rows = [
    ["a", "2026-11-29", 6],
    ["a", "2026-11-30", 1],
    ["b", "2026-11-30", 1],
  ].map(([member_id, day, count]) => ({ member_id, day, count }));
  assert.deepEqual(
    standings(members, rows, "2026-11-30").map((m) => [m.score, m.rank]),
    [
      [1, 1],
      [1, 1],
      [0, 3],
    ],
  );
});
test("several solves on one day count as a single streak day", () => {
  const logs = ["2026-11-28", "2026-11-29", "2026-11-29"].map((day) => ({
    day,
  }));
  assert.equal(streak(logs, "2026-11-30"), 2);
  assert.equal(streak(logs, "2026-12-01"), 0);
});
