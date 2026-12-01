const xpByDifficulty = { Easy: 10, Medium: 15, Hard: 30 };

const themes = [
  { id: "moonlit-forest", name: "Moonlit Forest" },
  { id: "sunrise-canyon", name: "Sunrise Canyon" },
  { id: "aurora-lake", name: "Aurora Lake" },
  { id: "sky-citadel", name: "Sky Citadel" },
];

export function entryXp({ count, difficulty }) {
  const solves = Number(count);
  if (!Number.isInteger(solves) || solves < 1) return 0;
  const perSolve = Object.hasOwn(xpByDifficulty, difficulty)
    ? xpByDifficulty[difficulty]
    : xpByDifficulty.Easy;
  return solves * perSolve;
}

export function totalXp(logs) {
  return logs.reduce((sum, log) => sum + entryXp(log), 0);
}

export function progression(xp) {
  let level = 1;
  let levelXp = xp;
  let levelCost = 50;
  const maxCost = 150;
  while (levelXp >= levelCost && levelCost < maxCost) {
    levelXp -= levelCost;
    level++;
    levelCost += 10;
  }
  level += Math.floor(levelXp / levelCost);
  levelXp %= levelCost;
  const theme = themes[Math.floor((level - 1) / 5) % themes.length];
  return { xp, level, levelXp, levelCost, theme };
}
