import test from "node:test";
import assert from "node:assert/strict";
import { entryXp, progression, totalXp } from "../lib/progression.mjs";

test("XP reflects difficulty and the number of solves in each entry", () => {
  assert.equal(entryXp({ count: "3", difficulty: "Medium" }), 45);
  assert.equal(entryXp({ count: 2, difficulty: "Hard" }), 60);
  assert.equal(entryXp({ count: 1 }), 10);
  assert.equal(entryXp({ count: 1, difficulty: "Easy" }), 10);
  assert.equal(entryXp({ count: "", difficulty: "Hard" }), 0);
  assert.equal(totalXp([{ count: 2 }, { count: 1, difficulty: "Hard" }]), 50);
});

test("XP thresholds and scenery change at the planned milestones", () => {
  for (const [xp, level, levelXp, levelCost, theme] of [
    [0, 1, 0, 50, "moonlit-forest"],
    [49, 1, 49, 50, "moonlit-forest"],
    [50, 2, 0, 60, "moonlit-forest"],
    [100, 2, 50, 60, "moonlit-forest"],
    [110, 3, 0, 70, "moonlit-forest"],
    [349, 5, 89, 90, "moonlit-forest"],
    [350, 6, 0, 100, "sunrise-canyon"],
    [950, 11, 0, 150, "aurora-lake"],
    [1700, 16, 0, 150, "sky-citadel"],
    [2450, 21, 0, 150, "moonlit-forest"],
    [2601, 22, 1, 150, "moonlit-forest"],
  ]) {
    const progress = progression(xp);
    assert.deepEqual(
      [progress.level, progress.levelXp, progress.levelCost, progress.theme.id],
      [level, levelXp, levelCost, theme],
      `At ${xp} XP`,
    );
  }
});
