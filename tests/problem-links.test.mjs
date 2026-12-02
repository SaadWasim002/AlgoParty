import test from "node:test";
import assert from "node:assert/strict";
import { problemNameFromUrl } from "../lib/problem-links.mjs";

test("suggests a name from a LeetCode problem URL", () => {
  assert.equal(
    problemNameFromUrl("https://leetcode.com/problems/design-hashmap"),
    "Design Hashmap",
  );
  assert.equal(
    problemNameFromUrl(
      "https://www.leetcode.com/problems/two-sum/description/?envType=study-plan#examples",
    ),
    "Two Sum",
  );
  assert.equal(
    problemNameFromUrl("https://leetcode.com/problems/3sum/"),
    "3Sum",
  );
});

test("suggests a name from a NeetCode problem URL", () => {
  assert.equal(
    problemNameFromUrl("https://neetcode.io/problems/string-encode-and-decode"),
    "Encode and Decode Strings",
  );
  assert.equal(
    problemNameFromUrl(
      "https://www.neetcode.io/problems/valid-anagram/?list=neetcode150",
    ),
    "Valid Anagram",
  );
});

test("leaves the name empty for unrelated or unusable URLs", () => {
  for (const url of [
    "https://leetcode.com/problems/",
    "https://leetcode.com/u/learner/",
    "https://leetcode.com.example.com/problems/two-sum",
    "https://leetcode.com@example.com/problems/two-sum",
    "https://example.com/problems/two-sum",
    "https://neetcode.io/practice/practice",
    "https://neetcode.io.example.com/problems/two-sum",
    "not a URL",
  ]) {
    assert.equal(problemNameFromUrl(url), "");
  }
});
