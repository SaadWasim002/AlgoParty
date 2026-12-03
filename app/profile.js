"use client";
import { useState } from "react";
import {
  neetcodeProfileUrl,
  normalizeLeetcodeUrl,
  normalizeNeetcodeUsername,
} from "../lib/profile.mjs";

export function MemberProfileLinks({ member }) {
  const links = [
    { platform: "LeetCode", href: member.leetcode_url, icon: "leetcode.svg" },
    {
      platform: "NeetCode",
      href: neetcodeProfileUrl(member.neetcode_username),
      icon: "neetcode.png",
    },
  ];
  return links.map(
    ({ platform, href, icon }) =>
      href && (
        <a
          key={platform}
          className="profile-brand-link"
          data-platform={platform}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${member.name}'s ${platform} profile (opens in a new tab)`}
        >
          <img
            src={`/brands/${icon}`}
            width="20"
            height="20"
            alt=""
            aria-hidden="true"
          />
          <span className="profile-brand-label">{platform}</span>
        </a>
      ),
  );
}

export default function ProfileSettings({ member, onSave }) {
  const [name, setName] = useState(member.name);
  const [link, setLink] = useState(member.leetcode_url || "");
  const [username, setUsername] = useState(member.neetcode_username || "");
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = {};
    const displayName = name.trim();
    if (!displayName || displayName.length > 40)
      fields.name = "Enter a display name between 1 and 40 characters.";
    let neetcodeUsername = "";
    try {
      neetcodeUsername = normalizeNeetcodeUsername(username);
    } catch (error) {
      fields.username = error.message;
    }
    let leetcodeUrl = "";
    try {
      leetcodeUrl = normalizeLeetcodeUrl(link);
    } catch (error) {
      fields.link = error.message;
    }
    setErrors(fields);
    setNotice(null);
    if (Object.keys(fields).length) return;
    setBusy(true);
    try {
      await onSave({
        name: displayName,
        leetcode_url: leetcodeUrl,
        neetcode_username: neetcodeUsername,
      });
      setName(displayName);
      setLink(leetcodeUrl);
      setUsername(neetcodeUsername);
      setNotice({ type: "success", text: "Your profile has been updated." });
    } catch {
      setNotice({
        type: "error",
        text: "We could not save your profile. Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel profile-settings">
      <h2>Profile details</h2>
      <p>Your profile details are visible to your study group.</p>
      <form onSubmit={submit} noValidate aria-busy={busy}>
        <label>
          Display name
          <input
            aria-label="Display name"
            value={name}
            maxLength={40}
            required
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "profile-name-error" : undefined}
          />
          {errors.name && (
            <span className="field-error" id="profile-name-error">
              {errors.name}
            </span>
          )}
        </label>
        <label>
          LeetCode profile link (optional)
          <input
            aria-label="LeetCode profile link"
            value={link}
            maxLength={200}
            placeholder="https://leetcode.com/u/your-name/"
            disabled={busy}
            onChange={(event) => setLink(event.target.value)}
            aria-invalid={!!errors.link}
            aria-describedby={
              errors.link ? "profile-link-error" : "profile-link-help"
            }
          />
          {errors.link && (
            <span className="field-error" id="profile-link-error">
              {errors.link}
            </span>
          )}
        </label>
        <p id="profile-link-help">Clear the link and save to remove it.</p>
        <label>
          NeetCode username or profile link (optional)
          <input
            value={username}
            maxLength={200}
            placeholder="https://neetcode.io/user/your-name"
            disabled={busy}
            autoCapitalize="none"
            spellCheck={false}
            onChange={(event) => setUsername(event.target.value)}
            aria-invalid={!!errors.username}
            aria-describedby={errors.username ? "neetcode-username-error" : undefined}
          />
          {errors.username && (
            <span className="field-error" id="neetcode-username-error">
              {errors.username}
            </span>
          )}
        </label>
        {notice && (
          <p
            className={"auth-notice " + notice.type}
            role={notice.type === "error" ? "alert" : "status"}
          >
            {notice.text}
          </p>
        )}
        <div className="actions">
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </section>
  );
}
