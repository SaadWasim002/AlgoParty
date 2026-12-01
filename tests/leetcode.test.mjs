import test from "node:test";
import assert from "node:assert/strict";
import { leetcodeProblemName } from "../lib/leetcode.mjs";

test("suggests a name from a LeetCode problem URL", () => {
  assert.equal(
    leetcodeProblemName("https://leetcode.com/problems/design-hashmap"),
    "Design Hashmap",
  );
  assert.equal(
    leetcodeProblemName(
      "https://www.leetcode.com/problems/two-sum/description/?envType=study-plan#examples",
    ),
    "Two Sum",
  );
  assert.equal(
    leetcodeProblemName("https://leetcode.com/problems/3sum/"),
    "3Sum",
  );
});

test("leaves the name empty for unrelated or unusable URLs", () => {
  for (const url of [
    "https://leetcode.com/problems/",
    "https://leetcode.com/u/learner/",
    "https://leetcode.com.example.com/problems/two-sum",
    "https://leetcode.com@example.com/problems/two-sum",
    "https://example.com/problems/two-sum",
    "not a URL",
  ]) {
    assert.equal(leetcodeProblemName(url), "");
  }
});
