export const MAX_PROBLEM_NAME_LENGTH = 160;

const leetcodeHosts = ["leetcode.com", "www.leetcode.com"];
const neetcodeHosts = ["neetcode.io", "www.neetcode.io"];
const neetcodeTitles = new Map([
  ["string-encode-and-decode", "Encode and Decode Strings"],
]);

export function problemNameFromUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "";
  }

  const isNeetCode = neetcodeHosts.includes(url.hostname);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    (!isNeetCode && !leetcodeHosts.includes(url.hostname)) ||
    url.username ||
    url.password ||
    url.port
  ) {
    return "";
  }

  const slug = url.pathname
    .match(/^\/problems\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/|$)/i)?.[1]
    .toLowerCase();
  if (!slug || slug.length > MAX_PROBLEM_NAME_LENGTH) return "";

  const neetcodeTitle = isNeetCode && neetcodeTitles.get(slug);
  if (neetcodeTitle) return neetcodeTitle;

  return slug
    .split("-")
    .map((word) => word.replace(/^\d*[a-z]/, (start) => start.toUpperCase()))
    .join(" ");
}
