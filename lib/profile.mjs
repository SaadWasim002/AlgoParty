const reservedPaths = new Set([
  "u",
  "problems",
  "problemset",
  "contest",
  "discuss",
  "studyplan",
  "accounts",
  "explore",
  "store",
  "subscribe",
  "premium",
]);

const neetcodeUsernamePattern = /^(?!\.{1,2}$)[A-Za-z0-9_.-]{1,80}$/;

export function neetcodeProfileUrl(username) {
  return neetcodeUsernamePattern.test(username ?? "")
    ? `https://neetcode.io/user/${username}`
    : "";
}

export function normalizeNeetcodeUsername(value) {
  const input = value.trim();
  if (!input || neetcodeUsernamePattern.test(input)) return input;

  const message =
    "Enter a NeetCode username or profile link, such as https://neetcode.io/user/your-name.";
  let url;
  try {
    url = new URL(input.includes("://") ? input : "https://" + input);
  } catch {
    throw new Error(message);
  }
  const username = url.pathname.match(/^\/user\/([A-Za-z0-9_.-]+)\/?$/)?.[1];
  if (
    url.protocol !== "https:" ||
    !["neetcode.io", "www.neetcode.io"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.port ||
    !username ||
    !neetcodeUsernamePattern.test(username)
  ) {
    throw new Error(message);
  }
  return username;
}

export function normalizeLeetcodeUrl(value) {
  const input = value.trim();
  if (!input) return "";
  let url;
  try {
    url = new URL(input.includes("://") ? input : "https://" + input);
  } catch {
    throw new Error(
      "Enter your LeetCode profile link, such as https://leetcode.com/u/your-name/.",
    );
  }
  const parts = url.pathname.split("/").filter(Boolean);
  const username =
    parts[0] === "u" && parts.length === 2
      ? parts[1]
      : parts.length === 1
        ? parts[0]
        : "";
  if (
    url.protocol !== "https:" ||
    !["leetcode.com", "www.leetcode.com"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.port ||
    !/^[A-Za-z0-9_-]+$/.test(username) ||
    (parts.length === 1 && reservedPaths.has(username.toLowerCase()))
  ) {
    throw new Error(
      "Enter a LeetCode profile link, such as https://leetcode.com/u/your-name/.",
    );
  }
  const normalized = "https://leetcode.com/u/" + username + "/";
  if (normalized.length > 200)
    throw new Error("This profile link is too long. Check the username.");
  return normalized;
}
