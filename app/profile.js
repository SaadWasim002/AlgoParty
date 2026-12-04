"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Palette, Pencil, X } from "lucide-react";
import {
  neetcodeProfileUrl,
  normalizeLeetcodeUrl,
  normalizeNeetcodeUsername,
} from "../lib/profile.mjs";
import Avatar from "./avatar";
import Wardrobe from "./avatar-wardrobe";
import ProgressBanner from "./progress-banner";
import {
  AchievementDetails,
  Achievements,
  FeaturedAchievement,
} from "./achievements";

function MemberProfileLinks({ member }) {
  const links = [
    { platform: "LeetCode", href: member.leetcode_url, icon: "leetcode.svg" },
    {
      platform: "NeetCode",
      href: neetcodeProfileUrl(member.neetcode_username),
      icon: "neetcode.png",
    },
  ].filter(({ href }) => href);
  if (!links.length) return null;
  return (
    <div className="profile-links">
      {links.map(({ platform, href, icon }) => (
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
          <span>{platform}</span>
          <ArrowUpRight size={13} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

export default function MemberProfile({
  member,
  progress,
  collection,
  own,
  settings,
  actions,
  celebration,
  children,
  onSaveProfile,
  onSaveAvatar,
  onFeature,
  onDialogChange,
}) {
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");
  const featured = collection.items.find((badge) => badge.featured);
  const selectedBadge = collection.items.find(
    (badge) => badge.id === dialog?.badgeId,
  );
  const dialogOpen =
    dialog?.type === "badge" ? Boolean(selectedBadge) : Boolean(dialog);
  const returnFocus = useRef(null);

  useEffect(() => {
    if (!dialogOpen) return;
    onDialogChange(true);
    return () => onDialogChange(false);
  }, [dialogOpen, onDialogChange]);

  function openDialog(next, trigger) {
    returnFocus.current = trigger;
    setNotice("");
    setDialog(next);
  }

  function closeDialog() {
    setDialog(null);
    requestAnimationFrame(() => {
      const trigger = returnFocus.current;
      if (trigger?.isConnected) trigger.focus();
      else document.getElementById("profile-achievements")?.focus();
    });
  }

  function openFeatured(event) {
    openDialog({ type: "badge", badgeId: featured.id }, event.currentTarget);
  }

  return (
    <div className="profile-page">
      {settings ? (
        <>
          <div className="heading profile-page-heading">
            <h1>My profile</h1>
          </div>
          <section
            className="panel profile-header"
            aria-labelledby="profile-member-name"
          >
            <div className="profile-header-row">
              <div className="profile-identity">
                <Avatar
                  name={member.name}
                  appearance={member.avatar_appearance}
                  size="profile"
                />
                <div className="profile-identity-copy">
                  <h2 id="profile-member-name">{member.name}</h2>
                  <p className="profile-progress">
                    <strong>Level {progress.level}</strong>
                    <span>{progress.xp.toLocaleString()} XP</span>
                  </p>
                  <MemberProfileLinks member={member} />
                </div>
              </div>
              <div className="profile-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={(event) =>
                    openDialog({ type: "avatar" }, event.currentTarget)
                  }
                >
                  <Palette size={16} aria-hidden="true" /> Customize avatar
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={(event) =>
                    openDialog({ type: "edit" }, event.currentTarget)
                  }
                >
                  <Pencil size={15} aria-hidden="true" /> Edit profile
                </button>
              </div>
            </div>
            {featured ? (
              <FeaturedAchievement badge={featured} onSelect={openFeatured} />
            ) : (
              collection.items.length > 0 && (
                <a
                  className="textbtn profile-choose-badge"
                  href="#profile-achievements"
                >
                  Choose a featured badge{" "}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              )
            )}
            {notice && (
              <p className="profile-status" role="status">
                {notice}
              </p>
            )}
          </section>
        </>
      ) : (
        <ProgressBanner
          member={member}
          progress={progress}
          celebration={celebration}
          actions={
            <div className="member-progress-actions">
              <MemberProfileLinks member={member} />
              {featured && (
                <FeaturedAchievement
                  badge={featured}
                  onSelect={openFeatured}
                  compact
                />
              )}
              {actions}
            </div>
          }
        />
      )}
      {children}
      {!settings && notice && (
        <p className="profile-status" role="status">
          {notice}
        </p>
      )}
      <Achievements
        collection={collection}
        own={own}
        onSelect={(badge, trigger) =>
          openDialog({ type: "badge", badgeId: badge.id }, trigger)
        }
      />
      {dialog?.type === "edit" && (
        <ProfileSettings
          member={member}
          onClose={closeDialog}
          onSave={async (fields) => {
            await onSaveProfile(fields);
            setNotice("Profile saved.");
            closeDialog();
          }}
        />
      )}
      {dialog?.type === "avatar" && (
        <Wardrobe
          member={member}
          onClose={closeDialog}
          onSaved={(appearance) => {
            onSaveAvatar(appearance);
            setNotice("Avatar saved.");
            closeDialog();
          }}
        />
      )}
      {selectedBadge && (
        <AchievementDetails
          badge={selectedBadge}
          own={own}
          onClose={closeDialog}
          onFeature={async (id) => {
            await onFeature(id);
            setNotice(
              id
                ? "Featured achievement updated."
                : "Featured achievement removed.",
            );
            closeDialog();
          }}
        />
      )}
    </div>
  );
}

function ProfileSettings({ member, onSave, onClose }) {
  const dialog = useRef(null);
  const [name, setName] = useState(member.name);
  const [link, setLink] = useState(member.leetcode_url || "");
  const [username, setUsername] = useState(member.neetcode_username || "");
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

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
    setSaveError("");
    if (Object.keys(fields).length) return;
    setBusy(true);
    try {
      await onSave({
        name: displayName,
        leetcode_url: leetcodeUrl,
        neetcode_username: neetcodeUsername,
      });
    } catch {
      setSaveError(
        "We could not save your profile. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="profile-edit-dialog"
      aria-labelledby="edit-profile-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="panelhead">
        <h2 id="edit-profile-title">Edit profile</h2>
        <button
          type="button"
          className="iconbtn"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </div>
      <p className="profile-edit-help">
        Your profile details are visible to your study group.
      </p>
      <form onSubmit={submit} noValidate aria-busy={busy}>
        <label>
          Display name
          <input
            aria-label="Display name"
            value={name}
            maxLength={40}
            required
            autoFocus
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
            aria-describedby={
              errors.username ? "neetcode-username-error" : undefined
            }
          />
          {errors.username && (
            <span className="field-error" id="neetcode-username-error">
              {errors.username}
            </span>
          )}
        </label>
        {saveError && (
          <p className="field-error" role="alert">
            {saveError}
          </p>
        )}
        <div className="actions">
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
