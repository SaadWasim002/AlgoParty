// Midnight UTC is 5:30 AM in India.
export function practiceDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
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
export function sortPracticeLogs(logs, { recent = false } = {}) {
  return [...logs].sort((a, b) => {
    const dayOrder = b.day.localeCompare(a.day);
    if (!recent && dayOrder) return dayOrder;
    // Entries saved before timestamps were added fall back to their practice date.
    const aTime = a.created_at ? Date.parse(a.created_at) : 0;
    const bTime = b.created_at ? Date.parse(b.created_at) : 0;
    return bTime - aTime || dayOrder || a.id.localeCompare(b.id);
  });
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
