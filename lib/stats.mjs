const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const today = () => formatter.format(new Date());
export function shift(day, delta) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
export function monday(day) {
  return shift(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));
}
export function total(rows) {
  return rows.reduce((n, row) => n + row.count, 0);
}
export function difficultyTotals(logs) {
  const counts = { Easy: 0, Medium: 0, Hard: 0, Unspecified: 0 };
  for (const { difficulty, count } of logs) {
    const category = Object.hasOwn(counts, difficulty)
      ? difficulty
      : "Unspecified";
    counts[category] += count;
  }
  return counts;
}
export function dailyChecklist(logs, target) {
  const checklistSolves = new Map(
    logs
      .filter((log) => log.daily_target_slot && log.daily_target_slot <= target)
      .map((log) => [log.daily_target_slot, log.id]),
  );
  const solved = total(logs);
  let otherSolves = solved - checklistSolves.size;
  const slots = Array.from({ length: target }, (_, index) => {
    const solveId = checklistSolves.get(index + 1);
    if (solveId) return { solveId, checked: true };
    if (otherSolves > 0) {
      otherSolves--;
      return { checked: true };
    }
    return { checked: false };
  });
  return { solved, slots };
}
export function standings(members, logs, since = "") {
  const list = members
    .map((m) => ({
      ...m,
      score: total(logs.filter((l) => l.member_id === m.id && l.day >= since)),
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return list.map((m, i) => ({
    ...m,
    rank: list.findIndex((other) => other.score === m.score) + 1,
  }));
}
export function streak(logs, day) {
  const dates = new Set(logs.map((l) => l.day));
  let cursor = dates.has(day) ? day : shift(day, -1),
    n = 0;
  while (dates.has(cursor)) {
    n++;
    cursor = shift(cursor, -1);
  }
  return n;
}
