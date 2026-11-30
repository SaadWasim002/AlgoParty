import test from "node:test";
import assert from "node:assert/strict";
import { normalizeLeetcodeUrl } from "../lib/profile.mjs";

test("canonicalizes current and legacy LeetCode links", () => {
  assert.equal(
    normalizeLeetcodeUrl(" leetcode.com/u/friend_1 "),
    "https://leetcode.com/u/friend_1/",
  );
  assert.equal(
    normalizeLeetcodeUrl("https://www.leetcode.com/friend-1/?tab=solutions"),
    "https://leetcode.com/u/friend-1/",
  );
  assert.equal(
    normalizeLeetcodeUrl("https://leetcode.com/u/contest/"),
    "https://leetcode.com/u/contest/",
  );
  assert.equal(normalizeLeetcodeUrl("  "), "");
});
test("rejects other domains, code links, and unsafe or malformed URLs", () => {
  for (const value of [
    "https://leetcode.com.attacker.com/u/friend",
    "https://attacker@leetcode.com/u/friend",
    "http://leetcode.com/u/friend",
    "https://leetcode.com:9000/u/friend",
    "javascript:alert(1)",
    "https://leetcode.com/problems/two-sum",
    "https://leetcode.com/problemset/",
    "https://leetcode.com/u/",
    "https://leetcode.com/u/name/other",
    "https://leetcode.com/u/a%20b",
  ])
    assert.throws(() => normalizeLeetcodeUrl(value), /profile link/);
});
