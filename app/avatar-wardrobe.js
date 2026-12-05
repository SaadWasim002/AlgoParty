"use client";
import { useEffect, useRef, useState } from "react";
import { Lock, X } from "lucide-react";
import { db } from "../lib/client";
import { dataErrorMessage } from "../lib/data-feedback.mjs";
import Avatar, { defaultAppearance, prestigeDetails } from "./avatar";

const categories = [
  ["color", "Color"],
  ["ring", "Ring"],
  ["accessory", "Accessory"],
];

export default function Wardrobe({ member, initialItem, onClose, onSaved }) {
  const dialog = useRef(null);
  const saved = member.avatar_appearance ?? defaultAppearance;
  const [draft, setDraft] = useState(
    initialItem ? { ...saved, [initialItem.slot]: initialItem.id } : saved,
  );
  const [slot, setSlot] = useState(initialItem?.slot ?? "color");
  const [items, setItems] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const next = items?.find((item) => !item.owned && item.minimum_level);
  const prestige = items?.find((item) => item.owned && item.id === "prestige");
  const upcoming = next ?? prestige;
  const prestigeLevel = saved.prestige_level ?? 21;
  const { rank, notches } = prestigeDetails(prestigeLevel);
  const changed = categories.some(([key]) => draft[key] !== saved[key]);
  const locked =
    items?.filter((item) => draft[item.slot] === item.id && !item.owned) ?? [];

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    let active = true;
    async function loadWardrobe() {
      const { data, error } = await db.rpc("avatar_wardrobe");
      if (!active) return;
      if (error) {
        setLoadError(
          dataErrorMessage(error, "Could not load your avatar collection."),
        );
      } else {
        setItems(data);
      }
    }
    void loadWardrobe();
    return () => {
      active = false;
    };
  }, [attempt]);

  async function submit(event) {
    event.preventDefault();
    if (!changed || !items || locked.length || busy) return;
    setBusy(true);
    setSaveError("");
    try {
      const { data, error } = await db.rpc("save_avatar", {
        appearance: draft,
      });
      if (error) throw error;
      onSaved(data);
    } catch (error) {
      setSaveError(
        dataErrorMessage(error, "Could not save your avatar. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="wardrobe-dialog"
      aria-labelledby="wardrobe-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit} aria-busy={busy}>
        <div className="panelhead wardrobe-heading">
          <h2 id="wardrobe-title">Customize avatar</h2>
          <button
            type="button"
            className="iconbtn"
            aria-label="Close"
            onClick={onClose}
            disabled={busy}
            autoFocus
          >
            <X size={19} />
          </button>
        </div>
        <div className="wardrobe-preview">
          <Avatar name={member.name} appearance={draft} size="large" />
          <div className="wardrobe-row-preview">
            <Avatar name={member.name} appearance={draft} />
            <span>{member.name}</span>
          </div>
        </div>
        {items ? (
          <>
            {upcoming && (
              <div className="wardrobe-next">
                <Avatar
                  name={member.name}
                  appearance={{
                    ...draft,
                    [upcoming.slot]: upcoming.id,
                    prestige_level: prestigeLevel + 1,
                  }}
                />
                <span>
                  Next at level {next?.minimum_level ?? prestigeLevel + 1} ·{" "}
                  <strong>
                    {next?.label ??
                      (notches === 5
                        ? `Prestige rank ${rank + 1}`
                        : "Prestige notch")}
                  </strong>
                </span>
              </div>
            )}
            <fieldset
              className="wardrobe-categories"
              aria-label="Avatar category"
              disabled={busy}
            >
              {categories.map(([key, label]) => (
                <label key={key}>
                  <input
                    type="radio"
                    name="avatar-category"
                    checked={slot === key}
                    onChange={() => setSlot(key)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset
              className="wardrobe-options"
              aria-label={categories.find(([key]) => key === slot)[1]}
              disabled={busy}
            >
              {items
                .filter((item) => item.slot === slot)
                .map((item) => (
                  <label key={item.id} className="wardrobe-option">
                    <input
                      type="radio"
                      name={slot}
                      checked={draft[slot] === item.id}
                      onChange={() => {
                        setDraft((current) => ({
                          ...current,
                          [slot]: item.id,
                        }));
                        setSaveError("");
                      }}
                    />
                    <span className="wardrobe-item">
                      <Avatar
                        name={member.name}
                        appearance={{ ...draft, [slot]: item.id }}
                        size="sample"
                      />
                      <span>{item.label}</span>
                      {item.id === "prestige" && item.owned && (
                        <small>
                          Rank {rank} · {notches}/5 notches · Highest level{" "}
                          {prestigeLevel}
                        </small>
                      )}
                      {!item.owned && (
                        <small>
                          <Lock size={11} aria-hidden="true" /> Level{" "}
                          {item.minimum_level}
                        </small>
                      )}
                    </span>
                  </label>
                ))}
            </fieldset>
          </>
        ) : loadError ? (
          <div className="wardrobe-feedback">
            <p className="field-error" role="alert">
              {loadError}
            </p>
            <button
              type="button"
              className="textbtn"
              onClick={() => {
                setLoadError("");
                setAttempt((count) => count + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : (
          <p className="wardrobe-feedback" role="status">
            Loading your collection…
          </p>
        )}
        {locked.length > 0 && (
          <div className="wardrobe-feedback">
            <p role="status">
              {locked
                .map(
                  (item) =>
                    `${item.label} unlocks at Level ${item.minimum_level}.`,
                )
                .join(" ")}
            </p>
            <button
              type="button"
              className="textbtn"
              onClick={() => setDraft(saved)}
            >
              Restore saved look
            </button>
          </div>
        )}
        {saveError && (
          <p className="field-error" role="alert">
            {saveError}
          </p>
        )}
        <div className="actions">
          <button
            type="button"
            className="secondary"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            className="primary"
            disabled={!items || !changed || locked.length > 0 || busy}
          >
            {busy ? "Saving…" : "Save avatar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
