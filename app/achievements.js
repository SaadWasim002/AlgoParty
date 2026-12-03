"use client";

import { useEffect, useRef, useState } from "react";
import {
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

const glyphs = {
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

export function FeaturedAchievement({ badge }) {
  if (!badge) return null;
  return (
    <span className="featured-achievement" title={badge.description}>
      <BadgeIcon badge={badge} />
      {badge.title}
    </span>
  );
}

export function Achievements({ collection, own, onFeature }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const { items, error, loading } = collection;

  async function feature(badge) {
    setBusy(true);
    setNotice(null);
    try {
      await onFeature(badge.featured ? null : badge.id);
      setNotice({
        text: badge.featured
          ? "Featured badge removed."
          : `${badge.title} is now featured.`,
      });
    } catch (error) {
      setNotice({
        error: true,
        text: dataErrorMessage(
          error,
          "Could not update your showcased badge. Try again.",
        ),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel achievements-panel" aria-label="Achievements">
      <div className="panelhead">
        <h2>
          <Medal aria-hidden="true" /> Achievements
        </h2>
      </div>
      {error && (
        <div className="achievement-feedback">
          <p className="field-error" role="alert">
            {error}
          </p>
          <button type="button" className="textbtn" onClick={collection.retry}>
            Try again
          </button>
        </div>
      )}
      {items.length > 0 ? (
        <ul className="achievement-list">
          {items.map((badge) => (
            <li className="achievement-card" key={badge.id}>
              <BadgeIcon badge={badge} />
              <div className="achievement-card-copy">
                <h3>{badge.title}</h3>
                <p>{badge.description}</p>
                {badge.reward_label && (
                  <small>Reward · {badge.reward_label}</small>
                )}
              </div>
              {own ? (
                <button
                  type="button"
                  className="textbtn"
                  disabled={busy}
                  onClick={() => feature(badge)}
                  aria-label={
                    badge.featured
                      ? `Remove ${badge.title} from showcase`
                      : `Showcase ${badge.title}`
                  }
                >
                  {badge.featured ? "Remove from showcase" : "Showcase"}
                </button>
              ) : (
                badge.featured && (
                  <small className="achievement-featured-label">Featured</small>
                )
              )}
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
            {own
              ? "Your achievements will appear here as you practice."
              : "This member’s achievements will appear here."}
          </p>
        )
      )}
      {notice && (
        <p
          className={notice.error ? "field-error" : "achievement-status"}
          role={notice.error ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}
    </section>
  );
}

export function AchievementCelebration({
  badges,
  levelUp,
  onDismiss,
  onLater,
}) {
  const dialog = useRef(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const showcase =
    badges.find((badge) => badge.id === selected)?.id ?? badges[0].id;
  const historical = badges.every((badge) => badge.historical);
  const unlocks = levelUp?.cosmeticUnlocks
    ?.map((item) => item.label)
    .join(", ");

  useEffect(() => {
    const popup = dialog.current;
    popup.showModal();
    return () => popup.close();
  }, []);

  async function dismiss(badgeId = null) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onDismiss(
        badges.map((badge) => badge.id),
        badgeId,
      );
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
          {historical
            ? "Your earned achievements"
            : badges.length === 1
              ? "Achievement unlocked"
              : "Achievements unlocked"}
        </h2>
        {historical && <p>Earned through your recorded practice.</p>}
        {levelUp && (
          <p className="achievement-level-up">
            <strong>Level up! Level {levelUp.level}</strong>
            {unlocks && <span>{unlocks} unlocked</span>}
          </p>
        )}
      </div>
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
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => dismiss(showcase)}
        >
          Showcase badge
        </button>
      </div>
    </dialog>
  );
}
