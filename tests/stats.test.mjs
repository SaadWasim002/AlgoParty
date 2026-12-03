import test from "node:test";
import assert from "node:assert/strict";
import {
  dailyChecklist,
  difficultyTotals,
  monday,
  practiceDay,
  shift,
  sortPracticeLogs,
  standings,
  streak,
} from "../lib/stats.mjs";

test("recent practice puts new submissions first, including checklist solves and backdated logs", () => {
  const logs = [
    { id: "legacy", day: "2026-12-03", created_at: null },
    {
      id: "manual",
      day: "2026-12-03",
      title: "Two Sum",
      created_at: "2026-12-03T10:00:00Z",
    },
    {
      id: "checkbox",
      day: "2026-12-03",
      title: "",
      created_at: "2026-12-03T11:00:00Z",
    },
    {
      id: "backdated",
      day: "2026-12-02",
      created_at: "2026-12-03T12:00:00Z",
    },
  ];
  assert.deepEqual(
    sortPracticeLogs(logs, { recent: true }).map((log) => log.id),
    ["backdated", "checkbox", "manual", "legacy"],
  );
  assert.deepEqual(
    sortPracticeLogs(logs).map((log) => log.id),
    ["checkbox", "manual", "legacy", "backdated"],
  );
  assert.equal(logs[0].id, "legacy");
});

test("the practice day changes at 5:30 AM IST", () => {
  assert.equal(practiceDay(new Date("2026-12-02T00:00:00+05:30")), "2026-12-01");
  assert.equal(practiceDay(new Date("2026-12-02T05:29:59.999+05:30")), "2026-12-01");
  assert.equal(practiceDay(new Date("2026-12-02T05:30:00+05:30")), "2026-12-02");
});

test("a missed practice day breaks the streak at 5:30 AM IST", () => {
  const logs = [{ day: "2026-11-30" }];
  assert.equal(streak(logs, practiceDay(new Date("2026-12-02T05:29:59+05:30"))), 1);
  assert.equal(streak(logs, practiceDay(new Date("2026-12-02T05:30:00+05:30"))), 0);
});

test("difficulty totals count every solve in bulk and unclassified entries", () => {
  assert.deepEqual(
    difficultyTotals([
      { difficulty: "Easy", count: 5 },
      { difficulty: "Medium", count: 2 },
      { difficulty: "Easy", count: 1 },
      { difficulty: "", count: 4 },
      { count: 1 },
    ]),
    { Easy: 6, Medium: 2, Hard: 0, Unspecified: 5 },
  );
});

test("daily checklists count bulk logs and preserve the identity of undoable solves", () => {
  const logs = [{ count: 2 }, { id: "checked-solve", count: 1, daily_target_slot: 3 }];
  assert.deepEqual(dailyChecklist(logs, 4), {
    solved: 3,
    slots: [
      { checked: true },
      { checked: true },
      { checked: true, solveId: "checked-solve" },
      { checked: false },
    ],
  });
  assert.deepEqual(dailyChecklist(logs, 1), {
    solved: 3,
    slots: [{ checked: true }],
  });
  assert.deepEqual(dailyChecklist(logs, 4).slots, dailyChecklist(logs.toReversed(), 4).slots);
  assert.deepEqual(dailyChecklist(logs.slice(0, 1), 4).slots.slice(2), [
    { checked: false },
    { checked: false },
  ]);
});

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
