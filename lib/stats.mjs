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
export function seed(day) {
  const members = [
    "Alex Morgan",
    "Maya Chen",
    "Dev Shah",
    "Sam Rivera",
    "Riya Patel",
  ].map((name, i) => ({ id: "demo-" + i, name }));
  const samples = [
    ["Two Sum", "Arrays", "Easy"],
    ["Binary Tree Level Order Traversal", "Trees", "Medium"],
    ["Longest Substring Without Repeating Characters", "Strings", "Medium"],
    ["Valid Parentheses", "Stacks", "Easy"],
  ];
  const logs = [];
  for (let i = 0; i < members.length; i++)
    for (let j = 0; j < 23; j++) {
      if ((j + i) % 7 === 4) continue;
      const count = 1 + ((j * 7 + i * 3) % 5);
      logs.push({
        id: "sample-" + i + "-" + j,
        member_id: members[i].id,
        day: shift(day, -j),
        count,
        title: "",
        topic: "",
        url: "",
        difficulty: "",
      });
    }
  samples.forEach(([title, topic, difficulty], i) =>
    logs.unshift({
      id: "named-" + i,
      member_id: members[0].id,
      day: shift(day, -i),
      count: 1,
      title,
      topic,
      difficulty,
      url: "",
    }),
  );
  return { members, logs };
}
