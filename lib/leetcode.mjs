export const MAX_PROBLEM_NAME_LENGTH = 160;

export function leetcodeProblemName(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "";
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["leetcode.com", "www.leetcode.com"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.port
  ) {
    return "";
  }

  const slug = url.pathname.match(
    /^\/problems\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/|$)/i,
  )?.[1];
  if (!slug || slug.length > MAX_PROBLEM_NAME_LENGTH) return "";

  return slug
    .toLowerCase()
    .split("-")
    .map((word) => word.replace(/^\d*[a-z]/, (start) => start.toUpperCase()))
    .join(" ");
}
