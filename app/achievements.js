"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Compass,
  Sunrise,
  Waves,
  Flame,
  Footprints,
  Layers,
  Medal,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { db } from "../lib/client";
import { dataErrorMessage } from "../lib/data-feedback.mjs";

import Avatar, { prestigeDetails } from "./avatar";

const glyphs = {
  compass: Compass,
  sunrise: Sunrise,
  waves: Waves,
  flame: Flame,
  footprints: Footprints,
  layers: Layers,
  swords: Swords,
  laurel: Trophy,
};
const empty = [];

export function useAchievementCollection(memberId, logs) {
  const [state, setState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const version = useRef(0);
  const current = state?.memberId === memberId ? state : null;

  useEffect(() => {
    if (!memberId) return;
    const controller = new AbortController();
    const revision = version.current;
    let active = true;
    const timer = setTimeout(() => controller.abort(), 6000);
    async function load() {
      const { data, error } = await db
        .rpc("profile_achievements", { profile_id: memberId })
        .abortSignal(controller.signal);
      clearTimeout(timer);
      if (!active || revision !== version.current) return;
      setState((previous) => ({
        memberId,
        logs,
        attempt,
        items: error
          ? previous?.memberId === memberId
            ? previous.items
            : empty
          : data,
        error:
          error?.code === "PGRST202"
            ? "Achievements will be available after the database migration."
            : error
              ? dataErrorMessage(
                  error,
                  "Could not load achievements. Try again.",
                )
              : "",
      }));
    }
    void load();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [memberId, logs, attempt]);

  function update(items) {
    version.current++;
    setState((previous) =>
      previous?.memberId === memberId
        ? { ...previous, logs, attempt, items: items(previous.items) }
        : previous,
    );
    setAttempt((count) => count + 1);
  }

  return {
    items: current?.items ?? empty,
    loading: Boolean(
      memberId &&
      (!current || current.logs !== logs || current.attempt !== attempt),
    ),
    error: current?.error ?? "",
    retry: () => setAttempt((count) => count + 1),
    update,
  };
}

function BadgeIcon({ badge }) {
  const Icon = glyphs[badge.glyph] ?? Medal;
  return (
    <span
      className="achievement-icon"
      data-tone={badge.tone}
      aria-hidden="true"
    >
      <Icon />
    </span>
  );
}

export function FeaturedAchievement({ badge, onSelect, compact }) {
  return (
    <button
      type="button"
      className={
        compact
          ? "featured-achievement featured-achievement-compact"
          : "featured-achievement"
      }
      aria-label={compact ? `Featured achievement ${badge.title}` : undefined}
      onClick={onSelect}
    >
      <BadgeIcon badge={badge} />
      <span className="featured-achievement-copy">
        {!compact && <small>Featured achievement</small>}
        <strong>{badge.title}</strong>
        {!compact && <span>{badge.description}</span>}
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  );
}

export function Achievements({ collection, own, onSelect }) {
  const { items, error, loading } = collection;

  return (
    <section
      className="panel achievements-panel"
      id="profile-achievements"
      aria-labelledby="achievements-title"
      tabIndex={-1}
    >
      <div className="panelhead">
        <h2 id="achievements-title">
          <Medal aria-hidden="true" /> Achievements
        </h2>
        {((!loading && !error) || items.length > 0) && (
          <span className="achievement-count">{items.length} earned</span>
        )}
      </div>
      {error && (
        <div className="achievement-feedback">
          <p className="field-error" role="alert">
            Achievements couldn’t load.
          </p>
          <button type="button" className="textbtn" onClick={collection.retry}>
            Retry
          </button>
        </div>
      )}
      {items.length > 0 ? (
        <ul
          className="achievement-collection"
          data-grid={items.length >= 3 || undefined}
        >
          {items.map((badge) => (
            <li className="achievement-tile" key={badge.id}>
              <button
                type="button"
                onClick={(event) => onSelect(badge, event.currentTarget)}
              >
                <BadgeIcon badge={badge} />
                <span className="achievement-tile-copy">
                  <strong>{badge.title}</strong>
                  <span>{badge.description}</span>
                  {badge.featured && <small>Featured</small>}
                </span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : loading ? (
        <p className="achievement-empty" role="status">
          Loading achievements…
        </p>
      ) : (
        !error && (
          <p className="achievement-empty">
            <Medal size={18} aria-hidden="true" />
            {own
              ? "Your achievements will appear here as you practice."
              : "No achievements earned yet."}
          </p>
        )
      )}
    </section>
  );
}

export function AchievementDetails({ badge, own, onClose, onFeature }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function feature() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onFeature(badge.featured ? null : badge.id);
    } catch (error) {
      setError(
        dataErrorMessage(
          error,
          "Could not update your showcased badge. Try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="achievement-dialog achievement-details"
      aria-labelledby="achievement-details-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="achievement-dialog-hero">
        <BadgeIcon badge={badge} />
        <h2 id="achievement-details-title">{badge.title}</h2>
        <p>{badge.description}</p>
      </div>
      {badge.reward_label && (
        <div className="achievement-reward">
          <Sparkles size={17} aria-hidden="true" />
          <div>
            <small>Cosmetic reward</small>
            <strong>{badge.reward_label}</strong>
          </div>
        </div>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className="secondary"
          onClick={onClose}
          disabled={busy}
          autoFocus
        >
          Close
        </button>
        {own && (
          <button
            type="button"
            className="primary"
            onClick={feature}
            disabled={busy}
          >
            {busy
              ? "Saving…"
              : badge.featured
                ? "Remove from showcase"
                : "Showcase on profile"}
          </button>
        )}
      </div>
    </dialog>
  );
}

export function AchievementCelebration({
  badges,
  levelUp,
  cosmetics,
  member,
  onTry,
  onDismiss,
  onLater,
}) {
  const dialog = useRef(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const showcase =
    badges.find((badge) => badge.id === selected)?.id ?? badges[0]?.id;
  const historical =
    badges.length > 0 && badges.every((badge) => badge.historical);
  useEffect(() => {
    const popup = dialog.current;
    popup.showModal();
    return () => popup.close();
  }, []);

  async function dismiss(badgeId = null, tryItem = null) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onDismiss(
        badges.map((badge) => badge.id),
        badgeId,
      );
      if (tryItem) onTry(tryItem);
    } catch (error) {
      setError(
        dataErrorMessage(error, "Could not save your choice. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="achievement-dialog"
      aria-labelledby="achievement-popup-title"
      onCancel={(event) => {
        event.preventDefault();
        void dismiss();
      }}
    >
      <div className="achievement-dialog-hero">
        {badges.length === 1 ? (
          <BadgeIcon badge={badges[0]} />
        ) : (
          <span className="achievement-icon" aria-hidden="true">
            <Sparkles />
          </span>
        )}
        <h2 id="achievement-popup-title">
          {!badges.length
            ? levelUp
              ? `Level up! Level ${levelUp.level}`
              : "Wardrobe unlocks"
            : historical
              ? "Your earned achievements"
              : badges.length === 1
                ? "Achievement unlocked"
                : "Achievements unlocked"}
        </h2>
        {historical && <p>Earned through your recorded practice.</p>}
        {levelUp && badges.length > 0 && (
          <p className="achievement-level-up">
            <strong>Level up! Level {levelUp.level}</strong>
          </p>
        )}
        {levelUp && levelUp.theme.id !== levelUp.previousTheme.id && (
          <p>{levelUp.theme.name} unlocked</p>
        )}
      </div>
      {cosmetics.map((item) => (
        <div className="reward-preview" key={item.id}>
          <Avatar
            name={member.name}
            size="sample"
            appearance={{ ...member.avatar_appearance, [item.slot]: item.id }}
          />
          <strong>
            {item.label}
            {item.id === "prestige" && (
              <small>
                {" "}
                · Rank{" "}
                {
                  prestigeDetails(member.avatar_appearance?.prestige_level).rank
                }{" "}
                · Level {member.avatar_appearance?.prestige_level ?? 21}
              </small>
            )}
          </strong>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            aria-label={`Try on ${item.label}`}
            onClick={() => dismiss(null, item)}
          >
            Try it on
          </button>
        </div>
      ))}
      <ul className="achievement-list">
        {badges.map((badge) => (
          <li className="achievement-card" key={badge.id}>
            <BadgeIcon badge={badge} />
            <div className="achievement-card-copy">
              <h3>{badge.title}</h3>
              <p>{badge.description}</p>
              {badge.reward_label && (
                <small>Reward unlocked · {badge.reward_label}</small>
              )}
            </div>
          </li>
        ))}
      </ul>
      {badges.length > 1 && (
        <label className="achievement-showcase-choice">
          Badge to showcase
          <select
            value={showcase}
            onChange={(event) => setSelected(event.target.value)}
            disabled={busy}
          >
            {badges.map((badge) => (
              <option value={badge.id} key={badge.id}>
                {badge.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && (
        <div className="achievement-feedback">
          <p className="field-error" role="alert">
            {error}
          </p>
          <button
            className="textbtn"
            type="button"
            disabled={busy}
            onClick={() => onLater(badges.map((badge) => badge.id))}
          >
            Close for now
          </button>
        </div>
      )}
      <div className="actions">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => dismiss()}
          autoFocus
        >
          Done
        </button>
        {badges.length > 0 && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => dismiss(showcase)}
          >
            Showcase badge
          </button>
        )}
      </div>
    </dialog>
  );
}
