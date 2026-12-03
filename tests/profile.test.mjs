import test from "node:test";
import assert from "node:assert/strict";
import {
  neetcodeProfileUrl,
  normalizeLeetcodeUrl,
  normalizeNeetcodeUsername,
} from "../lib/profile.mjs";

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

test("accepts a NeetCode username or profile link and preserves its case", () => {
  const name = "TwilightZoroark283";
  const link = "https://neetcode.io/user/TwilightZoroark283";
  assert.equal(normalizeNeetcodeUsername(name), name);
  assert.equal(normalizeNeetcodeUsername(link), name);
  assert.equal(
    normalizeNeetcodeUsername(" www.neetcode.io/user/friend_1/?tab=activity "),
    "friend_1",
  );
  assert.equal(neetcodeProfileUrl(name), link);
  assert.equal(normalizeNeetcodeUsername(" "), "");
  assert.equal(neetcodeProfileUrl(""), "");
});

test("rejects non-profile links and unsafe NeetCode usernames", () => {
  for (const value of [
    "https://neetcode.io.example.com/user/friend",
    "https://other@neetcode.io/user/friend",
    "https://neetcode.io/problems/two-sum",
    "https://neetcode.io/user/friend/activity",
    "https://neetcode.io/user/..",
    "..",
    "a".repeat(81),
  ]) {
    assert.throws(() => normalizeNeetcodeUsername(value), /NeetCode username/);
  }
  assert.equal(neetcodeProfileUrl(".."), "");
});
