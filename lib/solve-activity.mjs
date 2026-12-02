import { monday, shift } from "./stats.mjs";

export function activityYears(logs, today) {
  const years = new Set(
    logs
      .filter(({ day, count }) => day <= today && count > 0)
      .map(({ day }) => day.slice(0, 4)),
  );
  return [...years].sort().reverse();
}

export function solveHeatmap(logs, today, year) {
  let start;
  let end;
  if (year) {
    start = year + "-01-01";
    end = year === today.slice(0, 4) ? today : year + "-12-31";
  } else {
    const previousYear = Number(today.slice(0, 4)) - 1;
    const anniversary = today.slice(5) === "02-29" ? "02-28" : today.slice(5);
    start = shift(previousYear + "-" + anniversary, 1);
    end = today;
  }

  const counts = new Map();
  for (const { day, count } of logs) {
    if (day <= today && count > 0) {
      counts.set(day, (counts.get(day) ?? 0) + count);
    }
  }

  let longestStreak = 0;
  let currentStreak = 0;
  let previousDay;
  for (const day of [...counts.keys()].sort()) {
    currentStreak = previousDay === shift(day, -1) ? currentStreak + 1 : 1;
    longestStreak = Math.max(longestStreak, currentStreak);
    previousDay = day;
  }

  const months = [];
  let month;
  let solved = 0;
  let activeDays = 0;
  for (let date = start; date <= end; date = shift(date, 1)) {
    const key = date.slice(0, 7);
    if (month?.key !== key) {
      const offset = Math.round(
        (Date.parse(date) - Date.parse(monday(date))) / 86_400_000,
      );
      month = { key, offset, days: [] };
      months.push(month);
    }
    const count = counts.get(date) ?? 0;
    month.days.push({ date, count });
    solved += count;
    if (count > 0) activeDays++;
  }

  return { start, end, months, solved, activeDays, longestStreak };
}
